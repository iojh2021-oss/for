/* هسته‌ی تحلیل لرزش (شتاب‌سنج گوشی روی زمین): قدم‌ها، ریتم، پرش/ضربه، روند نزدیک‌شدن و تخمین سرعت.
   بدون وابستگی به مرورگر؛ قابل تست در Node. ورودی: نمونه‌های [زمان(ث), شتاب−گرانش (m/s²)] حدود ۸ ثانیه.
   همه‌ی ضریب‌ها «روش‌های تجربی» هستند، نه اندازه‌گیری دقیق؛ نتیجه تخمین است و باید با دستگاه واقعی راستی‌آزمایی شود. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.VibCore=factory();})(typeof self!=='undefined'?self:this,function(){
'use strict';
const FS=50;
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
const median=a=>{if(!a.length)return NaN;const s=Float64Array.from(a).sort(),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};

/* نمونه‌های نامنظم → نرخ ثابت ۵۰ هرتز (درون‌یابی خطی). اگر نمونه‌ها کم باشند null */
function resample(buf,fs=FS){
  if(!buf||buf.length<fs)return null;
  const t0=buf[0][0],t1=buf[buf.length-1][0],dur=t1-t0;
  if(dur<3||buf.length/dur<20)return null;
  const n=Math.floor(dur*fs),out=new Float32Array(n);let j=0;
  for(let i=0;i<n;i++){
    const t=t0+i/fs;while(j<buf.length-2&&buf[j+1][0]<t)j++;
    const a=buf[j],b=buf[j+1],u=b[0]>a[0]?clamp((t-a[0])/(b[0]-a[0])):0;out[i]=a[1]+(b[1]-a[1])*u;
  }
  return{x:out,fs,t0};
}
/* حذف رانش (میانگین متحرک ۰٫۶ ثانیه) */
function band(x,fs){
  const n=x.length,w=Math.round(fs*.6),h=new Float32Array(n),c=new Float64Array(n+1);
  for(let i=0;i<n;i++)c[i+1]=c[i]+x[i];
  for(let i=0;i<n;i++){const a=Math.max(0,i-(w>>1)),b=Math.min(n,i+(w>>1)+1);h[i]=x[i]-(c[b]-c[a])/(b-a)}
  return h; // نرم‌سازی نمی‌کنیم: قدم‌ها نوسان ۱۰ تا ۲۰ هرتزی‌اند و میانگین‌گیری آن‌ها را از بین می‌برد
}
const sigmaRobust=x=>1.4826*median(Array.from(x,v=>Math.abs(v)));
function ols(t,y){
  const n=t.length;if(n<4)return null;
  let mt=0,my=0;for(let i=0;i<n;i++){mt+=t[i];my+=y[i]}mt/=n;my/=n;
  let sxx=0,sxy=0;for(let i=0;i<n;i++){sxx+=(t[i]-mt)**2;sxy+=(t[i]-mt)*(y[i]-my)}
  if(sxx<1e-9)return null;const s=sxy/sxx;let sse=0;for(let i=0;i<n;i++)sse+=(y[i]-my-s*(t[i]-mt))**2;
  const se=Math.sqrt(sse/Math.max(1,n-2)/sxx);return{slope:s,se,t:se>0?s/se:(s?Infinity*Math.sign(s):0)};
}
/* قله‌ها: بیشینه‌ی محلی بالای آستانه با فاصله‌ی حداقل ۰٫۲۸ ثانیه (قوی‌تر برنده می‌شود) */
function peaks(x,fs,thr,minSep=.28){
  const e=Array.from(x,Math.abs),cand=[];
  for(let i=1;i<e.length-1;i++)if(e[i]>=thr&&e[i]>=e[i-1]&&e[i]>e[i+1])cand.push(i);
  cand.sort((a,b)=>e[b]-e[a]);
  const taken=[],sep=Math.round(minSep*fs);
  for(const i of cand)if(taken.every(j=>Math.abs(j-i)>=sep))taken.push(i);
  taken.sort((a,b)=>a-b);
  return taken.map(i=>({i,t:i/fs,a:e[i]}));
}
/* بلندترین زنجیره‌ی قدم‌های منظم؛ قدم‌های از‌دست‌رفته (فاصله ۲ یا ۳ برابر دوره) زنجیره را نمی‌شکنند */
function chain(pk,fs){
  if(pk.length<4)return null;
  const iv=[];for(let k=1;k<pk.length;k++)iv.push(pk[k].t-pk[k-1].t);
  const cand=iv.filter(v=>v>=.25&&v<=1.3);if(cand.length<3)return null;
  const mult=(d,m)=>{for(let k=1;k<=3;k++)if(Math.abs(d-k*m)<=(k===1?.3:.35)*m)return k;return 0};
  let best=null;
  for(const m of cand){
    let run=[pk[0]],bestRun=[];
    for(let k=1;k<pk.length;k++){
      const d=pk[k].t-run[run.length-1].t;
      if(mult(d,m))run.push(pk[k]);
      else{if(run.length>bestRun.length)bestRun=run;run=[pk[k]]}
    }
    if(run.length>bestRun.length)bestRun=run;
    if(!best||bestRun.length>best.run.length)best={run:bestRun,m};
  }
  if(!best||best.run.length<4)return null;
  const d=[];for(let k=1;k<best.run.length;k++){const dd=best.run[k].t-best.run[k-1].t,kk=mult(dd,best.m)||1;d.push(dd/kk)}
  const m=median(d),mu=d.reduce((a,b)=>a+b,0)/d.length,sd=Math.sqrt(d.reduce((a,b)=>a+(b-mu)**2,0)/d.length);
  return{pk:best.run,period:m,f:1/m,cv:sd/mu};
}
/* طول گام از بسامد گام: خطی از (۱٫۸ هرتز ≈ ۰٫۷ متر) تا (۳٫۰ هرتز ≈ ۱٫۰ متر)؛ سرعت = طول × بسامد */
const stepLen=f=>clamp(.25*f+.25,.35,1.2);
const stepSpeed=f=>stepLen(f)*f;

/* همبستگی خودکار پوش برای شمارش چند منبع ریتمیک */
function sources(x,fs,period){
  const e=Array.from(x,Math.abs),n=e.length,mu=e.reduce((a,b)=>a+b,0)/n,z=e.map(v=>v-mu);
  let v0=0;for(const v of z)v0+=v*v;if(v0<=0)return{n:0,lags:[]};
  const lo=Math.round(.3*fs),hi=Math.round(1.4*fs),r=[];
  for(let L=lo-1;L<=hi+1;L++){let s=0;for(let i=0;i+L<n;i++)s+=z[i]*z[i+L];r[L]=s/v0}
  const pk=[];
  for(let L=lo;L<=hi;L++)if(r[L]>.18&&r[L]>=r[L-1]&&r[L]>r[L+1])pk.push({lag:L/fs,r:r[L]});
  const lags=[];
  for(const p of pk.sort((a,b)=>b.r-a.r)){
    // هارمونیک‌های یک منبع (۱/۲ و ۲ و ۳ برابر) و ترکیب دو منبع را منبع تازه حساب نکن
    const harm=lags.some(q=>[.5,1,2,3].some(k=>Math.abs(p.lag-q.lag*k)<.06*Math.max(p.lag,q.lag*k)));
    if(!harm)lags.push(p);
  }
  return{n:Math.min(3,lags.length),lags};
}

/* غلظت طیف: سهم قوی‌ترین بسامد از کل توان ۰٫۸ تا ۱۵ هرتز (ماشین‌آلات تک‌بسامدی غلظت بالا دارند، قدم‌ها پهن‌باندترند) */
function spectrum(x,fs){
  const n=x.length;let tot=0,pk=0,fpk=0;
  for(let f=.8;f<=15;f+=.2){
    let re=0,im=0;for(let i=0;i<n;i+=2){const w=6.28318*f*i/fs;re+=x[i]*Math.cos(w);im+=x[i]*Math.sin(w)}
    const p=re*re+im*im;tot+=p;if(p>pk){pk=p;fpk=f}
  }
  return{conc:tot>0?pk/tot:0,f:fpk};
}

/* پایه‌ی لرزش: کف نوفه‌ی گوشی/زمین. در کالیبراسیون جمع می‌شود و بعد آهسته دنبال محیط می‌رود */
class VibBaseline{
  constructor(){this.s=[];this.sigma=null}
  addCal(sig){if(isFinite(sig))this.s.push(sig);this.sigma=median(this.s)}
  adapt(sig,rate=.02){if(this.sigma==null)this.sigma=sig;else this.sigma+=(sig-this.sigma)*rate}
}

/* تحلیل یک پنجره. opt: {sigma: کف نوفه‌ی کالیبره، machines:[بسامد‌های دستگاه‌های شناخته‌شده]} */
function analyze(buf,opt={}){
  const R=resample(buf);if(!R)return{ok:false,cls:'none',score:0};
  const x=band(R.x,R.fs),fs=R.fs,sig=sigmaRobust(x);
  let rms=0;for(const v of x)rms+=v*v;rms=Math.sqrt(rms/x.length);
  const floor=Math.max(.004,opt.sigma||sig),thr=Math.max(.03,3.8*floor,3.2*sig);
  const pk=peaks(x,fs,thr),ch=chain(pk,fs),sp=spectrum(x,fs);
  const out={ok:true,rms,sigma:sig,thr,peaks:pk.length,cls:'none',score:0,steps:0,f:0,reg:0,speed:0,approach:null,trend:0,sources:0,jumps:0,amp:0,z:0,conc:sp.conc,fpk:sp.f};
  const top=pk.length?Math.max(...pk.map(p=>p.a)):0;out.top=top;
  if(ch){
    const amps=ch.pk.map(p=>p.a),ma=median(amps);
    out.steps=ch.pk.length;out.f=ch.f;out.reg=clamp(1-ch.cv/.3);out.amp=ma;out.z=ma/floor;
    out.speed=stepSpeed(ch.f);
    const mu=amps.reduce((a,b)=>a+b,0)/amps.length,ampCv=Math.sqrt(amps.reduce((a,b)=>a+(b-mu)**2,0)/amps.length)/mu;out.ampCv=ampCv;
    const mach=(opt.machines||[]).some(m=>Math.abs(m-ch.f)<.12||Math.abs(m-sp.f)<.12);
    const isMachine=(ch.cv<.04&&ch.f>3.8)||mach||(sp.conc>.5&&ampCv<.15)||(sp.f>3.6&&sp.conc>.35);
    out.cls=isMachine?'machine':ch.f>=2.7?'run':'walk';
    // روند دامنه‌ی قدم‌ها: نزدیک‌شدن = دامنه رو به افزایش (مدل ساده‌ی دامنه ∝ ۱/فاصله)
    const o=ols(ch.pk.map(p=>p.t),amps.map(a=>Math.log(a)));
    if(o){out.trend=o.slope;out.trendT=o.t;
      if(o.t>=2&&o.slope>=.05)out.approach='closer';else if(o.t<=-2&&o.slope<=-.04)out.approach='away';else out.approach='steady'}
    const sc=sources(x,fs,ch.period);out.sources=Math.max(1,sc.n);
    if(out.cls!=='machine'){
      const strength=clamp((out.z-6)/20),rhythm=clamp((out.reg-.45)/.4),len=clamp((ch.pk.length-3)/5);
      out.score=strength*rhythm*len;
    }
    // پرش ریتمیک: قدم‌های خیلی قوی‌تر از راه‌رفتن عادی
    if(out.cls!=='machine'&&out.z>40&&ma>=.45&&ch.f>=1.2&&ch.f<=2.6){out.cls='jump';out.jumps=ch.pk.length} // شرط دامنه‌ی مطلق: حسگر ساکت، راه‌رفتن را پرش نکند
  }
  if(!ch&&sp.f>3.6&&sp.conc>.35&&rms>3*floor)out.cls='machine';
  // ضربه یا پرش منفرد: قله‌ی خیلی بلند بدون زنجیره
  if((!ch||out.cls==='none')&&out.cls!=='machine'){
    const big=pk.filter(p=>p.a>=Math.max(.35,14*floor));
    if(big.length){out.cls=big.length>=2?'jump':'impact';out.jumps=big.length;out.amp=top;out.z=top/floor;
      out.score=Math.max(out.score,clamp((out.z-12)/30)*.8)}
  }
  return out;
}

return{FS,resample,band,peaks,chain,sources,spectrum,analyze,VibBaseline,stepSpeed,stepLen,ols,median,sigmaRobust};
});
