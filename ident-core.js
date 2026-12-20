/* تشخیص احتمالی «چه چیزی نزدیک می‌شود»: از ترکیب دوربین (اندازه، قامت، سرعت، ارتفاع، ثبات حرکت)، لرزش زمین (ریتم و قدرت قدم)،
   صدا، و اختلال مغناطیسی، احتمال هر دسته را با یک مدل بیزی ساده برآورد می‌کند و ماده‌ی احتمالی (بدن زنده، فلز/موتور، جسم سبک بی‌جان) را می‌گوید.
   صادقانه: جدول‌های احتمال اولیه «دست‌ساز و بر پایه‌ی فیزیک» هستند، نه آموخته از داده‌ی میدانی. با بازخورد کاربر
   («این چه بود؟») شمارش‌های واقعی به جدول‌ها اضافه می‌شود و مدل به محیط و آدم‌ها و جانوران همان‌جا عادت می‌کند؛ این آموخته‌ها
   در حافظه‌ی یکپارچه (MemoryCore، بخش ident) ذخیره می‌شود و هر بار از صفر شروع نمی‌شود.
   خروجی یک تخمین آماری از حسگرهای ساده‌ی گوشی است، نه تشخیص قطعی. بدون وابستگی به مرورگر؛ قابل تست در Node. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.IdentCore=factory();})(typeof self!=='undefined'?self:this,function(){
'use strict';
const CLASSES=[
  {id:'hw',label:'انسان (راه‌رفتن)',mat:'living'},
  {id:'hr',label:'انسان (دویدن)',mat:'living'},
  {id:'q4',label:'جانور چهارپا (مثل سگ یا گربه‌ی بزرگ)',mat:'living'},
  {id:'sm',label:'جانور کوچک زمینی (مثل جونده، خزنده یا گربه‌ی کوچک)',mat:'living'},
  {id:'fl',label:'جاندار پرنده (حشره، پرنده یا خفاش)',mat:'living'},
  {id:'mc',label:'وسیله یا دستگاه فلزی/موتوری',mat:'mech'},
  {id:'in',label:'جسم سبک بی‌جان (پرده، برگ، سایه، باد یا تغییر نور)',mat:'inert'}
];
const IDS=CLASSES.map(c=>c.id);
const MAT_FA={living:'بدن زنده',mech:'فلز یا دستگاه موتوری',inert:'جسم سبک بی‌جان (پارچه، برگ، سایه)'};
const PRIOR0={hw:.24,hr:.06,q4:.12,sm:.12,fl:.14,mc:.10,in:.22};
const K=45,K_PRIOR=24,TEMPER=.75,DECAY=.97;

/* ترتیب ستون‌ها: hw hr q4 sm fl mc in */
const FEATS=[
 {id:'vibCls',w:1.0,bins:['none','walk','run','jump','impact','machine'],P:[
  [.20,.62,.03,.03,.09,.03],[.15,.05,.65,.07,.05,.03],[.45,.22,.18,.05,.05,.05],[.90,.03,.02,.01,.03,.02],[.97,.01,.01,.01,.01,.01],[.20,.03,.02,.03,.12,.60],[.93,.01,.01,.01,.04,.02]]},
 {id:'cadence',w:.7,bins:['none','slow','walk','fast','trot','vfast'],P:[
  [.20,.05,.70,.04,.01,.01],[.15,.01,.05,.65,.13,.02],[.45,.03,.17,.15,.17,.03],[.90,.01,.02,.02,.04,.02],[.95,.01,.01,.01,.01,.01],[.35,.02,.03,.08,.22,.30],[.93,.01,.02,.01,.01,.02]]},
 {id:'vibZ',w:.6,bins:['none','weak','mid','strong'],P:[
  [.20,.20,.45,.15],[.15,.10,.40,.35],[.45,.35,.17,.03],[.90,.09,.01,.01],[.97,.03,.01,.01],[.20,.15,.35,.30],[.94,.05,.01,.01]]},
 {id:'size',w:.7,bins:['tiny','small','mid','large'],P:[
  [.02,.13,.50,.35],[.02,.12,.50,.36],[.05,.40,.40,.15],[.30,.55,.14,.01],[.55,.35,.09,.01],[.02,.10,.28,.60],[.15,.35,.30,.20]]},
 {id:'posture',w:.7,bins:['tall','mid','wide','small'],P:[
  [.62,.30,.04,.04],[.66,.27,.04,.03],[.05,.32,.58,.05],[.02,.10,.32,.56],[.02,.10,.15,.73],[.05,.27,.62,.06],[.22,.32,.30,.16]]},
 {id:'speed',w:.35,bins:['slow','norm','fast'],P:[
  [.20,.72,.08],[.02,.32,.66],[.15,.52,.33],[.52,.42,.06],[.12,.38,.50],[.10,.32,.58],[.42,.43,.15]]},
 {id:'mag',w:.9,bins:['none','weak','strong'],P:[
  [.90,.08,.02],[.90,.08,.02],[.97,.02,.01],[.98,.015,.005],[.98,.015,.005],[.30,.25,.45],[.95,.04,.01]]},
 {id:'audio',w:.6,bins:['quiet','rumble','sudden','tone'],P:[
  [.70,.12,.15,.03],[.55,.15,.27,.03],[.70,.10,.17,.03],[.85,.03,.10,.02],[.50,.01,.04,.45],[.15,.65,.17,.03],[.85,.05,.08,.02]]},
 {id:'elev',w:.5,bins:['floor','level','above','unknown'],P:[
  [.60,.30,.03,.07],[.60,.30,.03,.07],[.80,.12,.02,.06],[.85,.08,.01,.06],[.05,.45,.40,.10],[.55,.30,.08,.07],[.20,.30,.30,.20]]},
 {id:'steady',w:.5,bins:['smooth','mod','erratic'],P:[
  [.60,.33,.07],[.55,.38,.07],[.45,.43,.12],[.30,.43,.27],[.10,.33,.57],[.55,.33,.12],[.15,.32,.53]]}
];
for(const f of FEATS){f.P=f.P.map(r=>{const q=r.map(v=>Math.max(.01,v)),s=q.reduce((a,b)=>a+b,0);return q.map(v=>v/s)})}
const FI=Object.fromEntries(FEATS.map(f=>[f.id,f]));

const fa=(n,d=0)=>(+n).toFixed(d).replace(/\d/g,x=>'۰۱۲۳۴۵۶۷۸۹'[x]).replace('.','٫');
function postureCode(s){
  s=String(s||'');
  if(/ایستاده|بلند/.test(s))return'tall';if(/کم‌ارتفاع|عریض/.test(s))return'wide';if(/کوچک/.test(s))return'small';return'mid';
}
function elevCode(s){
  s=String(s||'');
  if(/سقف|بالا/.test(s)&&!/زیر/.test(s))return'above';
  if(/کف|پایین/.test(s))return'floor';
  if(/هم‌سطح/.test(s))return'level';
  return'unknown';
}

/* ورودی خام → بسته‌بندی ویژگی‌ها. مقدار null یعنی «آن حسگر اطلاعاتی نداد» و در محاسبه نمی‌آید. */
function discretize(inp){
  inp=inp||{};const c=inp.cam||null,v=inp.vib||null,a=inp.audio||null,m=inp.mag||null,f={};
  if(v){
    f.vibCls=(v.machine||v.cls==='machine')?'machine':v.cls==='run'?'run':v.cls==='walk'?'walk':v.cls==='jump'?'jump':v.cls==='impact'?'impact':'none';
    f.cadence=!(v.f>0)?'none':v.f<1.3?'slow':v.f<2.4?'walk':v.f<3.2?'fast':v.f<5?'trot':'vfast';
    f.vibZ=!(v.z>0)?'none':v.z<10?'weak':v.z<40?'mid':'strong';
  }
  if(c){
    f.size=c.sizeFrac<.04?'tiny':c.sizeFrac<.15?'small':c.sizeFrac<.4?'mid':'large';
    f.posture=postureCode(c.posture);
    if(c.speed!=null&&isFinite(c.speed))f.speed=c.speed<.5?'slow':c.speed<1.8?'norm':'fast';
    f.elev=elevCode(c.elev);
    if(c.cons!=null||c.hitRate!=null){
      f.steady=((c.hitRate!=null&&c.hitRate<.6)||(c.cons!=null&&c.cons<.6))?'erratic':(c.cons>=.8&&c.hitRate>=.85)?'smooth':'mod';
    }
  }
  if(m)f.mag=!m.recent?'none':(m.peak!=null&&m.peak>=12)?'strong':'weak';
  if(a)f.audio=a.tone?'tone':a.sudden?'sudden':a.rumble?'rumble':'quiet';
  return f;
}

/* ---------- یادگیرنده: شمارش واقعیِ بازخورد کاربر (حافظه‌ی دائمی) ---------- */
class Learner{
  constructor(json){
    const isO=x=>x&&typeof x==='object'&&!Array.isArray(x);const ok=json&&json.v===1&&isO(json.n)&&isO(json.c)&&Object.values(json.n).every(Number.isFinite)&&Object.values(json.c).every(isO);
    this.d=ok?{v:1,n:Object.assign({},json.n),c:JSON.parse(JSON.stringify(json.c)),sess:json.sess|0,fb:json.fb|0}:{v:1,n:{},c:{},sess:0,fb:0};
  }
  startSession(){ // شمارش‌های قدیمی کمی کمرنگ می‌شوند تا محیط عوض‌شده فراموش شود
    this.d.sess++;
    for(const k of Object.keys(this.d.n)){this.d.n[k]*=DECAY;if(this.d.n[k]<.2)delete this.d.n[k]}
    for(const cid of Object.keys(this.d.c))for(const f of Object.keys(this.d.c[cid]))for(const b of Object.keys(this.d.c[cid][f]))this.d.c[cid][f][b]*=DECAY;
  }
  observe(feat,cid){
    if(!IDS.includes(cid))return false;
    this.d.n[cid]=(this.d.n[cid]||0)+1;this.d.fb++;
    const C=this.d.c[cid]||(this.d.c[cid]={});
    for(const f of FEATS){const b=feat[f.id];if(b==null||!f.bins.includes(b))continue;const e=C[f.id]||(C[f.id]={});e[b]=(e[b]||0)+1}
    return true;
  }
  total(){return Object.values(this.d.n).reduce((a,b)=>a+b,0)}
  counts(){return IDS.reduce((o,k)=>(o[k]=Math.round((this.d.n[k]||0)*10)/10,o),{})}
  clear(){this.d={v:1,n:{},c:{},sess:this.d.sess,fb:0}}
  toJSON(){return this.d}
}
function prior(cid,L){const tot=L?L.total():0;return(K_PRIOR*PRIOR0[cid]+(L&&L.d.n[cid]||0))/(K_PRIOR+tot)}
function lik(f,ci,bi,cid,L){
  const p0=f.P[ci][bi];if(!L)return p0;
  const e=L.d.c[cid]&&L.d.c[cid][f.id];if(!e)return p0;
  let tot=0;for(const b of f.bins)tot+=e[b]||0;
  return(K*p0+(e[f.bins[bi]]||0))/(K+tot);
}

/* ---------- جمله‌های دلیل ---------- */
function phrase(fid,bin,inp){
  const c=inp.cam||{},v=inp.vib||{},m=inp.mag||{};
  switch(fid){
    case'vibCls':return{none:'لرزش زمین ریتمیک نیست',walk:'لرزش زمین شبیه قدم‌زدن است',run:'لرزش زمین شبیه دویدن است',jump:'پرش یا ضربه‌ی پیاپی روی زمین',impact:'ضربه‌ی منفرد روی زمین',machine:'لرزش ثابت و ماشینی'}[bin];
    case'cadence':return bin==='none'?null:'ریتم لرزش ≈ '+fa(v.f,1)+' بار در ثانیه';
    case'vibZ':return{none:null,weak:'لرزش ضعیف (جسم سبک یا دور)',mid:'لرزش متوسط',strong:'لرزش قوی (جسم سنگین یا نزدیک)'}[bin];
    case'size':return{tiny:'اندازه‌ی خیلی کوچک در تصویر',small:'اندازه‌ی کوچک در تصویر',mid:'اندازه‌ی متوسط در تصویر',large:'اندازه‌ی بزرگ در تصویر'}[bin];
    case'posture':return{tall:'قامت ایستاده و بلند',mid:'قامت متوسط',wide:'قامت کم‌ارتفاع و عریض',small:'جسم کوچک'}[bin];
    case'speed':return{slow:'سرعت کم',norm:'سرعت در حد راه‌رفتن',fast:'سرعت زیاد'}[bin]+(c.speed!=null?' (≈ '+fa(c.speed,1)+' m/s)':'');
    case'mag':return{none:'بدون اختلال مغناطیسی',weak:'اختلال مغناطیسی ضعیف',strong:'اختلال مغناطیسی قوی (فلز نزدیک است)'}[bin];
    case'audio':return{quiet:'صدای قابل‌توجهی نیست',rumble:'غرش کم‌بسامد',sudden:'صدای ناگهانی',tone:'صدای وزوز یا تُن باریک'}[bin];
    case'elev':return{floor:'نزدیک کف',level:'هم‌سطح دوربین',above:'بالا (سقف یا دیوار)',unknown:null}[bin];
    case'steady':return{smooth:'حرکت صاف و پیوسته',mod:'حرکت نسبتاً پیوسته',erratic:'حرکت آشفته و ناپایدار'}[bin];
  }
  return null;
}
function subLabel(id,feat){
  if(id==='fl')return feat.size==='tiny'?'بیشتر شبیه حشره (مثل پشه یا مگس)':'بیشتر شبیه پرنده یا خفاش';
  if(id==='q4')return feat.size==='large'?'جانور درشت‌تر (مثل سگ بزرگ)':'مثل سگ یا گربه‌ی بزرگ';
  if(id==='sm')return'مثل جونده، مارمولک یا گربه‌ی کوچک';
  if(id==='mc')return feat.mag==='strong'&&feat.vibCls==='machine'?'خودرو، موتور یا دستگاه فلزی سنگین':feat.mag==='strong'?'جسم فلزی (ابزار، دوچرخه یا چرخ‌دستی…)':'دستگاه یا موتور (مثل فن، کولر یا ژنراتور)';
  if(id==='in')return'اثر باد، پرده، برگ، سایه یا تغییر نور';
  if(id==='hr')return'فرد در حال دویدن';
  return'فرد در حال راه‌رفتن';
}

/* ---------- طبقه‌بندی ---------- */
function classify(inp,L){
  const feat=discretize(inp),used=FEATS.filter(f=>feat[f.id]!=null);
  const mods=new Set();if(inp&&inp.cam)mods.add('cam');if(inp&&inp.vib)mods.add('vib');if(inp&&inp.audio)mods.add('aud');if(inp&&inp.mag)mods.add('mag');
  if(used.length<2||mods.size<1)return{ok:false,why:'نشانه‌ی کافی برای تشخیص نیست',features:feat,used:used.length};
  const lp=IDS.map((cid,ci)=>{
    let s=Math.log(prior(cid,L));
    for(const f of used)s+=TEMPER*f.w*Math.log(lik(f,ci,f.bins.indexOf(feat[f.id]),cid,L));
    return s;
  });
  const mx=Math.max(...lp),ex=lp.map(x=>Math.exp(x-mx)),Z=ex.reduce((a,b)=>a+b,0),p=ex.map(x=>x/Z);
  const order=IDS.map((id,i)=>i).sort((a,b)=>p[b]-p[a]);
  const list=order.map(i=>({id:IDS[i],label:CLASSES[i].label,p:p[i]}));
  const top=list[0],second=list[1],ti=order[0],si=order[1];
  // دلیل‌ها: ویژگی‌هایی که بیشترین تفاوت را بین نفر اول و دوم ساختند
  const contrib=used.map(f=>{const b=f.bins.indexOf(feat[f.id]);
    return{f:f.id,d:f.w*(Math.log(lik(f,ti,b,IDS[ti],L))-Math.log(lik(f,si,b,IDS[si],L))),bin:feat[f.id]}}).sort((a,b)=>b.d-a.d);
  const evidence=[];for(const x of contrib){if(x.d<.12||evidence.length>=3)continue;const t=phrase(x.f,x.bin,inp);if(t)evidence.push(t)}
  const against=contrib.slice().reverse().find(x=>x.d<-.25);
  const material={living:0,mech:0,inert:0};CLASSES.forEach((c,i)=>{material[c.mat]+=p[i]});
  // اطمینان: هم احتمال نفر اول، هم تعداد نوع حسگرهای دخیل
  let conf=top.p>=.7?'high':top.p>=.4?'mid':'low';
  if(mods.size<2&&conf==='high')conf='mid';
  if(used.length<4&&conf!=='low')conf=conf==='high'?'mid':'low';
  const learned=L?L.total():0;
  return{ok:true,top,second,list:list.slice(0,3),conf,material,evidence,against:against?phrase(against.f,against.bin,inp):null,
    probs:list,sub:subLabel(top.id,feat),features:feat,used:used.length,modalities:mods.size,learned:Math.round(learned)};
}

/* نتیجه‌ی بازخورد کاربر («این چه بود؟») → دسته‌ی داخلی. choice: human|animal|flyer|machine|inert */
function choiceToClass(choice,feat){
  feat=feat||{};
  switch(choice){
    case'human':return(feat.vibCls==='run'||feat.cadence==='fast')?'hr':'hw';
    case'animal':return(feat.size==='tiny'||feat.size==='small')?'sm':'q4';
    case'flyer':return'fl';
    case'machine':return'mc';
    case'inert':return'in';
  }
  return null;
}
function confText(c){return c==='high'?'اطمینان نسبتاً خوب':c==='mid'?'اطمینان متوسط':'اطمینان کم'}
/* خلاصه‌ی یک‌خطی برای پنل و اعلان */
function summarize(r){
  if(!r||!r.ok)return'';
  const pc=x=>fa(Math.round(x*100))+'٪';
  if(r.conf==='low'&&r.top.p<.4)return'نوع نزدیک‌شونده نامشخص است؛ احتمال‌ها نزدیک‌اند: '+r.list.map(x=>x.label.replace(/ \(.*$/,'')+' '+pc(x.p)).join('، ');
  return'احتمالاً '+r.top.label+' ('+pc(r.top.p)+'، '+confText(r.conf)+') — '+r.sub;
}
function materialText(r){
  if(!r||!r.ok)return'';
  const m=r.material,pc=x=>fa(Math.round(x*100))+'٪';
  return'ماده‌ی احتمالی: '+MAT_FA.living+' '+pc(m.living)+' · '+MAT_FA.mech+' '+pc(m.mech)+' · '+MAT_FA.inert+' '+pc(m.inert);
}

return{CLASSES,FEATS,MAT_FA,Learner,discretize,classify,choiceToClass,summarize,materialText,confText,postureCode,elevCode,prior,lik,K,K_PRIOR,TEMPER};
});
