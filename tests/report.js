const R=require('../report-core.js');let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
const S=[];for(let t=0;t<900;t++)S.push({t,thr:t>300&&t<420?.7:t>600&&t<640?.3:.02,lv:t>300&&t<420?2:t>600&&t<640?1:0,a:.1,c:t>300&&t<420?.6:0,v:t>310&&t<410?.5:0,n:t>320&&t<400?1:0,tau:t>320&&t<400?5-(t-320)/20:null});
const d={meta:{generated:'2026-12-09T10:20:30.000Z',version:'test'},samples:S,
 events:[{t:320,type:'approach',text:'نزدیک‌شونده ۱'},{t:350,type:'jump',text:'پرش'},{t:10,type:'info',text:'<script>alert(1)</script> & "x"'}],
 tracks:[{state:'approaching',dist:2.1,speed:1.1,tau:3,posture:'ایستاده',elev:'هم‌سطح'}],vib:{cls:'walk',f:1.8,speed:1.27,approach:'closer',jump:true,sigma:.012},
 anomaly:{together:true,running:true,events:[{kind:'mag',time:'۱۰:۱۰',text:'۲۰ µT'}]},
 brain:{summary:{ready:true,labeled:500,pos:60,neg:440,balAcc:.88,normalSamples:300,sessions:3,feedbackOk:2,feedbackBad:1,hours:Array.from({length:24},(_,h)=>({h,obsSec:h<12?1000:200,activeSec:h===9?300:20}))},last:{boost:.2,p:.8,novelty:.3},explain:[{name:'روند لرزش'}]},
 learner:{count:12,machines:[4.6],sessions:3},diag:{overall:'warn',text:'قابل استفاده، با هشدار',score:80,checks:[{name:'قطب‌نما',status:'warn',detail:'نوسان',advice:'بچرخان'}]},
 device:{ua:'UA <b>x</b>',screen:'360x800',tz:'Asia/Tehran'},config:{both:true}};
const r=R.build(d);
ok('نام فایل با تاریخ',/^didehban-report-20261209\d{4}\.html$/.test(r.filename),r.filename);
ok('خلاصه: بیشینه سطح ۲ و یک رویداد نزدیک‌شونده',r.summary.peakLevel===2&&r.summary.approachEvents===1&&r.summary.jumpEvents===1);
ok('زمان در سطوح درست جمع می‌شود',r.summary.secPerLevel[2]===119&&r.summary.secPerLevel[1]===39,JSON.stringify(r.summary.secPerLevel));
ok('همه‌ی بخش‌ها در گزارش هست',['id="sum"','id="chart"','id="ev"','id="tr"','id="vib"','id="an"','id="brain"','id="lr"','id="diag"','id="dev"','id="lim"'].every(k=>r.html.includes(k)));
ok('نمودار SVG ساخته شد',/<svg[^>]+viewBox/.test(r.html)&&r.html.includes('<path'));
ok('متن مخرب escape شد (بدون <script> تزریقی و بدون <b>)',!r.html.includes('<script>alert')&&!r.html.includes('<b>x</b>')&&r.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
const m=r.html.match(/<script type="application\/json" id="raw">([\s\S]*?)<\/script>/);let back=null;try{back=JSON.parse(m[1])}catch{}
ok('داده‌ی خام JSON داخل فایل سالم و قابل‌بازیابی است',back&&back.samples.length===900&&back.events[2].text.includes('<script>'));
ok('فایل مستقل است (بدون آدرس بیرونی)',!/(src|href)="https?:/.test(r.html)&&!/@import|url\(http/.test(r.html));
ok('اندازه‌ی فایل معقول (<۳۰۰ کیلوبایت برای ۱۵ دقیقه)',r.html.length<300*1024,(r.html.length/1024).toFixed(0)+'KB');
ok('حکم «امن» هرگز بدون هشدار محدودیت نیست',R.build({samples:[{t:0,thr:0,lv:0},{t:1,thr:0,lv:0}]}).html.includes('به معنی امن بودن محیط نیست'));
const e=R.build({});ok('ورودی خالی خطا نمی‌دهد',e.html.includes('گزارش کامل رادار'));
const big=[];for(let t=0;t<20000;t++)big.push({t,thr:Math.random()*.2,lv:0});ok('نشست طولانی (۵٫۵ ساعت) نمودار را کم‌نمونه می‌کند و حجم کنترل‌شده است',R.build({samples:big}).html.length<2.5e6,(R.build({samples:big}).html.length/1024).toFixed(0)+'KB');
console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های گزارش گذشتند');process.exit(bad?1:0);
