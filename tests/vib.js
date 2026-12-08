/* آزمون هسته‌ی لرزش با سیگنال شبیه‌سازی‌شده‌ی شتاب‌سنج (۶۰ هرتز با لرزش زمانی). اجرا: node tests/vib.js
   توجه: دامنه‌ها و مدل قدم فرضی‌اند؛ این آزمون منطق را می‌سنجد، نه حساسیت روی زمین واقعی را. */
const V=require('../vib-core.js');
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function gauss(r){let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r())}
/* بافر ۸ ثانیه‌ای: نوفه + رویدادها [{t,a}] هر کدام نوسان میرای ۱۸ هرتز با ثابت زمانی ۰٫۰۴ ثانیه */
function sig(seed,{noise=.02,events=[],sine=null,secs=8,hz=60}={}){
  const r=rng(seed),buf=[];let t=0;
  while(t<secs){
    let v=gauss(r)*noise;
    for(const e of events){const d=t-e.t;if(d>=0&&d<.5)v+=e.a*Math.exp(-d/.04)*Math.sin(2*Math.PI*18*d)}
    if(sine)v+=sine.a*Math.sin(2*Math.PI*sine.f*t);
    buf.push([t,v]);t+=(1+(r()-.5)*.3)/hz;
  }
  return buf;
}
function walker(seed,{f=1.8,a0=.25,d0=3,v=0,start=.3,secs=8}={}){ // v>0: از d0 شروع و نزدیک می‌شود
  const r=rng(seed*7+1),ev=[];let t=start;
  while(t<secs){const d=Math.max(.8,d0-v*t);ev.push({t,a:a0*3/d*(.85+r()*.3)});t+=(1/f)*(1+(r()-.5)*.08)}
  return ev;
}
let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
const N=12;
// نوفه‌ی تنها
{let fp=0,sc=0;for(let s=1;s<=N;s++){const o=V.analyze(sig(s)); if(o.cls!=='none'||o.score>.1)fp++;sc=Math.max(sc,o.score)}
 ok('نوفه‌ی تنها: هشدار کاذب ۰ از '+N,fp===0,'fp='+fp+' maxScore='+sc.toFixed(2));}
// نوفه‌ی بلندتر (روی میز لرزان)
{let fp=0;for(let s=1;s<=N;s++){const o=V.analyze(sig(s+50,{noise:.06}));if(o.cls!=='none'||o.score>.1)fp++}
 ok('نوفه‌ی سه برابر: هشدار کاذب ۰ از '+N,fp===0,'fp='+fp);}
// راه‌رفتن: نزدیک‌شونده / دورشونده / ثابت. جهت روند باید هرگز اشتباه نباشد؛ آشکارشدن «نزدیک‌شدن» در یک پنجره‌ی ۸ ثانیه‌ای فقط تقریباً نیمی از مواقع است
// (برنامه روند چند پنجره را جمع می‌زند)
const walk=(opt)=>{const r=[];for(let s=1;s<=N;s++)r.push(V.analyze(sig(s+100,{events:walker(s,opt)}),{sigma:.02}));return r};
const m=a=>a.reduce((x,y)=>x+y,0)/a.length;
{const r=walk({f:1.8,v:.5,d0:6});const w=r.filter(o=>o.cls==='walk');
 ok('راه‌رفتن نزدیک‌شونده: همه «walk» با بسامد ≈۱٫۸ و سرعت ≈۱٫۳ m/s',w.length>=N-1&&Math.abs(m(w.map(o=>o.f))-1.8)<.15&&Math.abs(m(w.map(o=>o.speed))-1.27)<.25,'f='+m(w.map(o=>o.f)).toFixed(2)+' v='+m(w.map(o=>o.speed)).toFixed(2));
 const c=r.filter(o=>o.approach==='closer').length,a=r.filter(o=>o.approach==='away').length;
 ok('نزدیک‌شونده: «closer» در حدود نیمی از پنجره‌ها و هرگز «away»',c>=4&&a===0,'closer '+c+'/'+N+' away '+a)}
{const r=walk({f:1.8,v:-.5,d0:3,a0:.4});const c=r.filter(o=>o.approach==='closer').length,a=r.filter(o=>o.approach==='away').length;
 ok('دورشونده: «away» در حدود نیمی از پنجره‌ها و هرگز «closer»',a>=6&&c===0,'away '+a+'/'+N+' closer '+c)}
{const r=walk({f:1.8,v:0,d0:3});const c=r.filter(o=>o.approach==='closer').length,a=r.filter(o=>o.approach==='away').length;
 ok('فاصله‌ی ثابت: نه «closer» نه «away» (حداکثر ۱ اشتباه)',c+a<=1&&r.filter(o=>o.cls==='walk').length>=N-1,'closer '+c+' away '+a)}
{const r=walk({f:3.1,v:0,d0:3,a0:.3});const c=r.filter(o=>o.cls==='run'&&o.speed>2.4&&o.speed<4).length;
 ok('دویدن (۳٫۱ هرتز) «run» با سرعت ۲٫۴ تا ۴ m/s: '+c+'/'+N,c>=N-1,'v='+m(r.map(o=>o.speed)).toFixed(2))}
// پرش و ضربه
{let c=0;for(let s=1;s<=N;s++){const o=V.analyze(sig(s+200,{events:[{t:3,a:1.2}]}),{sigma:.02});if(o.cls==='impact')c++}ok('ضربه‌ی منفرد «impact»: '+c+'/'+N,c>=N-1)}
{let c=0;for(let s=1;s<=N;s++){const o=V.analyze(sig(s+300,{events:[{t:2,a:1.5},{t:4.1,a:1.4}]}),{sigma:.02});if(o.cls==='jump')c++}ok('دو پرش «jump»: '+c+'/'+N,c>=N-1)}
// ماشین تک‌بسامدی و ماشین یادگرفته‌شده
{let c=0;for(let s=1;s<=N;s++){const o=V.analyze(sig(s+400,{sine:{f:4.6,a:.12}}),{sigma:.02});if(o.cls==='machine')c++}ok('ماشین ۴٫۶ هرتز «machine» (نه آدم): '+c+'/'+N,c>=N-1)}
{let c=0;for(let s=1;s<=N;s++){const o=V.analyze(sig(s+500,{sine:{f:2.1,a:.12}}),{sigma:.02,machines:[2.1]});if(o.cls==='machine'||o.cls==='none')c++}ok('بسامد یادگرفته‌شده‌ی ۲٫۱ هرتز آدم حساب نمی‌شود: '+c+'/'+N,c>=N-1)}
// دو نفر با ریتم‌های متفاوت
{let two=0,one=0;for(let s=1;s<=N;s++){
  const a=walker(s,{f:1.6,a0:.25,d0:3}),b=walker(s+40,{f:2.15,a0:.25,d0:3,start:.1});
  const o=V.analyze(sig(s+600,{events:a.concat(b)}),{sigma:.02});if(o.sources>=2)two++;
  const o1=V.analyze(sig(s+700,{events:a}),{sigma:.02});if(o1.sources===1)one++}
  console.log('  [شمارش منابع] دو نفر ⇒ ≥۲ در '+two+'/'+N+' ؛ یک نفر ⇒ ۱ در '+one+'/'+N);
  ok('شمارش منابع: یک نفر را دو نفر حساب نمی‌کند',one>=N-2,one+'/'+N);}
// پایه‌ی کالیبره: کف نوفه بالا → آستانه بالاتر
{const b=new V.VibBaseline();for(let s=1;s<=6;s++)b.addCal(V.analyze(sig(s,{noise:.05})).sigma);ok('پایه‌ی لرزش کف نوفه را می‌شناسد (≈۰٫۰۵)',Math.abs(b.sigma-.05)<.015,b.sigma.toFixed(3))}
ok('بافر خیلی کم: تحلیل نمی‌شود',V.analyze([[0,0],[.1,0]]).ok===false);
console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های لرزش گذشتند (سیگنال شبیه‌سازی‌شده)');process.exit(bad?1:0);
