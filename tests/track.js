/* آزمون هسته‌ی ردیابی با شبکه‌ی سلولی ۱۰×۸ شبیه‌سازی‌شده: نزدیک‌شونده، دورشونده، عبوری، ایستا (پرده)، نوفه، دو نفر، ارتفاع، یادگیری.
   اجرا: node tests/track.js . مدل بدن: عرض ۰٫۵ و قد ۱٫۷ متر؛ زاویه‌ی هر سلول ۶٫۵ درجه. فرض‌ها همان فرض‌های برنامه‌اند. */
const T=require('../track-core.js');
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const GX=10,GY=8,THR=10,FPS=8,RAD=6.5*Math.PI/180;
let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
function grid(r,objs,{noise=1.2,flicker=.012}={}){
  const c=new Float32Array(GX*GY);
  for(let i=0;i<c.length;i++){c[i]=3+Math.abs((r()-.5)*2*noise);if(r()<flicker)c[i]=THR+4+r()*10}
  for(const o of objs){ // جسم: عرض و ارتفاع بر حسب سلول، مرکز cx,cy (۰..۱)
    const w=Math.max(1,Math.round(o.w)),h=Math.max(1,Math.min(GY,Math.round(o.h)));
    const x0=Math.round(o.cx*GX-w/2),y0=Math.round(o.cy*GY-h/2);
    for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++)if(x>=0&&x<GX&&y>=0&&y<GY)c[y*GX+x]=THR+15+r()*10;
  }
  return c;
}
const person=(d,cx,cy=.55)=>({w:.5/d/RAD,h:1.7/d/RAD,cx,cy});
function run(seed,secs,fn,{L,ctx,opt}={}){
  const r=rng(seed),tk=new T.Tracker(opt,L);let last=null;
  for(let k=0;k<secs*FPS;k++){const t=k/FPS,c=grid(r,fn(t,r));last=tk.update(t,T.components(c,GX,GY,THR),ctx||{})}
  return{tk,sum:last};
}
const N=10;
// ۱) نزدیک‌شونده: ۵ متر → ۱٫۸ متر با ۰٫۸ متر بر ثانیه
{let ap=0,tauOk=0,spOk=0,t0=[];for(let s=1;s<=N;s++){
  const R=run(s,4,(t)=>[person(Math.max(1.2,5-.8*t),.5+Math.sin(t)*.01)]);
  const a=R.sum.tracks.find(x=>x.state==='approaching');
  if(R.sum.approaching===1&&a)ap++;
  if(a){const d=5-.8*3.9;const tauTrue=d/.8;if(a.tau>tauTrue*.4&&a.tau<tauTrue*2.5)tauOk++;if(a.speed>.4&&a.speed<2.4)spOk++}}
  ok('نزدیک‌شونده: شمارش ۱ در '+ap+'/'+N,ap>=N-2);
  ok('  زمان تا برخورد در بازه‌ی ۰٫۴ تا ۲٫۵ برابر مقدار واقعی: '+tauOk+'/'+N,tauOk>=N-3);
  ok('  سرعت تخمینی بین ۰٫۴ و ۲٫۴ m/s (واقعی ۰٫۸): '+spOk+'/'+N,spOk>=N-3);}
// ۲) دورشونده و ۳) عبوری با فاصله‌ی ثابت: هرگز «نزدیک‌شونده» نیست
{let fa=0,fb=0;for(let s=1;s<=N;s++){
  const A=run(s+20,6,(t)=>[person(1.5+.7*t,.5)]);if(A.sum.approaching>0)fa++;
  const B=run(s+30,6,(t)=>[person(3,.15+.7*(t/6))]);if(B.sum.approaching>0)fb++}
  ok('دورشونده: شمارش نزدیک‌شونده ۰ از '+N,fa===0,'fa='+fa);
  ok('عبور با فاصله‌ی ثابت: شمارش نزدیک‌شونده ۰ از '+N,fb===0,'fb='+fb);}
// ۴) پرده‌ی ایستا (تکان‌خوردن در یک نقطه) و ۵) نوفه‌ی تنها (۵ دقیقه)
{let fc=0;for(let s=1;s<=N;s++){const R=run(s+40,20,(t,r)=>[{w:1,h:2,cx:.8,cy:.4+(r()-.5)*.05}]);if(R.sum.approaching>0)fc++}
  ok('جسم ایستا/تکان‌خوردن در یک نقطه: نزدیک‌شونده ۰ از '+N,fc===0);
  let fd=0;for(let s=1;s<=3;s++){const R=run(s+50,300,()=>[],{});let mx=0;const r=rng(s+50),tk=new T.Tracker();
    for(let k=0;k<300*FPS;k++){const c=grid(r,[],{flicker:.02});const sm=tk.update(k/FPS,T.components(c,GX,GY,THR));mx=Math.max(mx,sm.approaching)}if(mx>0)fd++}
  ok('نوفه‌ی تنها با ۲٪ سلول چشمک‌زن در ۳×۵ دقیقه: هشدار کاذب ۰',fd===0,'fd='+fd);}
// ۶) دو نفر هم‌زمان (چپ و راست)
{let two=0;for(let s=1;s<=N;s++){
  const R=run(s+60,4,(t)=>[person(Math.max(1.2,5-.8*t),.25),person(Math.max(1.2,5.5-.85*t),.75)]);if(R.sum.approaching===2)two++}
  ok('دو نزدیک‌شونده‌ی جدا از هم: شمارش ۲ در '+two+'/'+N,two>=N-2);}
// ۷) ارتفاع: جسم بالای تصویر با دوربین افقی، و دوربین رو به سقف/کف
{const f=(pitch,cy)=>run(7,4,(t)=>[person(Math.max(1.5,5-.8*t),.5,cy)],{ctx:{pitch}}).sum.tracks.find(x=>x.state==='approaching');
  const hi=f(0,.2),lo=f(0,.85),mid=f(0,.5),up=f(-90,.5),dn=f(90,.5);
  ok('جسم بالای تصویر (pitch=۰) ← «بالا»',hi&&/بالا/.test(hi.elev),hi&&hi.elev);
  ok('جسم پایین تصویر ← «پایین (کف)»',lo&&/کف/.test(lo.elev),lo&&lo.elev);
  ok('جسم میانه ← «هم‌سطح»',mid&&/هم‌سطح/.test(mid.elev),mid&&mid.elev);
  ok('دوربین رو به کف و رو به سقف تشخیص داده می‌شود',up&&/کف/.test(up.elev)&&dn&&/سقف/.test(dn.elev),(up&&up.elev)+' | '+(dn&&dn.elev));
  const noPitch=run(7,4,(t)=>[person(Math.max(1.5,5-.8*t),.5,.2)]).sum.tracks.find(x=>x.state==='approaching');
  ok('بدون سنسور شیب: فقط «بالای تصویر» می‌گوید، نه سقف',noPitch&&/تصویر/.test(noPitch.elev),noPitch&&noPitch.elev);}
// ۸) قامت
{const tall=run(8,4,(t)=>[person(Math.max(1.5,4-.6*t),.5)]).sum.tracks.find(x=>x.state==='approaching');
  const low=run(8,4,(t)=>{const d=Math.max(1.5,4-.6*t);return[{w:1.2/d/RAD,h:.5/d/RAD,cx:.5,cy:.8}]}).sum.tracks.find(x=>x.state==='approaching');
  ok('قامت: ایستاده/بلند در برابر کم‌ارتفاع/عریض',tall&&low&&/ایستاده/.test(tall.posture)&&/کم‌ارتفاع/.test(low.posture),(tall&&tall.posture)+' | '+(low&&low.posture));}
// ۹) یادگیری: جسم ایستای تکراری در یک ستون «تکراری» می‌شود؛ نزدیک‌شونده‌ی واقعی در همان ستون همچنان شمرده می‌شود
{const L=new T.Learner();
  for(let k=0;k<10;k++){L.startSession();run(100+k,15,(t,r)=>[{w:1,h:2,cx:.8,cy:.4+(r()-.5)*.05}],{L});
    const tk=run(200+k,15,(t,r)=>[{w:1,h:2,cx:.8,cy:.4}],{L}).tk;tk.tr.forEach(t=>tk._finish(t))}
  ok('پس از چند نشست، ستون ۸ «ایستای تکراری» یاد گرفته می‌شود',L.staticPrior(.8)>.7,'prior='+L.staticPrior(.8).toFixed(2)+' سابقه='+L.count());
  const R=run(300,15,(t,r)=>[{w:1,h:2,cx:.8,cy:.4}],{L});
  const st=R.sum.tracks.find(x=>x.state==='static');ok('همان جسم ایستا «recurrent» علامت می‌خورد و شمرده نمی‌شود',st&&st.recurrent===true&&R.sum.approaching===0);
  const ap=run(301,4,(t)=>[person(Math.max(1.2,5-.8*t),.8)],{L});
  ok('نزدیک‌شونده‌ی واقعی در همان ستون با وجود یادگیری شمرده می‌شود',ap.sum.approaching===1,'approaching='+ap.sum.approaching);
  const J=JSON.parse(JSON.stringify(L.toJSON())),L2=new T.Learner(J);
  ok('حافظه قابل ذخیره و بازیابی است (JSON)',Math.abs(L2.staticPrior(.8)-L.staticPrior(.8))<1e-9);
  L2.startSession();ok('هر نشست حافظه را کمی کمرنگ می‌کند',L2.d.sec[8].n<L.d.sec[8].n);
  L2.clear();ok('پاک‌کردن حافظه کار می‌کند',L2.count()===0&&L2.staticPrior(.8)===0);
  const Lm=new T.Learner();for(let k=0;k<130;k++)Lm.noteMachine(4.6+(k%2?.03:-.03),1);
  ok('بسامد ماشین بعد از ≥۱۲۰ ثانیه به‌عنوان ماشین ثبت می‌شود',Lm.machines().length===1&&Math.abs(Lm.machines()[0]-4.6)<.1,JSON.stringify(Lm.machines()));}
// ۱۰) ترکیب با لرزش
{const cam={approaching:1,tracks:[{state:'approaching',conf:.7,tau:3}]},vib={active:true,approach:'closer',multi:false,jump:false};
  const a=T.fuse(cam,vib),b=T.fuse(cam,{active:false}),c=T.fuse({approaching:0,tracks:[]},vib),d=T.fuse({approaching:0,tracks:[]},{active:false,jump:true});
  ok('دوربین + لرزش: اطمینان ۰٫۹ و شمارش ۱',a.count===1&&a.conf===.9&&a.boost>b.boost,JSON.stringify([a.conf,a.boost.toFixed(2),b.boost.toFixed(2)]));
  ok('فقط لرزش: اطمینان پایین‌تر (۰٫۵)؛ فقط دوربین: تا ۰٫۷۵',c.count===1&&c.conf===.5&&b.conf<=.75);
  ok('پرش/ضربه‌ی لرزشی به‌تنهایی تقویت کوچکی می‌دهد، نه شمارش',d.count===0&&d.boost>0&&d.boost<=.25);
  ok('بدون هیچ نشانه: افزایش صفر',T.fuse({approaching:0,tracks:[]},{active:false}).boost===0);}
// ۱۱) VibFusion
{const F=new T.VibFusion(new T.Learner());
  for(let i=0;i<8;i++)F.push(i,{ok:true,cls:'walk',f:1.8,speed:1.27,approach:i>2?'closer':'steady',sources:1,score:.4,z:20,fpk:1.8});
  const s=F.summary();ok('تجمیع پنجره‌های لرزش: walk، نزدیک‌شونده، سرعت ≈۱٫۳',s.active&&s.cls==='walk'&&s.approach==='closer'&&Math.abs(s.speed-1.27)<.01,JSON.stringify(s));
  const G=new T.VibFusion();for(let i=0;i<8;i++)G.push(i,{ok:true,cls:'walk',f:1.8,speed:1.27,approach:i%2?'closer':'away',sources:1,score:.4,z:20});
  ok('رأی‌های ضدونقیض: نزدیک‌شونده اعلام نمی‌شود',G.summary().approach==='steady');}
console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های ردیابی گذشتند (صحنه‌ی شبیه‌سازی‌شده)');process.exit(bad?1:0);
