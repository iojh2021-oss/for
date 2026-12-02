/* آزمون هسته‌ی تشعشع‌یاب با فریم‌های شبیه‌سازی‌شده (نه سنسور واقعی).
   اجرا: node tests/radiation.js   (متغیرها: SEEDS, W, H) */
const {RadiationDetector}=require('../radiation-core.js');
const W=+process.env.W||160,H=+process.env.H||120,SEEDS=+process.env.SEEDS||4,FPS=8;
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function gauss(r){let u=0,v=0;while(!u)u=r();v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
function pois(l,r){const L=Math.exp(-l);let k=0,p=1;do{k++;p*=r()}while(p>L);return k-1}

/* سنسور شبیه‌ساز: سطح سیاه + نوفه‌ی گاوسی + الگوی ثابت + پیکسل‌های داغ + ذرات پواسونی */
function sensor(seed,o={}){
  const r=rng(seed),n=W*H,base=o.black??6,sig=o.sigma??1.6,fpn=new Float32Array(n);
  for(let i=0;i<n;i++)fpn[i]=gauss(r)*1.0;
  const hot=[];for(let k=0;k<Math.round(n*(o.hotFrac??0.002));k++)hot.push({i:(r()*n)|0,a:30+r()*120,p:0.3+r()*0.7});
  let temp=0;
  return function frame(t,opt={}){
    const f=new Uint8Array(n),rate=(opt.rate??0)*(n/(160*120)); // ذره در ثانیه
    temp=(o.drift??0)*t;
    const leak=opt.leak??0;
    for(let i=0;i<n;i++){let v=base+temp+fpn[i]+gauss(r)*sig+leak;f[i]=v<0?0:v>255?255:Math.round(v)}
    for(const h of hot)if(r()<h.p)f[h.i]=Math.min(255,f[h.i]+h.a);
    const k=pois(rate/FPS,r);
    for(let e=0;e<k;e++){
      const x=2+((r()*(W-4))|0),y=2+((r()*(H-4))|0),a=40+r()*180,sz=r()<.6?1:r()<.7?2:4;
      const add=(xx,yy,v)=>{const j=yy*W+xx;f[j]=Math.min(255,f[j]+v)};
      add(x,y,a);if(sz>=2)add(x+1,y,a*.7);if(sz>=4){add(x,y+1,a*.6);add(x+1,y+1,a*.5)}
    }
    return f;
  };
}
function run(det,sen,sec,opt,t0){
  let t=t0;const end=t0+sec;
  while(t<end){det.push(sen(t,typeof opt==='function'?opt(t):opt),W,H,t);t+=1/FPS}
  return t;
}
const out=[];function check(name,ok,info){out.push(ok);console.log((ok?'✓ ':'✗ ')+name+(info?'  — '+info:''))}

const CAL=120,MEAS=240,BG=0.03;
let fa=0,total=0;
for(const mode of ['no-source','source']){
  let det_ok=0;
  for(let s=1;s<=SEEDS;s++){
    const sen=sensor(s*17),det=new RadiationDetector({calSec:CAL,noiseSec:10});
    det.startCalibration();let t=0;
    t=run(det,sen,10+CAL+20,{rate:BG},t);
    if(det.phase!=='ready'){check('seed '+s+' reached ready',false,det.phase);continue}
    det.startMeasure();
    t=run(det,sen,MEAS,{rate:mode==='source'?BG*8:BG},t);
    const r=det.result();total++;
    if(mode==='no-source'){if(r.code==='elevated'||r.code==='possible')fa++}
    else if(r.code==='elevated')det_ok++;
    console.log(`  [${mode} seed ${s}] N0=${r.N0} N1=${r.N1} p=${r.p&&r.p.toExponential(1)} code=${r.code} mask=${(r.maskFrac*100).toFixed(2)}% sigma=${r.sigma.toFixed(2)} thr=${r.thr.toFixed(0)}`);
  }
  if(mode==='source')check('منبع ۸ برابر پس‌زمینه شناسایی می‌شود',det_ok>=SEEDS-1,det_ok+'/'+SEEDS);
}
check('هشدار کاذب بدون منبع (elevated/possible) نادر است',fa<=1,fa+'/'+SEEDS);

/* نشت نور: فریم‌ها نامعتبر می‌شوند و شمارش نمی‌شود */
{
  const sen=sensor(5),det=new RadiationDetector({calSec:60,noiseSec:10});det.startCalibration();
  let t=run(det,sen,10+60+10,{rate:BG},0);det.startMeasure();
  t=run(det,sen,30,{rate:BG},t);const before=det.meas.N;
  t=run(det,sen,20,{rate:BG,leak:50},t);
  const mid=det.status({});
  check('نشت نور (+۵۰) فریم را نامعتبر می‌کند و پس از ۶ ثانیه «پوشش از دست رفته» می‌دهد',mid.lost&&det.meas.N===before,'lost='+mid.lost+' N '+before+'→'+det.meas.N);
  t=run(det,sen,15,{rate:BG},t);
  check('بعد از پوشاندن دوباره، پایش ادامه می‌یابد',!det.status({}).lost);
}
/* لامپ/نور شدید: میانگین بالای حد تاریکی */
{
  const sen=sensor(6),det=new RadiationDetector({calSec:60,noiseSec:10});det.startCalibration();
  run(det,sen,6,{leak:120},0);
  check('لنز پوشانده‌نشده در مرحله‌ی نویز پذیرفته نمی‌شود',det.phase==='noise'&&det.cnt===0,'frames='+det.cnt);
}
/* پیکسل‌های داغ و رانش دما */
{
  const sen=sensor(8,{hotFrac:0.004,drift:0.004}),det=new RadiationDetector({calSec:90,noiseSec:10});det.startCalibration();
  let t=run(det,sen,10+90+10,{rate:0},0);det.startMeasure();t=run(det,sen,180,{rate:0},t);
  const r=det.result();
  console.log(`  [hot+drift] N0=${r.N0} N1=${r.N1} code=${r.code} mask=${(r.maskFrac*100).toFixed(2)}%`);
  check('پیکسل داغ و رانش دما، افزایش کاذب نمی‌سازد',r.code==='baseline'||r.code==='wait',r.code);
}
/* پایه‌ی ذخیره‌شده */
{
  const sen=sensor(9),a=new RadiationDetector({calSec:90,noiseSec:10});a.startCalibration();
  let t=run(a,sen,10+90+10,{rate:BG},0);const saved=a.exportBaseline();
  const b=new RadiationDetector({noiseSec:10});b.startCalibration(saved);t=run(b,sen,12,{rate:BG},t);
  check('پایه‌ی ذخیره‌شده فقط مرحله‌ی نویز را لازم دارد',b.phase==='ready'&&b.base.saved&&b.base.E===saved.E0,b.phase);
}
/* ناپایداری پایه */
{
  const sen=sensor(10),det=new RadiationDetector({calSec:200,noiseSec:10});det.startCalibration();
  let t=run(det,sen,10,{rate:0},0);
  t=run(det,sen,200+10,tt=>({rate:Math.floor((tt-10)/20)%2?0.8:0}),t);
  const r=det.result();
  check('پایه‌ی ناپایدار (انفجارهای شمارش) رد می‌شود',r.code==='unstable'||r.code==='nocal'&&det.phase!=='ready',r.code+' D='+(r.disp&&r.disp.toFixed(1)));
}
const bad=out.filter(x=>!x).length;
console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌ها گذشتند (روی داده‌ی شبیه‌سازی‌شده)');
process.exit(bad?1:0);
