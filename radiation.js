/* تشعشع‌یاب تقریبی: رابط، دوربین پوشانده‌شده، کالیبراسیون و حکم.
   هشدار: دزیمتر نیست؛ نتیجه‌ی «بدون افزایش» به‌معنی سالم بودن محیط نیست. */
(()=>{
'use strict';
const RC=window.RadiationCore;if(!RC)return;
const $=(s,r=document)=>r.querySelector(s);
const fa=(n,d=0)=>(+n).toFixed(d).replace(/\d/g,x=>'۰۱۲۳۴۵۶۷۸۹'[x]).replace('.','٫');
const nowS=()=>performance.now()/1000;
const BKEY='didehban-rad-base',HKEY='didehban-rad-hist';

/* ---------- ظاهر ---------- */
const css=document.createElement('style');
css.textContent=`
#bRad{width:100%;min-height:60px;border:1px solid var(--amber);border-radius:12px;background:var(--panel);font-size:17px;font-weight:800}
#radApp{position:fixed;inset:0;z-index:30;background:var(--ink);color:var(--bone);overflow:auto;padding:12px 16px calc(24px + env(safe-area-inset-bottom));display:none}
#radApp.on{display:block}
#radApp .in{max-width:480px;margin:0 auto;display:grid;gap:12px}
#radApp h2{margin:0;font-size:24px}
#radApp .hd{display:flex;justify-content:space-between;align-items:center}
#radApp button,#radApp select{font:inherit;color:inherit;min-height:48px;border-radius:10px;border:1px solid var(--rust);background:var(--panel);padding:0 12px}
#radApp button:disabled{color:var(--dim);opacity:.6}
#rdWarn{padding:12px;border-radius:12px;background:var(--panel);border-inline-start:6px solid var(--signal);font-size:14.5px}
#rdWarn b{color:var(--amber)}
#rdSteps{margin:0;padding-inline-start:22px;font-size:14.5px;color:var(--bone)}
#rdSteps li{margin:2px 0}
#rdRow{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#rdGo,#rdMeas{min-height:60px;font-size:18px;font-weight:900}
#rdGo{background:var(--signal);color:#190503;border:0}
#rdMeas{background:var(--bone);color:var(--ink);border:0}
#rdBar{height:10px;background:var(--panel);border-radius:6px;overflow:hidden;border:1px solid var(--rust)}
#rdBar i{display:block;height:100%;width:0;background:var(--amber);transition:width .25s}
#rdLive{font-size:15px;min-height:3.4em}
#rdPrev{width:100%;aspect-ratio:4/3;background:#000;border-radius:10px;border:2px solid var(--rust);display:block;image-rendering:pixelated}
#rdPrev.hit{border-color:var(--signal)}
#rdStat{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;font-size:14px;margin:0}
#rdStat dd{margin:0;font-weight:700}
#rdChart{width:100%;height:110px;background:#000;border-radius:10px}
#rdVerdict{padding:14px;border-radius:12px;background:var(--panel);border-inline-start:6px solid var(--dim);display:none}
#rdVerdict.on{display:block}
#rdVerdict b{font-size:20px;display:block}
#rdVerdict.warn{border-color:var(--amber)}#rdVerdict.alarm{border-color:var(--signal)}
#rdVerdict small{display:block;color:var(--dim);margin-top:6px}
#rdHist{list-style:none;margin:0;padding:0;font-size:13px;color:var(--dim)}#rdHist li{padding:4px 0;border-bottom:1px solid var(--rust)}
#rdMsg{font-size:14px;color:var(--dim);margin:0}
#rdSel{width:100%}
`;
document.head.appendChild(css);

const app=document.createElement('div');app.id='radApp';
app.innerHTML=`<div class="in">
 <div class="hd"><h2>تشعشع‌یاب تقریبی</h2><button id="rdClose">بستن</button></div>
 <div id="rdWarn"><b>این دزیمتر نیست.</b> سنسور دوربین فقط در دُزهای نسبتاً بالا واکنش نشان می‌دهد و کالیبره‌ی دُز نیست؛ خروجی «µSv/h» نمی‌دهد. «افزایش دیده نشد» هرگز یعنی «محیط سالم است» نیست. برای ایمنی به دزیمتر واقعی و مراجع رسمی تکیه کن.</div>
 <ol id="rdSteps">
  <li>لنز دوربین پشت را کاملاً با نوار سیاه ضخیم و روی آن فویل آلومینیومی بپوشان. نور نباید بنشیند.</li>
  <li>گوشی را ثابت و دور از گرما بگذار و در جایی که فکر می‌کنی عادی است کالیبره کن.</li>
  <li>بعد از کالیبراسیون، همان گوشی با همان پوشش را به محل مورد نظر ببر و اندازه‌گیری کن.</li>
 </ol>
 <label>مدت کالیبراسیون (بیشتر = دقیق‌تر)<select id="rdSel"><option value="120">۲ دقیقه (سریع، ضعیف)</option><option value="300" selected>۵ دقیقه</option><option value="600">۱۰ دقیقه (بهتر)</option></select></label>
 <label id="rdSavedBox" hidden><input type="checkbox" id="rdUseSaved"> استفاده از پایه‌ی ذخیره‌شده (فقط نویز را دوباره بسنج؛ فقط برای همین گوشی و رزولوشن و دمای مشابه)</label>
 <div id="rdRow"><button id="rdGo">شروع کالیبراسیون</button><button id="rdMeas" disabled>شروع اندازه‌گیری</button></div>
 <div id="rdBar" aria-hidden="true"><i></i></div>
 <div id="rdLive" aria-live="polite">آماده.</div>
 <canvas id="rdPrev" width="160" height="120"></canvas>
 <dl id="rdStat"></dl>
 <canvas id="rdChart"></canvas>
 <section id="rdVerdict" aria-live="polite"></section>
 <div class="seg" id="rdRow2" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button id="rdSave" disabled>ذخیره‌ی پایه</button><button id="rdStop" disabled>توقف</button></div>
 <p id="rdMsg"></p>
 <ul id="rdHist"></ul>
</div>`;
document.body.appendChild(app);
const openBtn=document.createElement('button');openBtn.id='bRad';openBtn.textContent='تشعشع‌یاب تقریبی (دوربین پوشانده‌شده)';
const nav=$('.actions');nav.parentNode.insertBefore(openBtn,nav);

/* ---------- وضعیت ---------- */
const ST={stream:null,track:null,timer:null,det:null,vid:null,cv:document.createElement('canvas'),lastCT:-1,
  wake:null,res:'',expo:'',tCal:0,tMeas:0,saveCal:null};
ST.cx=ST.cv.getContext('2d',{willReadFrequently:true});
const prev=$('#rdPrev'),pg=prev.getContext('2d'),pimg=pg.createImageData(160,120);
const REASON={light:'نور به سنسور می‌رسد؛ پوشش را کامل کن',jump:'روشنایی ناگهان تغییر کرد (نشت نور یا نوردهی خودکار)',noisy:'نوفه‌ی ناگهانی؛ فریم کنار گذاشته شد',size:'اندازه‌ی تصویر عوض شد؛ دوباره کالیبره کن'};
const PHASE={idle:'آماده',noise:'کالیبراسیون ۱: اندازه‌گیری نوفه و پیکسل‌های داغ',baseline:'کالیبراسیون ۲: شمارش پایه',ready:'کالیبره شد؛ می‌توانی اندازه‌گیری را شروع کنی',measure:'در حال اندازه‌گیری'};
const VERD={
  wait:{t:'هنوز زود است',x:'حداقل ۶۰ ثانیه‌ی معتبر اندازه‌گیری لازم است؛ هرچه بیشتر، قابل‌اتکاتر.',c:''},
  nocal:{t:'کالیبراسیون کامل نیست',x:'اول کالیبراسیون را تمام کن.',c:''},
  badsensor:{t:'این دوربین مناسب نیست',x:'بیش از ۸٪ پیکسل‌ها داغ یا ناپایدارند.',c:'warn'},
  unstable:{t:'پایه ناپایدار بود',x:'شمارش پایه یکنواخت نبود (دما، نور یا نوردهی خودکار). گوشی را خنک و ثابت نگه دار، پوشش را بررسی کن و دوباره کالیبره کن.',c:'warn'},
  baseline:{t:'نزدیک به پایه‌ی کالیبره‌شده',x:'افزایشی نسبت به محل کالیبراسیون دیده نشد. این یعنی «چیزی دیده نشد»، نه «محیط سالم است»: حساسیت این روش پایین است و اگر محل کالیبراسیون خودش آلوده بوده، مقایسه بی‌معناست.',c:''},
  possible:{t:'افزایش احتمالی',x:'نشانه‌ی ضعیف است و هنوز قابل‌اتکا نیست. مدت را بیشتر کن و دوباره بسنج. نویز گرمایی و نشت نور هم می‌توانند همین را بسازند.',c:'warn'},
  elevated:{t:'افزایش معنادار نسبت به پایه',x:'نرخ شمارش از پایه بیشتر است. علت می‌تواند منبع تابش باشد، ولی نشت نور، گرم‌شدن گوشی و نوفه‌ی مدل‌نشده هم همین را می‌دهند. اندازه‌گیری را دور از آن محل تکرار کن. اگر نگران منبع خطرناکی هستی: فاصله بگیر، چیزی را لمس نکن و به مراجع مسئول خبر بده.',c:'alarm'}
};

/* ---------- ابزارها ---------- */
const loadJ=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'')||d}catch{return d}};
const saveJ=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
function toastMsg(t){const e=$('#toast');if(!e)return;e.textContent=t;e.classList.add('on');setTimeout(()=>e.classList.remove('on'),2800)}
function setMsg(t){$('#rdMsg').textContent=t||''}
function refreshSaved(){
  const b=loadJ(BKEY,null);
  $('#rdSavedBox').hidden=!b;
  if(b)$('#rdSavedBox').lastChild.textContent=' استفاده از پایه‌ی ذخیره‌شده ('+fa(b.w)+'×'+fa(b.h)+'، '+new Date(b.ts).toLocaleDateString('fa-IR')+'؛ فقط نویز را دوباره بسنج. فقط برای همین گوشی و دمای مشابه)';
}
function dl(k,v){const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=v;return[a,b]}

/* ---------- دوربین ---------- */
async function openCam(){
  if(window.__dh&&window.__dh.running())window.__dh.stop();
  const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:15}},audio:false});
  ST.stream=st;ST.track=st.getVideoTracks()[0];
  const v=document.createElement('video');v.muted=true;v.playsInline=true;v.srcObject=st;await v.play();ST.vid=v;
  // نوردهی دستی با بیشینه‌ی ISO/زمان نوردهی (اگر مرورگر اجازه بدهد) برای حساسیت بیشتر
  let cap={};try{cap=ST.track.getCapabilities?ST.track.getCapabilities():{}}catch{}
  const adv=[];
  if(cap.torch)adv.push({torch:false});
  let manual=false;
  if(cap.exposureMode&&cap.exposureMode.includes('manual')){
    const a={exposureMode:'manual'};
    if(cap.exposureTime)a.exposureTime=cap.exposureTime.max;
    if(cap.iso)a.iso=cap.iso.max;
    try{await ST.track.applyConstraints({advanced:[a]});manual=true}catch{}
  }
  for(const c of adv){try{await ST.track.applyConstraints({advanced:[c]})}catch{}}
  ST.expo=manual?'دستی (بیشینه ISO و زمان نوردهی)':'خودکار (مرورگر کنترل دستی نمی‌دهد)';
  ST.res=v.videoWidth+'×'+v.videoHeight;
  try{if('wakeLock' in navigator)ST.wake=await navigator.wakeLock.request('screen')}catch{}
}
function closeCam(){
  clearInterval(ST.timer);ST.timer=null;
  if(ST.stream)ST.stream.getTracks().forEach(t=>t.stop());
  ST.stream=ST.track=ST.vid=null;
  try{ST.wake&&ST.wake.release()}catch{};ST.wake=null;
}
function tick(){
  const v=ST.vid;if(!v||v.readyState<2||v.currentTime===ST.lastCT)return;ST.lastCT=v.currentTime;
  let w=v.videoWidth,h=v.videoHeight;if(!w||!h)return;
  if(ST.ow!==w||ST.oh!==h){ST.cv.width=w;ST.cv.height=h;ST.ow=w;ST.oh=h;ST.luma=new Uint8Array(w*h)}
  ST.cx.drawImage(v,0,0,w,h);
  const d=ST.cx.getImageData(0,0,w,h).data;
  RC.lumaFromRGBA(d,ST.luma);
  const r=ST.det.push(ST.luma,w,h,nowS());
  drawPrev(w,h);
  ui(r);
}
function drawPrev(w,h){
  const o=pimg.data,L=ST.luma,gain=12;
  for(let y=0;y<120;y++){const sy=((y+.5)*h/120)|0;
    for(let x=0;x<160;x++){const v=Math.min(255,L[sy*w+(((x+.5)*w/160)|0)]*gain),p=(y*160+x)*4;o[p]=o[p+1]=o[p+2]=v;o[p+3]=255}}
  pg.putImageData(pimg,0,0);
}

/* ---------- رابط ---------- */
function drawChart(){
  const c=$('#rdChart'),w=c.clientWidth,h=c.clientHeight;if(!w)return;
  if(c.width!==w){c.width=w;c.height=h}
  const g=c.getContext('2d');g.clearRect(0,0,w,h);
  const A=ST.det.phase==='measure'||ST.det.meas.bins.length?ST.det.meas.bins:ST.det.base.bins;
  const b=A.slice(-30);if(!b.length)return;
  const mx=Math.max(3,...b.map(x=>x.n)),bw=w/30;
  g.fillStyle='#ffb23e';
  b.forEach((x,i)=>{const bh=x.n/mx*(h-18);g.fillRect(i*bw+1,h-14-bh,bw-2,Math.max(1,bh))});
  g.fillStyle='#a8958a';g.font='11px sans-serif';g.fillText('شمارش در هر ۱۰ ثانیه (آخرین ۳۰ پنجره)',4,11);
}
function ui(r){
  const D=ST.det;if(!D)return;
  $('#rdBar i').style.width=Math.round(r.progress*100)+'%';
  let live=PHASE[D.phase]||'';
  if(!r.valid&&r.reason)live+=' — '+(REASON[r.reason]||r.reason);
  if(r.lost)live+=' — پوشش از دست رفته؛ تا پوشاندن دوباره زمان معتبر ثبت نمی‌شود';
  $('#rdLive').textContent=live;
  prev.classList.toggle('hit',!!r.ev);
  const A=D.phase==='measure'?D.meas:D.base;
  if(!ST.rt||nowS()-ST.rt>1){ST.cache=D.result();ST.rt=nowS()} // محاسبه‌ی آماری سنگین؛ ثانیه‌ای یک بار
  const res=ST.cache;
  const s=$('#rdStat');s.textContent='';
  const rows=[['رویدادهای ثبت‌شده',fa(A.N)+' در '+fa(A.T/60,1)+' دقیقه'],
    ['میانگین روشنایی',fa(r.mean,1)+' از ۲۵۵ (آستانه رویداد: '+fa(r.thr)+')'],
    ['پیکسل داغ کنار گذاشته‌شده',fa(r.maskFrac*100,2)+'٪'],
    ['نوردهی',ST.expo||'—'],['رزولوشن',ST.res||'—']];
  if(D.base.E>0)rows.push(['پایه',fa(D.base.N)+' رویداد در '+fa(D.base.T/60,1)+' دقیقه'+(D.base.saved?' (ذخیره‌شده)':'')]);
  if(D.phase==='measure'||D.meas.T>0)rows.push(['نرخ اندازه‌گیری',isFinite(res.perMin1)?fa(res.perMin1,2)+' در دقیقه':'—']);
  for(const[k,v]of rows)s.append(...dl(k,v));
  drawChart();
  $('#rdMeas').disabled=!(D.phase==='ready'||D.phase==='measure');
  $('#rdMeas').textContent=D.phase==='measure'?'شروع دوباره‌ی اندازه‌گیری':'شروع اندازه‌گیری';
  $('#rdSave').disabled=!(D.phase==='ready'||D.phase==='measure');
  if(D.phase==='measure')verdict(res);
}
function verdict(res){
  const V=VERD[res.code]||VERD.wait,e=$('#rdVerdict');
  e.className='on '+V.c;e.textContent='';
  const b=document.createElement('b');b.textContent=V.t;e.appendChild(b);
  const p=document.createElement('span');p.textContent=V.x;e.appendChild(p);
  const sm=document.createElement('small');
  if(isFinite(res.p))sm.textContent='رویداد اندازه‌گیری: '+fa(res.N1)+'، پایه: '+fa(res.N0)+'، مقدار p ≈ '+res.p.toExponential(1).replace(/\d/g,x=>'۰۱۲۳۴۵۶۷۸۹'[x])+
    (res.needN?'. با این پایه و مدت، حداقل ≈ '+fa(res.needN)+' رویداد لازم بود تا «افزایش معنادار» اعلام شود (تقریباً '+fa(res.needRatio,1)+' برابر پایه).':'');
  else sm.textContent='زمان معتبر اندازه‌گیری: '+fa(res.T1)+' ثانیه';
  e.appendChild(sm);
  ST.lastRes=res;
}
function histRender(){
  const h=loadJ(HKEY,[]),ul=$('#rdHist');ul.textContent='';
  for(const x of h){const li=document.createElement('li');li.textContent=x;ul.appendChild(li)}
}
function histPush(res){
  if(!res||res.code==='nocal')return;
  const h=loadJ(HKEY,[]);
  h.unshift(new Date().toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})+' — '+(VERD[res.code]?VERD[res.code].t:res.code)+' ('+fa(res.N1)+' رویداد در '+fa(res.T1/60,1)+' دقیقه)');
  saveJ(HKEY,h.slice(0,10));histRender();
}

/* ---------- کنترل‌ها ---------- */
async function begin(){
  setMsg('');
  try{if(!ST.stream)await openCam()}catch{setMsg('دسترسی به دوربین داده نشد.');return}
  const saved=$('#rdUseSaved').checked?loadJ(BKEY,null):null;
  const use=saved&&saved.w===ST.vid.videoWidth&&saved.h===ST.vid.videoHeight?saved:null;
  if(saved&&!use)setMsg('رزولوشن با پایه‌ی ذخیره‌شده فرق دارد؛ کالیبراسیون کامل انجام می‌شود.');
  ST.det=new RC.RadiationDetector({calSec:+$('#rdSel').value});ST.rt=0;
  ST.det.startCalibration(use);ST.lastRes=null;$('#rdVerdict').className='';
  clearInterval(ST.timer);ST.timer=setInterval(tick,100);
  $('#rdStop').disabled=false;$('#rdGo').textContent='کالیبراسیون از نو';
}
function stopAll(){
  if(ST.det&&ST.det.phase==='measure')histPush(ST.det.result());
  closeCam();$('#rdStop').disabled=true;$('#rdMeas').disabled=true;$('#rdSave').disabled=true;
  $('#rdLive').textContent='متوقف شد. برای ادامه کالیبراسیون را دوباره شروع کن (پوشش و دمای ثابت).';
  $('#rdBar i').style.width='0';ST.det=null;
}
$('#bRad').onclick=()=>{
  if(window.__dh&&window.__dh.running())window.__dh.stop();
  refreshSaved();histRender();app.classList.add('on');
};
$('#rdGo').onclick=begin;
$('#rdMeas').onclick=()=>{
  if(!ST.det)return;
  if(ST.det.phase==='measure')histPush(ST.det.result());
  if(ST.det.startMeasure()){$('#rdVerdict').className='';setMsg('اندازه‌گیری شروع شد. گوشی را حرکت نده و پوشش را دست نزن.')}
};
$('#rdSave').onclick=()=>{
  if(!ST.det)return;const b=ST.det.exportBaseline();
  if(!(b.E0>0)){setMsg('پایه‌ای برای ذخیره وجود ندارد.');return}
  saveJ(BKEY,b);refreshSaved();toastMsg('پایه ذخیره شد');
};
$('#rdStop').onclick=stopAll;
$('#rdClose').onclick=()=>{stopAll();app.classList.remove('on')};
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'&&ST.stream&&!ST.wake){navigator.wakeLock&&navigator.wakeLock.request('screen').then(w=>ST.wake=w).catch(()=>{})}
});
})();
