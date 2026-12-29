// تست تحلیل PLR روی منحنی‌های مصنوعی با حقیقت معلوم (بدون دوربین)
const PC=require('../pupil-core.js');
let fail=0;const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)fail++};
function R(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function gn(r){return Math.sqrt(-2*Math.log(r()+1e-12))*Math.cos(2*Math.PI*r())}
// D بر حسب نسبت به قطر عنبیه؛ D0=.33 (≈3.9mm)، انقباض A، تأخیر واقعی lat
function synth(o){
  const r=R(o.seed||1),fs=o.fs,on=2.5,off=on+3,T=on+3+3.5,t=[],d=[],q=[];
  const w=o.w||.12,A=o.A,lat=o.lat,tm=on+lat+w*Math.log(19);
  let drift=0;
  for(let i=0;i<T*fs;i++){
    const tt=i/fs+(o.jit?(r()-.5)*.25/fs:0);
    let c=A/(1+Math.exp(-(tt-tm)/w));
    if(tt>off){const mn=A/(1+Math.exp(-(off-tm)/w));c=mn*Math.exp(-(tt-off)/(o.tau||1.6))}
    drift+=gn(r)*.0004;
    let v=o.D0-c+drift+gn(r)*o.noise;
    if(r()<(o.outl||0))v+=(r()<.5?-1:1)*.08;
    if(r()<(o.drop||0))continue;
    t.push(tt);d.push(v);q.push(1);
  }
  return{series:{t,d,q},on,off};
}
function run(label,fs,noise,n){
  const E={old:{c:[],l:[]},nw:{c:[],l:[]},okO:0,okN:0};
  for(let s=0;s<n;s++){
    const A=.33*.3,lat=.22,sy=synth({fs,noise,D0:.33,A,lat,seed:s+1,outl:.01,jit:true,drop:.03});
    const o=PC.analyzePLR(sy.series,sy.on,sy.off,{}),w=PC.analyzePLR2(sy.series,sy.on,sy.off,{});
    if(o.ok){E.okO++;E.old.c.push(o.constr-30);if(o.lat!=null)E.old.l.push(o.lat-lat)}
    if(w.ok){E.okN++;E.nw.c.push(w.constr-30);if(w.lat!=null)E.nw.l.push(w.lat-lat)}
  }
  const rm=a=>a.length?Math.sqrt(a.reduce((x,y)=>x+y*y,0)/a.length):NaN;
  console.log(`${label}: ok old ${E.okO}/${n} new ${E.okN}/${n} | RMSE انقباض%: old ${rm(E.old.c).toFixed(2)} new ${rm(E.nw.c).toFixed(2)} | RMSE تأخیر(ms): old ${(rm(E.old.l)*1e3).toFixed(0)} new ${(rm(E.nw.l)*1e3).toFixed(0)}`);
  return{co:rm(E.old.c),cn:rm(E.nw.c),lo:rm(E.old.l),ln:rm(E.nw.l),okN:E.okN,n};
}
console.log('— مقایسه‌ی تخمین‌گر قدیم و جدید (حقیقت: انقباض ۳۰٪، تأخیر ۲۲۰ms) —');
const a=run('30fps نوفه‌ی کم',30,.006,40),b=run('30fps نوفه‌ی زیاد',30,.015,40),c=run('60fps نوفه‌ی کم',60,.006,40),d=run('60fps نوفه‌ی زیاد',60,.015,40);
ok(a.okN===a.n&&d.okN>=d.n*.9,'v2 در همه‌ی شرایط جواب می‌دهد');
ok(c.ln<=a.ln*1.1||c.ln<.05,'تأخیر با ۶۰fps بدتر از ۳۰fps نمی‌شود');
ok(d.cn<4&&b.cn<4,'خطای انقباض زیر ۴ درصد‌واحد حتی با نوفه‌ی زیاد');
ok(d.ln<.12,'خطای تأخیر با نوفه‌ی زیاد زیر ۱۲۰ms');
console.log('— موارد خاص —');
{ // بدون واکنش
  const sy=synth({fs:30,noise:.006,D0:.33,A:0,lat:.2,seed:9});const w=PC.analyzePLR2(sy.series,sy.on,sy.off,{});
  ok(!w.ok||w.constr<4,'بدون واکنش → انقباض ناچیز'+(w.ok?' ('+w.constr.toFixed(1)+'%)':''));
}
{ // تخمین fs از زمان‌مُهر
  const t=[];for(let i=0;i<200;i++)t.push(i/47.3);ok(Math.abs(PC.estimateFs(t)-47.3)<.5,'estimateFs ≈ ۴۷٫۳');
}
{ // تشخیص لحظه‌ی واقعی نور
  const t=[],l=[];for(let i=0;i<240;i++){const tt=i/60;t.push(tt);l.push(tt<2.63?40+Math.sin(i)*.3:90+Math.sin(i)*.3)}
  const o=PC.detectLightOnset(t,l,2.5);ok(o.found&&Math.abs(o.t-2.63)<.04,'جهش نور در ۲٫۶۳s پیدا شد: '+o.t.toFixed(3));
  const flat=PC.detectLightOnset(t,t.map(()=>40),2.5);ok(!flat.found&&flat.t===2.5,'بدون جهش → همان لحظه‌ی دستور');
}
{ // ترکیب چند اسکن
  const L=[];for(let s=0;s<3;s++){const sy=synth({fs:30,noise:.008,D0:.33,A:.1,lat:.22,seed:20+s});L.push(PC.analyzePLR2(sy.series,sy.on,sy.off,{}))}
  const m=PC.combineTrials(L);ok(m.ok&&m.trials===3&&m.sd&&m.sd.constr!=null,'combineTrials سه اسکن، SD='+(m.sd&&m.sd.constr.toFixed(2)));
  const one=PC.combineTrials([L[0],{ok:false,why:'x'}]);ok(one.ok&&one.trials===1&&one.of===2,'یک اسکن معتبر از دو');
  const none=PC.combineTrials([{ok:false,why:'نور'}]);ok(!none.ok&&none.why==='نور','همه‌ی اسکن‌ها ناموفق → دلیل گزارش می‌شود');
}
// --- منطق خطوط ضبط/لحظه‌ی نور در pupil.js (استخراج و اجرا بدون DOM) ---
{
  const fs=require('fs'),src=fs.readFileSync(__dirname+'/../pupil.js','utf8');
  const pick=n=>{const i=src.indexOf('function '+n+'(');let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(!d)return src.slice(i,k+1)}}};
  const mod=new Function('PC',pick('trialDiag')+pick('refineOnset')+'return{trialDiag,refineOnset}')(PC);
  const sy=synth({fs:60,noise:.006,D0:.33,A:.1,lat:.22,seed:5,drop:.02}),rec={series:{R:sy.series,L:sy.series},lum:{R:[],L:[]},nominalOnset:2.5,onset:2.5};
  // روشنایی: ۴۰ تا لحظه‌ی ۲٫۵۸ و بعد ۹۰ (لاگ ~۸۰ms نسبت به دستور)
  rec.lum.R=sy.series.t.map(t=>t<2.58?40:90);rec.lum.L=rec.lum.R;
  const d=mod.trialDiag(rec);ok(Math.abs(d.fs-60)<3&&d.drop<.06,'trialDiag fs='+d.fs.toFixed(1)+' drop='+(d.drop*100).toFixed(1)+'%');
  mod.refineOnset(rec);ok(rec.onsetFound&&Math.abs(rec.onset-2.58)<.04,'refineOnset onset='+rec.onset.toFixed(3));
  const a=PC.analyzePLR2(sy.series,rec.onset,sy.off,{fsEff:d.fs});ok(a.ok&&Math.abs(a.lat-(2.72-rec.onset))<.05,'تأخیر نسبت به لحظه‌ی واقعی نور (انتظار '+(2.72-rec.onset).toFixed(3)+'): '+(a.lat*1000).toFixed(0)+'ms');
}
console.log(fail?'FAIL '+fail:'PASS');process.exit(fail?1:0);
