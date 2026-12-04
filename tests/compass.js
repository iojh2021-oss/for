/* آزمون ریاضی قطب‌نما: وضعیت‌های شناخته‌شده‌ی گوشی، پیچش ۳۶۰/۰، پسماند و جیتر. اجرا: node tests/compass.js */
const C=require('../compass-core.js');
let bad=0;const ok=(n,c,i)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+n+(i!==undefined?' — '+i:''))};
const near=(a,b,t=1)=>Math.abs(C.diff(a,b))<=t;
// گوشی عمودی (beta=90)، دوربین پشت به سمت‌های مختلف
for(const[al,exp]of[[0,0],[90,270],[180,180],[270,90]]){
  const e=C.fromEuler(al,90,0);ok('عمودی alpha='+al+' ← دوربین '+exp+'°',near(e.cam,exp),e.cam.toFixed(1));
}
// گوشی افقی روی میز (بالا به شمال/شرق/…)
for(const[al,exp]of[[0,0],[90,270],[180,180],[270,90]]){
  const e=C.fromEuler(al,0,0);ok('افقی alpha='+al+' ← بالای گوشی '+exp+'°',near(e.top,exp),e.top.toFixed(1));
}
ok('افقی: درصد عمودی ≈ ۰',C.fromEuler(0,0,0).upright<.05);
ok('عمودی: درصد عمودی ≈ ۱',C.fromEuler(0,90,0).upright>.95);
// شیب ۴۵ درجه رو به شمال
{const e=C.fromEuler(0,45,0);ok('شیب ۴۵° رو به شمال',near(e.cam,0)&&Math.abs(e.upright-Math.SQRT1_2)<.02,e.cam.toFixed(1)+' / '+e.upright.toFixed(2))}
// فیلتر: پیچش ۳۵۹ → ۱ نباید از وسط دایره عبور کند
{const f=new C.HeadingFilter({alpha:.5});
 f.push(359,90,0);for(let i=0;i<5;i++)f.push(361,90,0);
 // alpha=359 عمودی → bearing = 360−359 = ۱°
 ok('پیچش مرز ۰/۳۶۰ درست است',near(f.h,1,2)||near(f.h,359,2),f.h.toFixed(1));}
// دنبال‌کردن چرخش ۹۰ درجه
{const f=new C.HeadingFilter();for(let i=0;i<60;i++)f.push(0,90,0);
 for(let i=0;i<60;i++)f.push(270,90,0);ok('بعد از چرخش به شرق، فیلتر به ۹۰° می‌رسد',near(f.h,90,2),f.h.toFixed(1));}
// پسماند: حالت افقی → عمودی
{const f=new C.HeadingFilter();f.push(0,0,0);ok('شروع افقی = حالت top',f.mode==='top');
 f.push(0,80,0);ok('عمودی شد = حالت cam',f.mode==='cam');
 f.push(0,63,0);ok('پسماند: ۶۳° هنوز cam (upright≈.89)',f.mode==='cam');}
// جیتر
{const f=new C.HeadingFilter();for(let i=0;i<30;i++)f.push(0,90,0);ok('بدون نوفه جیتر ≈ ۰',f.jitter()<.5,String(f.jitter()));
 const g=new C.HeadingFilter();let s=1;for(let i=0;i<60;i++){s=(s*16807)%2147483647;g.push(((s/2147483647)-.5)*30,90,0)}
 ok('نوفه‌ی ±۱۵° جیتر بزرگ می‌دهد',g.jitter()>5,g.jitter().toFixed(1))}
{const f=new C.HeadingFilter();for(let i=0;i<40;i++)f.push(((i*2)%360),90,0);ok('چرخش یکنواخت ۲°/نمونه جیتر نمی‌دهد',f.jitter()<.5,String(f.jitter()))}
ok('نام جهت‌ها',C.cardinal(0)==='شمال'&&C.cardinal(135)==='جنوب‌شرق'&&C.cardinal(359)==='شمال'&&C.cardinal(270)==='غرب');
ok('ورودی نامعتبر نادیده گرفته می‌شود',new C.HeadingFilter().push(null,0,0)===null&&new C.HeadingFilter().push(NaN,1,1)===null);
console.log(bad?'\nشکست: '+bad:'\nهمه‌ی آزمون‌های قطب‌نما گذشتند');process.exit(bad?1:0);
