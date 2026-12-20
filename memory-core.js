/* حافظه‌ی یکپارچه‌ی یادگیری: همه‌ی چیزهایی که برنامه یاد می‌گیرد (مغز، الگوهای ردیاب، تشخیص نوع نزدیک‌شونده)
   در «یک پاکت» و زیر «یک کلید» ذخیره می‌شود تا هر بار از صفر شروع نشود و قابل پشتیبان‌گیری و بازیابی باشد.
   - مهاجرت خودکار از کلیدهای قدیمی (didehban-brain و didehban-learn)؛ تا نوشتن موفق پاکت، کلید قدیمی پاک نمی‌شود.
   - نسخه‌ی پشتیبان قبلی (حداکثر هر ۶ ساعت یک‌بار) و نگه‌داری متن خراب برای بازیابی دستی.
   - آینه‌ی اختیاری (مثلاً فایل داخلی اندروید) برای وقتی که حافظه‌ی مرورگر پاک شود.
   بدون وابستگی به مرورگر؛ قابل تست در Node. ذخیره‌سازی از بیرون تزریق می‌شود. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.MemoryCore=factory();})(typeof self!=='undefined'?self:this,function(){
'use strict';
const KEY='didehban-memory',PREV='didehban-memory-prev',BAD='didehban-memory-bad',V=1;
const LEGACY={brain:'didehban-brain',learn:'didehban-learn'};
const MAX_IMPORT=3*1024*1024,PREV_EVERY=6*3600*1000;
const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);

/* io: {get(k)→string|null, set(k,v) (ممکن است بیندازد), remove(k)}. opt: {mirror:{write(text),read()}, now:()=>ms} */
function create(io,opt){
  opt=opt||{};const nowMs=opt.now||(()=>Date.now());
  let env=null;const st={migrated:[],lastError:null,restoredFrom:null,prevAt:0};
  const parse=t=>{try{const j=JSON.parse(t);return isObj(j)&&j.v===V&&isObj(j.parts)?j:null}catch{return null}};
  function write(){
    env.savedAt=nowMs();
    let text;try{text=JSON.stringify(env)}catch(e){st.lastError=String(e);return false}
    try{
      if(nowMs()-st.prevAt>PREV_EVERY){const cur=io.get(KEY);if(cur&&parse(cur)){try{io.set(PREV,cur);st.prevAt=nowMs()}catch{}}}
      io.set(KEY,text);st.lastError=null;return true;
    }catch(e){st.lastError=String(e&&e.message||e);return false}
  }
  function load(){
    if(env)return env;
    const raw=io.get(KEY);let e=raw?parse(raw):null;
    if(raw&&!e){ // خراب: متن را نگه می‌داریم و از نسخه‌ی قبلی برمی‌گردیم
      try{io.set(BAD,raw)}catch{}
      const pv=io.get(PREV);e=pv?parse(pv):null;if(e)st.restoredFrom='prev';
    }
    env=e||{v:V,savedAt:0,parts:{}};
    const mig=[];
    for(const p of Object.keys(LEGACY)){
      if(env.parts[p]==null){let j=null;try{j=JSON.parse(io.get(LEGACY[p])||'null')}catch{}if(isObj(j)){env.parts[p]=j;mig.push(p)}}
    }
    if(mig.length){st.migrated=mig;if(write()){for(const p of mig){try{io.remove(LEGACY[p])}catch{}}}}
    return env;
  }
  const api={
    get(p){const j=load().parts[p];return j==null?null:j},
    set(p,obj){if(!isObj(obj))return false;load().parts[p]=obj;return write()},
    clear(p){load();delete env.parts[p];return write()},
    has(p){return load().parts[p]!=null},
    status(){return Object.assign({},st)},
    info(){
      load();let size=0;try{size=JSON.stringify(env).length}catch{}
      return{savedAt:env.savedAt,sizeKB:size/1024,parts:Object.keys(env.parts).reduce((o,k)=>(o[k]=true,o),{}),migrated:st.migrated.slice(),restoredFrom:st.restoredFrom,error:st.lastError};
    },
    exportText(extra){
      load();return JSON.stringify(Object.assign({app:'didehban',kind:'memory',v:V,exportedAt:new Date(nowMs()).toISOString(),parts:env.parts},extra||{}));
    },
    /* mode: 'replace' (جایگزین) یا 'fill' (فقط بخش‌های خالی را پر کن) */
    importText(text,mode){
      if(typeof text!=='string'||!text)return{ok:false,why:'فایل خالی است'};
      if(text.length>MAX_IMPORT)return{ok:false,why:'فایل بزرگ‌تر از حد مجاز است'};
      let j;try{j=JSON.parse(text)}catch{return{ok:false,why:'فایل JSON معتبر نیست'}}
      if(!isObj(j)||j.app!=='didehban'||j.kind!=='memory')return{ok:false,why:'این فایل حافظه‌ی دیده‌بان نیست'};
      if(j.v!==V)return{ok:false,why:'نسخه‌ی فایل پشتیبانی نمی‌شود'};
      if(!isObj(j.parts))return{ok:false,why:'ساختار فایل درست نیست'};
      load();const got=[];
      for(const p of Object.keys(j.parts)){
        const x=j.parts[p];if(!isObj(x))continue;
        if(mode==='fill'&&env.parts[p]!=null)continue;
        env.parts[p]=x;got.push(p);
      }
      if(!got.length)return{ok:false,why:'بخشی برای بازیابی در فایل نبود'};
      return write()?{ok:true,parts:got}:{ok:false,why:'نوشتن در حافظه ممکن نشد'};
    },
    /* آینه (فایل بومی): بعد از هر ذخیره‌ی مهم صدا بزن؛ خطا نادیده گرفته می‌شود */
    async mirrorNow(){
      if(!opt.mirror||!opt.mirror.write)return false;
      try{await opt.mirror.write(api.exportText());return true}catch(e){st.lastError=String(e&&e.message||e);return false}
    },
    /* اگر پاکت خالی است و آینه سالم دارد، از آینه بازیابی کن */
    async restoreFromMirror(){
      if(!opt.mirror||!opt.mirror.read)return{ok:false,why:'آینه نیست'};
      load();if(Object.keys(env.parts).length)return{ok:false,why:'حافظه خالی نیست'};
      let t=null;try{t=await opt.mirror.read()}catch{}
      if(!t)return{ok:false,why:'نسخه‌ی آینه نیست'};
      const r=api.importText(t,'fill');if(r.ok)st.restoredFrom='mirror';return r;
    }
  };
  return api;
}
return{create,KEY,PREV,BAD,LEGACY,V};
});
