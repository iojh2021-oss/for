/* هسته‌ی ردیابی نزدیک‌شونده‌ها: خوشه‌های حرکت دوربین → رد‌پاها → شمارش، سرعت، فاصله، قامت، ارتفاع (کف/سقف)،
   یادگیری الگوهای تکراری بی‌خطر، و ترکیب با تحلیل لرزش. بدون وابستگی به مرورگر؛ قابل تست در Node.
   هشدار صادقانه: همه‌ی اعداد «تخمین» هستند. فاصله و سرعت با فرض عرض بدن ۰٫۵ متر از یک دوربین تک‌چشمی به‌دست می‌آیند. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.TrackCore=factory();})(typeof self!=='undefined'?self:this,function(){
'use strict';
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
const median=a=>{if(!a.length)return NaN;const s=Float64Array.from(a).sort(),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const CELL=6.5,HFOV=65,VFOV=52,BODY_W=.5;

function ols(t,y){
  const n=t.length;if(n<4)return null;
  let mt=0,my=0;for(let i=0;i<n;i++){mt+=t[i];my+=y[i]}mt/=n;my/=n;
  let sxx=0,sxy=0;for(let i=0;i<n;i++){sxx+=(t[i]-mt)**2;sxy+=(t[i]-mt)*(y[i]-my)}
  if(sxx<1e-6)return null;const s=sxy/sxx;let sse=0;for(let i=0;i<n;i++)sse+=(y[i]-my-s*(t[i]-mt))**2;
  const se=Math.sqrt(sse/Math.max(1,n-2)/sxx);return{slope:s,se,t:se>1e-9?s/se:(Math.abs(s)>1e-6?Math.sign(s)*99:0)};
}

/* میانه‌ی متحرک ۳تایی (حذف جهش‌های یک‌فریمی) و شیب مقاوم تایل-سن با سازگاری علامت */
function med3(a){return a.map((v,i)=>median([a[Math.max(0,i-1)],v,a[Math.min(a.length-1,i+1)]]))}
function theilSen(t,y){
  const sl=[];for(let i=0;i<t.length;i++)for(let j=i+1;j<t.length;j++)if(t[j]-t[i]>=.4)sl.push((y[j]-y[i])/(t[j]-t[i]));
  if(sl.length<6)return null;const m=median(sl);
  return{slope:m,pos:sl.filter(v=>v>0).length/sl.length,neg:sl.filter(v=>v<0).length/sl.length};
}

/* ---------- خوشه‌های هم‌بند روی شبکه‌ی سلولی ۱۰×۸ ---------- */
function components(cell,GX,GY,thr){
  const seen=new Uint8Array(GX*GY),out=[];
  for(let s=0;s<GX*GY;s++){
    if(seen[s]||cell[s]<=thr)continue;
    const st=[s];seen[s]=1;let n=0,sw=0,sx=0,sy=0,x0=GX,x1=-1,y0=GY,y1=-1;
    while(st.length){
      const p=st.pop(),x=p%GX,y=(p/GX)|0,w=cell[p]-thr;
      n++;sw+=w;sx+=(x+.5)*w;sy+=(y+.5)*w;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=GX||yy>=GY)continue;
        const q=yy*GX+xx;if(!seen[q]&&cell[q]>thr){seen[q]=1;st.push(q)}
      }
    }
    out.push({n,cx:sx/sw/GX,cy:sy/sw/GY,bw:x1-x0+1,bh:y1-y0+1,x0,x1,y0,y1});
  }
  return out.sort((a,b)=>b.n-a.n).slice(0,6);
}

/* ---------- یادگیرنده: الگوهای تکراری بی‌خطر (حافظه‌ی دائمی) ---------- */
class Learner{
  constructor(json){this.d=Object.assign({v:1,sec:{},mach:[],recent:[],sess:0},json&&json.v===1?json:{})}
  startSession(){ // هر نشست، حافظه‌ی قدیمی کمی کمرنگ می‌شود تا محیط عوض‌شده فراموش شود
    this.d.sess++;
    for(const k of Object.keys(this.d.sec)){const e=this.d.sec[k];e.n*=.9;e.s*=.9;if(e.n<1)delete this.d.sec[k]}
    this.d.mach=this.d.mach.map(m=>({f:m.f,s:m.s*.9})).filter(m=>m.s>20);
  }
  col(cx){return clamp(Math.floor(cx*10),0,9)}
  /* رد‌پای تمام‌شده: static=ایستا و بدون نزدیک‌شدن (مثل پرده/فن/چراغ‌چشمک‌زن) */
  record(sum){
    const k=this.col(sum.cx),e=this.d.sec[k]||(this.d.sec[k]={n:0,s:0});
    e.n++;if(sum.static)e.s++;
    this.d.recent.push({t:sum.t,dur:+sum.dur.toFixed(1),col:k,st:sum.static?1:0,ap:sum.approached?1:0,lam:+(sum.lam||0).toFixed(2)});
    if(this.d.recent.length>40)this.d.recent.shift();
  }
  /* احتمال اینکه رد‌پایی در این ستون «همیشگی و ایستا» باشد؛ فقط با ≥۶ نمونه */
  staticPrior(cx){const e=this.d.sec[this.col(cx)];return e&&e.n>=6?e.s/e.n:0}
  noteMachine(f,secs){
    const m=this.d.mach.find(x=>Math.abs(x.f-f)<.15);
    if(m){m.s+=secs;m.f=m.f*.9+f*.1}else if(this.d.mach.length<8)this.d.mach.push({f,s:secs});
  }
  machines(){return this.d.mach.filter(m=>m.s>=120).map(m=>m.f)}
  count(){return this.d.recent.length}
  clear(){this.d={v:1,sec:{},mach:[],recent:[],sess:this.d.sess}}
  toJSON(){return this.d}
}

/* ---------- ردیاب چندهدفه ---------- */
class Tracker{
  constructor(o,learner){
    this.o=Object.assign({gate:16,maxMiss:2.5,minHits:6,minDur:1.2,win:3.5,lamMin:.10,tMin:2,maxTracks:8,hold:2},o||{});
    this.L=learner||null;this.tr=[];this.nid=1;this.t=0;this.ft=[];
  }
  reset(){this.tr=[];this.nid=1}
  update(t,comps,ctx={}){
    const o=this.o,dt=Math.max(.01,t-this.t);this.t=t;this.ft.push(t);if(this.ft.length>120)this.ft.shift();
    const dets=(comps||[]).map(c=>Object.assign({b:(c.cx-.5)*HFOV},c));
    const pairs=[];
    this.tr.forEach((tr,i)=>{
      const l=tr.obs[tr.obs.length-1],pb=l.b+tr.vb*(t-l.t);
      dets.forEach((d,j)=>{const db=Math.abs(d.b-pb)+.4*Math.abs(d.cy-l.cy)*VFOV;if(Math.abs(d.b-pb)<=o.gate+Math.min(20,(t-l.t)*25))pairs.push([db,i,j])});
    });
    pairs.sort((a,b)=>a[0]-b[0]);
    const ut=new Set(),ud=new Set();
    for(const[,i,j]of pairs){
      if(ut.has(i)||ud.has(j))continue;ut.add(i);ud.add(j);
      const tr=this.tr[i],d=dets[j],l=tr.obs[tr.obs.length-1],dtt=Math.max(.01,t-l.t);
      tr.vb=tr.vb*.7+.3*((d.b-l.b)/dtt);
      tr.obs.push({t,b:d.b,cx:d.cx,cy:d.cy,n:d.n,bw:d.bw,bh:d.bh,edge:d.x0===0||d.x1>=9});tr.hits++;
      const cut=t-12;while(tr.obs.length>3&&tr.obs[0].t<cut)tr.obs.shift();
    }
    dets.forEach((d,j)=>{
      if(ud.has(j)||this.tr.length>=o.maxTracks)return;
      this.tr.push({id:this.nid++,born:t,hits:1,vb:0,obs:[{t,b:d.b,cx:d.cx,cy:d.cy,n:d.n,bw:d.bw,bh:d.bh,edge:d.x0===0||d.x1>=9}],max:{lam:0}});
    });
    // رد‌پاهایی که مدتی دیده نشده‌اند تمام می‌شوند و به حافظه می‌روند
    this.tr=this.tr.filter(tr=>{
      const last=tr.obs[tr.obs.length-1];
      if(t-last.t<=o.maxMiss)return true;
      this._finish(tr);return false;
    });
    return this.summary(t,ctx);
  }
  _finish(tr){
    if(!this.L||tr.hits<this.o.minHits)return;
    const a=this._analyze(tr,tr.obs[tr.obs.length-1].t,{},true);
    this.L.record({t:Math.round(tr.born),dur:a.dur,cx:a.cx,static:a.state==='static',approached:tr.max.lam>=this.o.lamMin,lam:tr.max.lam});
  }
  _analyze(tr,t,ctx,final){
    const o=this.o,last=tr.obs[tr.obs.length-1],first=tr.obs[0];
    const w=tr.obs.filter(x=>x.t>=last.t-o.win&&!x.edge),dur=last.t-first.t;
    const res={id:tr.id,hits:tr.hits,dur,age:t-first.t,state:'new',cx:last.cx,bearing:last.b};
    if(w.length<5||tr.hits<4){return res}
    res.cx=median(w.map(x=>x.cx));
    // پایداری: رد‌پای واقعی تقریباً در هر فریم دیده می‌شود؛ جرقه‌ی تصادفی نه
    const frames=this.ft.filter(x=>x>=w[0].t&&x<=w[w.length-1].t).length;res.hitRate=w.length/Math.max(1,frames);
    // اندازه با پوش بالایی ۰٫۸ ثانیه‌ای: افت‌های لحظه‌ای تعداد سلول (نور، مدل پس‌زمینه) اندازه‌ی واقعی را کم نشان ندهند
    const env=w.map((x,i)=>{let m=x.n;for(let j=i;j>=0&&x.t-w[j].t<=.8;j--)if(w[j].n>m)m=w[j].n;return m});
    const ts=w.map(x=>x.t),ln=med3(env.map(n=>Math.log(Math.max(1,n)))),bs=med3(w.map(x=>x.b));
    const la=ols(ts,ln),bd=ols(ts,bs),ts2=theilSen(ts,ln);
    const lam=ts2?ts2.slope/2:0,tt=la?la.t:0;
    res.cons=ts2?Math.max(ts2.pos,ts2.neg):0;res.bRange=Math.max(...bs)-Math.min(...bs);
    res.lam=lam;res.lamT=tt;res.bdot=bd?bd.slope:0;
    const bw=median(w.map(x=>x.bw)),bh=median(w.map(x=>x.bh)),nn=median(w.map(x=>x.n)),cy=median(w.map(x=>x.cy));
    res.sizeFrac=nn/80;res.aspect=bh/bw;
    res.posture=nn<=2?'کوچک':res.aspect>=1.4?'ایستاده/بلند':res.aspect<=.75?'کم‌ارتفاع/عریض':'متوسط';
    // فاصله از عرض زاویه‌ای با فرض بدن ۰٫۵ متر؛ زیر ۱ سلول (≈۴٫۴ متر) تفکیک‌پذیر نیست
    const th=bw*CELL*Math.PI/180;res.dist=clamp(BODY_W/th,.5,12);res.distFar=bw<=1;
    const solid=res.hitRate>=.7&&nn>=3,lateral=Math.abs(res.bdot)>5||res.bRange>14;
    const appr=solid&&!lateral&&res.cons>=.6&&lam>=o.lamMin&&tt>=o.tMin,rec=solid&&!lateral&&res.cons>=.6&&lam<=-o.lamMin&&tt<=-o.tMin;
    if(appr&&lam>tr.max.lam)tr.max.lam=lam;
    res.tau=appr?clamp(1/lam,.3,30):null;
    res.speed=appr?clamp(res.dist*lam,0,8):null;
    const cross=Math.abs(res.bdot)>6,stat=Math.abs(res.bdot)<2&&Math.abs(lam)<.04&&dur>4;
    res.state=appr?'approaching':rec?'receding':(solid&&cross)?'crossing':stat?'static':'new';
    // پسماند: نزدیک‌شونده‌ی تأییدشده با یک فریم نامطمئن فوراً از شمارش نمی‌افتد (جلوگیری از چشمک‌زدن عدد)
    if(appr){tr.hold=t+o.hold;tr.lastAppr={tau:res.tau,speed:res.speed}}
    else if(res.state==='new'&&tr.hold&&t<tr.hold&&lam>0&&!lateral&&tr.lastAppr){res.state='approaching';res.tau=tr.lastAppr.tau;res.speed=tr.lastAppr.speed;res.held=true}
    // ارتفاع: زاویه‌ی شیب دوربین پشت (beta−90) + انحراف عمودی در تصویر
    if(ctx.pitch!=null&&isFinite(ctx.pitch)){
      const pitch=ctx.pitch;res.pitch=pitch;
      if(pitch<-60)res.elev='دوربین رو به کف است (همه چیز پایین)';
      else if(pitch>60)res.elev='دوربین رو به سقف است (همه چیز بالا)';
      else{const e=pitch+(.5-cy)*VFOV;res.elevDeg=e;res.elev=e>10?'بالا (سقف/بالای دیوار)':e<-10?'پایین (کف)':'هم‌سطح'}
    }else res.elev=cy<.3?'بالای تصویر':cy>.7?'پایین تصویر':'میانه‌ی تصویر';
    res.conf=state2conf(res,tr);
    if(this.L&&res.state==='static'&&this.L.staticPrior(res.cx)>.7)res.recurrent=true;
    return res;
  }
  summary(t,ctx={}){
    const o=this.o,out=[];let n=0;
    for(const tr of this.tr){
      const a=this._analyze(tr,t,ctx);a.live=t-tr.obs[tr.obs.length-1].t<.6;
      const ok=tr.hits>=o.minHits&&a.dur>=o.minDur;
      if(a.state==='approaching'&&ok&&!a.recurrent&&a.live)n++;
      out.push(a);
    }
    return{approaching:n,tracks:out.filter(a=>a.state!=='new'||a.hits>=o.minHits),total:this.tr.length};
  }
}
function state2conf(r,tr){
  const c=clamp(tr.hits/14)*clamp(Math.abs(r.lamT||0)/5);return r.state==='approaching'||r.state==='receding'?c:clamp(tr.hits/20)*.6;
}

/* ---------- تجمیع پنجره‌های لرزش (هر ثانیه یک تحلیل) ---------- */
class VibFusion{
  constructor(learner){this.h=[];this.L=learner||null;this.lastMachine=0}
  push(t,a){
    if(!a||!a.ok){this.h.push({t,none:true});}
    else this.h.push({t,cls:a.cls,f:a.f,speed:a.speed,ap:a.approach,src:a.sources,score:a.score,z:a.z,jumps:a.jumps,top:a.top});
    while(this.h.length>12)this.h.shift();
    if(a&&a.ok&&a.cls==='machine'&&this.L&&a.fpk){this.L.noteMachine(a.f||a.fpk,1)}
  }
  summary(){
    const h=this.h.slice(-8),act=h.filter(x=>x.cls==='walk'||x.cls==='run'||x.cls==='jump');
    const events=h.filter(x=>x.cls==='impact'||x.cls==='jump');
    const r={active:act.length>=3,cls:'none',f:0,speed:0,approach:'steady',sources:0,jump:events.length>0,machine:h.some(x=>x.cls==='machine')};
    if(r.active){
      const cs={};act.forEach(x=>cs[x.cls]=(cs[x.cls]||0)+1);r.cls=Object.entries(cs).sort((a,b)=>b[1]-a[1])[0][0];
      r.f=median(act.map(x=>x.f).filter(x=>x>0));r.speed=median(act.map(x=>x.speed).filter(x=>x>0));
      const cl=act.filter(x=>x.ap==='closer').length,aw=act.filter(x=>x.ap==='away').length;
      r.approach=cl>=2&&aw===0?'closer':aw>=2&&cl===0?'away':'steady';
      r.sources=Math.max(1,...act.map(x=>x.src||1));r.multi=act.filter(x=>x.src>=2).length>=Math.ceil(act.length/2);
    }
    return r;
  }
}

/* ---------- ترکیب دوربین و لرزش ---------- */
function fuse(cam,vib){
  const c=cam?cam.approaching:0,v=vib&&vib.active&&vib.approach==='closer'?1:0; // شمارش چند نفر از روی لرزش قابل اتکا نیست؛ فقط «حداقل ۱»
  const count=Math.max(c,v);
  let conf=0;
  if(c&&v)conf=.9;else if(c){const ts=(cam.tracks||[]).filter(x=>x.state==='approaching');conf=Math.min(.75,ts.reduce((a,x)=>a+x.conf,0)/Math.max(1,ts.length))}
  else if(v)conf=.5;
  const taus=((cam&&cam.tracks)||[]).filter(x=>x.state==='approaching'&&x.tau!=null).map(x=>x.tau);
  const tau=taus.length?Math.min(...taus):null;
  let boost=count?clamp(.3+.12*(count-1))*conf*(tau!=null&&tau<4?1.25:1):0;
  if(vib&&vib.jump)boost=Math.max(boost,.22);
  return{count,cam:c,vib:v,conf,tau,boost:clamp(boost,0,.7),jump:!!(vib&&vib.jump)};
}

return{components,Tracker,Learner,VibFusion,fuse,ols,median,CELL,HFOV,VFOV};
});
