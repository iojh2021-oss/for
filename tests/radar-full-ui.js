/* حالت کامل روی کد واقعی index.html: ثبت ناهنجاری هم‌زمان، مغز یادگیرنده، بازخورد، گزارش کامل و عیب‌یابی.
   دوربین، شتاب‌سنج، جهت و ماژول ثبت ناهنجاری ساختگی‌اند. اجرا: node tests/radar-full-ui.js */
const{makeEnv,person,steps}=require('./_env.js');
let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
function mocks(files){
  const calls={start:0,stop:0};let running=false;
  const pre=(g,ctx)=>{
    g.__anomaly={start:async()=>{running=true;calls.start++},stop:()=>{running=false;calls.stop++},running:()=>running,live:()=>({B:48+Math.sin(ctx.vt)*.3}),rawOk:()=>true,events:()=>[]};
    g.Capacitor={isNativePlatform:()=>true,Plugins:{Filesystem:{writeFile:async o=>{files.push(o);return{uri:'file://'+o.path}}},Share:{share:async()=>({})}}};
  };
  return{pre,calls};
}
const scenario=async(E,S)=>{ // کالیبراسیون + ۶۰ ثانیه آرام + ۱۲ ثانیه راه‌رفتن در فاصله‌ی ثابت + نزدیک‌شدن + ۱۵ ثانیه آرام
  await E.els['#go'].onclick();E.run(12);E.run(60);
  const t0=E.now();E.setScene(t=>[person(t-t0<12?4.5:Math.max(1.3,4.5-.6*(t-t0-12)),.5)]);E.setAcc(steps(4.5,0,1.8,.3,3,t0));
  let maxThr=0,maxCount=0;for(let k=0;k<20;k++){E.run(1);maxThr=Math.max(maxThr,S.threat);maxCount=Math.max(maxCount,S.ap.fz?S.ap.fz.count:0)}
  E.setScene(()=>[]);E.setAcc(()=>0);E.run(15);
  return{maxThr,maxCount};
};
(async()=>{
  /* ===== خاموش (پیش‌فرض): همه‌چیز مثل قبل ===== */
  let files=[];let M=mocks(files);
  const E0=makeEnv({pre:M.pre});const S0=window.__dh.state;
  const r0=await scenario(E0,S0);
  ok('حالت کامل خاموش: ثبت ناهنجاری شروع نمی‌شود و مغزی نیست',M.calls.start===0&&S0.br.b===null&&!S0.anTogether);
  ok('حالت خاموش: رادار نزدیک‌شونده را مثل قبل می‌شمارد',r0.maxCount===1,'count='+r0.maxCount+' maxThr='+r0.maxThr.toFixed(3));
  await E0.els['#go'].onclick();

  /* ===== روشن: ثبت ناهنجاری و مغز ===== */
  files=[];M=mocks(files);
  const E1=makeEnv({pre:M.pre,store:{'didehban-full':'1'}});const S1=window.__dh.state;
  ok('گزینه از حافظه خوانده می‌شود (تیک روشن)',S1.full===true&&E1.els['#optFull'].checked===true);
  const r1=await scenario(E1,S1);
  ok('با «شروع پایش»، ثبت ناهنجاری هم‌زمان شروع شد',M.calls.start===1&&S1.anTogether===true);
  ok('مغز ساخته شد و از حالت «عادی» یاد گرفت',!!S1.br.b&&S1.br.b.summary().normalSamples>10,JSON.stringify({normal:S1.br.b&&S1.br.b.summary().normalSamples,labeled:S1.br.b&&S1.br.b.summary().labeled}));
  ok('مغز از هم‌نظری دوربین و لرزش برچسب مثبت گرفت',S1.br.b.summary().pos>=1,'pos='+S1.br.b.summary().pos);
  ok('مغزِ آماده‌نشده هیچ اثری روی هشدار ندارد: همان رادار قبلی (امتیاز و شمارش یکسان)',r1.maxCount===r0.maxCount&&Math.abs(r1.maxThr-r0.maxThr)<1e-9,'thr '+r0.maxThr.toFixed(4)+' / '+r1.maxThr.toFixed(4));
  ok('مغز هنوز آماده نیست و تقویتش صفر است',!S1.br.last.ready&&S1.br.last.boost===0);
  ok('پنل مغز: «در حال یادگیری … هنوز روی هشدار اثر ندارد»',/در حال یادگیری/.test(E1.els['#aprB']._t)&&/اثر ندارد/.test(E1.els['#aprB']._t),E1.els['#aprB']._t);
  // رویداد مغناطیسی از ماژول ثبت ناهنجاری
  window.__anomalyHook({kind:'mag',peak:22.4,t:1});
  ok('رویداد مغناطیسی ثبت می‌شود و زمان آخرین مغناطیس نشانه می‌خورد',S1.an.lastMag>0&&S1.rec.events.some(e=>e.type==='mag'&&/µT/.test(e.text)));
  window.__anomalyHook({kind:'sound',peakEx:18,t:2});ok('رویداد صوتی هم در گزارش ثبت می‌شود',S1.rec.events.some(e=>e.type==='sound'));
  // خودلرزش
  const mu0=S1.v.mute;navigator.vibrate(120);ok('هر لرزاندن گوشی (حتی از ماژول ثبت ناهنجاری) لرزش‌سنج رادار را موقتاً بی‌اثر می‌کند',S1.v.mute>mu0&&S1.v.mute>E1.now());
  // بازخورد
  S1.br.lastAlertT=E1.now();E1.run(1);
  ok('دکمه‌های بازخورد بعد از هشدار نمایش داده می‌شوند',E1.els['#aprFb'].hidden===false);
  await E1.els['#fbBad'].onclick();
  ok('«هشدار کاذب بود» به مغز می‌رسد، ثبت و ذخیره می‌شود',S1.br.b.summary().feedbackBad===1&&S1.rec.events.some(e=>e.type==='feedback')&&!!E1.store['didehban-brain']);
  // عیب‌یابی
  await E1.els['#bDiag'].onclick();await new Promise(r=>setImmediate(()=>setImmediate(r)));
  const items=E1.els['#diagList'].children;
  ok('عیب‌یابی: فهرست بخش‌ها نمایش داده می‌شود (≥۱۰ مورد)',items.length>=10,'n='+items.length);
  ok('عیب‌یابی: خلاصه با امتیاز',/امتیاز/.test(E1.els['#diagSum']._t),E1.els['#diagSum']._t);
  const dg=S1.br.diag;
  ok('عیب‌یابی: دوربین، شتاب‌سنج و میکروفون روی داده‌ی زنده سنجیده شده‌اند',['cam','motion','mic'].every(id=>{const c=dg.checks.find(x=>x.id===id);return c&&c.status!=='na'}),dg.checks.filter(c=>['cam','motion','mic','ori'].includes(c.id)).map(c=>c.id+':'+c.status+' '+c.detail).join(' | '));
  // گزارش کامل
  await E1.els['#bReport'].onclick();await new Promise(r=>setImmediate(()=>setImmediate(r)));
  const f=files[files.length-1];
  ok('گزارش کامل ساخته و از مسیر اشتراک‌گذاری تحویل شد (یک فایل HTML)',!!f&&/^didehban-report-\d{12}\.html$/.test(f.path),f&&f.path);
  const m=f&&f.data.match(/<script type="application\/json" id="raw">([\s\S]*?)<\/script>/);let raw=null;try{raw=JSON.parse(m[1])}catch{}
  ok('گزارش: بخش‌های خلاصه، رویداد، مغز، عیب‌یابی و ثبت ناهنجاری',f&&['id="sum"','id="ev"','id="brain"','id="diag"','id="an"'].every(k=>f.data.includes(k)));
  ok('داده‌ی خام: نمونه‌ی یک‌هرتزی، رویداد نزدیک‌شونده، مغناطیس، بازخورد',raw&&raw.samples.length>60&&raw.events.some(e=>e.type==='approach')&&raw.events.some(e=>e.type==='mag')&&raw.events.some(e=>e.type==='feedback'),raw&&raw.samples.length+' نمونه');
  ok('گزارش: ثبت ناهنجاری «هم‌زمان» و وضعیت مغز',raw&&raw.anomaly.together===true&&raw.brain&&raw.brain.summary.labeled>0);
  ok('گزارش: بیشینه‌ی تعداد نزدیک‌شونده و سطح درست خلاصه شده',/id="sum"[\s\S]*?نزدیک‌شونده/.test(f.data));
  // توقف
  await E1.els['#go'].onclick();
  ok('توقف: ثبت ناهنجاری متوقف شد و مغز ذخیره شد',M.calls.stop===1&&S1.br.b===null&&JSON.parse(E1.store['didehban-brain']).v===1);
  files.length=0;await E1.els['#bReport'].onclick();await new Promise(r=>setImmediate(()=>setImmediate(r)));
  ok('گزارش بعد از توقف هم ساخته می‌شود (از عکس لحظه‌ی توقف)',files.length===1&&/تعداد|نزدیک/.test(files[0].data));
  // نشست دوم: مغز از حافظه بارگذاری می‌شود
  await E1.els['#go'].onclick();ok('نشست بعد: مغز از حافظه بارگذاری شد (نشست ۲)',S1.br.b&&S1.br.b.summary().sessions>=2&&S1.br.b.summary().labeled>0,'sessions='+(S1.br.b&&S1.br.b.summary().sessions));
  // خاموش‌کردن وسط پایش
  E1.els['#optFull'].onchange({target:{checked:false}});await new Promise(r=>setImmediate(()=>setImmediate(r)));
  ok('خاموش‌کردن گزینه وسط پایش: ثبت ناهنجاری و مغز متوقف می‌شوند',S1.br.b===null&&!S1.anTogether&&M.calls.stop===2);
  E1.els['#optFull'].onchange({target:{checked:true}});await new Promise(r=>setImmediate(()=>setImmediate(r)));
  ok('روشن‌کردن وسط پایش: دوباره شروع می‌شوند',!!S1.br.b&&S1.anTogether===true&&M.calls.start===3);
  await E1.els['#go'].onclick();

  /* ===== بدون ماژول‌های جدید ===== */
  const E2=makeEnv({libs:false,store:{'didehban-full':'1'}});const S2=window.__dh.state;
  await E2.els['#go'].onclick();E2.run(12);
  ok('بدون ماژول‌های جدید: پایش و کالیبراسیون مثل قبل کار می‌کنند و خطایی نیست',S2.run&&S2.cal&&S2.cal.done&&S2.br.b===null);
  await E2.els['#bReport'].onclick();ok('دکمه‌ی گزارش بدون ماژول فقط پیام می‌دهد',/بارگذاری نشده/.test(E2.els['#toast']._t),E2.els['#toast']._t);
  await E2.els['#go'].onclick();
  console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های حالت کامل گذشتند (ماژول ثبت ناهنجاری و حسگرها ساختگی)');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
