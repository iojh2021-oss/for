/* هسته‌ی قطب‌نمای رادار: جهت دوربین پشت (و جهت رو‌به‌رو بودن فرد) از سنسور جهت‌گیری گوشی.
   بدون وابستگی به مرورگر؛ قابل تست در Node. همه‌ی زاویه‌ها بر حسب درجه‌ی قطب‌نمایی (۰=شمال، ساعت‌گرد). */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CompassCore=factory();})(typeof self!=='undefined'?self:this,function(){
'use strict';
const D2R=Math.PI/180,R2D=180/Math.PI;
const norm=a=>((a%360)+360)%360;
const diff=(a,b)=>{let d=norm(a-b);return d>180?d-360:d}; // اختلاف علامت‌دار کوتاه‌ترین مسیر

/* زاویه‌های W3C (alpha,beta,gamma) → جهت دوربین پشت و بالای گوشی.
   دوربین پشت = محور −Z گوشی؛ بالای گوشی = محور +Y. وقتی گوشی نزدیک به افقی است محور −Z عمودی می‌شود
   و جهتش معنایی ندارد؛ در آن حالت از بالای گوشی (مثل قطب‌نمای معمولی) استفاده می‌کنیم. */
function vectors(alpha,beta,gamma){
  const a=alpha*D2R,b=beta*D2R,g=gamma*D2R;
  const cA=Math.cos(a),sA=Math.sin(a),cB=Math.cos(b),sB=Math.sin(b),cG=Math.cos(g),sG=Math.sin(g);
  // ماتریس R = Rz(a)·Rx(b)·Ry(g)؛ ستون‌ها = محورهای گوشی در دستگاه جهان (x=شرق، y=شمال، z=بالا)
  const X=[cA*cG-sA*sB*sG, sA*cG+cA*sB*sG, -cB*sG];
  const Y=[-sA*cB,          cA*cB,           sB];
  const Z=[cA*sG+sA*sB*cG, sA*sG-cA*sB*cG,  cB*cG];
  return{back:[-Z[0],-Z[1],-Z[2]],top:Y,x:X,z:Z};
}
const bearing=(e,n)=>norm(Math.atan2(e,n)*R2D);

/* خروجی: {cam, top, upright, tilt}. cam=جهت دوربین پشت (= جهت رو‌به‌رو بودن فرد وقتی گوشی را جلوی صورت گرفته)،
   top=جهت بالای گوشی. upright=۰..۱ (۱ یعنی کاملاً عمودی). */
function fromEuler(alpha,beta,gamma){
  const v=vectors(alpha,beta,gamma);
  const hb=Math.hypot(v.back[0],v.back[1]);       // مؤلفه‌ی افقی جهت دوربین
  const ht=Math.hypot(v.top[0],v.top[1]);
  const top=ht>1e-3?bearing(v.top[0],v.top[1]):null;
  const camH=hb>1e-3?bearing(v.back[0],v.back[1]):null;
  const upright=Math.min(1,hb);                    // ۰ = رو به زمین/آسمان
  const tilt=Math.acos(Math.max(-1,Math.min(1,v.z[2])))*R2D; // زاویه‌ی صفحه با افق
  return{cam:camH,top,upright,tilt,backUp:v.back[2]};
}

/* فیلتر جهت: میانگین نمایی دایره‌ای + سنجش لرزش (جیتر) برای کیفیت قطب‌نما.
   در حالت بالا‌افقی (کم‌تر از ۳۵٪ عمودی) از بالای گوشی استفاده می‌کند و با پسماند (hysteresis) بین دو حالت جابه‌جا می‌شود. */
class HeadingFilter{
  constructor(o){this.o=Object.assign({alpha:.18,hiUp:.45,loUp:.3,jitterWin:30},o||{});this.reset()}
  reset(){this.h=null;this.r1=null;this.r2=null;this.mode='cam';this.jit=[];this.last=null;this.n=0;this.person=null;this.camHeading=null;this.topHeading=null;this.upright=0;}
  push(alpha,beta,gamma){
    if(alpha==null||beta==null||gamma==null||!isFinite(alpha+beta+gamma))return null;
    const e=fromEuler(alpha,beta,gamma);
    if(this.mode==='cam'&&e.upright<this.o.loUp)this.mode='top';
    else if(this.mode==='top'&&e.upright>this.o.hiUp)this.mode='cam';
    let raw=this.mode==='cam'?e.cam:e.top;
    if(raw==null)raw=this.mode==='cam'?e.top:e.cam;
    if(raw==null)return this.h;
    // جهت دوربین پشت را جدا نگه می‌داریم تا ناحیه‌ی زرد همیشه جهت دوربین را نشان بدهد
    // (در حالت افقی بالای گوشی = جهتی که دوربین اگر عمودی شود نگاه می‌کند)
    if(this.h==null)this.h=raw;
    else this.h=norm(this.h+this.o.alpha*diff(raw,this.h));
    // جیتر = نوفه‌ی تند، نه چرخش آهسته‌ی گوشی: مشتق دوم (raw−2·r1+r2) چرخش یکنواخت را حذف می‌کند و برای نوفه‌ی سفید σ√۶ می‌دهد
    if(this.r1!=null&&this.r2!=null){const d2=diff(diff(raw,this.r1),diff(this.r1,this.r2));this.jit.push(d2/Math.sqrt(6));if(this.jit.length>this.o.jitterWin)this.jit.shift()}
    this.r2=this.r1;this.r1=raw;
    this.n++;this.upright=e.upright;this.camHeading=this.h;this.topHeading=e.top;
    return this.h;
  }
  /* انحراف معیار جیتر (درجه): کوچک=پایدار */
  jitter(){const a=this.jit;if(a.length<8)return null;const s=a.reduce((x,y)=>x+y*y,0)/a.length;return Math.sqrt(s)}
}

const NAMES=['شمال','شمال‌شرق','شرق','جنوب‌شرق','جنوب','جنوب‌غرب','غرب','شمال‌غرب'];
const cardinal=h=>NAMES[Math.round(norm(h)/45)%8];

return{norm,diff,fromEuler,HeadingFilter,cardinal,NAMES,vectors,bearing};
});
