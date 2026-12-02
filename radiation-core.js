/* هسته‌ی تشعشع‌یاب تقریبی (سنسور دوربین پوشانده‌شده): بدون وابستگی به مرورگر، قابل تست در Node.
   اصل کار: ذرات پرانرژی (گاما/بتا و پرتوهای کیهانی) گاهی به یک یا چند پیکسل سنسور برخورد می‌کنند و
   نقطه‌ی روشن گذرا می‌سازند. این هسته نقطه‌های گذرا را می‌شمارد، نویز و پیکسل‌های داغ را کنار می‌گذارد
   و نرخ شمارش را با «پایه‌ی کالیبره‌شده‌ی همین دستگاه» مقایسه می‌کند.
   هشدار: خروجی دُز (µSv/h) نیست و «نبودِ افزایش» هرگز به معنی سالم بودن محیط نیست. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RadiationCore=factory();})(typeof self!=='undefined'?self:this,function(){
'use strict';

const DEF={
  noiseSec:10,       // مرحله‌ی اول کالیبراسیون: اندازه‌گیری نویز و پیکسل‌های داغ
  calSec:300,        // مرحله‌ی دوم: شمارش پایه (ثانیه‌ی معتبر)
  minDelta:14,       // حداقل جهش روشنایی (از ۲۵۵) برای رویداد
  kSigma:8,          // آستانه = max(minDelta, kSigma × نوفه)
  maxCluster:16,     // خوشه‌ی بزرگ‌تر از این رویداد حساب نمی‌شود (نور/لرزش)
  maxCandFrac:0.002, // اگر بیش از این کسر از پیکسل‌ها هم‌زمان روشن شوند، فریم نامعتبر است
  hitWindow:30,      // تکرار یک پیکسل در این تعداد فریم = پیکسل داغ، نه ذره
  hitMask:3,         // بعد از این تعداد تکرار، پیکسل برای همیشه کنار گذاشته می‌شود
  meanAlpha:0.01,    // دنبال‌کردن آرام رانش دمایی
  dtCap:2,           // فاصله‌ی بیش از این بین دو فریم، زمان معتبر حساب نمی‌شود
  maxDark:60,        // میانگین روشنایی بالاتر از این یعنی لنز پوشانده نشده
  leakSigma:6, leakMin:4, // جهش میانگین‌ی فریم که نشانه‌ی نشت نور است
  lostSec:6,         // این‌قدر نامعتبر پشت‌سرهم = پوشش از دست رفته
  binSec:10,         // پنجره‌ی شمارش برای سنجش پایداری
  maxMaskFrac:0.08,  // بیش از این کسر پیکسل داغ: دوربین نامناسب
  minMeasSec:60,     // حداقل زمان اندازه‌گیری برای هر حکمی
  pElev:1e-3, pPoss:0.02
};

/* ---------- آمار ---------- */
const LG=[676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
function lgamma(z){ // تقریب لانچوس
  if(z<0.5)return Math.log(Math.PI/Math.abs(Math.sin(Math.PI*z)))-lgamma(1-z);
  z-=1;let x=0.99999999999980993;
  for(let i=0;i<8;i++)x+=LG[i]/(z+i+1);
  const t=z+7.5;return 0.5*Math.log(2*Math.PI)+(z+0.5)*Math.log(t)-t+Math.log(x);
}
function erfc(x){ // Numerical Recipes
  const z=Math.abs(x),t=1/(1+0.5*z);
  const r=t*Math.exp(-z*z-1.26551223+t*(1.00002368+t*(0.37409196+t*(0.09678418+t*(-0.18628806+t*(0.27886807+t*(-1.13520398+t*(1.48851587+t*(-0.82215223+t*0.17087277)))))))));
  return x>=0?r:2-r;
}
/* P(X ≥ k) برای X~Binomial(n,q) */
function binomTail(n,k,q){
  if(k<=0)return 1;if(k>n)return 0;if(q<=0)return 0;if(q>=1)return 1;
  if(n>5000){const z=(k-0.5-n*q)/Math.sqrt(n*q*(1-q));return 0.5*erfc(z/Math.SQRT2)}
  const lq=Math.log(q),lp=Math.log1p(-q),lf=lgamma(n+1);
  let mx=-Infinity;const a=[];
  for(let j=k;j<=n;j++){const v=lf-lgamma(j+1)-lgamma(n-j+1)+j*lq+(n-j)*lp;a.push(v);if(v>mx)mx=v}
  let s=0;for(const v of a)s+=Math.exp(v-mx);
  return Math.min(1,Math.exp(mx)*s);
}
function median(a){if(!a.length)return NaN;const s=Float64Array.from(a).sort(),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2}
function mad(a,m){return 1.4826*median(a.map(x=>Math.abs(x-m)))}

/* RGBA → روشنایی (۰ تا ۲۵۵) */
function lumaFromRGBA(d,out){
  for(let i=0,p=0;i<out.length;i++,p+=4)out[i]=(77*d[p]+150*d[p+1]+29*d[p+2])>>8;
  return out;
}

class RadiationDetector{
  constructor(opts){this.o=Object.assign({},DEF,opts||{});this.reset()}
  reset(){
    this.phase='idle'; // idle → noise → baseline → ready → measure
    this.w=0;this.h=0;this.n=0;
    this.cnt=0;this.mean=null;this.m2=null;this.mask=null;this.flag=null;this.lastHit=null;this.hitCnt=null;
    this.maskCount=0;this.sigma=1;this.T=this.o.minDelta;
    this.fm=[];this.ref=0;this.sdMean=0.3;this.lk=this.o.leakMin;
    this.lastT=null;this.frame=0;this.tNoise=0;this.noiseFrames=0;
    this.base={N:0,E:0,T:0,bins:[],saved:false};
    this.meas={N:0,E:0,T:0,frames:0,invalid:0,bins:[],big:0};
    this.invalidRun=0;this.lost=false;this.lastReason='';this.savedBase=null;this.lastEv=0;
  }
  /* شروع کالیبراسیون. saved: پایه‌ی ذخیره‌شده‌ی همین دستگاه (اختیاری) */
  startCalibration(saved){
    const keepDims=this.w,keepH=this.h;this.reset();
    if(saved&&saved.N0>=0&&saved.E0>0)this.savedBase=saved;
    this.phase='noise';this._pre={w:keepDims,h:keepH};
  }
  startMeasure(){
    if(this.phase!=='ready'&&this.phase!=='measure')return false;
    this.meas={N:0,E:0,T:0,frames:0,invalid:0,bins:[],big:0};this.phase='measure';return true;
  }
  stopMeasure(){if(this.phase==='measure')this.phase='ready'}
  activePx(){return this.n-this.maskCount}
  _alloc(w,h){
    this.w=w;this.h=h;this.n=w*h;
    this.mean=new Float32Array(this.n);this.m2=new Float32Array(this.n);
    this.mask=new Uint8Array(this.n);this.flag=new Uint8Array(this.n);
    this.lastHit=new Int32Array(this.n).fill(-1e9);this.hitCnt=new Uint8Array(this.n);
  }
  _finalizeNoise(){
    const n=this.n,c=this.cnt,st=new Float32Array(n),sub=[],subM=[];
    for(let i=0;i<n;i++){st[i]=Math.sqrt(this.m2[i]/Math.max(1,c-1));if(i%7===0){sub.push(st[i]);subM.push(this.mean[i])}}
    const sg=median(sub),mm=median(subM),md=mad(subM,mm);
    this.sigma=Math.max(0.5,sg);
    const stLim=4*this.sigma+1,meLim=mm+Math.max(8,6*md);
    let mc=0;
    for(let i=0;i<n;i++){if(st[i]>stLim||this.mean[i]>meLim){this.mask[i]=1;mc++}}
    this.maskCount=mc;
    this.T=Math.max(this.o.minDelta,this.o.kSigma*this.sigma);
    const f=this.fm,fmu=f.reduce((a,b)=>a+b,0)/f.length;
    this.ref=fmu;
    const fsd=Math.sqrt(f.reduce((a,b)=>a+(b-fmu)**2,0)/Math.max(1,f.length-1));
    this.sdMean=Math.max(0.15,fsd);
    this.lk=Math.max(this.o.leakMin,this.o.leakSigma*this.sdMean);
    this.m2=null; // دیگر لازم نیست
    if(this.savedBase){
      this.base={N:this.savedBase.N0,E:this.savedBase.E0,T:this.savedBase.T0||0,bins:[],saved:true};
      this.phase='ready';
    }else this.phase='baseline';
  }
  /* یک فریم روشنایی را پردازش می‌کند. t بر حسب ثانیه */
  push(luma,w,h,t){
    const o=this.o;
    if(this.phase==='idle')return this.status({valid:false,reason:'idle'});
    if(!this.w)this._alloc(w,h);
    else if(w!==this.w||h!==this.h)return this.status({valid:false,reason:'size'});
    const dt=this.lastT==null?0:Math.min(o.dtCap,Math.max(0,t-this.lastT));
    const dtRaw=this.lastT==null?0:t-this.lastT;this.lastT=t;this.frame++;
    const n=this.n;let sum=0;for(let i=0;i<n;i++)sum+=luma[i];const m=sum/n;this.lastMean=m;
    /* ----- مرحله‌ی نویز ----- */
    if(this.phase==='noise'){
      if(m>o.maxDark){this.lastReason='light';return this.status({valid:false,reason:'light'})}
      const c=++this.cnt,mean=this.mean,m2=this.m2;
      for(let i=0;i<n;i++){const x=luma[i],d=x-mean[i];mean[i]+=d/c;m2[i]+=d*(x-mean[i])}
      this.fm.push(m);this.tNoise+=dt;this.noiseFrames++;this.lastReason='';
      if(this.tNoise>=o.noiseSec&&this.noiseFrames>=12)this._finalizeNoise();
      return this.status({valid:true,reason:''});
    }
    /* ----- اعتبار فریم ----- */
    let reason='';
    if(m>o.maxDark)reason='light';else if(Math.abs(m-this.ref)>this.lk)reason='jump';
    const counting=this.phase==='baseline'||this.phase==='measure';
    const acc=this.phase==='measure'?this.meas:this.base;
    if(reason){
      this.invalidRun+=dtRaw>0?Math.min(dtRaw,o.dtCap):0;
      if(this.invalidRun>=o.lostSec)this.lost=true;
      if(this.phase==='measure')this.meas.invalid+=dt;
      this.lastReason=reason;this.lastEv=0;
      return this.status({valid:false,reason});
    }
    this.invalidRun=0;this.lost=false;this.lastReason='';
    this.ref+=(m-this.ref)*0.02;
    /* ----- یک گذر روی پیکسل‌ها ----- */
    const mean=this.mean,mask=this.mask,flag=this.flag,T=this.T,al=o.meanAlpha,cands=[];
    for(let i=0;i<n;i++){
      if(mask[i])continue;
      const r=luma[i]-mean[i];
      if(r>T){cands.push(i);flag[i]=1}else mean[i]+=r*al;
    }
    let ev=0;
    if(cands.length>o.maxCandFrac*this.activePx()){
      for(const i of cands)flag[i]=0;
      this.lastReason='noisy';this.lastEv=0;
      if(this.phase==='measure')this.meas.invalid+=dt;
      return this.status({valid:false,reason:'noisy'});
    }
    const W=this.w,H=this.h,fi=this.frame;
    for(const s of cands){
      if(flag[s]!==1)continue;
      const stack=[s],cl=[];flag[s]=2;
      while(stack.length){
        const p=stack.pop();cl.push(p);
        const x=p%W,y=(p/W)|0;
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;
          if(xx<0||yy<0||xx>=W||yy>=H)continue;
          const q=yy*W+xx;if(flag[q]===1){flag[q]=2;stack.push(q)}
        }
      }
      let repeat=false;
      for(const p of cl)if(fi-this.lastHit[p]<=o.hitWindow){repeat=true;break}
      for(const p of cl){
        this.hitCnt[p]=repeat?Math.min(255,this.hitCnt[p]+1):1;this.lastHit[p]=fi;
        if(this.hitCnt[p]>=o.hitMask&&!mask[p]){mask[p]=1;this.maskCount++}
      }
      if(cl.length>o.maxCluster){if(this.phase==='measure')this.meas.big++;continue}
      if(!repeat)ev++;
    }
    for(const i of cands)flag[i]=0;
    this.lastEv=ev;
    if(counting){
      const E=dt*this.activePx()/6e7;
      acc.N+=ev;acc.E+=E;acc.T+=dt;
      if(this.phase==='measure')this.meas.frames++;
      const bi=Math.floor(acc.T/o.binSec);
      while(acc.bins.length<=bi)acc.bins.push({n:0,E:0});
      acc.bins[bi].n+=ev;acc.bins[bi].E+=E;
      if(this.phase==='baseline'&&acc.T>=o.calSec)this.phase='ready';
    }
    return this.status({valid:true,reason:'',ev});
  }
  status(x){
    const o=this.o,A=this.phase==='measure'?this.meas:this.base;
    let prog=0;
    if(this.phase==='noise')prog=Math.min(1,this.tNoise/o.noiseSec);
    else if(this.phase==='baseline')prog=Math.min(1,this.base.T/o.calSec);
    else if(this.phase==='ready')prog=1;
    return Object.assign({phase:this.phase,progress:prog,mean:this.lastMean||0,ref:this.ref,lost:this.lost,
      N:A.N,T:A.T,maskFrac:this.n?this.maskCount/this.n:0,sigma:this.sigma,thr:this.T},x);
  }
  /* پایداری پایه: شاخص پراکندگی (واریانس/میانگین) شمارش‌های ۱۰ ثانیه‌ای باید نزدیک ۱ باشد */
  baseStability(){
    const b=this.base.bins.slice(0,-1);
    if(this.base.saved)return{ok:true,known:false};
    if(b.length<8)return{ok:true,known:false};
    const xs=b.map(v=>v.n),mu=xs.reduce((a,c)=>a+c,0)/xs.length;
    if(mu<0.3)return{ok:true,known:true,D:0,mu};
    const v=xs.reduce((a,c)=>a+(c-mu)**2,0)/(xs.length-1),D=v/mu;
    return{ok:D<=3,known:true,D,mu};
  }
  /* خروجی حکم؛ هرگز «سالم» نمی‌گوید */
  result(){
    const o=this.o,b=this.base,m=this.meas,E0=b.E,E1=m.E,N0=b.N,N1=m.N;
    const out={code:'wait',N0,E0,N1,E1,T0:b.T,T1:m.T,maskFrac:this.n?this.maskCount/this.n:0,sigma:this.sigma,thr:this.T,
      big:m.big,invalidSec:m.invalid};
    out.rate0=E0>0?N0/E0:NaN;out.rate1=E1>0?N1/E1:NaN;
    out.perMin0=b.T>0?N0/(b.T/60):NaN;out.perMin1=m.T>0?N1/(m.T/60):NaN;
    const st=this.baseStability();out.stable=st.ok;out.disp=st.D;
    if(this.phase==='idle'||this.phase==='noise'||this.phase==='baseline'){out.code='nocal';return out}
    if(out.maskFrac>o.maxMaskFrac){out.code='badsensor';return out}
    if(!st.ok){out.code='unstable';return out}
    if(m.T<o.minMeasSec||E1<=0){out.code='wait';return out}
    const q=E1/(E0+E1),n=N0+N1;
    out.p=binomTail(n,N1,q);
    const r0=(N0+1)/E0;out.ratio=out.rate1/r0;
    // کمینه‌ی شمارشی که با همین پایه و مدت «افزایش معنادار» می‌شد
    out.needN=null;
    if(binomTail(N0+2000,2000,q)<o.pElev){ // دودویی؛ احتمال با افزایش k کاهش می‌یابد
      let lo=8,hi=2000;
      while(lo<hi){const mid=(lo+hi)>>1;if(binomTail(N0+mid,mid,q)<o.pElev)hi=mid;else lo=mid+1}
      out.needN=lo;
    }
    out.needRatio=out.needN?(out.needN/E1)/r0:null;
    const hat0=N0/E0;
    if(out.p<o.pElev&&N1>=8&&(N0===0||out.rate1>=3*hat0))out.code='elevated';
    else if(out.p<o.pPoss&&N1>=4)out.code='possible';
    else out.code='baseline';
    return out;
  }
  exportBaseline(){
    return{N0:this.base.N,E0:this.base.E,T0:this.base.T,w:this.w,h:this.h,sigma:this.sigma,maskFrac:this.n?this.maskCount/this.n:0,ts:Date.now()};
  }
}

return{RadiationDetector,DEF,binomTail,lumaFromRGBA,median,mad};
});
