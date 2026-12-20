const D=require('../diag-core.js');let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
const env={storage:{ok:true,usedKB:30},sw:true,secure:true,native:true,vibrate:true,wake:true};
const raw={running:true,env,mic:{on:true,tps:8},cam:{on:true,fps:14,mean:60,shake:.02,procMs:9},motion:{on:true,hz:60,sigma:.01},ori:{hz:30,abs:true,jit:2},mag:{running:true,raw:true,B:48},ap:{trackerOn:true},brain:{loaded:false},
 bg:{plugin:true,active:true,notif:true,battery:true,hiddenSec:60,hiddenMot:3000},mem:{ok:true,sizeKB:12,sessions:3,mirror:true},ident:{on:true,fb:4}};
let r=D.evaluate(raw);const c=id=>r.checks.find(x=>x.id===id);
ok('پس‌زمینه سالم',c('bg').status==='ok');ok('حافظه سالم',c('mem').status==='ok');ok('ident فعال',c('ident').status==='ok');
r=D.evaluate({...raw,bg:{...raw.bg,active:false,err:'perm'}});ok('سرویس شروع نشده ⇒ fail',c('bg').status==='fail'&&/perm/.test(c('bg').detail));
r=D.evaluate({...raw,bg:{...raw.bg,battery:false}});ok('بهینه‌سازی باتری ⇒ warn',c('bg').status==='warn'&&/بدون محدودیت/.test(c('bg').advice));
r=D.evaluate({...raw,bg:{...raw.bg,hiddenMot:10}});ok('داده‌ی شتاب‌سنج در پس‌زمینه نرسید ⇒ warn',c('bg').status==='warn');
r=D.evaluate({...raw,env:{...env,native:false}});ok('مرورگری ⇒ توضیح می‌دهد پس‌زمینه ممکن نیست',/مرورگر/.test(c('bg').detail));
r=D.evaluate({...raw,mem:{ok:false}});ok('حافظه کار نمی‌کند ⇒ fail',c('mem').status==='fail');
r=D.evaluate({...raw,mem:{ok:true,mirror:false}});ok('بدون پشتیبان فایلی در نسخه‌ی نصبی ⇒ warn',c('mem').status==='warn');
r=D.evaluate({running:true,env});ok('بدون bg/mem ⇒ چک‌ها اضافه نمی‌شوند (سازگار با قبل)',!c('bg')&&!c('mem'));
const t=D.formatReport({raw:{...raw,mic:{on:false}},extra:{app:'v15',device:{ua:'X'},live:{سطح:'۱'},memory:{n:3},ident:{top:'hw'},errors:[{t:'t1',m:'boom',s:'a.js:1'}],log:[{t:5,k:'alert',m:'هشدار'}]}});
ok('گزارش متنی: همه‌ی بخش‌ها',['خلاصه','مشکل‌ها و راه‌حل','همه‌ی بررسی‌ها','دستگاه و محیط','وضعیت زنده','حافظه‌ی یادگیری','تشخیص نوع','boom','هشدار','داده‌ی خام'].every(k=>t.includes(k)));
ok('گزارش شامل راه‌حل میکروفون',/میکروفون/.test(t)&&/راه‌حل/.test(t));
ok('JSON خام قابل‌خواندن',JSON.parse(t.split('\n').pop()).mic.on===false);
ok('ورودی خالی/ناجور خطا نمی‌دهد',typeof D.formatReport()==='string'&&typeof D.formatReport({extra:{errors:null,log:5}})==='string');
process.exit(bad?1:0);
