/* آزمون حافظه‌ی یکپارچه‌ی یادگیری. اجرا: node tests/memory.js */
const MC=require('../memory-core.js');
let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
const mkio=(init,o={})=>{const m=Object.assign({},init||{});return{m,get:k=>(k in m?m[k]:null),set:(k,v)=>{if(o.fail)throw new Error('QuotaExceeded');m[k]=v},remove:k=>{delete m[k]}}};
const brain={v:1,seed:1337,S:{nLab:12}},learn={v:1,sec:{},mach:[],recent:[{t:1}],sess:3};

{ const io=mkio();let t=1e9;const a=MC.create(io,{now:()=>t});
  ok('حافظه‌ی تازه: همه‌چیز خالی',a.get('brain')===null&&!a.has('learn'));
  ok('ذخیره موفق',a.set('brain',brain)===true);
  const b=MC.create(io,{now:()=>t});
  ok('نشست بعد همان را می‌خواند (از صفر شروع نمی‌شود)',JSON.stringify(b.get('brain'))===JSON.stringify(brain));
  ok('همه در «یک کلید» است',Object.keys(io.m).filter(k=>k.startsWith('didehban-')).join()===MC.KEY);
  ok('ورودی نامعتبر (آرایه/رشته) ذخیره نمی‌شود',a.set('x',[1])===false&&a.set('x','s')===false);
}
{ const io=mkio({'didehban-brain':JSON.stringify(brain),'didehban-learn':JSON.stringify(learn)});
  const a=MC.create(io);const g=a.get('learn');
  ok('مهاجرت از کلیدهای قدیمی: داده حفظ شد',g&&g.sess===3&&a.get('brain').S.nLab===12,JSON.stringify(a.status().migrated));
  ok('کلیدهای قدیمی بعد از نوشتن موفق پاک شدند',!('didehban-brain' in io.m)&&!('didehban-learn' in io.m)&&MC.KEY in io.m);
  const b=MC.create(io);ok('بعد از مهاجرت، نشست بعدی از پاکت می‌خواند',b.get('learn').sess===3&&b.status().migrated.length===0);
}
{ const io=mkio({'didehban-learn':JSON.stringify(learn)},{fail:true});
  const a=MC.create(io);
  ok('اگر نوشتن شکست بخورد، کلید قدیمی پاک نمی‌شود (داده از دست نمی‌رود)',a.get('learn')&&'didehban-learn' in io.m);
  ok('و مقدار در حافظه‌ی زنده هنوز قابل‌خواندن است',a.get('learn').sess===3);
  ok('set شکست را گزارش می‌کند',a.set('brain',brain)===false&&/Quota/.test(a.info().error||''));
}
{ let t=0;const io=mkio();const a=MC.create(io,{now:()=>t});a.set('brain',brain);
  t=7*3600*1000;a.set('learn',learn);
  ok('پس از ۶ ساعت نسخه‌ی پشتیبان قبلی ساخته می‌شود',!!io.m[MC.PREV]&&JSON.parse(io.m[MC.PREV]).parts.brain&&!JSON.parse(io.m[MC.PREV]).parts.learn);
  io.m[MC.KEY]='{خراب';
  const b=MC.create(io,{now:()=>t});
  ok('پاکت خراب ⇒ بازگشت از نسخه‌ی قبلی',b.get('brain')&&b.status().restoredFrom==='prev');
  ok('متن خراب برای بازیابی دستی نگه داشته شد',io.m[MC.BAD]==='{خراب');
}
{ const io=mkio();const a=MC.create(io);a.set('brain',brain);a.set('learn',learn);a.set('ident',{v:1,n:{hw:3}});
  const txt=a.exportText();const j=JSON.parse(txt);
  ok('خروجی: برچسب برنامه، نسخه و بخش‌ها',j.app==='didehban'&&j.kind==='memory'&&j.v===1&&Object.keys(j.parts).length===3);
  const io2=mkio();const b=MC.create(io2);const r=b.importText(txt,'replace');
  ok('وارد کردن روی دستگاه خالی (بعد از نصب دوباره)',r.ok&&r.parts.length===3&&b.get('ident').n.hw===3);
  const c=MC.create(mkio());c.set('brain',{v:1,seed:5});const r2=c.importText(txt,'fill');
  ok('حالت «فقط خالی‌ها»: بخش موجود دست‌نخورده می‌ماند',r2.ok&&c.get('brain').seed===5&&c.has('learn'));
  const d=MC.create(mkio());d.set('brain',{v:1,seed:5});d.importText(txt,'replace');
  ok('حالت «جایگزینی»: بخش موجود عوض می‌شود',d.get('brain').seed===1337);
  const bads=[['','فایل خالی'],['not json','JSON'],['{"app":"other","kind":"memory","v":1,"parts":{}}','حافظه‌ی دیده‌بان نیست'],
    [JSON.stringify({app:'didehban',kind:'memory',v:9,parts:{}}),'نسخه'],[JSON.stringify({app:'didehban',kind:'memory',v:1,parts:5}),'ساختار'],
    [JSON.stringify({app:'didehban',kind:'memory',v:1,parts:{a:5,b:[1]}}),'بخشی'],['x'.repeat(3*1024*1024+1),'بزرگ‌تر']];
  for(const[t,w]of bads){const e=MC.create(mkio());const x=e.importText(t,'replace');ok('رد می‌شود: '+w,!x.ok&&new RegExp(w).test(x.why),x.why)}
  const e2=MC.create(mkio());e2.set('brain',brain);e2.importText('not json','replace');
  ok('ورود ناموفق چیزی را خراب نمی‌کند',e2.get('brain').S.nLab===12);
}
(async()=>{
  let stored=null;const mirror={write:async t=>{stored=t},read:async()=>stored};
  const a=MC.create(mkio(),{mirror});a.set('brain',brain);a.set('learn',learn);
  ok('آینه نوشته می‌شود',await a.mirrorNow()&&/"didehban"/.test(stored));
  const b=MC.create(mkio(),{mirror});const r=await b.restoreFromMirror();
  ok('حافظه‌ی مرورگر پاک شد ⇒ از آینه برمی‌گردد',r.ok&&b.get('learn').sess===3&&b.status().restoredFrom==='mirror');
  const c=MC.create(mkio(),{mirror});c.set('brain',{v:1,seed:2});const r2=await c.restoreFromMirror();
  ok('اگر حافظه خالی نیست، آینه رویش نمی‌نویسد',!r2.ok&&c.get('brain').seed===2);
  const d=MC.create(mkio(),{mirror:{write:async()=>{throw new Error('disk')},read:async()=>{throw new Error('disk')}}});
  ok('خطای آینه بی‌صدا نادیده گرفته می‌شود',(await d.mirrorNow())===false&&(await d.restoreFromMirror()).ok===false);
  const e=MC.create(mkio());ok('بدون آینه: ایمن',(await e.mirrorNow())===false);
  const inf=a.info();ok('اطلاعات: اندازه، زمان و بخش‌ها',inf.sizeKB>0&&inf.savedAt>0&&inf.parts.brain&&inf.parts.learn);
  console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های حافظه گذشتند');process.exit(bad?1:0);
})();
