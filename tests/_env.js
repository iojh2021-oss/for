/* محیط مشترک آزمون‌های کامل index.html: زمان‌بند مجازی، دوربین/شتاب‌سنج/جهت ساختگی. */
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const lib={CompassCore:require('../compass-core.js'),VibCore:require('../vib-core.js'),TrackCore:require('../track-core.js'),BrainCore:require('../brain-core.js'),DiagCore:require('../diag-core.js'),ReportCore:require('../report-core.js')};
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function gauss(r){let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r())}
function makeEnv(o={}){const withLibs=o.libs!==false,seed=o.seed||5;
  const r=rng(seed),els={},H={},tasks=[],vib=[],store=Object.assign({},o.store||{});let vt=0,scene=()=>[],acc=()=>0,tid=0;const nr=rng(seed+77);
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
    play:async()=>{},click(){},remove(){},getContext(){return sel==='canvas-off'?frameCtx:ctx},showModal(){},close(){},focus(){},
    set textContent(v){this._t=v;this.children=[]},get textContent(){return this._t},set innerHTML(v){this._h=v},get innerHTML(){return this._h||''}};return e};
  function q(s){return els[s]||(els[s]=make(s))}
  const g=global;g.window=g;
  g.document={createTextNode:t=>({nodeType:3,textContent:t}),querySelector:q,querySelectorAll(){return[]},createElement:t=>make(t==='canvas'&&!els.__off?(els.__off=1,'canvas-off'):t),addEventListener(){},hidden:false,visibilityState:'visible',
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
  delete g.__anomaly;delete g.Capacitor;if(o.pre)o.pre(g,{store,vib,get vt(){return vt}});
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

const RAD=6.5*Math.PI/180;
const person=(d,cx,cy=.55)=>({w:.5/d/RAD,h:1.7/d/RAD,cx,cy});
function steps(d0,v,f=1.8,a0=.2,seed=3,tOff=0){const r=rng(seed),ev=[];let t=tOff+.2;while(t<tOff+400){const d=Math.max(1,d0-v*(t-tOff));ev.push({t,a:a0*3/d*(.85+r()*.3)});t+=(1/f)*(1+(r()-.5)*.06)}
  return t=>{let s=0;for(const e of ev){const d=t-e.t;if(d>=0&&d<.4)s+=e.a*Math.exp(-d/.04)*Math.sin(2*Math.PI*18*d)}return s}}
module.exports={makeEnv,rng,gauss,person,steps,RAD};
