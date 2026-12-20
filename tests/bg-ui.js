/* آزمون‌های پس‌زمینه، توقف وسط راه‌اندازی، حافظه‌ی یک‌جا و تشخیص نوع روی کد واقعی index.html.
   افزونه‌ی بومی و فایل‌سیستم ساختگی‌اند؛ اینجا فقط منطق جاوااسکریپت سنجیده می‌شود، نه اندروید واقعی. */
const {makeEnv,person,steps}=require('./_env.js');
const MemoryCore=require('../memory-core.js'),IdentCore=require('../ident-core.js');
let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
const sleep=()=>new Promise(r=>setImmediate(r));
function mkPlugin(log,o={}){const L={};return{start:async a=>{log.push(['start',a]);return{active:o.fail?false:true,notif:o.notif!==false,batteryOk:o.battery!==false,error:o.fail?'denied':''}},
  stop:async()=>{log.push(['stop'])},update:async a=>log.push(['update',a]),alert:async a=>log.push(['alert',a]),setHidden:async a=>log.push(['hidden',a]),
  addListener(n,f){L[n]=f;return{remove(){}}},_L:L}}
function mk(o={}){
  const calls={plug:[],fsw:[]};let fsData=o.fsData||null,vis=null;
  const plug=mkPlugin(calls.plug,o.plug);
  const E=makeEnv({libs:true,store:o.store,pre:(g,h)=>{
    g.MemoryCore=o.noMem?undefined:MemoryCore;g.IdentCore=o.noIdent?undefined:IdentCore;
    if(o.native){g.Capacitor={isNativePlatform:()=>true,Plugins:{NativeBackground:plug,Filesystem:{writeFile:async a=>{if(o.fsFail)throw new Error('no');fsData=a.data;calls.fsw.push(a.path)},readFile:async()=>{if(fsData==null)throw new Error('none');return{data:fsData}}}}}}
    const od=g.document.addEventListener;g.document.addEventListener=(t,f)=>{if(t==='visibilitychange')vis=f;od&&od.call(g.document,t,f)};
    if(o.gum)g.navigator.mediaDevices.getUserMedia=o.gum;
  }});
  return{E,calls,plug,setVis:v=>{global.document.visibilityState=v?'hidden':'visible';vis&&vis()},get fs(){return fsData}};
}
(async()=>{
/* 1) حافظه‌ی یک‌جا + مهاجرت از کلید قدیمی */
{
  const legacy={v:1,n:3,recent:[],machines:[],sess:4,sig:[]};
  const m=mk({store:{'didehban-learn':JSON.stringify(legacy)}});const S=global.window.__dh.state;
  await m.E.els['#go'].onclick();m.E.run(3);
  ok('شروع: حافظه‌ی یکپارچه ساخته شد و جلسه‌ی قبلی خوانده شد',S.run&&!!global.window.__dh.mem(),'sess='+(S.ap.L&&S.ap.L.d.sess));
  await m.E.els['#go'].onclick();
  const env=JSON.parse(m.E.store['didehban-memory']||'null');
  ok('توقف: همه‌چیز در یک پاکت (didehban-memory) ذخیره شد',!!env&&env.parts&&env.parts.learn&&env.parts.ident,env&&Object.keys(env.parts).join(','));
  ok('کلید قدیمی بعد از نوشتن موفق پاک شد (بدون تکرار)',!m.E.store['didehban-learn']&&!m.E.store['didehban-brain']);
  ok('نشست قدیمی حفظ شد (sess از ۴ بیشتر شد)',env.parts.learn.sess>=5,'sess='+env.parts.learn.sess);
  await m.E.els['#go'].onclick();ok('نشست دوم از همان پاکت می‌خواند',S.ap.L.d.sess>=6);
  await m.E.els['#go'].onclick();
}
/* 2) بدون MemoryCore: کلید قدیمی مثل قبل */
{
  const m=mk({noMem:true,noIdent:true});await m.E.els['#go'].onclick();m.E.run(2);await m.E.els['#go'].onclick();
  ok('بدون ماژول‌های جدید: همان کلید قدیمی نوشته می‌شود و خطا نیست',!!m.E.store['didehban-learn']&&!m.E.store['didehban-memory']);
}
/* 3) پاک‌کردن یادگیری: مغز می‌ماند */
{
  const m=mk({store:{'didehban-brain':JSON.stringify({v:1,x:1})}});const S=global.window.__dh.state;
  await m.E.els['#go'].onclick();m.E.run(2);await m.E.els['#go'].onclick();
  m.E.els['#bLearn'].onclick();await sleep();await sleep();
  const env=JSON.parse(m.E.store['didehban-memory']);
  ok('پاک‌کردن یادگیری: ردیاب و تشخیص نوع خالی، مغز حفظ',env.parts.brain&&env.parts.brain.x===1&&(!env.parts.learn||(env.parts.learn.recent||[]).length===0)&&(!env.parts.ident||env.parts.ident.fb===0),Object.keys(env.parts).join(','));
}
/* 4) توقف وسط باز شدن میکروفون: استریم رها می‌شود، حلقه‌ای نمی‌ماند */
{
  let release,stopped=0,gets=0;
  const mkStream=()=>({getTracks:()=>[{stop(){stopped++}}],getVideoTracks:()=>[{getCapabilities:()=>({}),applyConstraints:async()=>{},stop(){stopped++}}]});
  const gum=c=>{gets++;if(gets===1&&c&&c.audio&&!c.video)return new Promise(r=>{release=()=>r(mkStream())});return Promise.resolve(mkStream())};
  const m=mk({gum});const S=global.window.__dh.state;
  const p=m.E.els['#go'].onclick();await sleep();await sleep();
  m.E.els['#go'].onclick();   // توقف
  ok('وسط راه‌اندازی «توقف» کار می‌کند',!S.run);
  release();await p;await sleep();m.E.run(1);
  ok('میکروفونِ دیررسیده بسته شد و روشن نماند',stopped>=1&&!S.a.on,'stopped='+stopped+' a.on='+S.a.on);
  const t0=m.E.tasks.length;m.E.run(1);ok('حلقه‌ی صدا نمی‌چرخد',!S.a.on&&m.E.tasks.length<=t0);
  ok('پلاگین پس‌زمینه بعد از توقف شروع نشده',!m.calls.plug.some(c=>c[0]==='start'));
  // استارت دوباره و سالم
  await m.E.els['#go'].onclick();ok('شروع دوباره سالم است',S.run);await m.E.els['#go'].onclick();
}
/* 5) پس‌زمینه‌ی بومی */
{
  const m=mk({native:true});const S=global.window.__dh.state,BG=global.window.__dh.bg;
  await m.E.els['#go'].onclick();m.E.run(12);
  ok('سرویس پس‌زمینه بعد از مجوزها شروع شد',BG.active&&m.calls.plug.some(c=>c[0]==='start'&&c[1].mic===true));
  m.setVis(true);m.E.run(.5);
  ok('رفتن به پس‌زمینه: به افزونه اطلاع داده شد',m.calls.plug.some(c=>c[0]==='hidden'&&c[1].hidden===true)&&BG.hidden);
  // شتاب‌سنج بومی: ۵ ثانیه نمونه‌ی ۵۰ هرتزی با ریتم ۱٫۸ هرتز
  const before=S.dg.mot;let ms=100000;const S0=[];for(let i=0;i<250;i++){ms+=20;S0.push([ms,0,0,9.81+Math.sin(2*Math.PI*1.8*i*.02)*1.2])}
  m.plug._L.motion({nowMs:ms,s:S0});
  ok('در پس‌زمینه نمونه‌های بومی پردازش می‌شوند',S.dg.mot-before===250&&BG.hiddenMot===250,'mot+='+(S.dg.mot-before));
  const last=S.v.raw[S.v.raw.length-1][0],first=S.v.raw[S.v.raw.length-250]?S.v.raw[S.v.raw.length-250][0]:null;
  ok('زمان نمونه‌ها به ساعت برنامه نگاشت شد (≈۵ ثانیه، تا «اکنون»)',Math.abs(last-m.E.now())<.1&&first!=null&&Math.abs((last-first)-4.98)<.2,'span='+(first!=null?(last-first).toFixed(2):'?'));
  m.setVis(false);
  m.plug._L.motion({nowMs:1,s:[[1,0,0,9.8]]});
  ok('وقتی صفحه دیده می‌شود نمونه‌ی بومی نادیده گرفته می‌شود (بدون دوبل‌شماری)',BG.hiddenMot===250);
  ok('بازگشت به برنامه: hidden=false و مدت پس‌زمینه ثبت شد',!BG.hidden&&BG.hiddenSec>=0);
  // هشدار در پس‌زمینه
  m.setVis(true);S.level=0;S.threat=0;
  S.a.score=1;S.c.score=1;S.v.score=1;S.calibUntil=0;m.E.run(4);
  ok('هشدار در پس‌زمینه از طریق اعلان بومی فرستاده می‌شود',m.calls.plug.some(c=>c[0]==='alert'),S.level+'');
  ok('متن اعلان به‌روز می‌شود',m.calls.plug.some(c=>c[0]==='update'));
  m.setVis(false);
  // توقف از اعلان
  m.plug._L.stopRequested();await sleep();
  ok('دکمه‌ی «توقف رادار» در اعلان، پایش را می‌ایستاند و سرویس را می‌بندد',!S.run&&m.calls.plug.some(c=>c[0]==='stop')&&!BG.active);
  ok('تا زمانی که توقف نخورده، سرویس زنده می‌ماند (قبل از توقف stop صدا نخورده)',m.calls.plug.findIndex(c=>c[0]==='stop')>m.calls.plug.findIndex(c=>c[0]==='start'));
}
/* 6) نبودِ سرویس/رد مجوز: برنامه می‌افتد؟ نه؛ گزارش می‌دهد */
{
  const m=mk({native:true,plug:{fail:true}});const BG=global.window.__dh.bg;
  await m.E.els['#go'].onclick();m.E.run(8);await m.E.els['#dRun'].onclick();
  ok('رد مجوز سرویس: پایش ادامه دارد و علت ثبت شد',global.window.__dh.state.run&&!BG.active&&/denied/.test(BG.err));
  const t=global.window.__dh.fullDiagText();ok('گزارش کامل، خطای سرویس پس‌زمینه را نشان می‌دهد',/سرویس پس‌زمینه/.test(t)&&/denied/.test(t));
  await m.E.els['#go'].onclick();
}
/* 7) نگهبان دوربین: فریم نمی‌رسد ⇒ امتیاز کهنه نمی‌ماند */
{
  const m=mk({});const S=global.window.__dh.state;
  m.E.setScene(t=>t>9?[person(2.5,.5)]:[]);
  await m.E.els['#go'].onclick();m.E.run(14);
  const sc=S.c.score;
  S.c.score=.9;
  // فریم‌ها را قطع کن: readyState ویدیو پایین
  m.E.els['#vid'].readyState=0;for(let i=0;i<12;i++){m.E.run(.5);await sleep()}
  ok('دوربین ایستاد ⇒ امتیاز دوربین کاهش می‌یابد و یادداشت «متوقف»',S.c.score<.5&&/متوقف/.test(S.c.note),S.c.score.toFixed(2)+' '+S.c.note);
  m.E.els['#vid'].readyState=2;for(let i=0;i<8;i++){m.E.run(.5);await sleep()}
  ok('با برگشتن فریم‌ها وضعیت عادی می‌شود',!global.window.__dh.bg.camStale,'on='+S.c.on+' stale='+global.window.__dh.bg.camStale+' note='+S.c.note);
  await m.E.els['#go'].onclick();
}
/* 8) گزارش کامل قابل کپی */
{
  const m=mk({native:true});let copied=null;
  global.navigator.clipboard={writeText:async t=>{copied=t}};
  await m.E.els['#go'].onclick();m.E.run(12);
  await m.E.els['#dCopy'].onclick();
  ok('دکمه‌ی کپی: متن کامل در کلیپ‌بورد',typeof copied==='string'&&copied.length>1500&&/گزارش عیب‌یابی دیده‌بان/.test(copied)&&/داده‌ی خام/.test(copied),copied&&copied.length);
  const raw=JSON.parse(copied.split('\n').pop());ok('انتهای گزارش JSON معتبر است',raw&&raw.env);
  ok('بخش حافظه‌ی یادگیری و پس‌زمینه در گزارش',/حافظه‌ی یادگیری/.test(copied)&&/background:/.test(copied));
  global.navigator.clipboard=undefined;copied=null;
  await m.E.els['#dCopy'].onclick();
  ok('بدون clipboard: متن در textarea انتخاب‌پذیر گذاشته می‌شود',m.E.els['#diagTxt'].hidden===false&&m.E.els['#diagTxt'].value.length>1500);
  await m.E.els['#go'].onclick();
}
/* 9) خطاها در گزارش */
{
  const m=mk({});(m.E.H.error||[]).forEach(f=>f({message:'boom-test',filename:'x/y.js',lineno:7}));
  (m.E.H.unhandledrejection||[]).forEach(f=>f({reason:new Error('rej-test')}));
  const t=global.window.__dh.fullDiagText();ok('خطای ثبت‌شده در گزارش',/boom-test/.test(t)&&/rej-test/.test(t)&&/y\.js:7/.test(t));
  ok('خطاها در حافظه می‌مانند',/boom-test/.test(m.E.store['didehban-errors']||''));
}
/* 10) آینه‌ی فایلی بومی و بازیابی بعد از پاک‌شدن localStorage */
{
  const m1=mk({native:true});await m1.E.els['#go'].onclick();m1.E.run(3);await m1.E.els['#go'].onclick();await sleep();await sleep();
  ok('نسخه‌ی پشتیبان فایلی نوشته شد',!!m1.fs&&m1.calls.fsw.includes('didehban-memory.json'));
  const saved=m1.fs,sess1=JSON.parse(m1.E.store['didehban-memory']).parts.learn.sess;
  const m2=mk({native:true,fsData:saved});   // localStorage خالی، فایل هست (مثل پاک‌شدن داده‌ی وب‌ویو)
  await m2.E.els['#go'].onclick();m2.E.run(1);
  const S=global.window.__dh.state;
  ok('بعد از پاک‌شدن حافظه‌ی وب‌ویو، یادگیری از فایل برمی‌گردد',S.ap.L.d.sess>=sess1,'sess '+sess1+' → '+S.ap.L.d.sess);
  await m2.E.els['#go'].onclick();
}
/* 11) تشخیص نوع در رابط: آدم نزدیک‌شونده */
{
  const m=mk({});const S=global.window.__dh.state;
  m.E.setAcc(steps(8,1.0,1.8));m.E.setScene(t=>t>9?[person(Math.max(1.5,8-1.0*(t-9)),.5)]:[]);
  await m.E.els['#go'].onclick();m.E.run(24);
  const id=S.ap.id;
  ok('تشخیص نوع برای آدمِ نزدیک‌شونده نتیجه می‌دهد',id&&id.ok,id&&id.ok?id.top.id+' '+Math.round(id.top.p*100)+'٪ conf='+id.conf:'—');
  ok('نتیجه «انسان» است (راه‌رفتن/دویدن)',id&&id.ok&&(id.top.id==='hw'||id.top.id==='hr'),id&&id.ok&&id.top.label);
  ok('پنل نوع نمایش داده می‌شود',m.E.els['#aprID'].hidden===false&&/انسان/.test(m.E.els['#aprI'].textContent),m.E.els['#aprI'].textContent);
  const fb0=S.ap.IL.d.fb;S.ap.idFbAt=m.E.now();
  const b=m.E.els['#idFb'];
  global.window.__dh.state.ap.IL.observe(S.ap.idFeat,'hw');
  ok('بازخورد به حافظه می‌رود',S.ap.IL.d.fb===fb0+1);
  await m.E.els['#go'].onclick();
  ok('برچسب‌ها بعد از توقف در حافظه‌ی یک‌جا مانده‌اند',JSON.parse(m.E.store['didehban-memory']).parts.ident.fb>=1);
}
console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های پس‌زمینه و حافظه گذشتند (افزونه‌ی بومی ساختگی)');process.exit(bad?1:0);
})();
