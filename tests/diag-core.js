const D=require('../diag-core.js');let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
const good={running:true,env:{storage:{ok:true,usedKB:30},sw:true,secure:true,native:true,vibrate:true,wake:true,battery:{level:.8,charging:false}},
  mic:{on:true,tps:8,sampleRate:48000},cam:{on:true,fps:14,mean:60,shake:.02,procMs:9},motion:{on:true,hz:60,sigma:.015},ori:{hz:30,abs:true,jit:2},
  mag:{running:true,raw:true,B:48},ap:{trackerOn:true,learnerCount:5},brain:{loaded:true,ready:true,balAcc:.9,labeled:900},cal:{q:'خوب'}};
let r=D.evaluate(good);ok('همه‌چیز سالم ⇒ overall=ok و امتیاز ۱۰۰',r.overall==='ok'&&r.score===100&&r.advice.length===0,r.text+' '+r.score);
const mod=(f)=>{const m=JSON.parse(JSON.stringify(good));f(m);return D.evaluate(m)};
r=mod(m=>m.motion.hz=15);ok('شتاب‌سنج <۲۰ هرتز ⇒ fail با راه‌حل',r.overall==='fail'&&r.checks[0].id==='motion'&&/۲۰ هرتز/.test(r.checks[0].advice));
r=mod(m=>m.motion.hz=30);ok('شتاب‌سنج ۳۰ هرتز ⇒ warn',r.checks.find(c=>c.id==='motion').status==='warn');
r=mod(m=>m.cam.fps=3);ok('دوربین ۳ فریم ⇒ fail',r.checks.find(c=>c.id==='cam').status==='fail');
r=mod(m=>m.cam.mean=2);ok('دوربین سیاه ⇒ warn',r.checks.find(c=>c.id==='cam').status==='warn'&&/سیاه/.test(r.checks.find(c=>c.id==='cam').advice));
r=mod(m=>m.mic.on=false);ok('میکروفون خاموش ⇒ fail',r.checks.find(c=>c.id==='mic').status==='fail');
r=mod(m=>m.ori.hz=0);ok('بدون قطب‌نما ⇒ فقط warn، نه fail (رادار قدیمی سالم است)',r.checks.find(c=>c.id==='ori').status==='warn'&&r.overall==='warn');
r=mod(m=>m.env.storage.ok=false);ok('حافظه قابل نوشتن نیست ⇒ fail',r.checks.find(c=>c.id==='storage').status==='fail');
r=mod(m=>{m.mag.raw=false});ok('مغناطیس‌سنج خام نیست ⇒ warn با راهنمای flags',r.checks.find(c=>c.id==='mag').status==='warn'&&/flags/.test(r.checks.find(c=>c.id==='mag').advice));
r=mod(m=>{m.brain.ready=false;m.brain.labeled=50});ok('مغز در حال یادگیری ⇒ info',r.checks.find(c=>c.id==='brain').status==='info');
r=mod(m=>{m.brain.drift=true});ok('رانش ⇒ warn',r.checks.find(c=>c.id==='brain').status==='warn');
r=mod(m=>m.env.battery={level:.1,charging:false});ok('باتری ۱۰٪ بدون شارژ ⇒ warn',r.checks.find(c=>c.id==='battery').status==='warn');
r=D.evaluate({running:false,env:good.env});ok('پایش خاموش ⇒ حسگرها na و امتیازدهی فقط روی بخش‌های قابل‌سنجش',r.checks.filter(c=>c.status==='na').length>=4&&r.overall==='ok',r.counts.na+' na');
r=mod(m=>{m.motion.hz=15;m.cam.fps=3;m.ori.hz=0});ok('چند مشکل: fail‌ها اول می‌آیند',r.checks[0].status==='fail'&&r.checks[1].status==='fail'&&r.advice.length>=3);
r=D.evaluate(null);ok('ورودی خالی خطا نمی‌دهد',Array.isArray(r.checks));
console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های عیب‌یابی گذشتند');process.exit(bad?1:0);
