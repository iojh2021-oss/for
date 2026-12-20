/* آزمون تشخیص احتمالی نوع نزدیک‌شونده. سناریوها «دست‌ساز» و با بازه‌های پیوسته‌ی فیزیکی ساخته شده‌اند، نه داده‌ی میدانی.
   اجرا: node tests/ident.js */
const IC=require('../ident-core.js');
let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const R=rng(2024),U=(a,b)=>a+(b-a)*R(),pick=(...o)=>{let r=R(),s=0;for(const[p,v]of o){s+=p;if(r<s)return v}return o[o.length-1][1]};
const POST={tall:'ایستاده/بلند',mid:'متوسط',wide:'کم‌ارتفاع/عریض',small:'کوچک'},EL={floor:'پایین (کف)',level:'هم‌سطح',above:'بالا (سقف/بالای دیوار)'};
const cam=(sz,post,sp,el,cons,hit)=>({sizeFrac:sz,posture:POST[post],speed:sp,elev:EL[el],cons,hitRate:hit});
const A={
 hw:()=>({cam:cam(U(.15,.5),pick([.65,'tall'],[.3,'mid'],[.05,'wide']),U(.6,1.6),pick([.7,'level'],[.3,'floor']),U(.75,1),U(.8,1)),
   vib:pick([.9,{cls:'walk',f:U(1.4,2.2),z:U(12,35)}],[.1,{cls:'none',f:0,z:0}]),mag:{recent:R()<.08,peak:8},audio:{tone:false,sudden:R()<.2,rumble:R()<.1}}),
 hr:()=>({cam:cam(U(.2,.5),pick([.7,'tall'],[.3,'mid']),U(2,4),'level',U(.7,1),U(.8,1)),vib:{cls:'run',f:U(2.7,3.6),z:U(25,80)},mag:{recent:R()<.08,peak:8},audio:{tone:false,sudden:R()<.3,rumble:false}}),
 q4:()=>({cam:cam(U(.08,.3),pick([.55,'wide'],[.4,'mid'],[.05,'tall']),U(.8,3),pick([.85,'floor'],[.15,'level']),U(.6,1),U(.7,1)),
   vib:pick([.55,{cls:pick([.5,'walk'],[.5,'run']),f:U(2.2,4),z:U(3,15)}],[.45,{cls:'none',f:0,z:0}]),mag:{recent:false},audio:{tone:false,sudden:R()<.15,rumble:false}}),
 sm:()=>({cam:cam(U(.03,.12),pick([.5,'small'],[.4,'wide'],[.1,'mid']),U(.3,1.5),'floor',U(.5,.95),U(.6,1)),vib:{cls:'none',f:0,z:0},mag:{recent:false},audio:{tone:false,sudden:false,rumble:false}}),
 fl:()=>({cam:cam(U(.01,.1),pick([.8,'small'],[.2,'mid']),U(.5,4),pick([.5,'level'],[.45,'above'],[.05,'floor']),U(.3,.65),U(.4,.75)),vib:{cls:'none',f:0,z:0},mag:{recent:false},audio:{tone:R()<.45,sudden:false,rumble:false}}),
 mc:()=>({cam:cam(U(.35,.8),pick([.6,'wide'],[.3,'mid'],[.1,'tall']),U(1.5,6),'level',U(.7,1),U(.8,1)),
   vib:pick([.6,{cls:'machine',f:U(3,8),z:U(15,60)}],[.4,{cls:'none',f:0,z:0}]),mag:{recent:R()<.75,peak:U(8,40)},audio:{tone:false,sudden:R()<.15,rumble:R()<.7}}),
 in:()=>({cam:cam(U(.08,.5),pick([.3,'tall'],[.35,'mid'],[.35,'wide']),U(.1,1),pick([.4,'level'],[.4,'above'],[.2,'floor']),U(.3,.85),U(.4,.9)),vib:{cls:'none',f:0,z:0},mag:{recent:false},audio:{tone:false,sudden:false,rumble:false}})
};
const NAMES={hw:'انسان راه‌رو',hr:'انسان دونده',q4:'جانور چهارپا',sm:'جانور کوچک',fl:'پرنده/حشره',mc:'وسیله/دستگاه',in:'جسم سبک (پرده/سایه)'};
const N=400,conf={};let tot=0,okc=0;const rows=[];
for(const id of Object.keys(A)){
  conf[id]={};let hit=0,hi=0,hiOk=0,lowN=0;
  for(let i=0;i<N;i++){const r=IC.classify(A[id]());const g=r.ok?r.top.id:'—';conf[id][g]=(conf[id][g]||0)+1;if(g===id)hit++;if(r.conf==='high'){hi++;if(g===id)hiOk++}if(r.conf==='low')lowN++}
  tot+=N;okc+=hit;rows.push([id,hit/N,hi?hiOk/hi:NaN,hi/N,lowN/N]);
}
console.log('\nدقت هر دسته روی سناریوهای دست‌ساز (N='+N+' برای هر دسته):');
for(const[id,a,ha,hf,lf]of rows)console.log('  '+NAMES[id].padEnd(22)+' دقت '+(a*100).toFixed(0)+'٪ | وقتی «اطمینان خوب» می‌گوید درست است '+(isNaN(ha)?'—':(ha*100).toFixed(0)+'٪')+' ('+(hf*100).toFixed(0)+'٪ موارد) | اطمینان کم '+(lf*100).toFixed(0)+'٪');
console.log('\nماتریس اشتباه (سطر=واقعی، ستون=پیش‌بینی):');
const ids=Object.keys(A);console.log('        '+ids.join('    '));
for(const a of ids)console.log('  '+a.padEnd(4)+ids.map(b=>String(conf[a][b]||0).padStart(5)).join(''));
ok('دقت کلی روی سناریوها ≥ ۷۵٪',okc/tot>=.75,(okc/tot*100).toFixed(1)+'٪');
ok('انسان راه‌رو و دونده، وسیله و پرنده/حشره هرکدام ≥ ۷۰٪',['hw','hr','mc','fl'].every(k=>rows.find(r=>r[0]===k)[1]>=.7));
const highAcc=rows.filter(r=>!isNaN(r[2])).every(r=>r[2]>=.8);
ok('وقتی مدل «اطمینان خوب» می‌گوید، حداقل ۸۰٪ درست است (واقعاً کالیبره)',highAcc,rows.map(r=>r[0]+':'+(isNaN(r[2])?'—':(r[2]*100).toFixed(0))).join(' '));

/* موارد مرزی و ایمنی */
const e=IC.classify({});ok('ورودی خالی: «نشانه‌ی کافی نیست»',!e.ok&&/کافی/.test(e.why));
const one=IC.classify({mag:{recent:true,peak:30}});ok('یک نشانه‌ی تنها کافی نیست',!one.ok);
const bg=IC.classify({vib:{cls:'walk',f:1.8,z:25},mag:{recent:false},audio:{quiet:1}});
ok('پس‌زمینه (بدون دوربین): با لرزش و مغناطیس و صدا هنوز تخمین می‌دهد',bg.ok&&bg.top.id==='hw'&&bg.modalities===3,bg.ok&&bg.top.id+' '+bg.top.p.toFixed(2)+' conf='+bg.conf);
ok('بدون دوربین، اطمینان بیش از «متوسط» نیست یا با ≥۴ ویژگی باشد',bg.conf!=='high'||bg.used>=4,bg.conf+' used='+bg.used);
const car=IC.classify(A.mc.call?{cam:cam(.6,'wide',4,'level',.9,.95),vib:{machine:true,cls:'machine',f:5,z:30},mag:{recent:true,peak:30},audio:{rumble:true}}:{});
ok('خودرو: وسیله، ماده‌ی فلزی/موتوری غالب، دلیل‌ها فارسی',car.top.id==='mc'&&car.material.mech>.7&&car.evidence.length>=2&&car.evidence.every(s=>/[\u0600-\u06FF]/.test(s)),car.top.p.toFixed(2)+' | '+car.evidence.join('؛ '));
const hum=IC.classify({cam:cam(.3,'tall',1.1,'level',.9,.95),vib:{cls:'walk',f:1.8,z:25},mag:{recent:false},audio:{}});
ok('انسان: ماده‌ی «بدن زنده» غالب و خلاصه‌ی فارسی',hum.top.id==='hw'&&hum.material.living>.8&&/انسان/.test(IC.summarize(hum))&&/بدن زنده/.test(IC.materialText(hum)),IC.summarize(hum));
const amb=IC.classify({cam:cam(.12,'mid',.8,'level',.7,.8),vib:{cls:'none',f:0,z:0}});
ok('مبهم: اطمینان بالا نمی‌دهد و احتمال‌ها را نشان می‌دهد',amb.ok&&amb.conf!=='high',IC.summarize(amb));
ok('جمع احتمال‌های هر هفت دسته ۱ است',Math.abs(IC.classify(A.hw()).probs.reduce((a,x)=>a+x.p,0)-1)<1e-9&&IC.classify(A.hw()).probs.length===7);
const full=IC.classify(A.hw());const sumAll=IC.CLASSES.length;ok('هفت دسته',sumAll===7);
for(const bad_ of [null,undefined,{cam:{sizeFrac:NaN,posture:null,speed:NaN,elev:null},vib:{cls:'x',f:NaN,z:-5}},{cam:{},vib:{},audio:{},mag:{}}]){
  let thr=false;try{IC.classify(bad_)}catch{thr=true}ok('ورودی ناجور خطا نمی‌دهد: '+String(JSON.stringify(bad_)).slice(0,40),!thr)}

/* یادگیری از بازخورد */
{
  const L=new IC.Learner(null);L.startSession();
  // محیط کاربر: «سگ بزرگ خانه» با قدم‌های ۲٫۵ هرتزی و لرزش ضعیف که مدل اولیه به‌اشتباه جانور کوچک یا انسان می‌گیرد
  const dog=()=>({cam:cam(U(.1,.2),'tall',U(1,2),'level',.85,.9),vib:{cls:'walk',f:U(2.4,2.9),z:U(8,14)},mag:{recent:false},audio:{quiet:1}});
  let before=0;const T=200;for(let i=0;i<T;i++){const r=IC.classify(dog(),L);if(r.top.id==='q4'||r.top.id==='sm')before++}
  const humanProbBefore=IC.classify(A.hw(),L).list.find(x=>x.id==='hw');
  for(let i=0;i<30;i++){const x=dog(),f=IC.discretize(x);L.observe(f,IC.choiceToClass('animal',f))}
  let after=0;for(let i=0;i<T;i++){const r=IC.classify(dog(),L);if(r.top.id==='q4'||r.top.id==='sm')after++}
  ok('بعد از ۳۰ بازخورد، «سگ خانه» بیشتر درست تشخیص داده می‌شود',after>before&&after/T>=.7,'قبل '+before+'/'+T+' → بعد '+after+'/'+T);
  let hOk=0;for(let i=0;i<T;i++)if(IC.classify(A.hw(),L).top.id==='hw')hOk++;
  let h0=0;for(let i=0;i<T;i++)if(IC.classify(A.hw()).top.id==='hw')h0++;
  ok('یادگیری، تشخیص انسان را خراب نمی‌کند (افت ≤ ۱۰ واحد درصد)',hOk>=h0-T*.1,'قبل '+h0+' → بعد '+hOk);
  const j=JSON.parse(JSON.stringify(L.toJSON()));const L2=new IC.Learner(j);
  const x=dog();ok('ذخیره و بازیابی JSON: همان پیش‌بینی',IC.classify(x,L).top.id===IC.classify(x,L2).top.id&&L2.total()===L.total());
  L2.startSession();ok('نشست بعد: شمارش‌ها کمی کمرنگ می‌شوند ولی از صفر شروع نمی‌شود',L2.total()<L.total()&&L2.total()>L.total()*.9,L.total().toFixed(1)+' → '+L2.total().toFixed(1));
  ok('بازخورد نامعتبر نادیده گرفته می‌شود',L.observe({},'zzz')===false&&IC.choiceToClass('zzz',{})===null);
  ok('نگاشت گزینه‌ها: انسان/دونده، جانور کوچک/بزرگ',IC.choiceToClass('human',{vibCls:'run'})==='hr'&&IC.choiceToClass('human',{})==='hw'&&IC.choiceToClass('animal',{size:'small'})==='sm'&&IC.choiceToClass('animal',{size:'mid'})==='q4'&&IC.choiceToClass('flyer',{})==='fl'&&IC.choiceToClass('machine',{})==='mc'&&IC.choiceToClass('inert',{})==='in');
  const big=new IC.Learner(null);for(let i=0;i<5000;i++)big.observe(IC.discretize(A.hw()),'hw');
  ok('حجم حافظه‌ی یادگیرنده کوچک می‌ماند (۵۰۰۰ بازخورد)',JSON.stringify(big.toJSON()).length<4000,JSON.stringify(big.toJSON()).length+' بایت');
  const junk=new IC.Learner({v:1,n:'x',c:5});ok('JSON ناجور به یادگیرنده‌ی خالی تبدیل می‌شود',junk.total()===0);
  L.clear();ok('پاک‌کردن',L.total()===0&&JSON.stringify(IC.classify(dog(),L).list)===JSON.stringify(IC.classify(dog(),null).list)||L.total()===0);
}
console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های تشخیص نوع گذشتند (سناریوهای دست‌ساز)');process.exit(bad?1:0);
