(function(){
// ===== Kamlin admin: WhatsApp messages, one per prospective client =====
// General templates only. Messages that name a client live in Supabase (records, kind 'leads', field msg): this repository is public.
const E = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const $ = i => document.getElementById(i), L = window.kamlinLeads;
const HI = 'السلام عليكم ورحمة الله،\n\nمع حضراتكم شركة *كاملين للنظافة*', END = '\n\nشركة كاملين للنظافة\n+201030438805\nwww.kamlinclean.com';
const VISIT = 'تحبوا نعمل لكم *معاينة مجانية* الأسبوع ده؟', ALL = 'العمال والمعدات والمنظفات والبديل وقت الغياب علينا، بفاتورة شهرية واحدة.';
const T = {
 'مول': HI+' بالجيزة. حابين نتواصل مع مدير المول أو مسؤول التشغيل بخصوص خدمات النظافة.\n\n*بنقدم للمولات:*\n- نظافة عميقة ليلية بعد مواعيد العمل\n- نظافة ومتابعة الحمامات والممرات\n- نظافة الواجهات الزجاجية\n\nالمعدات والمنظفات علينا، وممكن نبدأ بشغلانة واحدة كتجربة قبل أي عقد. '+VISIT+END,
 'مستشفى': HI+' بالجيزة. حابين نعرض على إدارة المستشفى خدمة نظافة منتظمة:\n\n- نظافة يومية للاستقبال والممرات وغرف الانتظار والمكاتب\n- متابعة الحمامات على مدار اليوم\n- نظافة عميقة للأرضيات في أوقات الهدوء\n\nالشغل بيتم بالتنسيق مع مسؤول مكافحة العدوى عندكم وحسب تعليمات المستشفى. '+ALL+'\n\n'+VISIT+' وياريت تعرفونا مين المسؤول عن خدمات النظافة.'+END,
 'عيادة أو مركز طبي': HI+' بالجيزة. حابين نعرض عليكم خدمة نظافة يومية للاستقبال وغرف الانتظار والمكاتب والحمامات، قبل بداية المواعيد أو بعدها.\n\n'+ALL+'\n\n'+VISIT+' وياريت تعرفونا مين المسؤول عن النظافة.'+END,
 'حضانة أو مدرسة': HI+' بالجيزة. عارفين إن نظافة المكان أول حاجة بيسأل عنها أولياء الأمور، فحابين نعرض عليكم:\n\n- نظافة يومية بعد انصراف الأطفال\n- نظافة عميقة في يوم الإجازة للأرضيات والسجاد والألعاب\n\nالمعدات والمنظفات علينا، وممكن نبدأ بنظافة عميقة مرة واحدة. '+VISIT+END,
 'مساحة عمل أو مكاتب': HI+' بالجيزة. حابين نعرض عليكم عقد نظافة شهري يناسب مواعيدكم: نظافة كاملة قبل الافتتاح، ومرور على الحمامات والقاعات خلال اليوم.\n\n'+ALL+'\n\n'+VISIT+END,
 'جيم': HI+' بالجيزة. حابين نعرض عليكم نظافة يومية للجيم في الأوقات الهادية: الأجهزة والأرضيات وغرف التغيير والحمامات.\n\nالعمال والمعدات والمنظفات علينا، وممكن نبدأ بنظافة عميقة مرة واحدة كتجربة.\n\n'+VISIT+END,
 'فندق': HI+' بالجيزة. حابين نتعاون مع إدارة الفندق في خدمات النظافة:\n\n- نظافة يومية للاستقبال والممرات والحمامات العامة\n- نظافة عميقة للغرف والسجاد والمفروشات\n- عمال إضافيين وقت الموسم والزحمة\n\nالمعدات والمنظفات علينا، وممكن نبدأ بعدد غرف بسيط كتجربة. '+VISIT+' وياريت تعرفونا مين المسؤول عن الإشراف الداخلي.'+END,
 'قاعة أفراح': HI+' بالجيزة. حابين نتعاون مع إدارة القاعة في النظافة قبل المناسبات وبعدها:\n\n- تجهيز ونظافة القاعة قبل الحفلة\n- متابعة الحمامات أثناء الحفلة\n- نظافة كاملة بعد الحفلة عشان القاعة تبقى جاهزة لليوم اللي بعده\n\nالمعدات والمنظفات علينا، وممكن نبدأ بمناسبة واحدة كتجربة. '+VISIT+END,
 'إدارة عقارات': HI+' بالجيزة. حابين نتعاون معاكم في نظافة الشقق والوحدات بين المستأجرين، وبعد التشطيب، عشان الوحدة تبقى جاهزة للمعاينة والتسليم بسرعة.\n\nالمعدات والمنظفات علينا، والسعر حسب مساحة الوحدة وحالتها. وممكن نبدأ بوحدة واحدة كتجربة.\n\nمين المسؤول اللي نتفق معاه على التفاصيل؟'+END,
 'عام': HI+' بالجيزة. حابين نعرض عليكم خدمة نظافة منتظمة لمقركم.\n\n'+ALL+'\n\n'+VISIT+' وياريت تعرفونا مين المسؤول عن النظافة.'+END
};
const st = document.createElement('style');
st.textContent = `
.mg{display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:18px;margin-top:6px}
.mg label{display:grid;gap:5px;font-size:13px;font-weight:800;margin-bottom:12px}
.mg select,.mg textarea{width:100%;border:1px solid var(--line);border-radius:9px;padding:11px;font-family:inherit;font-size:16px;background:#fff;color:inherit}
.mg textarea{line-height:1.8;min-height:400px;resize:vertical}
.minfo{background:#f3fbfc;border:1px solid var(--line);border-radius:12px;padding:12px;font-size:14px;line-height:1.9;overflow-wrap:anywhere}
.minfo b{direction:ltr;display:inline-block}
.mact{display:flex;flex-wrap:wrap;gap:9px;margin-top:12px}
.mact button,.mact a{min-height:44px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;font-size:14px}
.mact .wa{background:#0d7680}.mact [hidden]{display:none}
#mMsg{min-height:22px;margin:10px 0 0;font-weight:700;color:#0d7680}
@media(max-width:850px){.mg{grid-template-columns:1fr}}`;
document.head.appendChild(st);
$('messages').innerHTML = `<div class="panel"><div class="panel-head wrap"><h3>💬 رسائل واتساب</h3><span class="muted" id="mCount"></span></div>
<div class="mg"><div><label>الجهة<select id="mLead"></select></label><label>نوع الرسالة<select id="mType"></select></label><div class="minfo" id="mInfo"></div></div>
<div><label>نص الرسالة، وتقدر تعدل فيه<textarea id="mText"></textarea></label>
<div class="mact"><a class="primary wa" id="mWa" target="_blank" rel="noopener">فتح واتساب بالرسالة</a><button class="secondary" id="mCopy">نسخ الرسالة</button><button class="secondary" id="mSave">حفظ النص لهذه الجهة</button><button class="secondary" id="mSent">تم الإرسال</button><button class="secondary" id="mNext">الجهة التالية</button></div><p id="mMsg" role="status"></p></div></div></div>`;
let cur = '', dirty = false;
const lead = () => L.list().find(x => x.id === cur), say = t => $('mMsg').textContent = t || '';
const wa = kamlinPhone.wa;
const day = () => { const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const text = (x, k) => k === 'own' ? x.msg : T[k] || T['عام'];
function link(){ const x = lead(), n = x && wa(x.phone); $('mWa').hidden = !n; if (n) $('mWa').href = 'https://wa.me/'+n+'?text='+encodeURIComponent($('mText').value); }
function info(){ const x = lead(); if (!x) return;
  $('mInfo').innerHTML = `التليفون: <b>${phoneLink(x.phone)}</b>${wa(x.phone)?' (اضغط لفتح واتساب)':''}<br>العنوان: ${E(x.addr||'غير مسجل')}<br>الحالة: ${E(x.status)}${x.sent?'<br>اتبعتت يوم: '+E(x.sent):''}${x.phone && !wa(x.phone) ? '<br><strong>رقم أرضي: اتصل واطلب رقم واتساب أو إيميل المسؤول.</strong>' : !x.phone ? '<br><strong>لا يوجد رقم: محتاجة زيارة أو بحث عن الرقم.</strong>' : ''}${x.notes?'<br>ملاحظات: '+E(x.notes):''}`; }
function pick(id){ cur = id; dirty = false; const x = lead(); if (!x) return; $('mLead').value = id;
  $('mType').innerHTML = (x.msg?'<option value="own">الرسالة الخاصة بالجهة</option>':'') + Object.keys(T).map(k=>`<option>${E(k)}</option>`).join('');
  $('mType').value = x.msg ? 'own' : T[x.type] ? x.type : 'عام'; $('mText').value = text(x, $('mType').value); info(); link(); say(); }
function refresh(){ const a = L.list(); $('mCount').textContent = a.length ? `اتبعت لـ ${a.filter(x=>x.sent).length} من ${a.length}` : '';
  $('mLead').innerHTML = a.map(x=>`<option value="${E(x.id)}">${x.sent?'✓ ':''}${E(x.name)}</option>`).join('');
  if (!a.length) { cur = ''; $('mText').value = ''; $('mInfo').textContent = 'لا توجد جهات بعد.'; $('mWa').hidden = true; return; }
  if (!lead()) pick(a[0].id); else { $('mLead').value = cur; info(); if (!dirty) link(); } }
$('mLead').onchange = e => { if (dirty && !confirm('فيه تعديل على الرسالة لم يُحفظ. تنتقل بدون حفظ؟')) { e.target.value = cur; return; } pick(e.target.value); };
$('mType').onchange = e => { $('mText').value = text(lead(), e.target.value); dirty = false; link(); };
$('mText').oninput = () => { dirty = true; link(); };
$('mCopy').onclick = async () => { try { await navigator.clipboard.writeText($('mText').value); say('تم نسخ الرسالة'); } catch (e) { $('mText').select(); say('حدد النص وانسخه يدويًا'); } };
$('mSave').onclick = async () => { const x = lead(); if (!x) return; const id = cur; if (await L.save({ ...x, msg:$('mText').value })) { pick(id); say('تم حفظ الرسالة لهذه الجهة'); } };
$('mSent').onclick = async () => { const x = lead(); if (!x) return; const d = day(); if (await L.save({ ...x, sent:d, date:d, status:x.status==='جديد'?'تم التواصل':x.status })) say('اتسجلت: تم التواصل بتاريخ اليوم'); };
$('mNext').onclick = () => { const a = L.list(); if (!a.length) return; if (dirty && !confirm('فيه تعديل على الرسالة لم يُحفظ. تنتقل بدون حفظ؟')) return;
  const i = a.findIndex(x=>x.id===cur), o = [...a.slice(i+1), ...a.slice(0,i)], n = o.find(x=>!x.sent && wa(x.phone)); if (n) pick(n.id); else say('كل الجهات اللي عليها موبايل اتبعت لها'); };
window.kamlinMessages = { refresh, types: Object.keys(T), day, textFor: x => x.msg || T[x.type] || T['عام'], template: k => T[k] || T['عام'], open: id => { switchView('messages'); pick(id); scrollTo(0,0); } };
refresh();
})();
