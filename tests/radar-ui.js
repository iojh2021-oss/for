/* اجرای واقعی کد داخل index.html (رادار، کالیبراسیون، لرزش، قطب‌نما) روی DOM ساختگی و سنسور جهت ساختگی.
   اجرا: node tests/radar-ui.js */
const fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const CompassCore=require('../compass-core.js');
let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};

function makeEnv(withCompass){
  const els={},H={},timers=[],raf=[],vib=[],arcs=[];let vt=0;
  const ctx=new Proxy({},{get(t,k){if(k==='arc')return(...a)=>arcs.push(a);if(k==='measureText')return()=>({width:5});
    if(k in t)return t[k];return()=>{}},set(t,k,v){t[k]=v;return true}});
  const make=sel=>{const e={sel,style:{setProperty(){}},children:[],hidden:false,disabled:false,clientWidth:300,clientHeight:300,width:0,height:0,value:'1',_t:'',
    classList:{s:new Set(),add(c){this.s.add(c)},remove(c){this.s.delete(c)},toggle(c,f){f?this.s.add(c):this.s.delete(c)},contains(c){return this.s.has(c)}},
    setAttribute(){},getAttribute(){return null},addEventListener(){},appendChild(c){return c},append(){},querySelector:q,querySelectorAll(){return[]},
    getContext(){return ctx},showModal(){},close(){},focus(){},set textContent(v){this._t=v},get textContent(){return this._t},set innerHTML(v){this._h=v},get innerHTML(){return this._h||''}};return e};
  function q(s){return els[s]||(els[s]=make(s))}
  const g=global;
  g.window=g;g.document={querySelector:q,querySelectorAll(){return[]},createElement:()=>make('x'),addEventListener(){},hidden:false,visibilityState:'visible',
    documentElement:{style:{setProperty(){}}},body:{classList:{toggle(){},remove(){},add(){}}}};
  g.getComputedStyle=()=>({getPropertyValue:()=> '#ffaa33'});g.devicePixelRatio=1;
  g.localStorage={getItem(){return null},setItem(){},removeItem(){}};
  Object.defineProperty(g,'navigator',{configurable:true,writable:true,value:{vibrate:p=>{vib.push({t:vt,p});return true}}});
  Object.defineProperty(g,'performance',{configurable:true,writable:true,value:{now:()=>vt*1000}});
  g.setInterval=(f,ms)=>{timers.push({f,ms});return timers.length};g.clearInterval=()=>{};
  g.requestAnimationFrame=f=>{raf.push(f)};
  g.AudioContext=class{constructor(){this.state='running';this.currentTime=0;this.destination={}}resume(){}createOscillator(){return{connect(){},start(){},stop(){},frequency:{}}}createGain(){return{connect(){},gain:{}}}};
  g.addEventListener=(t,f)=>{(H[t]=H[t]||[]).push(f)};g.removeEventListener=(t,f)=>{H[t]=(H[t]||[]).filter(x=>x!==f)};
  g.DeviceMotionEvent=undefined;g.DeviceOrientationEvent=undefined;
  if(withCompass)g.CompassCore=CompassCore;else delete g.CompassCore;
  new Function(code)();
  return{els,H,timers,raf,vib,arcs,fire(t,e){(H[t]||[]).slice().forEach(f=>f(e))},
    step(sec,ori){ // پیشبرد زمان با تیک fuse (هر ۲۵۰ms) و کشیدن رادار
      const n=Math.round(sec/.25);
      for(let i=0;i<n;i++){vt+=.25;if(ori)for(let k=0;k<12;k++)this.fire('deviceorientationabsolute',ori);timers.forEach(T=>{if(T.ms===250)T.f()});}
      const cb=raf.splice(0);arcs.length=0;cb.forEach(f=>f(vt*1000+1000));
    },now:()=>vt};
}
const sector=arcs=>{ // کمان با پهنای ±۳۲٫۵° = ۱٫۱۳۴ رادیان
  const a=arcs.find(a=>Math.abs((a[4]-a[3])-1.1345)<.01);return a?(a[3]+a[4])/2+Math.PI/2:null};
const deg=r=>((r*180/Math.PI)%360+360)%360;

(async()=>{
  /* ===== با قطب‌نما ===== */
  let E=makeEnv(true);
  await E.els['#go'].onclick();
  const S=window.__dh.state;
  ok('پایش شروع شد و لرزش شروع (۶۰ms) داده شد',S.run&&E.vib.some(v=>v.p[0]===60),JSON.stringify(E.vib));
  ok('کالیبراسیون خودکار با شروع پایش شروع شد (بدون دکمه) و نوار پیشرفت دارد',!!S.cal&&!S.cal.done&&E.els['#state']._t.startsWith('کالیبره'),E.els['#state']._t);
  // رو به شمال
  E.step(2,{alpha:0,beta:90,gamma:0});
  ok('قطب‌نما فعال شد',S.hd.ok&&Math.abs(S.hd.h)<2||Math.abs(S.hd.h-360)<2,S.hd.h.toFixed(1));
  ok('ناحیه‌ی زرد رو به شمال (بالا)',Math.abs(deg(sector(E.arcs))-0)<3||Math.abs(deg(sector(E.arcs))-360)<3,deg(sector(E.arcs)).toFixed(1));
  ok('نوار پیشرفت کالیبراسیون کشیده می‌شود',E.arcs.some(a=>Math.abs(a[2]-(150-8)*.88)<1.5));
  // چرخش به شرق (alpha=270 ← دوربین به شرق)
  E.step(3,{alpha:270,beta:90,gamma:0});
  ok('با چرخش گوشی به شرق، ناحیه‌ی زرد به ۹۰° می‌رود',Math.abs(deg(sector(E.arcs))-90)<3,deg(sector(E.arcs)).toFixed(1));
  ok('متن جهت: «جهت شما: ۹۰° شرق»',/۹۰°\s*شرق/.test(E.els['#hdg']._t),E.els['#hdg']._t);
  ok('برچسب ثابت «جلو» وقتی قطب‌نما هست پنهان است',E.els['.fwd'].hidden===true);
  // کالیبراسیون: حرکت زمان را نمی‌شمارد
  const st0=S.cal.st;S.v.rms=1.5;E.step(5,{alpha:270,beta:90,gamma:0});
  ok('حرکت گوشی، پیشرفت کالیبراسیون را نگه می‌دارد',Math.abs(S.cal.st-st0)<.3&&S.cal.mv>=4.5,'st '+st0.toFixed(1)+'→'+S.cal.st.toFixed(1));
  ok('پیام راهنما هنگام حرکت',/تکان/.test(E.els['#advice']._t),E.els['#advice']._t);
  S.v.rms=0;E.step(10,{alpha:270,beta:90,gamma:0});
  ok('بعد از ۸ ثانیه سکون، کالیبراسیون تمام می‌شود',S.cal.done&&!(S.calibUntil>0),'q='+S.cal.q+' st='+S.cal.st.toFixed(1));
  ok('پایان کالیبراسیون: لرزش [۴۰،۷۰،۴۰]',E.vib.some(v=>v.p.length===3&&v.p[0]===40));
  ok('کیفیت ثبت شد (متوسط یا خوب)',['خوب','متوسط'].includes(S.cal.q),S.cal.q);
  // جهت‌یابی با لرزش: نقطه در شرق، گوشی رو به شرق
  const nV=E.vib.length;
  S.blips.push({a:0,w:Math.PI/2,r:.6,l:1});E.step(1,{alpha:270,beta:90,gamma:0});
  ok('وقتی دوربین به نقطه‌ی قرمز می‌رسد لرزش کوتاه می‌دهد',E.vib.length>nV&&E.vib[E.vib.length-1].p[0]===18);
  // نقطه‌ها در دستگاه جهان ثابت می‌مانند: گوشی به شمال برگردد، نقطه همان‌جا (شرق) می‌ماند
  E.step(4,{alpha:0,beta:90,gamma:0});
  const bl=E.arcs.filter(a=>Math.abs(a[2]-(3+(1-.6)*8))<.05);
  const bx=bl.length?[bl[0][0],bl[0][1]]:null;
  ok('نقطه‌ی قرمز در جهان ثابت می‌ماند (شرق = سمت راست رادار)',bx&&bx[0]>150+0.6*142*.9&&Math.abs(bx[1]-150)<3,bx&&bx.map(x=>x.toFixed(0)).join(','));
  // لرزش راهنما قابل خاموش شدن
  E.els['#bHap'].onclick();const nV2=E.vib.length;E.step(3,{alpha:270,beta:90,gamma:0});
  ok('با خاموش‌کردن «لرزش راهنما» دیگر لرزش راهنما نیست',S.hap===false&&E.vib.length===nV2);
  // کالیبراسیون دوباره
  E.els['#bHap'].onclick();E.els['#bCal'].onclick();
  ok('دکمه‌ی کالیبراسیون دوباره، چرخه را از نو شروع می‌کند',S.cal&&!S.cal.done&&S.cal.st===0&&S.calibUntil>0);
  // توقف
  E.els['#go'].onclick();
  ok('توقف: شنونده‌های قطب‌نما برداشته شد',S.hd.on===false&&!(E.H.deviceorientationabsolute||[]).length&&!(E.H.deviceorientation||[]).length);

  /* ===== بدون قطب‌نما (حالت قبلی بدون تغییر) ===== */
  E=makeEnv(false);await E.els['#go'].onclick();
  E.step(3);
  ok('بدون قطب‌نما هم کالیبراسیون خودکار در حال انجام است',!!window.__dh.state.cal&&!window.__dh.state.cal.done);
  E.step(10);
  ok('و خودکار کامل می‌شود',window.__dh.state.cal.done&&window.__dh.state.cal.q!=='ضعیف');
  ok('بدون هسته‌ی قطب‌نما، ناحیه‌ی زرد مثل قبل رو به بالا',Math.abs(deg(sector(E.arcs))-0)<3||Math.abs(deg(sector(E.arcs))-360)<3);
  ok('بدون هسته‌ی قطب‌نما خطایی نیست و رادار می‌کشد',E.arcs.length>0&&window.__dh.state.run);
  E.els['#go'].onclick();
  /* ===== قطب‌نمای بی‌پاسخ (سنسور نداریم) ===== */
  E=makeEnv(true);await E.els['#go'].onclick();E.step(4); // بدون هیچ رویداد جهت
  await new Promise(r=>setTimeout(r,3100));E.step(.25);
  const dd=deg(sector(E.arcs));
  ok('قطب‌نما در دسترس نیست: بدون هیچ پیامی و ناحیه‌ی زرد مثل قبل رو به بالا',!/قطب‌نما/.test(E.els['#hdg']._t)&&(dd<3||dd>357)&&E.els['.fwd'].hidden===false,E.els['#hdg']._t+' | '+dd.toFixed(1));
  E.step(10);
  ok('و کالیبراسیون خودکار همچنان کامل تمام می‌شود',window.__dh.state.cal.done);
  E.els['#go'].onclick();
  console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های رادار گذشتند (DOM و سنسور ساختگی)');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
