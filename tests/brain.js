/* آزمون مغز یادگیرنده روی جریان ویژگی‌های شبیه‌سازی‌شده (نه حسگر واقعی). اجرا: node tests/brain.js
   برچسب‌های آموزش، هم‌نظری حسگرها هستند؛ آزمون‌ها منطق یادگیری، ایمنی، رانش و بازخورد را می‌سنجند. */
const {Brain,NF}=require('../brain-core.js');
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
const IDX={cam:0,lam:1,tau:2,trk:3,area:4,shake:5,vz:6,reg:7,vf:8,steps:9,trend:10,jump:11,mach:12,aL:13,aM:14,aS:15,mag:16,magEv:17,rot:18,coup:19};
function scene(kind,r,s=1){
  const x=new Array(NF).fill(0),n=(a=.03)=>Math.abs((r()-.5)*2*a);
  for(let i=0;i<NF;i++)x[i]=n(.02);
  const ev={};
  switch(kind){
    case'quiet':x[IDX.area]=n(.05);x[IDX.vz]=n(.05);x[IDX.aL]=n(.08);x[IDX.aS]=n(.05);ev.quiet=true;break;
    case'approach':x[IDX.cam]=s>=.5?1:0;x[IDX.lam]=.4*s;x[IDX.tau]=.5*s;x[IDX.trk]=.25;x[IDX.area]=.3*s;x[IDX.vz]=.5*s;x[IDX.reg]=.8*s;x[IDX.vf]=.45;x[IDX.steps]=.6*s;x[IDX.trend]=.9*s;x[IDX.aL]=.4*s;x[IDX.aS]=.3*s;x[IDX.coup]=.6*s;
      ev.camAppr=s>=.5;ev.vibClose=s>=.5;ev.vibActive=s>=.5;ev.audio=s>=.5;break;
    case'curtain':x[IDX.trk]=.25;x[IDX.area]=.1;x[IDX.rot]=n(.05);ev.recurrent=true;break;
    case'machine':x[IDX.vz]=.5;x[IDX.reg]=.95;x[IDX.vf]=.6;x[IDX.mach]=1;x[IDX.aM]=.3;ev.machine=true;break;
    case'jump':x[IDX.jump]=1;x[IDX.vz]=.8;x[IDX.aL]=.6;x[IDX.aS]=.5;ev.jump=true;ev.audio=true;break;
  }
  return{x,ev};
}
function trainStream(b,seed,secs,mix={quiet:.7,approach:.1,curtain:.07,machine:.07,jump:.06}){
  const r=rng(seed);let cur='quiet',left=0,hour=2;
  for(let t=0;t<secs;t++){
    if(left<=0){const u=r();let a=0;for(const[k,p]of Object.entries(mix)){a+=p;if(u<=a){cur=k;break}}left=cur==='quiet'?20+r()*60:8+r()*12}
    left--;
    const s=cur==='approach'?.45+.55*r():1,sc=scene(cur,r,s);
    b.step(sc.x,sc.ev,{hour});
  }
}
const evalKind=(b,kind,n,seed,s=1)=>{const r=rng(seed);let sum=0,hi=0;const ps=[];for(let i=0;i<n;i++){const sc=scene(kind,r,s);const p=b.net.predict(sc.x);ps.push(p)}return ps};
const frac=(ps,f)=>ps.filter(f).length/ps.length;

const b=new Brain(null,11);b.startSession();
trainStream(b,1,3000);
const sm=b.summary();
ok('مغز در حدود ۵۰ دقیقه آماده می‌شود (نمونه‌ی برچسب‌خورده کافی، دقت متوازن ≥۰٫۸)',sm.ready,'labeled='+sm.labeled+' pos='+sm.pos+' balAcc='+sm.balAcc.toFixed(2));
const pa=evalKind(b,'approach',200,5),pq=evalKind(b,'quiet',200,6),pm=evalKind(b,'machine',200,7),pc=evalKind(b,'curtain',200,8);
ok('نزدیک‌شونده‌ی کامل: p>۰٫۶ در ≥۹۰٪',frac(pa,p=>p>.6)>=.9,(frac(pa,p=>p>.6)*100).toFixed(0)+'٪');
ok('آرام: p<۰٫۲ در ≥۹۵٪',frac(pq,p=>p<.2)>=.95,(frac(pq,p=>p<.2)*100).toFixed(0)+'٪');
ok('ماشین: p<۰٫۳ در ≥۹۰٪',frac(pm,p=>p<.3)>=.9,(frac(pm,p=>p<.3)*100).toFixed(0)+'٪');
ok('پرده‌ی ایستا: p<۰٫۳ در ≥۹۰٪',frac(pc,p=>p<.3)>=.9,(frac(pc,p=>p<.3)*100).toFixed(0)+'٪');
// تعمیم: نزدیک‌شونده‌ی ضعیف که هیچ حسگری به‌تنهایی آستانه‌اش را رد نمی‌کند
const pw=evalKind(b,'approach',200,9,.38),pw2=evalKind(b,'approach',200,10,.3);
console.log('  [تعمیم] قدرت ۰٫۳۸: میانگین p='+(pw.reduce((a,c)=>a+c,0)/200).toFixed(2)+' ؛ قدرت ۰٫۳: '+(pw2.reduce((a,c)=>a+c,0)/200).toFixed(2)+' ؛ آرام: '+(pq.reduce((a,c)=>a+c,0)/200).toFixed(2));
ok('نزدیک‌شونده‌ی ضعیف (۰٫۳۸) بیشتر از حالت آرام امتیاز می‌گیرد (≥۳ برابر)',pw.reduce((a,c)=>a+c,0)>=3*pq.reduce((a,c)=>a+c,0));
// تقویت: نامنفی، محدود، فقط وقتی آماده است
{const r=rng(3);let mx=0,mn=1,neg=0;for(let i=0;i<300;i++){const k=['quiet','approach','machine','curtain','jump'][i%5],sc=scene(k,r,.5+.5*r());const o=b.step(sc.x,sc.ev,{hour:2});mx=Math.max(mx,o.boost);mn=Math.min(mn,o.boost);if(o.boost<0)neg++}
  ok('تقویت همیشه بین ۰ و ۰٫۳۵',mn>=0&&mx<=.35&&neg===0,'min='+mn+' max='+mx.toFixed(2));}
{const fresh=new Brain(null,12);const r=rng(1);let any=0;for(let i=0;i<150;i++){const sc=scene('approach',r);const o=fresh.step(sc.x,sc.ev,{hour:1});if(o.boost>0)any++}
  ok('مغز تازه (آماده‌نشده) هیچ تقویتی نمی‌دهد',any===0)}
// ماشین و پرده: شمارش هشدار کاذب تقویتی
{const r=rng(4);let fp=0;for(let i=0;i<200;i++){const sc=scene(i%2?'machine':'curtain',r);const o=b.step(sc.x,sc.ev,{hour:2});if(o.boost>.05)fp++}
  ok('ماشین و پرده تقویت نمی‌گیرند (≤۲٪)',fp<=4,'fp='+fp+'/200');}
// ذخیره و بازیابی
{const J=JSON.parse(JSON.stringify(b.toJSON())),b2=new Brain(J);const r=rng(21);let dmax=0;for(let i=0;i<50;i++){const sc=scene(['approach','quiet','machine'][i%3],r);dmax=Math.max(dmax,Math.abs(b.net.predict(sc.x)-b2.net.predict(sc.x)))}
  ok('ذخیره/بازیابی JSON: پیش‌بینی تقریباً یکسان',dmax<.02,'max diff='+dmax.toFixed(4)+' اندازه='+(JSON.stringify(J).length/1024).toFixed(0)+'KB')}
// بازخورد: الگوی کاذب متفاوتی (شبیه نزدیک‌شدن ولی ثابت و بدون زمان برخورد) یاد گرفته می‌شود، بدون فراموشی نزدیک‌شونده‌ی واقعی
{const c=new Brain(JSON.parse(JSON.stringify(b.toJSON())));const r=rng(31);
  const fx=scene('approach',r,.9).x.slice();fx[IDX.cam]=0;fx[IDX.lam]=0;fx[IDX.tau]=0;fx[IDX.trend]=0;fx[IDX.area]=.05;
  const p0=c.net.predict(fx);
  for(let i=0;i<6;i++)c.feedback(fx,0);
  const p1=c.net.predict(fx),real=scene('approach',r,1).x,pr=c.net.predict(real),pq=c.net.predict(scene('quiet',r).x);
  console.log('  [بازخورد] الگوی کاذب '+p0.toFixed(2)+' → '+p1.toFixed(2)+' ؛ نزدیک‌شونده‌ی واقعی '+pr.toFixed(2)+' ؛ آرام '+pq.toFixed(2));
  ok('بازخورد «هشدار کاذب» p همان الگو را کم می‌کند',p1<p0-.15||p1<.3);
  ok('پس از بازخورد، نزدیک‌شونده‌ی قوی همچنان p>۰٫۶ و آرام p<۰٫۲',pr>.6&&pq<.2)}
// رانش
{const c=new Brain(JSON.parse(JSON.stringify(b.toJSON())));c.S.nObs=1000;const r=rng(41);let d=false;
  for(let i=0;i<120;i++){const sc=scene('quiet',r);sc.x[IDX.area]=.9;sc.x[IDX.shake]=1;sc.x[IDX.rot]=.9;sc.x[IDX.vz]=.8;const o=c.step(sc.x,{},{hour:2});if(o.drift)d=true}
  const af=c.step(scene('approach',r).x,{camAppr:true,vibClose:true},{hour:2});
  console.log('  [رانش] flag='+d+' بعد: drift='+af.drift+' ready='+af.ready+' boost='+af.boost);
  ok('جابه‌جایی ناگهانی ویژگی‌ها «رانش» را نشان می‌دهد و تقویت را قطع می‌کند',d&&af.boost===0);}
// برچسب‌های نادرست (تصادفی): مغز خودش را قابل‌اتکا اعلام نمی‌کند
{const c=new Brain(null,13);const r=rng(51);
  for(let t=0;t<2500;t++){const sc=scene(['quiet','approach','machine','curtain'][Math.floor(r()*4)],r,.5+.5*r());const ev=r()<.5?{camAppr:true,vibClose:true}:{quiet:true};c.step(sc.x,ev,{hour:2})}
  const s=c.summary();ok('با برچسب‌های تصادفی، «آماده» نمی‌شود (دقت متوازن <۰٫۸)',!s.ready,'balAcc='+s.balAcc.toFixed(2)+' labeled='+s.labeled)}
// خودرمزگذار: تازگی
{const r=rng(61);let q=0,u=0;const nq=[],nu=[];
  for(let i=0;i<100;i++){const sc=scene('quiet',r);nq.push(b.step(sc.x,{quiet:true},{hour:2}).novelty)}
  for(let i=0;i<100;i++){const x=Array.from({length:NF},()=>r());nu.push(b.step(x,{},{hour:2}).novelty)}
  const m=a=>a.reduce((x,y)=>x+y,0)/a.length;
  ok('خودرمزگذار: الگوی ناشناخته تازگی بیشتری از حالت آرام دارد',m(nu)>m(nq)+.2,'آرام='+m(nq).toFixed(2)+' ناشناخته='+m(nu).toFixed(2))}
// الگوی ساعت
{const c=new Brain(null,14);const r=rng(71);
  for(let t=0;t<1500;t++){c.step(scene('quiet',r).x,{quiet:true},{hour:3})}
  for(let t=0;t<1500;t++){const sc=scene(t%3?'quiet':'approach',r);c.step(sc.x,sc.ev,{hour:14})}
  const quiet3=c.step(scene('approach',r).x,{camAppr:true,vibClose:true},{hour:3}),busy14=c.step(scene('approach',r).x,{camAppr:true,vibClose:true},{hour:14});
  ok('فعالیت در ساعتی که همیشه ساکت بوده «غیرعادی» است و در ساعت پرتردد نه',quiet3.routine>.6&&busy14.routine<.4,'ساعت۳='+quiet3.routine.toFixed(2)+' ساعت۱۴='+busy14.routine.toFixed(2))}
// توضیح
{const r=rng(81);const ex=b.explain(scene('approach',r).x,3);ok('توضیح: بزرگ‌ترین دلیل‌ها فهرست می‌شوند',ex.length>=2&&ex.every(e=>e.name),ex.map(e=>e.name).join('، '))}
// ورودی نامعتبر
ok('ورودی نامعتبر نادیده گرفته می‌شود',b.step(null).p===0&&b.step(new Array(NF).fill(NaN)).p===0);
console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های مغز گذشتند (جریان شبیه‌سازی‌شده)');process.exit(bad?1:0);
