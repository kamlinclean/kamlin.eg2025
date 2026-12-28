(function(){
// ===== Kamlin admin: employment contracts (Supabase: records kind "workcontracts", settings key "workcontract") =====
// No personal or company registration data in this file: the repository is public. Data is read after login only.
// Legal basis: Labour Law 14/2025, Social Insurance Law 148/2019, minimum wage decision 104/2026.
const E = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const $ = i => document.getElementById(i);
const num = v => Number(v) || 0, money = n => num(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const cairo = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const latin = s => String(s ?? '').replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c));
const dmy = d => d ? d.split('-').reverse().join('/') : '';
const L = s => `<bdi dir="ltr">${E(s)}</bdi>`;
const DOTS = '........................';
const or = (v, d = DOTS) => v ? E(v) : d, orL = (v, d = DOTS) => v ? L(v) : d;

const DEF = { legal:'', cr:'', tax:'', insNo:'', address:'', rep:'', repTitle:'', repNid:'', phone:'01030438805', minWage:8500, raiseMin:350, empRate:11.5, coRate:19.25, insMin:3200, insMax:19300 };
const TYPES = { fixed:'محدد المدة', open:'غير محدد المدة', task:'لإنجاز عمل معين' };
const JOBS = ['عامل نظافة','عاملة نظافة','مشرف نظافة','مشرفة نظافة','فني واجهات وزجاج','فني تنظيف أنتريهات وسجاد','مدير موقع','سائق'];
const DAYS = ['الجمعة','السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس'];
const PAPERS = ['صورة بطاقة الرقم القومي','شهادة الميلاد','صحيفة الحالة الجنائية','الشهادة الصحية','شهادة المؤهل الدراسي','شهادة الخدمة العسكرية','صور شخصية','برنت تأمينات'];
const KIT = ['تيشيرت الشركة (تركواز)','بنطلون كحلي','حذاء عمل أسود','حزام أدوات','بطاقة تعريف (كارنيه)','قفازات وأدوات وقاية'];
const WORKER_KEYS = ['name','phone','nid','birth','address','qualification','insNo'];
const blankContract = () => ({ worker_id:'', name:'', nid:'', birth:'', nationality:'مصري', address:'', phone:'', qualification:'', insNo:'', emName:'', emPhone:'',
  job:'عامل نظافة', site:'مواقع عملاء الشركة بالقاهرة والجيزة', type:'fixed', reason:'ارتباط العمل بعقود نظافة محددة المدة مع عملاء الشركة', signDate:cairo(), start:cairo(), months:12, end:'', probation:3,
  basic:9000, transport:500, meal:0, other:0, insWage:9000, pay:'تحويل بنكي أو محفظة إلكترونية', payDay:5, from:'08:00', to:'17:00', off:'الجمعة', papers:[], kit:KIT.map(n => ({ n, q:n.includes('تيشيرت') || n.includes('بنطلون') ? 2 : 1 })), extra:'', status:'' });
let list = [], cfg = { ...DEF }, cur = null, ready = false;

// ---------------- calculations ----------------
function addMonths(d, m){ if (!d || !m) return ''; const [y, mo, da] = d.split('-').map(Number), last = new Date(Date.UTC(y, mo - 1 + m + 1, 0)).getUTCDate();
  const x = new Date(Date.UTC(y, mo - 1 + m, Math.min(da, last))); if (da <= last) x.setUTCDate(x.getUTCDate() - 1); return x.toISOString().slice(0, 10); }
function fromNid(n){ n = latin(n).replace(/\D/g, ''); if (!/^[23]\d{13}$/.test(n)) return null; const y = (n[0] === '2' ? 1900 : 2000) + +n.slice(1, 3), m = n.slice(3, 5), d = n.slice(5, 7), x = new Date(`${y}-${m}-${d}T00:00:00Z`);
  return isNaN(x) || x.getUTCDate() !== +d ? null : { birth:`${y}-${m}-${d}`, female:+n[12] % 2 === 0 }; }
function ageOn(b, on){ if (!b || !on) return null; let a = +on.slice(0, 4) - +b.slice(0, 4); if (on.slice(5) < b.slice(5)) a--; return a; }
// Rates and limits before 1/1/2027 were lower; later ones come from the settings.
const rates = d => d && d < '2027-01-01' ? { emp:11, co:18.75, min:2700, max:16700 } : { emp:num(cfg.empRate), co:num(cfg.coRate), min:num(cfg.insMin), max:num(cfg.insMax) };
function calc(c){ const total = num(c.basic) + num(c.transport) + num(c.meal) + num(c.other), r = rates(c.start), base = Math.min(Math.max(num(c.insWage), r.min), r.max), emp = base * r.emp / 100, co = base * r.co / 100; return { total, base, emp, co, net:total - emp, r }; }
const mins = t => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; };
const span = c => { let d = mins(c.to) - mins(c.from); if (d <= 0) d += 1440; return d / 60; };
const isFemale = c => { const n = fromNid(c.nid); return n ? n.female : /^(عاملة|مشرفة)/.test(c.job); };
const endOf = c => c.type === 'fixed' ? (c.end || addMonths(c.start, num(c.months))) : '';
function state(c){ if (c.status === 'منتهي بالإنهاء') return ['تم إنهاؤه', 'cancel']; const e = endOf(c), t = cairo(); if (!e) return c.start > t ? ['لم يبدأ', ''] : ['ساري', 'done'];
  if (e < t) return ['انتهت مدته', 'cancel']; const left = Math.round((new Date(e) - new Date(t)) / 864e5); if (left <= 30) return [`ينتهي خلال ${left} يوم`, 'part']; return c.start > t ? ['لم يبدأ', ''] : ['ساري', 'done']; }
function warnings(c){ const w = [], k = calc(c), n = latin(c.nid).replace(/\D/g, ''), a = ageOn(c.birth, c.start), s = span(c);
  if (n && !fromNid(n)) w.push('الرقم القومي غير صحيح: لازم 14 رقم.');
  if (a !== null && a < 15) w.push('سن العامل أقل من 15 سنة: التشغيل ممنوع قانوناً.'); else if (a !== null && a < 18) w.push('سن العامل أقل من 18 سنة: له قواعد تشغيل خاصة، والعقد ده مش مناسب له.');
  if (k.total < num(cfg.minWage)) w.push(`إجمالي الأجر أقل من الحد الأدنى للأجور (${money(cfg.minWage)} ج من 1/1/2027).`);
  if (s > 10) w.push('من بداية العمل لنهايته أكثر من 10 ساعات: الحد القانوني 10 ساعات شاملة الراحة.'); else if (s > 9) w.push('ساعات العمل بعد ساعة الراحة أكثر من 8 ساعات: الزيادة تُحسب أجراً إضافياً.');
  if (num(c.probation) > 3) w.push('فترة الاختبار لا تزيد على 3 أشهر.');
  if (num(c.insWage) < k.r.min) w.push(`أجر الاشتراك التأميني أقل من الحد الأدنى (${money(k.r.min)} ج).`);
  if (num(c.insWage) > k.total) w.push('أجر الاشتراك التأميني أكبر من إجمالي الأجر.');
  if (c.type === 'fixed' && endOf(c) && endOf(c) < c.start) w.push('تاريخ نهاية العقد قبل بدايته.');
  if (!cfg.legal || !cfg.address || !cfg.rep) w.push('بيانات الشركة ناقصة: كمّلها من زر «بيانات الشركة والنسب».');
  return w; }
function words(n){ n = Math.floor(num(n)); if (!n || n > 999999) return ''; const o = ['','واحد','اثنان','ثلاثة','أربعة','خمسة','ستة','سبعة','ثمانية','تسعة','عشرة','أحد عشر','اثنا عشر','ثلاثة عشر','أربعة عشر','خمسة عشر','ستة عشر','سبعة عشر','ثمانية عشر','تسعة عشر'], t = ['','','عشرون','ثلاثون','أربعون','خمسون','ستون','سبعون','ثمانون','تسعون'], h = ['','مائة','مائتان','ثلاثمائة','أربعمائة','خمسمائة','ستمائة','سبعمائة','ثمانمائة','تسعمائة'];
  const u = x => [h[Math.floor(x / 100)], x % 100 < 20 ? o[x % 100] : [o[x % 10], t[Math.floor(x % 100 / 10)]].filter(Boolean).join(' و')].filter(Boolean).join(' و'), k = Math.floor(n / 1000);
  const th = !k ? '' : k === 1 ? 'ألف' : k === 2 ? 'ألفان' : k < 11 ? o[k] + ' آلاف' : k % 100 > 2 && k % 100 < 11 ? u(k) + ' آلاف' : u(k) + ' ألف'; return [th, u(n % 1000)].filter(Boolean).join(' و'); }

// ---------------- styles ----------------
const st = document.createElement('style');
st.textContent = `
#workContracts label{font-size:13px;font-weight:700;min-width:0}
#workContracts input:not([type=checkbox]),#workContracts select,#workContracts textarea{display:block;width:100%;min-width:0;max-width:100%;margin-top:5px;border:1px solid var(--line);border-radius:9px;padding:10px;font-family:inherit;font-size:16px;background:#fff;color:#203239}
#workContracts input[type=date],#workContracts input[type=time]{-webkit-appearance:none;appearance:none;min-height:48px}
.wcg{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px}.wcg .w{grid-column:1/-1}
.wcf{border:1px solid var(--line);border-radius:14px;padding:14px;margin:14px 0 0;min-width:0}.wcf legend{font-weight:800;color:#0d7680;padding:0 6px}
.wcb{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.wcb button{min-height:46px;border-radius:10px;padding:9px 15px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;border:1px solid #b9d3d8;background:#fff;color:var(--dark)}.wcb button.primary{background:var(--turq);border-color:var(--turq);color:#fff}.wcb button.danger{background:#fff0f0;color:#a32020;border-color:#f0caca}
.wcc{border:1px solid var(--line);border-radius:14px;padding:14px;margin-top:12px}.wcc h4{margin:0;font-size:17px;color:var(--dark)}.wcc p{margin:4px 0;color:#52676f;font-size:14px}.wcc .hd{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
.wck{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:4px 12px}.wck label{display:flex;gap:9px;align-items:center;min-height:44px;font-weight:600!important}.wck input[type=checkbox]{width:20px;height:20px;flex:none}.wck input[type=number]{width:76px!important;margin:0!important}
.wcs{background:#f3fbfc;border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-top:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.wcs span{display:block;font-size:12px;color:#52676f}.wcs b{font-size:18px;color:#0d7680}
.wcw{background:#fff6e8;border:1px solid #f0d3a3;color:#7a4a00;border-radius:12px;padding:10px 14px;margin-top:12px;font-size:14px}.wcw p{margin:3px 0}
#wcMsg{min-height:24px;font-weight:700;color:#0d7680;margin:10px 0 0}#wcMsg.bad{color:var(--danger)}
.ct{font-family:Cairo,Tahoma,sans-serif;direction:rtl;color:#000;background:#fff;font-size:10.5pt;line-height:1.65;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.ct *{box-sizing:border-box}.ct p{margin:0 0 4px}.ct .pg{break-after:page}.ct .pg:last-child{break-after:auto}
.ct .hd{display:flex;justify-content:space-between;align-items:center;gap:16px;border-bottom:3px solid #14b1bb;padding-bottom:8px;margin-bottom:10px}.ct .hd img{width:150px}.ct h1{font-size:18pt;line-height:1.35;margin:0;color:#0b2a4a}.ct .hd p{font-size:10pt;margin:0}
.ct h2{font-size:11.5pt;margin:9px 0 2px;color:#0d7680;break-after:avoid}.ct table{width:100%;min-width:0;border-collapse:collapse;margin:5px 0 8px}.ct td,.ct th{border:1px solid #b9cdd1;padding:4px 8px;font-size:10pt;text-align:right;vertical-align:top;color:#000;background:none}.ct th{background:#e8f6f7;font-weight:700}.ct tr{break-inside:avoid}
.ct .ax td,.ct .ax th{padding:2px 8px}.ct td.k{width:21%;background:#f3fafb;font-weight:700}.ct ol{margin:0 0 4px;padding-right:20px;padding-left:0}.ct li{margin:0 0 2px}.ct .cl{orphans:3;widows:3}
.ct .sg{display:grid;grid-template-columns:1fr 1fr;gap:26px;margin-top:12px;break-inside:avoid}.ct .sg div{border:1px solid #b9cdd1;border-radius:6px;padding:8px 12px 20px}.ct .sg p{margin:0 0 5px}.ct .sg b{color:#0d7680}.ct .cp{display:inline-block;border:1px solid #0d7680;color:#0d7680;border-radius:5px;padding:0 8px;font-weight:700}
`;
document.head.appendChild(st);

// ---------------- the contract ----------------
function clauses(c){
  const k = calc(c), F = isFemale(c), end = endOf(c), blank = !!c.blank, m = v => blank ? DOTS : `${L(money(v))} جنيه`;
  const term = c.type === 'fixed'
    ? `هذا العقد محدد المدة، ويبدأ في ${orL(dmy(c.start))} وينتهي في ${orL(dmy(end))}، وذلك لأن طبيعة العمل تقتضي التوقيت بسبب: ${or(c.reason)}. وينتهي بانقضاء مدته، ويجوز تجديده باتفاق كتابي بين الطرفين. وإذا استمر الطرفان في تنفيذه بعد انتهاء مدته دون اتفاق مكتوب صار غير محدد المدة (المواد 87 و88 و154).`
    : c.type === 'task' ? `أُبرم هذا العقد لإنجاز عمل معين هو: ${or(c.reason)}. ويبدأ في ${orL(dmy(c.start))} وينتهي بإنجاز هذا العمل، ويجوز تجديده باتفاق صريح لأعمال أخرى مماثلة (المادة 155).`
    : `هذا العقد غير محدد المدة، ويبدأ في ${orL(dmy(c.start))} (المادة 87).`;
  const sup = /مشرف|مدير/.test(c.job);
  const duties = sup
    ? ['توزيع العمل اليومي على فريق النظافة ومتابعة تنفيذه وجودته.','إثبات الحضور والانصراف، والإبلاغ الفوري عن الغياب والحوادث والشكاوى.','متابعة استهلاك الخامات وسلامة الأدوات والمعدات، والتأكد من ارتداء الزي ووسائل الوقاية.','التعامل مع ممثل العميل في حدود اختصاصه، ورفع التقارير لإدارة الشركة.']
    : c.job === 'سائق' ? ['نقل فريق العمل والمعدات والخامات إلى مواقع العمل والعودة بها.','المحافظة على المركبة ونظافتها، والإبلاغ الفوري عن أعطالها.','الالتزام بقانون المرور وحمل رخصة قيادة سارية من الفئة المناسبة.']
    : ['تنظيف الأرضيات والحوائط والأسطح والمكاتب والممرات ودورات المياه، وجمع المخلفات ونقلها إلى الأماكن المخصصة.','استخدام المعدات والأدوات والمنظفات حسب تعليمات الشركة ونسب التخفيف المقررة.','تنظيف الأدوات والمعدات بعد العمل وحفظها، والإبلاغ عن أي عطل أو نقص.','تنفيذ خطة النظافة اليومية والأسبوعية والشهرية الخاصة بالموقع.'];
  const A = [];
  const add = (t, ...p) => A.push([t, p]);
  add('التمهيد', 'تعمل الشركة في مجال خدمات النظافة، وقد أبدى الطرف الثاني رغبته في العمل لديها، وأقر الطرفان بأهليتهما للتعاقد. ويُعد هذا التمهيد والبيانات السابقة والملحق جزءاً لا يتجزأ من العقد.');
  add('الوظيفة ومكان العمل', `يعمل الطرف الثاني لدى الطرف الأول بوظيفة <b>${or(c.job)}</b>، ومكان العمل: ${or(c.site)}. وللشركة نقله بين مواقع عملائها داخل هذا النطاق حسب حاجة العمل، دون المساس بأجره أو حقوقه.`, `وتشمل مهام الوظيفة:<ol>${duties.map(d => `<li>${d}</li>`).join('')}</ol>`, 'ولا يُكلف بعمل يختلف اختلافاً جوهرياً عن المتفق عليه إلا في الحالات المؤقتة التي حددتها المادة 91.');
  add('مدة العقد', term);
  add('فترة الاختبار', num(c.probation) ? `يخضع الطرف الثاني لفترة اختبار مدتها ${blank ? '........' : L(c.probation)} ${num(c.probation) === 1 && !blank ? 'شهر' : 'أشهر'} تبدأ من تاريخ استلام العمل، ولا يجوز أن تزيد على ثلاثة أشهر أو أن تتكرر لدى الشركة (المادة 90). ويستحق خلالها أجره كاملاً ويُؤمَّن عليه من أول يوم عمل.` : 'لا يخضع الطرف الثاني لفترة اختبار.');
  add('الأجر والمزايا', `يتقاضى الطرف الثاني أجراً شهرياً إجمالياً قدره <b>${m(k.total)}</b>${blank || !words(k.total) ? '' : ` (فقط ${words(k.total)} جنيه مصري لا غير)`} قبل الاستقطاعات القانونية، وتفصيله:`,
    `<table><tr><th>الأجر الأساسي</th><th>بدل انتقال</th><th>بدل وجبة</th><th>بدلات أخرى</th><th>الإجمالي</th></tr><tr><td>${m(c.basic)}</td><td>${m(c.transport)}</td><td>${m(c.meal)}</td><td>${m(c.other)}</td><td><b>${m(k.total)}</b></td></tr></table>`,
    `يُصرف الأجر شهرياً عن طريق ${or(c.pay)}، في موعد أقصاه اليوم ${blank ? '........' : L(c.payDay)} من الشهر التالي، ولا تبرأ ذمة الشركة إلا بتوقيع العامل بالاستلام أو بتحويل الأجر إلى حسابه. ولا يجوز أن يقل الأجر عن الحد الأدنى للأجور المقرر قانوناً.`,
    `ويستحق علاوة سنوية دورية بعد سنة من تاريخ التعيين لا تقل عن 3% من أجر الاشتراك التأميني، وبحد أدنى ${L(money(cfg.raiseMin))} جنيهاً شهرياً أو ما يصدر بعد ذلك من المجلس القومي للأجور (المادة 12).`);
  add('التأمينات الاجتماعية', `تلتزم الشركة بالتأمين على الطرف الثاني لدى الهيئة القومية للتأمين الاجتماعي من تاريخ استلامه العمل، وفقاً لقانون التأمينات الاجتماعية والمعاشات رقم 148 لسنة 2019، على أجر اشتراك شهري قدره ${m(k.base)}. وتتوزع الاشتراكات وقت تحرير العقد كالآتي:`,
    `<table><tr><th>حصة العامل (تُخصم من أجره)</th><th>حصة الشركة (تتحملها الشركة)</th></tr><tr><td>${L(k.r.emp + '%')}${blank ? '' : ` = ${m(k.emp)} شهرياً`}</td><td>${L(k.r.co + '%')}${blank ? '' : ` = ${m(k.co)} شهرياً`}</td></tr></table>`,
    'وتتغير هذه النسب والمبالغ تلقائياً مع أي تعديل قانوني. ويشمل التأمين الشيخوخة والعجز والوفاة، وإصابات العمل، والمرض، والبطالة. ولا يجوز للشركة تحميل العامل حصتها. وتُخصم ضريبة كسب العمل إن استُحقت قانوناً.');
  add('ساعات العمل والراحة', `ساعات العمل الفعلية ثماني ساعات يومياً وثمانٍ وأربعون ساعة أسبوعياً كحد أقصى، من الساعة ${blank ? DOTS : L(c.from)} إلى الساعة ${blank ? DOTS : L(c.to)}، تتخللها راحة لا تقل مدتها عن ساعة ولا يعمل أكثر من خمس ساعات متصلة. ويجوز تعديل المواعيد أو تشغيله بنظام الورديات حسب الموقع مع إخطاره مسبقاً. والراحة الأسبوعية يوم ${or(c.off)} مدفوعة الأجر، ولا تقل عن 24 ساعة متصلة بعد ستة أيام عمل على الأكثر (المواد 117 إلى 120).`);
  add('العمل الإضافي والعطلات الرسمية', 'يستحق عن ساعات العمل الإضافية أجره عن الساعة مضافاً إليه 35% على الأقل نهاراً و70% على الأقل ليلاً، ولا يجوز أن يزيد وجوده في مكان العمل على 12 ساعة في اليوم (المادة 121). وإذا عمل في الأعياد والعطلات الرسمية استحق مثلي أجر اليوم، أو يوماً بديلاً (المادة 129).');
  add('الإجازات', `<ol><li>إجازة سنوية بأجر كامل: 15 يوماً في السنة الأولى، و21 يوماً من السنة الثانية، و30 يوماً بعد عشر سنوات أو لمن تجاوز الخمسين، و45 يوماً لذوي الإعاقة (المادة 124).</li><li>إجازة عارضة حتى 7 أيام في السنة، بحد أقصى يومين في المرة، وتُحسب من الإجازة السنوية (المادة 128).</li><li>إجازة مرضية تحددها الجهة الطبية المختصة، ويستحق عنها تعويض الأجر وفقاً لقانون التأمينات الاجتماعية (المادة 131).</li>${blank || F ? '<li>للعاملة إجازة وضع أربعة أشهر بأجر كامل وبحد أقصى ثلاث مرات، وفترتا رضاعة يومياً وفقاً للقانون (المواد 54 إلى 56).</li>' : ''}</ol>`);
  add('التزامات الشركة', '<ol><li>توفير جميع الأدوات والمعدات والمنظفات اللازمة للعمل دون تحميل العامل ثمنها.</li><li>توفير زي العمل ووسائل الوقاية الشخصية، والتدريب على الأدوات والمواد الكيماوية قبل بدء العمل، على نفقة الشركة.</li><li>توفير وسائل السلامة والإسعافات الأولية، وإبلاغ الجهات المختصة بإصابات العمل وفقاً للقانون.</li><li>معاملة العامل باحترام وعدم التمييز، ومنع التحرش والتنمر والعنف في مكان العمل.</li><li>حفظ ملف خاص بالعامل وحماية بياناته الشخصية وعدم استخدامها في غير أغراض العمل، وعدم استخدام صوره في الدعاية إلا بموافقة كتابية مستقلة.</li></ol>');
  add('التزامات العامل', '<ol><li>أداء العمل بنفسه وبأمانة ودقة، واتباع تعليمات رؤسائه المتعلقة بالعمل.</li><li>الالتزام بمواعيد الحضور والانصراف وإثباتهما، والإبلاغ عن الغياب وتقديم ما يبرره.</li><li>ارتداء الزي كاملاً وبطاقة التعريف، والمحافظة على النظافة الشخصية وحسن المظهر والسلوك.</li><li>احترام العميل وخصوصية المكان، وعدم فتح الأدراج أو المستندات أو الأجهزة، وعدم التصوير دون إذن.</li><li>تسليم أي أموال أو متعلقات يجدها في موقع العمل إلى المشرف فوراً.</li><li>عدم التدخين أو تعاطي أي مواد مخدرة أو مسكرة أثناء العمل، وعدم طلب مقابل من العملاء.</li><li>عدم العمل أثناء سريان العقد لدى منافس، أو لحسابه مع عملاء الشركة، بما يضر بمصلحتها.</li></ol>');
  add('السلامة والصحة المهنية', 'يلتزم العامل بارتداء وسائل الوقاية، وعدم خلط المواد الكيماوية (وخصوصاً الكلور مع الأحماض أو النشادر)، ووضع لافتات الأرضيات المبللة، وعدم العمل على ارتفاعات أو واجهات أو تشغيل ماكينات دون تدريب ومعدات أمان، والإبلاغ الفوري عن أي إصابة أو خطر. وله الامتناع عن عمل يشكل خطراً جسيماً ووشيكاً على حياته بعد إبلاغ رئيسه.');
  add('العهدة والتلفيات', 'يتسلم العامل العهدة المبينة بالملحق ويردها عند انتهاء العمل، ولا يُسأل عن الاستهلاك الطبيعي. وإذا تسبب بخطئه في فقد أو إتلاف أدوات أو ممتلكات للشركة أو في عهدتها، التزم بقيمتها بعد تحقيق كتابي، ولا يزيد ما يُخصم لذلك على أجر خمسة أيام في الشهر، ولا يجاوز الإجمالي أجر شهرين، وله حق التظلم (المادة 151).');
  add('الجزاءات', 'تُطبق لائحة تنظيم العمل والجزاءات المعتمدة بالشركة. ولا يُوقع جزاء إلا بعد إبلاغ العامل كتابة بالمخالفة وسماع أقواله وتحقيق دفاعه، ولا يُوقع أكثر من جزاء عن المخالفة الواحدة، ولا يزيد الخصم على أجر خمسة أيام في الشهر (المواد 139 إلى 143). ولا يجوز الفصل إلا لخطأ جسيم وبالإجراءات المقررة في المادة 148.');
  add('السرية', 'يلتزم العامل بعدم إفشاء أسرار الشركة أو عملائها أو بياناتهم أو مفاتيح ورموز الدخول، ويستمر هذا الالتزام بعد انتهاء العقد.');
  add('انتهاء العقد', `<ol>${c.type === 'open' || blank ? '<li>للطرفين إنهاء العقد غير محدد المدة بإخطار كتابي قبل الإنهاء بثلاثة أشهر، وبمبرر مشروع وكافٍ (المادة 156).</li>' : ''}${c.type === 'fixed' || blank ? '<li>إذا جاوزت مدة العقد المحدد وتجديداته خمس سنوات جاز للعامل إنهاؤه دون تعويض بإخطار قبل ثلاثة أشهر، وإذا كان الإنهاء من الشركة استحق العامل المكافأة المقررة في المادة 154.</li>' : ''}<li>تكون الاستقالة مكتوبة وموقعة من العامل ومعتمدة من الجهة الإدارية المختصة، ويستمر في العمل حتى البت فيها خلال عشرة أيام، وله العدول عنها وفقاً للمادة 167.</li><li>يجوز اعتبار العامل مستقيلاً إذا تغيب دون مبرر مشروع أكثر من 20 يوماً متقطعة خلال السنة أو أكثر من 10 أيام متتالية، بعد إنذاره كتابة وفقاً للقانون.</li><li>عند انتهاء العلاقة لأي سبب يسلم العامل عهدته، وتصرف الشركة مستحقاته ومقابل رصيد إجازاته خلال سبعة أيام من مطالبته بها، وتعطيه شهادة خبرة وترد إليه أوراقه.</li></ol>`);
  if (c.extra) add('شروط خاصة', E(c.extra).replace(/\n/g, '<br>') + ' ولا يُعمل بأي شرط ينتقص من حقوق العامل المقررة قانوناً.');
  add('العنوان والإخطارات', `يقر كل طرف بأن عنوانه المبين بالعقد هو محله المختار، وتصح الإخطارات المرسلة إليه ما لم يخطر الآخر كتابة بتغييره.`);
  add('القانون الواجب التطبيق والمنازعات', 'تسري أحكام قانون العمل رقم 14 لسنة 2025 وقانون التأمينات الاجتماعية رقم 148 لسنة 2019 والقرارات المنفذة لهما على كل ما لم يرد في هذا العقد. ويُعرض أي نزاع على التسوية الودية أولاً، ثم على المحكمة العمالية المختصة.');
  add('نسخ العقد', 'حُرر هذا العقد باللغة العربية من أربع نسخ: نسخة للشركة، ونسخة للعامل، ونسخة لمكتب التأمين الاجتماعي المختص، ونسخة للجهة الإدارية المختصة (المادة 89).');
  return A;
}
const ORD = ['أولاً','ثانياً','ثالثاً','رابعاً','خامساً','سادساً','سابعاً','ثامناً','تاسعاً','عاشراً','حادي عشر','ثاني عشر','ثالث عشر','رابع عشر','خامس عشر','سادس عشر','سابع عشر','ثامن عشر','تاسع عشر','عشرون','حادي وعشرون'];
function sign(c){ return `<div class="sg"><div><p><b>الطرف الأول (الشركة)</b></p><p>الاسم: ${or(cfg.rep)}</p><p>الصفة: ${or(cfg.repTitle)}</p><p>التوقيع: ${DOTS}</p><p>الختم:</p></div><div><p><b>الطرف الثاني (العامل)</b></p><p>الاسم: ${or(c.name)}</p><p>الرقم القومي: ${orL(latin(c.nid))}</p><p>التوقيع: ${DOTS}</p><p>البصمة:</p></div></div>`; }
function head(c, title, copy){ return `<div class="hd"><div><h1>${title}</h1><p>رقم: ${orL(c.id)}${copy ? ` &nbsp; <span class="cp">${copy}</span>` : ''}</p></div><img src="kamlin-logo.png" alt="كاملين"></div>`; }
function doc(c, copy){
  const day = c.signDate ? new Date(c.signDate + 'T12:00:00Z').toLocaleDateString('ar-EG', { weekday:'long', timeZone:'UTC' }) : '', row = (a, b, d, e) => `<tr><td class="k">${a}</td><td>${b}</td><td class="k">${d}</td><td>${e}</td></tr>`;
  const kit = (c.kit || []).filter(x => c.blank || num(x.q)), papers = c.blank ? PAPERS : c.papers || [];
  return `<div class="pg">${head(c, `عقد عمل ${c.blank ? '' : TYPES[c.type]}`, copy)}
  <p>إنه في يوم ${or(day, '............')} الموافق ${orL(dmy(c.signDate), '..../..../........')} تم الاتفاق بين كل من:</p>
  <h2>الطرف الأول (صاحب العمل)</h2><table>${row('اسم المنشأة', or(cfg.legal), 'السجل التجاري', orL(cfg.cr))}${row('العنوان', or(cfg.address), 'البطاقة الضريبية', orL(cfg.tax))}${row('يمثلها', or(cfg.rep), 'رقم المنشأة التأميني', orL(cfg.insNo))}${row('بصفته', or(cfg.repTitle), 'الهاتف', orL(cfg.phone))}</table>
  <h2>الطرف الثاني (العامل)</h2><table>${row('الاسم', or(c.name), 'الرقم القومي', orL(latin(c.nid)))}${row('تاريخ الميلاد', orL(dmy(c.birth)), 'الجنسية', or(c.nationality))}${row('محل الإقامة', or(c.address), 'الهاتف', orL(latin(c.phone)))}${row('المؤهل', or(c.qualification), 'الرقم التأميني', orL(latin(c.insNo)))}${row('المهنة', or(c.job), 'للطوارئ', c.emName || c.emPhone ? `${E(c.emName)} ${L(latin(c.emPhone))}` : DOTS)}</table>
  <p>ويُشار إلى الطرف الأول بـ«الشركة» وإلى الطرف الثاني بـ«العامل»، وقد اتفقا على ما يأتي:</p>
  ${clauses(c).map(([t, p], i) => `<div class="cl"><h2>${ORD[i]}: ${t}</h2>${p.map(x => x.startsWith('<table') || x.startsWith('<ol') ? x : `<p>${x}</p>`).join('')}</div>`).join('')}${sign(c)}</div>
  <div class="pg ax">${head(c, 'ملحق العقد: المستندات والعهدة', copy)}<p>العامل: <b>${or(c.name)}</b> &nbsp; الرقم القومي: ${orL(latin(c.nid))}</p>
  <h2>1. إيصال باستلام مستندات العامل</h2><p>تقر الشركة باستلام المستندات الآتية لحفظها في ملف العامل، وترد إليه الأصول عند انتهاء علاقة العمل:</p><table><tr><th style="width:8%">م</th><th>المستند</th><th style="width:22%">أصل / صورة</th><th style="width:26%">ملاحظات</th></tr>${(papers.length ? papers : ['', '', '']).map((x, i) => `<tr><td>${L(i + 1)}</td><td>${E(x) || '&nbsp;'}</td><td></td><td></td></tr>`).join('')}</table>
  <h2>2. إقرار استلام الزي والعهدة</h2><table><tr><th style="width:8%">م</th><th>الصنف</th><th style="width:14%">العدد</th><th style="width:20%">الحالة عند الاستلام</th><th style="width:22%">تاريخ الرد</th></tr>${kit.map((x, i) => `<tr><td>${L(i + 1)}</td><td>${E(x.n)}</td><td>${c.blank ? '' : L(x.q)}</td><td></td><td></td></tr>`).join('')}<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr></table>
  <h2>3. إقرار العامل</h2><ol><li>استلمت نسخة موقعة من عقد العمل، وقرأته أو قُرئ عليّ وفهمت بنوده.</li><li>استلمت العهدة المبينة أعلاه، وأتعهد بالمحافظة عليها وردها عند انتهاء العمل.</li><li>اطلعت على تعليمات السلامة، وتلقيت التدريب على الأدوات والمنظفات قبل بدء العمل بتاريخ: ..../..../........</li></ol>${sign(c)}</div>`;
}
async function print(c, copies){
  const root = $('printRoot'); let pg = $('printPage'); if (!pg) { pg = document.createElement('style'); pg.id = 'printPage'; document.head.appendChild(pg); }
  root.innerHTML = `<div class="ct">${copies ? ['نسخة الشركة','نسخة العامل','نسخة التأمينات','نسخة مكتب العمل'].map(n => doc(c, n)).join('') : doc(c)}</div>`;
  pg.textContent = '@page{size:A4;margin:13mm 14mm}';
  try { await Promise.all([...root.querySelectorAll('img')].map(i => i.decode())); } catch (e) {}
  if (document.fonts) await document.fonts.ready;
  document.body.classList.add('printing');
  // Phones read the page after print() returns, so it is put back on the next touch and not right away.
  setTimeout(() => ['pointerdown', 'keydown'].forEach(t => addEventListener(t, () => document.body.classList.remove('printing'), { once: true, capture: true })), 0);
  window.print();
}

// ---------------- screens ----------------
const msg = (t, bad) => { const m = $('wcMsg'); if (m) { m.textContent = t; m.className = bad ? 'bad' : ''; } };
function renderList(){
  cur = null; const S = $('workContracts');
  S.innerHTML = `<div class="panel"><h3>📝 عقود العمال</h3><p class="muted">اختر العامل، كمّل البيانات، واطبع العقد بأربع نسخ جاهزة للتوقيع.</p>
   <div class="wcb"><button class="primary" id="wcNew">+ عقد جديد</button><button id="wcBlank">🖨️ نموذج فارغ</button><button id="wcSet">⚙️ بيانات الشركة والنسب</button></div><p id="wcMsg" role="status"></p>
   ${list.length ? `<label>بحث<input id="wcQ" placeholder="اسم العامل أو رقم العقد"></label>` : ''}<div id="wcRows"></div></div>`;
  $('wcNew').onclick = () => edit(blankContract()); $('wcSet').onclick = settings;
  $('wcBlank').onclick = () => print({ ...blankContract(), blank:true, signDate:'', start:'', name:'', job:'', site:'', reason:'', pay:'', off:'', nationality:'', months:0 });
  const rows = () => { const q = ($('wcQ')?.value || '').trim(), a = list.filter(c => !q || (c.name + ' ' + c.id).includes(q));
    $('wcRows').innerHTML = a.length ? a.map(c => { const [t, k] = state(c), e = endOf(c); return `<div class="wcc" data-id="${E(c.id)}"><div class="hd"><h4>${E(c.name)}</h4><span class="badge ${k}">${t}</span></div><p>${E(c.job)} · عقد ${TYPES[c.type]} · ${L(c.id)}</p><p>من ${L(dmy(c.start))}${e ? ' إلى ' + L(dmy(e)) : ''} · الأجر ${L(money(calc(c).total))} ج</p>
      <div class="wcb"><button class="primary" data-a="p4">🖨️ طباعة 4 نسخ</button><button data-a="p1">نسخة واحدة</button><button data-a="ed">تعديل</button><button data-a="rn">تجديد</button>${c.status ? '' : '<button data-a="fin">إنهاء</button>'}<button class="danger" data-a="del">حذف</button></div></div>`; }).join('') : `<div class="empty">${list.length ? 'لا توجد نتائج.' : 'لا توجد عقود حتى الآن.'}</div>`; };
  rows(); if ($('wcQ')) $('wcQ').oninput = rows;
  $('wcRows').onclick = e => { const b = e.target.closest('button[data-a]'); if (!b) return; const c = list.find(x => x.id === b.closest('[data-id]').dataset.id); if (!c) return;
    ({ p4: () => print(c, true), p1: () => print(c), ed: () => edit(structuredClone(c)), rn: () => renew(c), fin: () => finish(c), del: () => del(c) })[b.dataset.a](); };
}
function renew(c){ const e = endOf(c), n = structuredClone(c); delete n.id; if (e) { const d = new Date(e + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); n.start = d.toISOString().slice(0, 10); } else n.start = cairo();
  n.end = ''; n.status = ''; n.probation = 0; n.signDate = cairo(); edit(n); msg('عقد جديد للتجديد بدون فترة اختبار، لأنها لا تتكرر قانوناً. راجع التواريخ والأجر ثم احفظ.'); }
async function put(c){ return sb.from('records').upsert({ kind:'workcontracts', id:c.id, data:c, updated_at:new Date().toISOString() }); }
async function finish(c){ if (!confirm(`تسجيل عقد «${c.name}» كعقد تم إنهاؤه؟ ده تسجيل على اللوحة فقط، وإجراءات الإنهاء القانونية تتم على الورق.`)) return; const n = { ...c, status:'منتهي بالإنهاء' }, { error } = await put(n); if (error) return msg('لم يتم الحفظ: ' + error.message, true); Object.assign(c, n); renderList(); }
async function del(c){ if (!confirm(`حذف عقد «${c.name}» رقم ${c.id} نهائياً؟`)) return; const { error } = await sb.from('records').delete().eq('kind', 'workcontracts').eq('id', c.id); if (error) return msg('لم يتم الحذف: ' + error.message, true); list = list.filter(x => x.id !== c.id); renderList(); }

function edit(c){
  cur = c; const S = $('workContracts'), I = (k, l, t = 'text', x = '') => `<label>${l}<input data-k="${k}" type="${t}" value="${E(c[k])}" ${x}></label>`, N = (k, l) => I(k, l, 'number', 'min="0" step="any" inputmode="decimal"');
  const O = (k, l, a) => `<label>${l}<select data-k="${k}">${a.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${E(v)}" ${String(c[k]) === String(v) ? 'selected' : ''}>${E(t)}</option>`; }).join('')}</select></label>`;
  const jobs = JOBS.includes(c.job) || !c.job ? JOBS : [c.job, ...JOBS];
  S.innerHTML = `<div class="panel"><h3>${c.id ? 'تعديل عقد ' + L(c.id) : 'عقد عمل جديد'}</h3><p id="wcMsg" role="status"></p>
  <fieldset class="wcf"><legend>بيانات العامل</legend><div class="wcg"><label class="w">اختيار عامل مسجل<select id="wcWorker"><option value="">عامل جديد (يُضاف لقائمة العمال عند الحفظ)</option>${data.workers.map(w => `<option value="${E(w.id)}" ${w.id === c.worker_id ? 'selected' : ''}>${E(w.name)}</option>`).join('')}</select></label>
   ${I('name', 'الاسم رباعي كما في البطاقة *')}${I('nid', 'الرقم القومي (14 رقم) *', 'text', 'inputmode="numeric" maxlength="14" dir="ltr"')}${I('birth', 'تاريخ الميلاد', 'date')}${I('nationality', 'الجنسية')}${I('address', 'محل الإقامة *')}${I('phone', 'الهاتف', 'tel', 'dir="ltr"')}${I('qualification', 'المؤهل')}${I('insNo', 'الرقم التأميني (إن وجد)', 'text', 'inputmode="numeric" dir="ltr"')}${I('emName', 'اسم للطوارئ')}${I('emPhone', 'هاتف الطوارئ', 'tel', 'dir="ltr"')}</div></fieldset>
  <fieldset class="wcf"><legend>الوظيفة والمدة</legend><div class="wcg">${O('job', 'الوظيفة', jobs)}${I('site', 'مكان العمل')}${O('type', 'نوع العقد', Object.entries(TYPES))}<label id="wcReason"><span></span><input data-k="reason" value="${E(c.reason)}"></label>${I('signDate', 'تاريخ تحرير العقد', 'date')}${I('start', 'تاريخ بداية العمل *', 'date')}<label id="wcMonths">المدة بالشهور<input data-k="months" type="number" min="1" value="${E(c.months)}"></label><label id="wcEnd">تاريخ النهاية<input data-k="end" type="date" value="${E(endOf(c))}"></label>${O('probation', 'فترة الاختبار', [[0, 'بدون'], [1, 'شهر'], [2, 'شهران'], [3, '3 أشهر']])}</div></fieldset>
  <fieldset class="wcf"><legend>الأجر والتأمينات</legend><div class="wcg">${N('basic', 'الأجر الأساسي')}${N('transport', 'بدل انتقال')}${N('meal', 'بدل وجبة')}${N('other', 'بدلات أخرى')}${N('insWage', 'أجر الاشتراك التأميني')}${O('pay', 'طريقة الصرف', ['تحويل بنكي أو محفظة إلكترونية','تحويل بنكي','محفظة إلكترونية','نقداً مع التوقيع بالاستلام'])}${I('payDay', 'آخر يوم للصرف من الشهر التالي', 'number', 'min="1" max="28"')}</div><div class="wcs" id="wcSum"></div></fieldset>
  <fieldset class="wcf"><legend>المواعيد</legend><div class="wcg">${I('from', 'بداية العمل', 'time')}${I('to', 'نهاية العمل (شاملة ساعة راحة)', 'time')}${O('off', 'الراحة الأسبوعية', DAYS)}</div></fieldset>
  <fieldset class="wcf"><legend>المستندات المستلمة</legend><div class="wck">${PAPERS.map(p => `<label><input type="checkbox" data-paper="${E(p)}" ${(c.papers || []).includes(p) ? 'checked' : ''}>${E(p)}</label>`).join('')}</div></fieldset>
  <fieldset class="wcf"><legend>الزي والعهدة (العدد)</legend><div class="wck">${(c.kit || []).map((x, i) => `<label><input type="number" min="0" data-kit="${i}" value="${E(x.q)}">${E(x.n)}</label>`).join('')}</div></fieldset>
  <fieldset class="wcf"><legend>شروط خاصة (اختياري)</legend><textarea data-k="extra" rows="3" aria-label="شروط خاصة">${E(c.extra)}</textarea></fieldset>
  <div id="wcWarn"></div><div class="wcb"><button class="primary" id="wcSave4">حفظ وطباعة 4 نسخ</button><button id="wcSave">حفظ فقط</button><button id="wcBack">رجوع</button></div></div>`;
  const set = (k, v) => { c[k] = v; const el = S.querySelector(`[data-k="${k}"]`); if (el) el.value = v ?? ''; };
  const live = () => { const k = calc(c), f = c.type === 'fixed'; $('wcMonths').hidden = $('wcEnd').hidden = !f; $('wcReason').hidden = c.type === 'open'; $('wcReason').firstElementChild.textContent = f ? 'سبب تحديد المدة' : 'العمل المتعاقد على إنجازه';
    $('wcSum').innerHTML = [['إجمالي الأجر', k.total], [`خصم تأمينات العامل ${k.r.emp}%`, k.emp], ['الصافي قبل ضريبة كسب العمل', k.net], [`حصة الشركة ${k.r.co}%`, k.co], ['تكلفة العامل على الشركة', k.total + k.co]].map(([a, b]) => `<div><span>${a}</span><b>${L(money(Math.round(b)))}</b> ج</div>`).join('');
    const w = warnings(c); $('wcWarn').innerHTML = w.length ? `<div class="wcw">${w.map(x => `<p>⚠️ ${E(x)}</p>`).join('')}</div>` : ''; };
  S.oninput = e => { if (!cur) return; const t = e.target, k = t.dataset.k;
    if (t.dataset.paper) c.papers = [...S.querySelectorAll('[data-paper]:checked')].map(x => x.dataset.paper);
    else if (t.dataset.kit) c.kit[+t.dataset.kit].q = num(t.value);
    else if (k) { const old = c[k]; c[k] = t.type === 'number' || k === 'probation' ? num(t.value) : t.value; if (k === 'nid') { const n = fromNid(t.value); if (n) set('birth', n.birth); } if (k === 'basic' && num(c.insWage) === num(old)) set('insWage', c.basic); if (k === 'start' || k === 'months') set('end', addMonths(c.start, num(c.months))); }
    live(); };
  $('wcWorker').onchange = e => { c.worker_id = e.target.value; const w = data.workers.find(x => x.id === c.worker_id); if (w) useWorker(c, w); edit(c); };
  $('wcBack').onclick = renderList; $('wcSave').onclick = () => save(c); $('wcSave4').onclick = () => save(c, true); live(); scrollTo({ top:0 });
}
function useWorker(c, w){ const last = list.find(x => x.worker_id === w.id) || {}; c.worker_id = w.id; [...WORKER_KEYS, 'nationality', 'emName', 'emPhone'].forEach(k => { const v = w[k] || last[k]; if (v) c[k] = v; else if (WORKER_KEYS.includes(k)) c[k] = ''; }); if (w.role) c.job = w.role; const n = fromNid(c.nid); if (n && !c.birth) c.birth = n.birth; }
async function save(c, out){
  c.name = c.name.trim(); c.nid = latin(c.nid).replace(/\D/g, ''); c.end = endOf(c);
  if (!c.name || !c.start || !c.address) return msg('اكتب اسم العامل ومحل الإقامة وتاريخ البداية أولاً.', true), scrollTo({ top:0 });
  if (!fromNid(c.nid) && c.nationality.trim() === 'مصري') return msg('الرقم القومي غير صحيح: لازم 14 رقم.', true), scrollTo({ top:0 });
  const age = ageOn(c.birth, c.start); if (age !== null && age < 15) return msg('لا يمكن حفظ العقد: سن العامل أقل من 15 سنة.', true), scrollTo({ top:0 });
  const w = warnings(c); if (w.length && !confirm('راجع التنبيهات:\n\n- ' + w.join('\n- ') + '\n\nتحفظ العقد كما هو؟')) return;
  const btn = [$('wcSave'), $('wcSave4')]; btn.forEach(b => b.disabled = true);
  try {
    // The worker list keeps the same personal data, so nobody types it twice.
    const old = data.workers.find(x => x.id === c.worker_id), wk = { status:'متاح', notes:'', ...(old || {}), id:old?.id || c.worker_id || id(), role:c.job }; WORKER_KEYS.forEach(k => wk[k] = c[k] || ''); c.worker_id = wk.id;
    const r1 = await sb.from('records').upsert({ kind:'workers', id:wk.id, data:wk, updated_at:new Date().toISOString() }); if (r1.error) throw r1.error;
    if (old) Object.assign(old, wk); else data.workers.push(wk);
    if (c.id) { const { error } = await put(c); if (error) throw error; }
    else { const y = c.signDate.slice(0, 4) || cairo().slice(0, 4), p = `KW-${y}-`; let n = Math.max(0, ...list.filter(x => x.id.startsWith(p)).map(x => +x.id.slice(p.length)));
      for (let i = 0; ; i++) { const nid = p + String(++n).padStart(4, '0'), { error } = await sb.from('records').insert({ kind:'workcontracts', id:nid, data:{ ...c, id:nid } }); if (!error) { c.id = nid; break; } if (error.code !== '23505' || i > 50) throw error; } }
    const i = list.findIndex(x => x.id === c.id); if (i >= 0) list[i] = c; else list.unshift(c);
    renderWorkers(); renderList(); msg('✅ تم حفظ العقد ' + c.id); if (out) await print(c, true);
  } catch (e) { btn.forEach(b => b && (b.disabled = false)); msg('لم يتم الحفظ: ' + e.message, true); scrollTo({ top:0 }); }
}
function settings(){
  cur = { set:1 }; const f = [['legal','اسم المنشأة كما في السجل التجاري'],['cr','رقم السجل التجاري'],['tax','رقم البطاقة الضريبية'],['insNo','رقم المنشأة التأميني'],['address','عنوان المنشأة'],['rep','اسم من يوقع عن الشركة'],['repTitle','صفته'],['phone','الهاتف']], n = [['minWage','الحد الأدنى للأجور'],['raiseMin','الحد الأدنى للعلاوة السنوية'],['empRate','حصة العامل في التأمينات %'],['coRate','حصة الشركة في التأمينات %'],['insMin','الحد الأدنى لأجر الاشتراك'],['insMax','الحد الأقصى لأجر الاشتراك']];
  const S = $('workContracts'); S.oninput = null; S.innerHTML = `<div class="panel"><h3>بيانات الشركة والنسب</h3><p class="muted">بتتطبع في كل العقود. راجع النسب في يناير من كل سنة.</p><p id="wcMsg" role="status"></p><fieldset class="wcf"><legend>بيانات الشركة</legend><div class="wcg">${f.map(([k, l]) => `<label>${l}<input data-s="${k}" value="${E(cfg[k])}"></label>`).join('')}</div></fieldset><fieldset class="wcf"><legend>الأجور والتأمينات</legend><div class="wcg">${n.map(([k, l]) => `<label>${l}<input data-s="${k}" type="number" step="any" min="0" value="${E(cfg[k])}"></label>`).join('')}</div></fieldset><div class="wcb"><button class="primary" id="wcOk">حفظ</button><button id="wcBack">رجوع</button></div></div>`;
  $('wcBack').onclick = renderList; $('wcOk').onclick = async () => { const v = { ...cfg }; S.querySelectorAll('[data-s]').forEach(i => v[i.dataset.s] = i.type === 'number' ? num(i.value) : i.value.trim()); const { error } = await sb.from('site_settings').upsert({ key:'workcontract', value:v, updated_at:new Date().toISOString() }); if (error) return msg('لم يتم الحفظ: ' + error.message, true); cfg = v; renderList(); msg('✅ تم حفظ بيانات الشركة'); };
}
async function load(){
  try { const [a, b] = await Promise.all([sb.from('records').select('id,data').eq('kind', 'workcontracts').order('id', { ascending:false }), sb.from('site_settings').select('value').eq('key', 'workcontract').maybeSingle()]); if (a.error || b.error) throw a.error || b.error;
    list = a.data.map(x => ({ ...blankContract(), ...x.data, id:x.id })); cfg = { ...DEF, ...(b.data?.value || {}) }; ready = true; if (!cur) renderList();
  } catch (e) { console.error(e); if (!cur) $('workContracts').innerHTML = `<div class="panel"><p class="empty">تعذر تحميل العقود: ${E(e.message)}</p></div>`; }
}
window.kamlinContracts = { fromWorker(i){ if (!ready) return alert('العقود لسه بتتحمل، جرّب بعد ثواني.'); const w = data.workers.find(x => x.id === i); if (!w) return; const c = blankContract(); useWorker(c, w); switchView('workContracts'); edit(c); } };
$('workContracts').innerHTML = '<div class="panel"><p class="empty">جاري تحميل العقود…</p></div>';
const prev = window.kamlinAfterLoad;
window.kamlinAfterLoad = () => { prev && prev(); load(); };
// In case the admin data loaded before this file did.
sb.auth.getSession().then(r => { if (r.data?.session && !ready) load(); });
})();
