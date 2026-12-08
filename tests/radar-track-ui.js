/* مسیر کامل روی کد واقعی index.html با زمان‌بند مجازی، دوربین و شتاب‌سنج ساختگی:
   کالیبراسیون ← بدون نزدیک‌شونده ← آدم نزدیک‌شونده (تصویر + قدم‌ها) ← پنل، لرزش‌شمار، حافظه ← پرده‌ی ایستا ← توقف.
   اجرا: node tests/radar-track-ui.js */
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const lib={CompassCore:require('../compass-core.js'),VibCore:require('../vib-core.js'),TrackCore:require('../track-core.js')};
let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function gauss(r){let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r())}

function makeEnv(withLibs=true,seed=5){
  const r=rng(seed),els={},H={},tasks=[],vib=[],store={};let vt=0,scene=()=>[],acc=()=>0,tid=0;const nr=rng(seed+77);
  const W=80,Hh=64,RAD=6.5*Math.PI/180;
  const ctx=new Proxy({},{get(t,k){if(k==='measureText')return()=>({width:5});if(k in t)return t[k];return()=>{}},set(t,k,v){t[k]=v;return true}});
  const frameCtx={drawImage(){},getImageData(){ // تصویر ۸۰×۶۴: پس‌زمینه‌ی ثابت + نوفه + اجسام روشن
    const d=new Uint8ClampedArray(W*Hh*4);
    for(let i=0;i<W*Hh;i++){const v=40+gauss(r)*1.2;d[i*4]=d[i*4+1]=d[i*4+2]=v;d[i*4+3]=255}
    for(const o of scene(vt)){const w=Math.max(1,Math.round(o.w))*8,h=Math.max(1,Math.min(8,Math.round(o.h)))*8,x0=Math.round(o.cx*W-w/2),y0=Math.round(o.cy*Hh-h/2);
      for(let y=Math.max(0,y0);y<Math.min(Hh,y0+h);y++)for(let x=Math.max(0,x0);x<Math.min(W,x0+w);x++){const p=(y*W+x)*4;d[p]=d[p+1]=d[p+2]=220}}
    return{data:d}},createImageData(w,h){return{data:new Uint8ClampedArray(w*h*4)}},putImageData(){}};
  const make=sel=>{const e={sel,style:{setProperty(){}},children:[],hidden:false,disabled:false,clientWidth:300,clientHeight:300,width:0,height:0,value:'1',_t:'',readyState:2,className:'',
    classList:{s:new Set(),add(c){this.s.add(c)},remove(c){this.s.delete(c)},toggle(c,f){f?this.s.add(c):this.s.delete(c)},contains(c){return this.s.has(c)}},
    setAttribute(){},getAttribute(){return null},addEventListener(){},appendChild(c){this.children.push(c);return c},append(){},querySelector:q,querySelectorAll(){return[]},
    play:async()=>{},getContext(){return sel==='canvas-off'?frameCtx:ctx},showModal(){},close(){},focus(){},
    set textContent(v){this._t=v;this.children=[]},get textContent(){return this._t},set innerHTML(v){this._h=v},get innerHTML(){return this._h||''}};return e};
  function q(s){return els[s]||(els[s]=make(s))}
  const g=global;g.window=g;
  g.document={querySelector:q,querySelectorAll(){return[]},createElement:t=>make(t==='canvas'&&!els.__off?(els.__off=1,'canvas-off'):t),addEventListener(){},hidden:false,visibilityState:'visible',
    documentElement:{style:{setProperty(){}}},body:{classList:{toggle(){},remove(){},add(){}}}};
  g.getComputedStyle=()=>({getPropertyValue:()=>'#ffaa33'});g.devicePixelRatio=1;
  g.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}};
  Object.defineProperty(g,'navigator',{configurable:true,writable:true,value:{vibrate:p=>{vib.push({t:vt,p});return true},
    mediaDevices:{getUserMedia:async()=>({getVideoTracks:()=>[{getCapabilities:()=>({}),applyConstraints:async()=>{},stop(){}}],getTracks:()=>[{stop(){}}]})}}});
  Object.defineProperty(g,'performance',{configurable:true,writable:true,value:{now:()=>vt*1000}});
  // زمان‌بند مجازی
  g.setTimeout=(f,ms)=>{tasks.push({f,at:vt+(ms||0)/1000,id:++tid});return tid};g.clearTimeout=id=>{const i=tasks.findIndex(t=>t.id===id);if(i>=0)tasks.splice(i,1)};
  g.setInterval=(f,ms)=>{tasks.push({f,at:vt+ms/1000,ms,id:++tid});return tid};g.clearInterval=g.clearTimeout;
  const raf=[];g.requestAnimationFrame=f=>{raf.push(f)};
  g.AudioContext=class{constructor(){this.state='running';this.sampleRate=48000;this.currentTime=0;this.destination={}}resume(){}
    createOscillator(){return{connect(){},start(){},stop(){},frequency:{}}}createGain(){return{connect(){},gain:{}}}
    createMediaStreamSource(){return{connect(){}}}createAnalyser(){return{fftSize:2048,frequencyBinCount:1024,smoothingTimeConstant:0,getFloatFrequencyData(a){a.fill(-90)}}}};
  g.addEventListener=(t,f)=>{(H[t]=H[t]||[]).push(f)};g.removeEventListener=(t,f)=>{H[t]=(H[t]||[]).filter(x=>x!==f)};
  g.DeviceMotionEvent=undefined;g.DeviceOrientationEvent=undefined;
  for(const k of Object.keys(lib)){if(withLibs)g[k]=lib[k];else delete g[k]}
  new Function(code)();
  const E={els,H,vib,store,tasks,
    setScene(f){scene=f},setAcc(f){acc=f},now:()=>vt,
    run(sec,{beta=90,alpha=0}={}){
      const n=Math.round(sec*60);
      for(let i=0;i<n;i++){
        vt+=1/60;
        (H.devicemotion||[]).forEach(f=>f({accelerationIncludingGravity:{x:0,y:0,z:9.81+acc(vt)+gauss(nr)*.015}}));
        if(i%3===0)(H.deviceorientationabsolute||[]).slice().forEach(f=>f({alpha,beta,gamma:0,absolute:true}));
        for(let guard=0;guard<50;guard++){
          const due=tasks.filter(t=>t.at<=vt).sort((a,b)=>a.at-b.at)[0];if(!due)break;
          if(due.ms)due.at+=due.ms/1000;else tasks.splice(tasks.indexOf(due),1);
          due.f();
        }
        if(i%6===0){const cb=raf.splice(0);cb.forEach(f=>f(vt*1000))}
      }
    }};
  return E;
}
// ردپای صوتی: قدم‌های ۱٫۸ هرتزی با دامنه‌ی متناسب با ۱/فاصله
function steps(d0,v,f=1.8,a0=.35,seed=3){const r=rng(seed),ev=[];let t=.2;while(t<60){const d=Math.max(1,d0-v*t);ev.push({t,a:a0*3/d*(.85+r()*.3)});t+=(1/f)*(1+(r()-.5)*.06)}
  return t=>{let s=0;for(const e of ev){const d=t-e.t;if(d>=0&&d<.4)s+=e.a*Math.exp(-d/.04)*Math.sin(2*Math.PI*18*d)}return s+gauss(rng(Math.floor(t*60)+9))*.01}}
const RAD=6.5*Math.PI/180;
const person=(d,cx)=>({w:.5/d/RAD,h:1.7/d/RAD,cx,cy:.55});

(async()=>{
  let E=makeEnv(true);const S=window.__dh.state;
  await E.els['#go'].onclick();
  ok('پایش شروع شد و ردیاب و حافظه ساخته شد',S.run&&!!S.ap.tk&&!!S.ap.L);
  E.run(12);
  ok('کالیبراسیون خودکار تمام شد',S.cal&&S.cal.done,'q='+S.cal.q+' st='+S.cal.st.toFixed(1));
  ok('پایه‌ی لرزش در کالیبراسیون ساخته شد',S.ap.vb.sigma!=null,String(S.ap.vb.sigma));
  E.run(6);
  ok('صحنه‌ی ساکن: نزدیک‌شونده ۰ و سطح ۰',(!S.ap.fz||S.ap.fz.count===0)&&S.level===0,'level='+S.level);
  ok('پنل نزدیک‌شونده‌ها نمایش داده می‌شود',E.els['#apr'].hidden===false);
  // آدم نزدیک‌شونده: ۵ متر → ۱٫۸ متر (۰٫۸ m/s)، با قدم‌هایی که بلندتر می‌شوند
  const t0=E.now();
  E.setScene(t=>[person(Math.max(1.3,5-.8*(t-t0)),.5)]);E.setAcc(steps(5,.8,1.8,.2,3));
  let maxCount=0,vl=E.vib.length,snap=null;
  for(let k=0;k<10;k++){E.run(1);if(S.ap.fz){maxCount=Math.max(maxCount,S.ap.fz.count);
    if(S.ap.fz.count>=1&&!snap)snap={T:E.els['#aprT']._t,N:E.els['#aprN']._t,li:E.els['#aprL'].children.map(c=>c._t).join(' | '),V:E.els['#aprV']._t,fz:Object.assign({},S.ap.fz)}}}
  ok('آدم نزدیک‌شونده شمرده می‌شود (۱)',maxCount===1,'max='+maxCount);
  ok('پنل: شمار ۱ و متن «نزدیک‌شونده»',snap&&/نزدیک‌شونده/.test(snap.T)&&snap.N==='۱',snap&&snap.T);
  ok('فهرست رد‌پا: جهت، فاصله، سرعت، قامت و ارتفاع',snap&&/نزدیک می‌شود/.test(snap.li)&&/فاصله/.test(snap.li)&&/m\/s/.test(snap.li)&&/ایستاده|متوسط|کم‌ارتفاع|کوچک/.test(snap.li)&&/هم‌سطح|بالا|پایین/.test(snap.li),snap&&snap.li);
  ok('خط لرزش: راه‌رفتن با ریتم و سرعت (بدون «پرش» کاذب)',snap&&/راه‌رفتن|دویدن/.test(snap.V)&&/قدم در دقیقه/.test(snap.V)&&!/پرش یا ضربه/.test(snap.V),snap&&snap.V);
  ok('لرزش‌شمار: گوشی برای نزدیک‌شونده می‌لرزد',E.vib.slice(vl).some(v=>Array.isArray(v.p)?v.p[0]===55:v.p===55),JSON.stringify(E.vib.slice(vl).slice(0,4)));
  ok('نزدیک‌شونده سطح هشدار را بالا برد (≥۱)',S.level>=1||S.threat>.1,'level='+S.level+' threat='+S.threat.toFixed(2));
  ok('ردیابی به تصویر تکیه دارد (و لرزش در صورت تأیید)',snap&&snap.fz.cam>=1,JSON.stringify({cam:snap&&snap.fz.cam,vib:snap&&snap.fz.vib,conf:snap&&snap.fz.conf}));
  // پرده‌ی ایستا
  E.setScene(()=>[{w:1,h:2,cx:.8,cy:.4}]);E.setAcc(()=>0);E.run(30);
  ok('جسم ایستا (پرده) نزدیک‌شونده حساب نمی‌شود',S.ap.fz.count===0,'count='+S.ap.fz.count);
  // توقف و حافظه
  await E.els['#go'].onclick();
  ok('توقف: حافظه‌ی یادگیری ذخیره شد',!!E.store['didehban-learn']&&JSON.parse(E.store['didehban-learn']).v===1);
  ok('توقف: ردیاب آزاد شد',S.ap.tk===null);
  // نشست دوم حافظه را می‌خواند
  await E.els['#go'].onclick();ok('نشست بعد، حافظه‌ی قبلی را بارگذاری می‌کند',S.ap.L.d.sess>=2||S.ap.L.count()>0,'sess='+S.ap.L.d.sess+' سابقه='+S.ap.L.count());
  E.els['#bLearn'].onclick();ok('«پاک‌کردن یادگیری» حافظه را خالی می‌کند',S.ap.L.count()===0&&JSON.parse(E.store['didehban-learn']).recent.length===0);
  await E.els['#go'].onclick();
  /* ===== بدون هسته‌ها: برنامه مثل قبل کار می‌کند ===== */
  E=makeEnv(false);const S2=window.__dh.state;await E.els['#go'].onclick();E.run(14);
  ok('بدون ماژول‌های ردیابی: پایش و کالیبراسیون مثل قبل',S2.run&&S2.cal&&S2.cal.done&&S2.ap.tk===null&&E.els['#apr'].hidden!==false);
  await E.els['#go'].onclick();
  console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های مسیر کامل گذشتند (دوربین و شتاب‌سنج ساختگی)');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
