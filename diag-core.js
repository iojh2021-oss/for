/* عیب‌یابی کل برنامه: از معیارهای اندازه‌گیری‌شده، وضعیت هر بخش و راه‌حل فارسی می‌سازد. بدون وابستگی به مرورگر؛ قابل تست در Node.
   آستانه‌ها تجربی‌اند و برای عیب‌یابی عمومی گذاشته شده‌اند، نه ضمانت درستی تشخیص. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.DiagCore=factory();})(typeof self!=='undefined'?self:this,function(){
'use strict';
const ORDER={fail:0,warn:1,info:2,ok:3,na:4};
function evaluate(m){
  m=m||{};const C=[],add=(id,area,name,status,detail,advice)=>C.push({id,area,name,status,detail:detail||'',advice:advice||''});
  const env=m.env||{},run=!!m.running;
  /* ---------- محیط ---------- */
  add('storage','محیط','حافظه‌ی دائمی',env.storage&&env.storage.ok?'ok':'fail',
    env.storage&&env.storage.ok?'قابل نوشتن'+(env.storage.usedKB!=null?' · ≈'+Math.round(env.storage.usedKB)+' کیلوبایت استفاده شده':''):'قابل نوشتن نیست',
    env.storage&&env.storage.ok?'':'یادگیری، گزارش رویدادها و تنظیمات ذخیره نمی‌شوند. حالت خصوصی مرورگر را خاموش کن یا فضای گوشی را آزاد کن.');
  add('sw','محیط','حالت آفلاین (Service Worker)',env.sw?'ok':(env.secure===false?'warn':'info'),env.sw?'فعال':'ثبت نشده',
    env.sw?'':'برای کار بدون اینترنت، برنامه را از آدرس امن (https) یا نسخه‌ی نصب‌شده باز کن.');
  add('native','محیط','نسخه‌ی نصب‌شده (اندروید)',env.native?'ok':'info',env.native?'حسگرهای بومی در دسترس‌اند':'اجرای مرورگری','');
  add('vibrate','محیط','لرزاندن گوشی',env.vibrate?'ok':'warn',env.vibrate?'پشتیبانی می‌شود':'پشتیبانی نمی‌شود',env.vibrate?'':'لرزش هشدار و لرزش‌شمار کار نمی‌کند؛ هشدار فقط با صدا و صفحه است.');
  add('wake','محیط','روشن‌ماندن صفحه',env.wake?'ok':'warn',env.wake?'پشتیبانی می‌شود':'پشتیبانی نمی‌شود',env.wake?'':'گوشی را به شارژر بزن و خاموش‌شدن خودکار صفحه را در تنظیمات گوشی طولانی کن، وگرنه پایش می‌ایستد.');
  if(env.battery){const b=env.battery,low=b.level<.15&&!b.charging;
    add('battery','محیط','باتری',low?'warn':'ok',Math.round(b.level*100)+'٪'+(b.charging?' (در حال شارژ)':''),low?'باتری کم است؛ پایش طولانی را به شارژر وصل کن.':'');}
  /* ---------- حسگرها (فقط وقتی پایش روشن است معنی دارد) ---------- */
  const need='پایش را شروع کن و ۱۰ ثانیه صبر کن، بعد دوباره اجرا کن.';
  const mic=m.mic||{};
  if(!run)add('mic','حسگر','میکروفون','na','پایش خاموش است',need);
  else if(!mic.on)add('mic','حسگر','میکروفون','fail','فعال نیست','اجازه‌ی میکروفون را در تنظیمات برنامه بده. بدون آن، تشخیص صدا و هم‌زمانی صدا و لرزش کار نمی‌کند.');
  else add('mic','حسگر','میکروفون',mic.tps!=null&&mic.tps<4?'warn':'ok',(mic.tps!=null?'نرخ پردازش '+mic.tps.toFixed(1)+' بار در ثانیه':'فعال')+(mic.sampleRate?' · '+Math.round(mic.sampleRate)+' هرتز':''),mic.tps!=null&&mic.tps<4?'پردازش صدا کند است؛ برنامه‌های پس‌زمینه را ببند یا حالت کم‌مصرف را خاموش کن.':'');
  const cam=m.cam||{};
  if(!run)add('cam','حسگر','دوربین','na','پایش خاموش است',need);
  else if(!cam.on)add('cam','حسگر','دوربین','fail','فعال نیست','اجازه‌ی دوربین را بده و مطمئن شو برنامه‌ی دیگری از دوربین پشت استفاده نمی‌کند.');
  else{
    let st='ok',adv='',d=[];
    if(cam.fps!=null){d.push('نرخ تصویر '+cam.fps.toFixed(1)+' فریم بر ثانیه');if(cam.fps<5){st='fail';adv='پردازش تصویر خیلی کند است؛ حالت کم‌مصرف را خاموش کن و برنامه‌های دیگر را ببند.'}else if(cam.fps<8){st='warn';adv='نرخ تصویر پایین است و ردیابی دیرتر پاسخ می‌دهد.'}}
    if(cam.mean!=null){d.push('روشنایی میانگین '+Math.round(cam.mean)+' از ۲۵۵');
      if(cam.mean>200&&st==='ok'){st='warn';adv='تصویر بیش‌ازحد روشن است؛ دوربین را از نور مستقیم دور کن.'}
      else if(cam.mean<6&&st==='ok'){st='warn';adv='تصویر تقریباً سیاه است؛ لنز پوشیده یا اتاق خیلی تاریک است و تشخیص حرکت ضعیف می‌شود.'}}
    if(cam.shake!=null&&cam.shake>.4&&st==='ok'){st='warn';adv='تصویر مدام می‌لرزد؛ گوشی را روی سطح ثابت بگذار.';d.push('لرزش تصویر '+Math.round(cam.shake*100)+'٪ فریم‌ها')}
    if(cam.procMs!=null){d.push('پردازش هر فریم '+cam.procMs.toFixed(0)+' میلی‌ثانیه');if(cam.procMs>90&&st==='ok'){st='warn';adv='پردازش هر فریم سنگین است؛ ممکن است گوشی گرم شود.'}}
    add('cam','حسگر','دوربین',st,d.join(' · '),adv);
  }
  const mo=m.motion||{};
  if(!run)add('motion','حسگر','شتاب‌سنج (لرزش زمین)','na','پایش خاموش است',need);
  else if(!mo.on||!(mo.hz>0))add('motion','حسگر','شتاب‌سنج (لرزش زمین)','fail','داده‌ای نمی‌رسد','دسترسی حسگر حرکت را بده (در iOS: Motion & Orientation). بدون آن تحلیل قدم و پرش کار نمی‌کند.');
  else{
    let st='ok',adv='',d=['نرخ '+mo.hz.toFixed(0)+' هرتز'];
    if(mo.hz<20){st='fail';adv='نرخ نمونه‌برداری کمتر از ۲۰ هرتز است؛ تحلیل قدم قابل‌اتکا نیست. حالت صرفه‌جویی باتری را خاموش کن.'}
    else if(mo.hz<40){st='warn';adv='نرخ نمونه‌برداری پایین است؛ قدم‌های تند ممکن است از دست بروند.'}
    if(mo.sigma!=null){d.push('نوفه‌ی پایه '+mo.sigma.toFixed(3)+' m/s²');if(mo.sigma>.08&&st==='ok'){st='warn';adv='نوفه‌ی لرزش بالاست؛ گوشی روی سطح سفت و ثابت (نه روی پارچه یا میز لرزان) بگذار.'}}
    add('motion','حسگر','شتاب‌سنج (لرزش زمین)',st,d.join(' · '),adv);
  }
  const ori=m.ori||{};
  if(!run)add('ori','حسگر','قطب‌نما و شیب','na','پایش خاموش است',need);
  else if(!(ori.hz>0))add('ori','حسگر','قطب‌نما و شیب','warn','رویدادی نمی‌رسد','قطب‌نما و تخمین کف/سقف کار نمی‌کند؛ رادار مثل قبل رو به بالا می‌ماند و بقیه‌ی بخش‌ها سالم‌اند.');
  else{
    let st='ok',adv='',d=['نرخ '+ori.hz.toFixed(0)+' هرتز'];
    if(!ori.abs){st='warn';adv='قطب‌نمای مطلق در دسترس نیست؛ جهت‌ها نسبی هستند.';d.push('بدون قطب‌نمای مطلق')}
    if(ori.jit!=null&&ori.jit>10){st='warn';adv='قطب‌نما ناپایدار است؛ از فلز و آهن‌ربا دور شو و گوشی را به شکل ۸ بچرخان.';d.push('نوسان '+ori.jit.toFixed(0)+'°')}
    add('ori','حسگر','قطب‌نما و شیب',st,d.join(' · '),adv);
  }
  const mag=m.mag||{};
  add('mag','حسگر','مغناطیس‌سنج (ثبت ناهنجاری)',mag.running&&mag.raw?'ok':(mag.running?'warn':'info'),
    mag.running?(mag.raw?'خام فعال'+(mag.B!=null?' · '+mag.B.toFixed(0)+' µT':''):'خام فعال نیست؛ فقط انحراف قطب‌نما ثبت می‌شود'):'ثبت ناهنجاری روشن نیست',
    mag.running&&!mag.raw?'در Chrome گزینه‌ی chrome://flags/#enable-generic-sensor-extra-classes را روشن کن، یا از نسخه‌ی نصب‌شده‌ی اندروید استفاده کن.':(mag.running?'':'گزینه‌ی «ثبت هم‌زمان» زیر رادار را روشن کن تا با پایش اجرا شود.'));
  /* ---------- هوش ---------- */
  const ap=m.ap||{};
  add('tracker','هوش','ردیاب نزدیک‌شونده‌ها',ap.trackerOn?'ok':(run?'fail':'na'),ap.trackerOn?'فعال · '+(ap.learnerCount||0)+' رد‌پای ثبت‌شده در حافظه':(run?'ماژول بارگذاری نشده':'پایش خاموش است'),ap.trackerOn||!run?'':'فایل‌های track-core.js و vib-core.js بارگذاری نشده‌اند؛ برنامه را دوباره نصب یا کش را پاک کن.');
  const br=m.brain||{};
  if(br.loaded===false)add('brain','هوش','مغز یادگیرنده','info','غیرفعال است','گزینه‌ی «یادگیری هوشمند» را زیر رادار روشن کن.');
  else if(br.drift)add('brain','هوش','مغز یادگیرنده','warn','رانش در رفتار حسگرها دیده شد؛ تقویت موقتاً خاموش است','محیط یا جای گوشی عوض شده؛ چند دقیقه صبر کن یا کالیبراسیون دوباره بزن.');
  else if(br.ready)add('brain','هوش','مغز یادگیرنده','ok','قابل‌اتکا · دقت متوازن '+Math.round((br.balAcc||0)*100)+'٪ · '+br.labeled+' نمونه');
  else add('brain','هوش','مغز یادگیرنده','info','در حال یادگیری ('+(br.labeled||0)+' از ۲۰۰ نمونه) · هنوز روی هشدار اثر ندارد','پایش را چند ده دقیقه روشن بگذار تا مغز آماده شود.');
  if(m.cal){const q=m.cal.q;add('cal','هوش','کالیبراسیون',q==='ضعیف'?'warn':(q?'ok':(run?'info':'na')),q?'کیفیت '+q:(run?'در حال انجام':'—'),q==='ضعیف'?'گوشی هنگام کالیبراسیون تکان خورد؛ دکمه‌ی «کالیبراسیون دوباره» را در جای ساکن بزن.':'');}
  /* ---------- پس‌زمینه و حافظه (فقط وقتی داده‌اش داده شده) ---------- */
  if(m.bg){const b=m.bg;
    if(!env.native)add('bg','پس‌زمینه','کار در پس‌زمینه','info','اجرای مرورگری: با رفتن به برنامه‌ی دیگر یا خاموش‌شدن صفحه، مرورگر پایش را می‌خواباند','برای کار بدون توقف، نسخه‌ی نصب‌شده‌ی اندروید (APK) را استفاده کن.');
    else if(!b.plugin)add('bg','پس‌زمینه','سرویس پس‌زمینه','fail','افزونه‌ی بومی پس‌زمینه در این نسخه نیست','APK را با آخرین نسخه‌ی کد دوباره بساز و نصب کن.');
    else if(run&&!b.active)add('bg','پس‌زمینه','سرویس پس‌زمینه','fail','پایش روشن است ولی سرویس پیش‌زمینه شروع نشده'+(b.err?' ('+b.err+')':''),'اجازه‌ی اعلان و میکروفون را بده؛ در تنظیمات باتری، برنامه را «بدون محدودیت» کن.');
    else if(run){let st='ok',adv='',d=['سرویس فعال'];
      if(b.notif===false){st='warn';adv='اجازه‌ی اعلان داده نشده؛ بدون آن اندروید ممکن است سرویس را زودتر ببندد و دکمه‌ی توقف در اعلان دیده نمی‌شود.'}
      if(b.battery===false){if(st==='ok'){st='warn';adv='برنامه از بهینه‌سازی باتری مستثنا نیست؛ بعضی گوشی‌ها (سامسونگ، شیائومی) پس از چند دقیقه پایش را می‌بندند. تنظیمات ← باتری ← بدون محدودیت.'}d.push('بهینه‌سازی باتری فعال')}
      if(b.hiddenSec>0){d.push('مدت در پس‌زمینه '+Math.round(b.hiddenSec)+' ثانیه');
        if(b.hiddenMot!=null&&b.hiddenSec>20&&b.hiddenMot/b.hiddenSec<5){st='warn';adv=(adv?adv+' ':'')+'در پس‌زمینه تقریباً داده‌ی شتاب‌سنج نرسید؛ شاید گوشی سرویس را محدود کرده.'}}
      if(b.camStale){d.push('دوربین در پس‌زمینه متوقف شد');if(st==='ok')st='info'}
      add('bg','پس‌زمینه','سرویس پس‌زمینه',st,d.join(' · '),adv)}
    else add('bg','پس‌زمینه','سرویس پس‌زمینه','na','پایش خاموش است',need);
  }
  if(m.mem){const q=m.mem;
    add('mem','هوش','حافظه‌ی یادگیری (یک‌جا)',q.ok===false?'fail':(q.mirror===false&&env.native?'warn':'ok'),
      q.ok===false?'ذخیره نمی‌شود':'ذخیره شد'+(q.sizeKB!=null?' · ≈'+Math.round(q.sizeKB)+' کیلوبایت':'')+(q.sessions!=null?' · '+q.sessions+' نشست':'')+(q.mirror?' · نسخه‌ی پشتیبان فایلی دارد':''),
      q.ok===false?'حافظه‌ی دائمی کار نمی‌کند؛ یادگیری از صفر شروع می‌شود. «ذخیره‌ی فایل یادگیری» را بزن و فایل را نگه دار.':(q.mirror===false&&env.native?'نسخه‌ی پشتیبان فایلی ساخته نشد؛ با پاک‌شدن داده‌ی برنامه یادگیری از بین می‌رود. «ذخیره‌ی فایل یادگیری» را گاهی بزن.':''));
  }
  if(m.ident)add('ident','هوش','تشخیص نوع نزدیک‌شونده',m.ident.on?'ok':(run?'info':'na'),m.ident.on?('فعال · '+(m.ident.fb||0)+' بازخورد آموخته'):(run?'ماژول بارگذاری نشده':'پایش خاموش است'),'');
  C.sort((a,b)=>ORDER[a.status]-ORDER[b.status]);
  const n={fail:0,warn:0,ok:0,info:0,na:0};C.forEach(c=>n[c.status]++);
  const scored=C.filter(c=>c.status==='ok'||c.status==='warn'||c.status==='fail');
  const score=scored.length?Math.round(100*scored.reduce((a,c)=>a+(c.status==='ok'?1:c.status==='warn'?.5:0),0)/scored.length):100;
  const overall=n.fail?'fail':n.warn?'warn':'ok';
  const text={fail:'مشکل جدی دارد',warn:'قابل استفاده، با هشدار',ok:'سالم'}[overall];
  return{checks:C,counts:n,score,overall,text,advice:C.filter(c=>c.advice&&(c.status==='fail'||c.status==='warn')).map(c=>({area:c.area,name:c.name,status:c.status,text:c.advice}))};
}
/* گزارش متنیِ کامل و قابل کپی. ورودی: {result, raw, extra:{errors,log,memory,ident,app,device}} */
function formatReport(d){
  d=d||{};const r=d.result||evaluate(d.raw||{}),ex=d.extra||{},L=[];
  const ST={fail:'مشکل',warn:'هشدار',ok:'سالم',info:'اطلاع',na:'—'};
  const H=t=>{L.push('');L.push('═══ '+t+' ═══')};
  L.push('گزارش عیب‌یابی دیده‌بان');
  L.push('زمان: '+(ex.time||new Date().toISOString())+(ex.app?' · نسخه '+ex.app:''));
  H('خلاصه');L.push('وضعیت کلی: '+r.text+' · امتیاز '+r.score+' از ۱۰۰');
  L.push('مشکل: '+r.counts.fail+' · هشدار: '+r.counts.warn+' · سالم: '+r.counts.ok+' · اطلاع: '+r.counts.info+' · سنجیده‌نشده: '+r.counts.na);
  H('مشکل‌ها و راه‌حل');
  if(!r.advice.length)L.push('مشکلی پیدا نشد.');
  r.advice.forEach((a,i)=>{L.push((i+1)+'. ['+ST[a.status]+'] '+a.name+' ('+a.area+')');L.push('   راه‌حل: '+a.text)});
  H('همه‌ی بررسی‌ها');
  r.checks.forEach(c=>L.push('['+ST[c.status]+'] '+c.area+' / '+c.name+(c.detail?' — '+c.detail:'')));
  const dev=ex.device||{};if(Object.keys(dev).length){H('دستگاه و محیط');for(const k of Object.keys(dev))L.push(k+': '+dev[k])}
  const live=ex.live||{};if(Object.keys(live).length){H('وضعیت زنده');for(const k of Object.keys(live))L.push(k+': '+live[k])}
  const mem=ex.memory;if(mem){H('حافظه‌ی یادگیری');for(const k of Object.keys(mem))L.push(k+': '+(typeof mem[k]==='object'?JSON.stringify(mem[k]):mem[k]))}
  const id=ex.ident;if(id){H('تشخیص نوع');for(const k of Object.keys(id))L.push(k+': '+(typeof id[k]==='object'?JSON.stringify(id[k]):id[k]))}
  const er=Array.isArray(ex.errors)?ex.errors:[];H('خطاهای ثبت‌شده‌ی برنامه ('+er.length+')');
  if(!er.length)L.push('هیچ خطایی ثبت نشده.');er.slice(-30).forEach(e=>L.push((e.t||'')+' '+(e.m||'')+(e.s?' @'+e.s:'')));
  const lg=Array.isArray(ex.log)?ex.log:[];H('رویدادهای اخیر ('+lg.length+')');lg.slice(-40).forEach(e=>L.push(typeof e==='string'?e:((e.t!=null?e.t+'s ':'')+(e.k?'['+e.k+'] ':'')+(e.m||''))));
  H('داده‌ی خام (برای توسعه‌دهنده)');
  try{L.push(JSON.stringify(d.raw||{}))}catch{L.push('(ناممکن)')}
  return L.join('\n');
}
return{evaluate,formatReport};
});
