/* هسته‌ی «مغز یادگیرنده»: شبکه‌ی عصبی کوچک روی خود گوشی که از رفتار حسگرها یاد می‌گیرد.
   بر پایه‌ی یافته‌های تحقیق درباره‌ی یادگیری روی دستگاه (OS-ELM با خودرمزگذار برای تشخیص ناهنجاری، آموزش نمونه‌به‌نمونه بدون وارونه‌سازی ماتریس،
   مقابله با رانش مفهومی، و استفاده از بازخورد کاربر برای هشدار کاذب):
   ۱) خودرمزگذار OS-ELM فقط با «حالت عادی» آموزش می‌بیند؛ خطای بازسازی = میزان تازگی/ناهنجاری.
   ۲) شبکه‌ی MLP کوچک با برچسب‌های خودکار (هم‌نظری چند حسگر) و بازخورد کاربر آموزش می‌بیند.
   ۳) ارزیابی پیش‌ازآموزش (prequential): مغز تا وقتی قابل‌اتکا ثابت نشده باشد هیچ اثری روی هشدار ندارد.
   ۴) مدل الگوی ساعت‌به‌ساعت: فعالیت «غیرعادی برای این ساعت».
   قفل ایمنی: خروجی فقط یک «تقویت» محدود و نامنفی است؛ هرگز هشدار قبلی را کم نمی‌کند.
   بدون وابستگی به مرورگر؛ قابل تست در Node. این یک شبکه‌ی عصبی کوچک است، نه مغز واقعی؛ برچسب‌ها واقعی نیستند و باید با دستگاه واقعی آزموده شوند. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.BrainCore=factory();})(typeof self!=='undefined'?self:this,function(){
'use strict';
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
const sig=x=>1/(1+Math.exp(-x));
function rngf(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const r4=x=>Math.round(x*1e4)/1e4;

const NF=20;
const FEATURES=[
 'تعداد نزدیک‌شونده در دوربین','شتاب نزدیک‌شدن (دوربین)','نزدیکی زمان برخورد','تعداد رد‌پا','مساحت حرکت در تصویر','لرزش دوربین',
 'قدرت لرزش زمین','ریتم‌بودن لرزش','بسامد قدم','تعداد قدم','روند لرزش (نزدیک/دور)','پرش یا ضربه',
 'لرزش ماشینی','صدای کم‌بسامد','صدای میان‌بسامد','امتیاز صدا','انحراف مغناطیسی','رویداد مغناطیسی اخیر',
 'چرخش گوشی','هم‌زمانی صدا و لرزش'];

/* ---------- نرمال‌ساز آنلاین (فقط روی نمونه‌های عادی) ---------- */
class Norm{
  constructor(n){this.n=n;this.m=new Float64Array(n);this.v=new Float64Array(n).fill(.05);this.c=0}
  update(x,a=.02){this.c++;const k=this.c<50?1/this.c:a;for(let i=0;i<this.n;i++){const d=x[i]-this.m[i];this.m[i]+=k*d;this.v[i]+=k*(d*d-this.v[i])}}
  z(x){const o=new Float64Array(this.n);for(let i=0;i<this.n;i++)o[i]=clamp((x[i]-this.m[i])/(Math.sqrt(this.v[i])+.05),-4,4);return o}
}

/* ---------- OS-ELM خودرمزگذار: آموزش نمونه‌به‌نمونه با کمترین مربعات بازگشتی و فراموشی ---------- */
class OSELM{
  constructor(nIn,nH,seed,forget){
    const r=rngf(seed);this.n=nIn;this.h=nH;this.lam=forget||.9995;
    this.W=Array.from({length:nH},()=>Float64Array.from({length:nIn},()=>(r()*2-1)*Math.sqrt(3/nIn)));
    this.b=Float64Array.from({length:nH},()=>(r()*2-1)*.5);
    this.B=Array.from({length:nIn},()=>new Float64Array(nH));
    this.P=Array.from({length:nH},(_,i)=>{const p=new Float64Array(nH);p[i]=10;return p});
    this.cnt=0;
  }
  hid(x){const h=new Float64Array(this.h);for(let j=0;j<this.h;j++){let s=this.b[j];const w=this.W[j];for(let i=0;i<this.n;i++)s+=w[i]*x[i];h[j]=Math.tanh(s)}return h}
  recon(x){const h=this.hid(x),y=new Float64Array(this.n);for(let i=0;i<this.n;i++){let s=0;const b=this.B[i];for(let j=0;j<this.h;j++)s+=b[j]*h[j];y[i]=s}return y}
  err(x){const y=this.recon(x);let s=0;for(let i=0;i<this.n;i++)s+=(x[i]-y[i])**2;return s/this.n}
  train(x){
    const h=this.hid(x),H=this.h,Ph=new Float64Array(H);
    for(let i=0;i<H;i++){let s=0;const p=this.P[i];for(let j=0;j<H;j++)s+=p[j]*h[j];Ph[i]=s}
    let d=1;for(let j=0;j<H;j++)d+=h[j]*Ph[j];
    const k=Ph.map(v=>v/d),y=this.recon(x);
    for(let i=0;i<this.n;i++){const e=x[i]-y[i],b=this.B[i];for(let j=0;j<H;j++)b[j]+=e*k[j]}
    let bad=false;
    for(let i=0;i<H;i++){const p=this.P[i];for(let j=0;j<H;j++){p[j]=(p[j]-Ph[i]*Ph[j]/d)/this.lam;if(!isFinite(p[j])||Math.abs(p[j])>1e5)bad=true}}
    if(bad)for(let i=0;i<H;i++){this.P[i].fill(0);this.P[i][i]=10}
    this.cnt++;
  }
}

/* ---------- MLP کوچک با Adam ---------- */
class MLP{
  constructor(nIn,nH,seed,lr){
    const r=rngf(seed);this.n=nIn;this.h=nH;this.lr=lr||.01;this.t=0;
    const s1=Math.sqrt(2/(nIn+nH)),s2=Math.sqrt(2/(nH+1));
    this.W1=Array.from({length:nH},()=>Float64Array.from({length:nIn},()=>(r()*2-1)*s1*1.7));
    this.b1=new Float64Array(nH);this.W2=Float64Array.from({length:nH},()=>(r()*2-1)*s2*1.7);this.b2=-1.5;
    this.m=null;this.v=null;
  }
  fwd(x){
    const a=new Float64Array(this.h);let o=this.b2;
    for(let j=0;j<this.h;j++){let s=this.b1[j];const w=this.W1[j];for(let i=0;i<this.n;i++)s+=w[i]*x[i];a[j]=Math.tanh(s);o+=this.W2[j]*a[j]}
    return{a,p:sig(o),o};
  }
  predict(x){return this.fwd(x).p}
  train(x,y,w=1){
    const{a,p}=this.fwd(x),g=(p-y)*w,H=this.h,n=this.n;
    const gW2=new Float64Array(H),gb2=g,gW1=Array.from({length:H},()=>new Float64Array(n)),gb1=new Float64Array(H);
    for(let j=0;j<H;j++){gW2[j]=g*a[j];const dz=g*this.W2[j]*(1-a[j]*a[j]);gb1[j]=dz;for(let i=0;i<n;i++)gW1[j][i]=dz*x[i]}
    const L=1e-3;this.t++;const t=this.t,b1=.9,b2=.999,c1=1-Math.pow(b1,t),c2=1-Math.pow(b2,t);
    if(!this.m){this.m={W1:Array.from({length:H},()=>new Float64Array(n)),b1:new Float64Array(H),W2:new Float64Array(H),b2:0};
                this.v={W1:Array.from({length:H},()=>new Float64Array(n)),b1:new Float64Array(H),W2:new Float64Array(H),b2:0}}
    const upd=(par,gr,m,v,idx)=>{m[idx]=b1*m[idx]+(1-b1)*gr;v[idx]=b2*v[idx]+(1-b2)*gr*gr;return par-this.lr*(m[idx]/c1)/(Math.sqrt(v[idx]/c2)+1e-8)};
    for(let j=0;j<H;j++){
      for(let i=0;i<n;i++)this.W1[j][i]=upd(this.W1[j][i]*(1-L),gW1[j][i],this.m.W1[j],this.v.W1[j],i);
      this.b1[j]=upd(this.b1[j],gb1[j],this.m.b1,this.v.b1,j);
      this.W2[j]=upd(this.W2[j]*(1-L),gW2[j],this.m.W2,this.v.W2,j);
    }
    const mm={x:this.m.b2},vv={x:this.v.b2};this.b2=upd(this.b2,gb2,mm,vv,'x');this.m.b2=mm.x;this.v.b2=vv.x;
  }
}

/* ---------- مغز ---------- */
class Brain{
  constructor(json,seed){
    const d=json&&json.v===1?json:null;this.seed=(d&&d.seed)||seed||1337;
    this.ae=new OSELM(NF,24,this.seed,.9995);this.net=new MLP(NF,10,this.seed+1,.01);this.norm=new Norm(NF);
    this.S={nLab:0,pos:0,neg:0,acc:{tp:.5,fp:.5,tn:.5,fn:.5},errM:.05,errS:.05,errN:0,fast:new Array(NF).fill(0),slow:new Array(NF).fill(0),nObs:0,driftOn:0,
            obs:new Array(24).fill(0),act:new Array(24).fill(0),fb:{ok:0,bad:0},sess:0,steps:0,lastP:0,quiet:0};
    this.replay=[];this.rr=rngf(this.seed+9);
    if(d)this._load(d);
  }
  _load(d){
    try{
      const A=d.ae,N=d.net;
      if(A&&A.W&&A.W.length===this.ae.h&&A.W[0].length===NF){this.ae.W=A.W.map(r=>Float64Array.from(r));this.ae.b=Float64Array.from(A.b);this.ae.B=A.B.map(r=>Float64Array.from(r));this.ae.P=A.P.map(r=>Float64Array.from(r));this.ae.cnt=A.cnt||0}
      if(N&&N.W1&&N.W1.length===this.net.h&&N.W1[0].length===NF){this.net.W1=N.W1.map(r=>Float64Array.from(r));this.net.b1=Float64Array.from(N.b1);this.net.W2=Float64Array.from(N.W2);this.net.b2=N.b2;this.net.t=0} // وضعیت Adam ذخیره نمی‌شود؛ شمارنده‌ی گام باید با لحظه‌ی صفر شروع شود وگرنه گام‌های اول سه برابر بزرگ می‌شوند
      if(d.norm){this.norm.m=Float64Array.from(d.norm.m);this.norm.v=Float64Array.from(d.norm.v);this.norm.c=d.norm.c||0}
      if(d.S){const s=d.S;Object.assign(this.S,{nLab:s.nLab,pos:s.pos,neg:s.neg,acc:s.acc,errM:s.errM,errS:s.errS,errN:s.errN,fast:s.fast,slow:s.slow,nObs:s.nObs,obs:s.obs,act:s.act,fb:s.fb,sess:s.sess||0,steps:s.steps||0})}
      if(d.replay)this.replay=d.replay.slice(-120);
    }catch{}
  }
  toJSON(){
    const m=a=>Array.from(a,r4),mm=a=>a.map(m);
    return{v:1,seed:this.seed,
      ae:{W:mm(this.ae.W),b:m(this.ae.b),B:mm(this.ae.B),P:mm(this.ae.P),cnt:this.ae.cnt},
      net:{W1:mm(this.net.W1),b1:m(this.net.b1),W2:m(this.net.W2),b2:r4(this.net.b2),t:this.net.t},
      norm:{m:m(this.norm.m),v:m(this.norm.v),c:this.norm.c},
      S:Object.assign({},this.S,{fast:this.S.fast.map(r4),slow:this.S.slow.map(r4)}),
      replay:this.replay.slice(-120)};
  }
  startSession(){
    const S=this.S;S.sess++;
    for(let h=0;h<24;h++){S.obs[h]*=.95;S.act[h]*=.95}
  }
  /* سیاست برچسب‌گذاری خودکار */
  label(ev){
    if(ev.feedback===1)return{y:1,w:3};
    if(ev.feedback===0)return{y:0,w:3};
    const ag=(ev.camAppr?1:0)+(ev.vibClose?1:0)+((ev.vibActive&&ev.camAppr)?1:0)+((ev.audio&&(ev.vibActive||ev.camAppr))?1:0)+((ev.mag&&(ev.vibActive||ev.camAppr))?1:0)+((ev.jump&&ev.audio)?1:0);
    if(ag>=2)return{y:1,w:1};
    if(ev.quiet)return{y:0,w:.4};
    if((ev.machine||ev.recurrent)&&!ev.camAppr)return{y:0,w:.8};
    return null;
  }
  /* یک گام در ثانیه. x: بردار ویژگی‌های ۰..۱ ؛ ev: وضعیت‌های بولی؛ ctx: {hour} */
  step(x,ev={},ctx={}){
    const S=this.S,out={p:0,novelty:0,routine:0,ready:false,boost:0,trust:0,drift:false,labeled:false};
    if(!x||x.length!==NF||x.some(v=>!isFinite(v)))return out;
    const hour=ctx.hour!=null?ctx.hour:0;S.steps++;
    const lab=this.label(ev);
    // ۱) پیش‌بینی پیش از آموزش (ارزیابی صادقانه)
    const p=this.net.predict(x);out.p=p;S.lastP=p;
    // ۲) خودرمزگذار: خطای بازسازی روی ورودی نرمال‌شده؛ آموزش فقط با نمونه‌ی عادی
    const z=this.norm.z(x),e=this.ae.err(z);
    const sd=Math.sqrt(S.errS);out.novelty=S.errN>=60?clamp((e-S.errM)/(3*sd+1e-4)):0;
    const normal=!!(ev.quiet||(lab&&lab.y===0));
    if(normal){this.norm.update(x);this.ae.train(z);S.errN++;const k=S.errN<60?1/S.errN:.01;const d=e-S.errM;S.errM+=k*d;S.errS+=k*(d*d-S.errS)}
    // ۳) آموزش MLP و ارزیابی
    if(lab){
      const pred=p>=.5?1:0,A=S.acc,k=.02;
      A.tp+=k*((pred&&lab.y)?1-A.tp:-A.tp);A.fp+=k*((pred&&!lab.y)?1-A.fp:-A.fp);A.tn+=k*((!pred&&!lab.y)?1-A.tn:-A.tn);A.fn+=k*((!pred&&lab.y)?1-A.fn:-A.fn);
      S.nLab++;if(lab.y)S.pos++;else S.neg++;
      const bal=lab.y?clamp(S.neg/Math.max(1,S.pos),1,5):1;
      this.net.train(x,lab.y?.96:.03,lab.w*bal);
      this.replay.push({x:Array.from(x,r4),y:lab.y});if(this.replay.length>120)this.replay.shift();
      for(let i=0;i<2&&this.replay.length>10;i++){const j=Math.floor(this.rr()*this.replay.length),s=this.replay[j];this.net.train(s.x,s.y?.96:.03,.5*(s.y?clamp(S.neg/Math.max(1,S.pos),1,5):1))}
      out.labeled=true;
    }
    // ۴) رانش: میانگین سریع در برابر آهسته
    S.nObs++;let dsum=[];
    for(let i=0;i<NF;i++){S.fast[i]+=.05*(x[i]-S.fast[i]);S.slow[i]+=.002*(x[i]-S.slow[i]);dsum.push(Math.abs(S.fast[i]-S.slow[i])/(Math.sqrt(this.norm.v[i])+.1))}
    dsum.sort((a,b)=>b-a);const dr=(dsum[0]+dsum[1]+dsum[2])/3;
    S.driftOn=S.nObs>300&&dr>2.2?S.driftOn+1:Math.max(0,S.driftOn-1);out.drift=S.driftOn>=30;out.driftScore=dr;
    // ۵) الگوی ساعت‌به‌ساعت
    const active=!!(ev.camAppr||ev.vibActive||ev.audio);
    S.obs[hour]++;if(active)S.act[hour]++;
    if(active&&S.obs[hour]>=600){const rate=(S.act[hour]+.5)/(S.obs[hour]+10);out.routine=clamp(-Math.log2(rate)/6.6)}
    // ۶) آمادگی و تقویت (هرگز منفی؛ سقف ثابت)
    const bal=this.balAcc();out.balAcc=bal;
    out.ready=S.nLab>=200&&S.pos>=30&&bal>=.8&&!out.drift;
    out.trust=out.ready?clamp((bal-.8)/.2)*(S.fb.bad>S.fb.ok*2+5?.5:1):0;
    if(out.ready){
      const core=clamp((p-.55)/.45)*.3,nov=p>.4?out.novelty*.1:0;
      out.boost=clamp((core+nov)*(.6+.4*out.trust),0,.35);
    }
    out.lab=lab?lab.y:null;
    return out;
  }
  balAcc(){const A=this.S.acc,tpr=A.tp/(A.tp+A.fn+1e-9),tnr=A.tn/(A.tn+A.fp+1e-9);return(tpr+tnr)/2}
  /* بازخورد کاربر: ۱=درست بود، ۰=هشدار کاذب. آهسته و همراه با مرور نمونه‌های قبلی تا الگوهای واقعی فراموش نشوند */
  feedback(x,y){
    if(!x||x.length!==NF)return;
    this.S.fb[y?'ok':'bad']++;
    this.replay.push({x:Array.from(x,r4),y});if(this.replay.length>120)this.replay.shift();
    const pos=this.replay.filter(r=>r.y===1),neg=this.replay.filter(r=>r.y===0);
    for(let i=0;i<4;i++){
      this.net.train(x,y?.96:.03,2);
      const a=pos.length?pos[Math.floor(this.rr()*pos.length)]:null,b=neg.length?neg[Math.floor(this.rr()*neg.length)]:null;
      if(a)this.net.train(a.x,.96,1.2);if(b)this.net.train(b.x,.03,1);
    }
    this.S.nLab++;if(y)this.S.pos++;else this.S.neg++;
  }
  /* چرا؟ ورودی×گرادیان روی لوجیت: سهم هر ویژگی در بالا بردن احتمال (برای گزارش) */
  explain(x,top=3){
    const{a}=this.net.fwd(x),res=[];
    for(let i=0;i<NF;i++){
      if(x[i]<=.02)continue;let g=0;
      for(let j=0;j<this.net.h;j++)g+=this.net.W2[j]*(1-a[j]*a[j])*this.net.W1[j][i];
      const c=x[i]*g;if(c>.05)res.push({i,name:FEATURES[i],d:c})
    }
    return res.sort((p,q)=>q.d-p.d).slice(0,top);
  }
  summary(){
    const S=this.S;
    return{labeled:S.nLab,pos:S.pos,neg:S.neg,balAcc:this.balAcc(),ready:S.nLab>=200&&S.pos>=30&&this.balAcc()>=.8,drift:S.driftOn>=30,
      normalSamples:S.errN,sessions:S.sess,steps:S.steps,feedbackOk:S.fb.ok,feedbackBad:S.fb.bad,
      hours:S.obs.map((o,h)=>({h,obsSec:Math.round(o),activeSec:Math.round(S.act[h])}))};
  }
  reset(){const s=this.seed;Object.assign(this,new Brain(null,s))}
}

return{Brain,OSELM,MLP,Norm,NF,FEATURES};
});
