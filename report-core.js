/* سازنده‌ی گزارش کامل رادار: داده‌ی نشست → یک فایل HTML مستقل (با نمودار SVG و داده‌ی خام JSON داخل خودش).
   بدون وابستگی به مرورگر؛ قابل تست در Node. همه‌ی متن‌ها escape می‌شوند. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ReportCore=factory();})(typeof self!=='undefined'?self:this,function(){
'use strict';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pd=s=>String(s).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const num=(x,d=0)=>x==null||!isFinite(x)?'—':pd((+x).toFixed(d)).replace('.','٫');
const LV=['امن','مشکوک','خطر نزدیک','فرار کن'];
const TYPES={approach:'نزدیک‌شونده',alert:'هشدار',jump:'پرش/ضربه',cal:'کالیبراسیون',mag:'مغناطیس',sound:'صدا',feedback:'بازخورد',option:'تنظیم',brain:'مغز',info:'یادداشت'};
function fmtDur(s){s=Math.max(0,Math.round(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return pd((h?h+' ساعت و ':'')+(m||h?m+' دقیقه و ':'')+x+' ثانیه')}
function clock(iso){try{return pd(new Date(iso).toLocaleString('fa-IR'))}catch{return esc(iso)}}

/* خلاصه‌ی آماری از نمونه‌های یک‌هرتزی و رویدادها */
function summarize(samples,events){
  const S=samples||[],E=events||[],out={dur:0,peakThreat:0,peakLevel:0,secPerLevel:[0,0,0,0],maxCount:0,minTau:null,approachEvents:0,jumpEvents:0,alerts:0,vibActiveSec:0,camActiveSec:0};
  if(S.length)out.dur=Math.max(0,S[S.length-1].t-S[0].t)+1;
  for(const s of S){
    out.peakThreat=Math.max(out.peakThreat,s.thr||0);const lv=Math.min(3,Math.max(0,s.lv||0));out.peakLevel=Math.max(out.peakLevel,lv);out.secPerLevel[lv]++;
    out.maxCount=Math.max(out.maxCount,s.n||0);if(s.tau!=null)out.minTau=out.minTau==null?s.tau:Math.min(out.minTau,s.tau);
    if(s.v>.3)out.vibActiveSec++;if(s.c>.3)out.camActiveSec++;
  }
  for(const e of E){if(e.type==='approach')out.approachEvents++;else if(e.type==='jump')out.jumpEvents++;else if(e.type==='alert')out.alerts++}
  return out;
}
function down(a,n){if(a.length<=n)return a;const k=a.length/n,o=[];for(let i=0;i<n;i++){const s=Math.floor(i*k),e=Math.floor((i+1)*k);let m=a[s];for(let j=s;j<e;j++)if((a[j].thr||0)>(m.thr||0))m=a[j];o.push(m)}return o}
/* نمودار: امتیاز تهدید (خط)، سطح هشدار (نوار پس‌زمینه) و تعداد نزدیک‌شونده (پله) */
function chart(samples){
  const W=720,H=220,P={l:34,r:8,t:10,b:22};
  if(!samples||samples.length<2)return'<p class="mut">داده‌ی کافی برای نمودار نیست.</p>';
  const s=down(samples,520),t0=s[0].t,t1=s[s.length-1].t||t0+1,X=t=>P.l+(t-t0)/Math.max(1,t1-t0)*(W-P.l-P.r),Y=v=>P.t+(1-v)*(H-P.t-P.b);
  const cols=['transparent','#d8a93a33','#e07b3a44','#d9432a55'];let bands='';
  for(let i=0;i<s.length;i++){const lv=Math.min(3,s[i].lv||0);if(!lv)continue;const x0=X(s[i].t),x1=X(s[Math.min(s.length-1,i+1)].t);bands+=`<rect x="${x0.toFixed(1)}" y="${P.t}" width="${Math.max(1,x1-x0).toFixed(1)}" height="${H-P.t-P.b}" fill="${cols[lv]}"/>`}
  let line='';s.forEach((p,i)=>{line+=(i?'L':'M')+X(p.t).toFixed(1)+' '+Y(Math.min(1,p.thr||0)).toFixed(1)});
  const mx=Math.max(1,...s.map(p=>p.n||0));let steps='';s.forEach((p,i)=>{const y=Y((p.n||0)/mx*.9);steps+=(i?'L':'M')+X(p.t).toFixed(1)+' '+y.toFixed(1)});
  let grid='';for(let g=0;g<=4;g++){const y=Y(g/4);grid+=`<line x1="${P.l}" x2="${W-P.r}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#8884" stroke-width="1"/><text x="${P.l-4}" y="${(y+4).toFixed(1)}" text-anchor="end" font-size="10" fill="currentColor">${pd(g*25)}</text>`}
  let ticks='';const n=5;for(let i=0;i<=n;i++){const t=t0+(t1-t0)*i/n;ticks+=`<text x="${X(t).toFixed(1)}" y="${H-6}" text-anchor="middle" font-size="10" fill="currentColor">${pd(Math.round((t-t0)/60))}د</text>`}
  return`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="نمودار امتیاز تهدید و تعداد نزدیک‌شونده در زمان" style="width:100%;height:auto;direction:ltr">${bands}${grid}<path d="${line}" fill="none" stroke="#d9432a" stroke-width="2"/><path d="${steps}" fill="none" stroke="#2a7fd9" stroke-width="1.5" stroke-dasharray="4 3"/>${ticks}</svg>
<p class="mut">خط قرمز: امتیاز تهدید (۰ تا ۱۰۰٪) · خط‌چین آبی: تعداد نزدیک‌شونده (حداکثر ${pd(mx)}) · نوار رنگی: سطح هشدار (زرد مشکوک، نارنجی خطر نزدیک، قرمز فرار کن)</p>`;
}
function hoursChart(h){
  if(!h||!h.length)return'';const W=720,H=110,bw=W/24,mx=Math.max(1,...h.map(x=>x.obsSec));
  let b='';h.forEach(x=>{const oh=x.obsSec/mx*(H-26),ah=x.activeSec/mx*(H-26),X=x.h*bw;
    b+=`<rect x="${(X+2).toFixed(1)}" y="${(H-16-oh).toFixed(1)}" width="${(bw-4).toFixed(1)}" height="${oh.toFixed(1)}" fill="#8886"/><rect x="${(X+2).toFixed(1)}" y="${(H-16-ah).toFixed(1)}" width="${(bw-4).toFixed(1)}" height="${ah.toFixed(1)}" fill="#d9432a"/><text x="${(X+bw/2).toFixed(1)}" y="${H-3}" text-anchor="middle" font-size="9" fill="currentColor">${pd(x.h)}</text>`});
  return`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;direction:ltr" role="img" aria-label="فعالیت ساعت به ساعت">${b}</svg><p class="mut">خاکستری: زمان پایش در هر ساعت · قرمز: زمانی که فعالیت دیده شد. مغز از همین الگو «غیرعادی برای این ساعت» را می‌سنجد.</p>`;
}
const row=(k,v)=>`<tr><th>${esc(k)}</th><td>${v}</td></tr>`;
const sec=(id,t,body)=>`<section id="${id}"><h2>${esc(t)}</h2>${body}</section>`;
function verdict(sum){
  if(sum.peakLevel>=3)return{c:'bad',t:'در این نشست سطح «فرار کن» رسید.'};
  if(sum.peakLevel===2)return{c:'warn',t:'در این نشست سطح «خطر نزدیک» رسید.'};
  if(sum.peakLevel===1||sum.approachEvents)return{c:'warn',t:'نشانه‌های ضعیف یا نزدیک‌شونده دیده شد.'};
  return{c:'ok',t:'نشانه‌ی قابل‌توجهی دیده نشد. این به معنی امن بودن محیط نیست؛ حساسیت روش محدود است.'};
}

function build(d){
  d=d||{};const meta=d.meta||{},S=d.samples||[],E=(d.events||[]).slice().sort((a,b)=>(a.t||0)-(b.t||0)),sum=summarize(S,E),v=verdict(sum);
  const gen=meta.generated||new Date().toISOString(),stamp=gen.replace(/[-:T]/g,'').slice(0,12);
  let body='';
  body+=sec('sum','خلاصه',`<div class="v ${v.c}">${esc(v.t)}</div><table>
    ${row('زمان گزارش',clock(gen))}${row('مدت پایش',fmtDur(sum.dur||meta.durationSec))}
    ${row('بیشینه‌ی امتیاز تهدید',num(sum.peakThreat*100)+'٪ ('+esc(LV[sum.peakLevel])+')')}
    ${row('زمان در هر سطح',LV.map((n,i)=>esc(n)+': '+fmtDur(sum.secPerLevel[i])).join(' · '))}
    ${row('بیشینه‌ی هم‌زمان نزدیک‌شونده',num(sum.maxCount))}${row('کمترین زمان تا نزدیک‌شدن کامل',sum.minTau==null?'—':num(sum.minTau)+' ثانیه')}
    ${row('رویدادهای نزدیک‌شونده / پرش‌وضربه / هشدار',num(sum.approachEvents)+' / '+num(sum.jumpEvents)+' / '+num(sum.alerts))}
    ${row('ثانیه‌های لرزش فعال / دوربین فعال',num(sum.vibActiveSec)+' / '+num(sum.camActiveSec))}</table>`);
  body+=sec('chart','روند زمانی',chart(S));
  const evRows=E.slice(-200).map(e=>`<tr><td>${pd(Math.round(e.t||0))}ث</td><td>${esc(TYPES[e.type]||e.type)}</td><td>${esc(e.text)}</td></tr>`).join('');
  body+=sec('ev','رویدادها'+(E.length>200?' (۲۰۰ مورد آخر از '+pd(E.length)+')':''),E.length?`<table class="ev"><thead><tr><th>زمان از شروع</th><th>نوع</th><th>شرح</th></tr></thead><tbody>${evRows}</tbody></table>`:'<p class="mut">رویدادی ثبت نشد.</p>');
  const tr=d.tracks||[];
  body+=sec('tr','رد‌پاهای ردیابی‌شده (آخرین وضعیت)',tr.length?`<table class="ev"><thead><tr><th>#</th><th>وضعیت</th><th>فاصله</th><th>سرعت</th><th>تا نزدیک‌شدن</th><th>قامت</th><th>ارتفاع</th></tr></thead><tbody>${tr.map((x,i)=>`<tr><td>${pd(i+1)}</td><td>${esc(x.state)}</td><td>${x.dist==null?'—':(x.distFar?'≥':'≈')+num(x.dist,1)+' m'}</td><td>${x.speed==null?'—':num(x.speed,1)+' m/s'}</td><td>${x.tau==null?'—':num(x.tau)+' ث'}</td><td>${esc(x.posture||'')}</td><td>${esc(x.elev||'')}</td></tr>`).join('')}</tbody></table>`:'<p class="mut">رد‌پایی در پایان نشست فعال نبود.</p>');
  const vb=d.vib||{};
  body+=sec('vib','لرزش زمین',`<table>${row('آخرین نوع',esc(vb.cls||'—'))}${row('ریتم',vb.f?num(vb.f*60)+' قدم در دقیقه':'—')}${row('سرعت تخمینی',vb.speed?num(vb.speed,1)+' m/s':'—')}${row('روند',esc(vb.approach||'—'))}${row('پرش یا ضربه‌ی اخیر',vb.jump?'بله':'خیر')}${row('کف نوفه‌ی کالیبره',vb.sigma!=null?num(vb.sigma,3)+' m/s²':'—')}</table>`);
  const an=d.anomaly||{};
  body+=sec('an','ثبت ناهنجاری مغناطیسی و صدا',`<table>${row('هم‌زمان با رادار اجرا شد',an.together?'بله':'خیر')}${row('در حال ثبت',an.running?'بله':'خیر')}${row('رویدادهای ثبت‌شده',num((an.events||[]).length))}</table>${(an.events||[]).length?`<table class="ev"><thead><tr><th>زمان</th><th>نوع</th><th>شرح</th></tr></thead><tbody>${an.events.slice(0,30).map(e=>`<tr><td>${esc(e.time||'')}</td><td>${esc(e.kind==='mag'?'مغناطیس':e.kind==='heading'?'قطب‌نما':e.kind==='silence'?'سکوت':'صدا')}</td><td>${esc(e.text||'')}</td></tr>`).join('')}</tbody></table>`:''}`);
  const br=d.brain;
  if(br){
    const sm=br.summary||{};
    body+=sec('brain','مغز یادگیرنده',`<table>${row('وضعیت',sm.drift?'رانش دیده شد (تقویت خاموش)':sm.ready?'قابل‌اتکا':'در حال یادگیری')}
      ${row('نمونه‌های برچسب‌خورده (مثبت/منفی)',num(sm.labeled)+' ('+num(sm.pos)+' / '+num(sm.neg)+')')}${row('دقت متوازن (ارزیابی پیش‌ازآموزش)',sm.balAcc!=null?num(sm.balAcc*100)+'٪':'—')}
      ${row('نمونه‌های «عادی» برای خودرمزگذار',num(sm.normalSamples))}${row('نشست‌ها',num(sm.sessions))}${row('بازخورد کاربر (درست/کاذب)',num(sm.feedbackOk)+' / '+num(sm.feedbackBad))}
      ${row('آخرین تقویت و احتمال',br.last?num(br.last.boost*100)+'٪ · p='+num(br.last.p,2)+(br.last.novelty!=null?' · تازگی '+num(br.last.novelty,2):''):'—')}
      ${row('دلیل‌های اصلی آخرین ارزیابی',(br.explain&&br.explain.length)?br.explain.map(x=>esc(x.name)).join('، '):'—')}</table>
      ${hoursChart(sm.hours)}<p class="mut">برچسب‌ها واقعی نیستند؛ از هم‌نظری چند حسگر ساخته می‌شوند. تا وقتی «قابل‌اتکا» نشده، مغز هیچ اثری روی هشدار ندارد و حتی بعد از آن فقط می‌تواند حساسیت را کمی بالا ببرد.</p>`);
  }
  const lr=d.learner;
  if(lr)body+=sec('lr','حافظه‌ی الگوها',`<table>${row('رد‌پاهای ثبت‌شده',num(lr.count))}${row('منابع ماشینی شناخته‌شده',num((lr.machines||[]).length)+((lr.machines||[]).length?' ('+lr.machines.map(f=>num(f,1)+'Hz').join('، ')+')':''))}${row('نشست‌ها',num(lr.sessions))}</table>`);
  const dg=d.diag;
  if(dg)body+=sec('diag','عیب‌یابی',`<div class="v ${dg.overall==='fail'?'bad':dg.overall==='warn'?'warn':'ok'}">${esc(dg.text||'')} · امتیاز ${num(dg.score)}</div><table class="ev"><thead><tr><th>بخش</th><th>وضعیت</th><th>جزئیات و راه‌حل</th></tr></thead><tbody>${(dg.checks||[]).map(c=>`<tr class="s-${esc(c.status)}"><td>${esc(c.name)}</td><td>${esc({fail:'مشکل',warn:'هشدار',ok:'سالم',info:'اطلاع',na:'—'}[c.status]||c.status)}</td><td>${esc(c.detail)}${c.advice?'<br><b>'+esc(c.advice)+'</b>':''}</td></tr>`).join('')}</tbody></table>`);
  const dv=d.device||{};
  body+=sec('dev','دستگاه و تنظیمات',`<table>${row('مرورگر/سیستم',esc(dv.ua||'—'))}${row('صفحه',esc(dv.screen||'—'))}${row('منطقه‌ی زمانی',esc(dv.tz||'—'))}${row('نسخه‌ی برنامه',esc(meta.version||'—'))}${row('تنظیمات',esc(JSON.stringify(d.config||{})))}</table>`);
  body+=sec('lim','فرض‌ها و محدودیت‌ها',`<ul><li>این گزارش از حسگرهای معمولی گوشی ساخته شده و جایگزین ابزار حرفه‌ای امنیتی نیست؛ «نبودِ نشانه» به معنی امن بودن نیست.</li>
    <li>فاصله و سرعت با فرض عرض بدن ۰٫۵ متر و دوربین تک‌چشمی تخمین زده می‌شوند و دقیق نیستند.</li>
    <li>شمارش چند نفر از روی لرزش قابل اتکا نیست؛ تعداد نزدیک‌شونده‌ها اساساً از تصویر می‌آید.</li>
    <li>تشخیص کف/سقف از شیب گوشی و جای جسم در تصویر حدس زده می‌شود.</li>
    <li>مغز یادگیرنده با برچسب‌های خودکار آموزش می‌بیند؛ بازخورد شما (درست/کاذب) مهم‌ترین منبع واقعی آن است.</li></ul>`);
  const raw=JSON.stringify(d).replace(/</g,'\\u003c').replace(/\u2028|\u2029/g,'');
  const html=`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>گزارش دیده‌بان — ${esc(clock(gen))}</title>
<style>:root{color-scheme:light dark;--bg:#fbf7f2;--fg:#201814;--mut:#6d5f55;--line:#d8cdc2;--ok:#2f7d4f;--warn:#b7791f;--bad:#c0392b}@media(prefers-color-scheme:dark){:root{--bg:#171110;--fg:#efe6dc;--mut:#a8958a;--line:#3a2c27}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.8 system-ui,'Vazirmatn',Tahoma,sans-serif;padding:16px;max-width:860px;margin-inline:auto}h1{font-size:24px;margin:0 0 4px}h2{font-size:18px;margin:26px 0 8px;border-bottom:1px solid var(--line);padding-bottom:4px}
table{width:100%;border-collapse:collapse;margin:6px 0}th,td{border-bottom:1px solid var(--line);padding:5px 6px;text-align:start;vertical-align:top}th{width:38%;color:var(--mut);font-weight:600}table.ev th{width:auto}.mut{color:var(--mut);font-size:13px}
.v{padding:10px 12px;border-radius:10px;border-inline-start:6px solid var(--mut);background:#8881;font-weight:700;margin:6px 0}.v.ok{border-color:var(--ok)}.v.warn{border-color:var(--warn)}.v.bad{border-color:var(--bad)}tr.s-fail td:nth-child(2){color:var(--bad);font-weight:700}tr.s-warn td:nth-child(2){color:var(--warn);font-weight:700}
@media print{body{max-width:none}}</style></head><body><h1>گزارش کامل رادار دیده‌بان</h1><p class="mut">فایل مستقل؛ بدون اینترنت باز می‌شود. برای PDF از چاپ مرورگر استفاده کن.</p>${body}
<script type="application/json" id="raw">${raw}</script></body></html>`;
  return{html,json:JSON.stringify(d),filename:'didehban-report-'+stamp+'.html',summary:sum};
}
return{build,summarize,chart,esc};
});
