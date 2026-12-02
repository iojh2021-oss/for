/* اجرای واقعی radiation.js روی DOM و دوربین ساختگی (شبیه‌ساز سنسور) — مسیر کامل: کالیبراسیون → اندازه‌گیری → حکم.
   اجرا: node tests/radiation-ui.js */
const RC=require('../radiation-core.js');global.window=global;window.RadiationCore=RC;
const W=160,H=120,FPS=8;
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const r=rng(3);function gauss(){let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r())}
let vt=0,rate=0.03,leak=0;
function frameRGBA(){
  const d=new Uint8ClampedArray(W*H*4);
  for(let i=0;i<W*H;i++){const v=Math.max(0,6+gauss()*1.6+leak);d[i*4]=d[i*4+1]=d[i*4+2]=v;d[i*4+3]=255}
  const k=r()<rate/FPS?1:0;
  if(k){const x=2+((r()*(W-4))|0),y=2+((r()*(H-4))|0),p=(y*W+x)*4;d[p]=d[p+1]=d[p+2]=200}
  return d;
}
const els={};let timerCb=null;
function mk(sel){return{sel,style:{},children:[],_t:'',classList:{s:new Set(),add(c){this.s.add(c)},remove(c){this.s.delete(c)},toggle(c,f){f?this.s.add(c):this.s.delete(c)}},
  clientWidth:300,clientHeight:100,width:300,height:100,value:'120',checked:false,hidden:false,disabled:false,className:'',
  appendChild(c){this.children.push(c);return c},append(...a){a.forEach(c=>this.children.push(c))},insertBefore(){},
  get parentNode(){return this},get lastChild(){return{textContent:''}},
  set textContent(v){this._t=v;this.children=[]},get textContent(){return this._t},set innerHTML(v){this._h=v},get innerHTML(){return this._h||''},
  getContext(){return{createImageData(w,h){return{data:new Uint8ClampedArray(w*h*4)}},putImageData(){},drawImage(){},fillRect(){},clearRect(){},fillText(){},
    getImageData(x,y,w,h){return{data:frameRGBA()}}}},set id(v){els['#'+v]=this}}}
function q(s){return els[s]||(els[s]=mk(s))}
global.document={createElement:()=>mk('x'),head:{appendChild(){}},body:{appendChild(){}},querySelector:q,addEventListener(){}};
const store={};global.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v}};
Object.defineProperty(global,'performance',{value:{now:()=>vt*1000},configurable:true,writable:true});
global.setInterval=f=>{timerCb=f;return 1};global.clearInterval=()=>{timerCb=null};
const video={readyState:2,videoWidth:W,videoHeight:H,muted:true,playsInline:true,play:async()=>{},get currentTime(){return vt}};
global.document.createElement=t=>t==='video'?Object.assign(video,{}):mk('x');
Object.defineProperty(global,'navigator',{configurable:true,writable:true,value:{mediaDevices:{getUserMedia:async()=>({getVideoTracks:()=>[{getCapabilities:()=>({exposureMode:['manual'],exposureTime:{max:1},iso:{max:3200}}),applyConstraints:async()=>{}}],getTracks:()=>[{stop(){}}]})},
  wakeLock:{request:async()=>({release(){}})}}});
require('../radiation.js');
const sleep=()=>new Promise(r=>setImmediate(r));
function run(sec){const n=Math.round(sec*FPS);for(let i=0;i<n;i++){vt+=1/FPS;timerCb&&timerCb()}}
(async()=>{
  const ok=[];const chk=(n,c,i)=>{ok.push(c);console.log((c?'✓ ':'✗ ')+n+(i?' — '+i:''))};
  els['#bRad'].onclick();
  chk('پنل باز می‌شود و کنترل‌ها وصل‌اند',typeof els['#rdGo'].onclick==='function');
  await els['#rdGo'].onclick();await sleep();
  chk('دوربین باز و تایمر شروع شد',!!timerCb);
  run(8);
  chk('فاز نویز',/نوفه/.test(els['#rdLive']._t),els['#rdLive']._t);
  run(130);
  chk('بعد از کالیبراسیون آماده است',/کالیبره شد/.test(els['#rdLive']._t)&&!els['#rdMeas'].disabled,els['#rdLive']._t);
  els['#rdMeas'].onclick();run(150);
  const v=els['#rdVerdict'];chk('حکم نمایش داده می‌شود',v.children.length>0&&/پایه/.test(v.children[0].textContent),v.children[0]&&v.children[0].textContent);
  chk('هرگز واژه‌ی «سالم است» به‌عنوان حکم نیست',!/^سالم/.test(v.children[0].textContent));
  rate=0.6;run(300);
  chk('با افزایش نرخ، «افزایش» اعلام می‌شود',/افزایش/.test(v.children[0].textContent),v.children[0].textContent);
  leak=60;run(12);chk('نشت نور گزارش می‌شود',/پوشش/.test(els['#rdLive']._t),els['#rdLive']._t);
  leak=0;els['#rdSave'].onclick();chk('پایه ذخیره می‌شود',!!store['didehban-rad-base']);
  els['#rdStop'].onclick();chk('توقف: تایمر پاک و تاریخچه ثبت',timerCb===null&&!!store['didehban-rad-hist']);
  els['#rdClose'].onclick();
  const bad=ok.filter(x=>!x).length;console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های رابط گذشتند (DOM و دوربین ساختگی)');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
