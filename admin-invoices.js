(function(){
// ===== Kamlin admin: invoices, quotes and cashier (Supabase table: invoices) =====
// No client data in this file: the repository is public. Data is read after login only.
// Numbers (KI-2026-0001 / KQ-2026-0001) are given by the database, never by this page.
const E = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const $ = i => document.getElementById(i);
const r2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100 || 0;
const money = n => r2(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const cairo = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const METHODS = ['نقدي','إنستاباي','محفظة إلكترونية','تحويل بنكي','بطاقة','شيك'];
const VAT = { incl:'السعر شامل الضريبة', add:'الضريبة تُضاف على السعر', none:'بدون ضريبة' };
const DEF = { address:'', taxId:'', cr:'', phone:'01030438805', email:'kamlinclean@gmail.com', site:'www.kamlinclean.com', vatMode:'incl', vatRate:14, width:80, footer:'شكراً لثقتكم في كاملين' };
let list = [], prices = [], cfg = { ...DEF }, cur = null, ready = false;

function lineTotal(l){ const t = r2(r2(l.qty) * r2(l.price)); return l.useMin && l.min ? Math.max(t, r2(l.min)) : t; }
function totals(d){
  const subtotal = r2(d.items.reduce((s, l) => s + lineTotal(l), 0)), after = Math.max(r2(subtotal - r2(d.discount)), 0), k = r2(d.vat_rate) / 100;
  if (d.vat_mode === 'none') return { subtotal, net: after, vat: 0, total: after };
  if (d.vat_mode === 'add') { const vat = r2(after * k); return { subtotal, net: after, vat, total: r2(after + vat) }; }
  const net = r2(after / (1 + k)); return { subtotal, net, vat: r2(after - net), total: after };
}
const isQ = x => x.doc_type === 'quote', due = x => isQ(x) || x.status === 'ملغاة' ? 0 : r2(x.total - x.paid);
function state(x){
  if (x.status === 'ملغاة') return ['ملغاة', 'cancel'];
  if (isQ(x)) return x.status === 'محولة' ? ['اتحول لفاتورة', 'done'] : ['عرض سعر', ''];
  return due(x) <= 0 ? ['مدفوعة', 'done'] : Number(x.paid) > 0 ? ['مدفوعة جزئياً', 'part'] : ['غير مدفوعة', 'cancel'];
}

const st = document.createElement('style');
st.textContent = `
#invoices .filters{flex-wrap:wrap}#invoices table{min-width:0}
#invoices td{vertical-align:top}#invoices td small{display:block;color:var(--muted)}#invoices .n{direction:ltr;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
#invoices td a{color:#0d7680;font-weight:700}
.badge.part{background:#fff1dc;color:#8a5200}
.iact{display:flex;flex-wrap:wrap;gap:6px}.iact button,.iact a{border:1px solid var(--line);background:#fff;color:#203239!important;border-radius:8px;padding:8px 11px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;text-decoration:none}.iact .danger{color:#a32020!important;background:#fff0f0}
.igrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px;margin:12px 0}
#invoices label{font-size:13px;font-weight:700}
#invoices input,#invoices select,#invoices textarea{border:1px solid var(--line);border-radius:9px;padding:10px;font-family:inherit;font-size:16px;background:#fff;min-width:0}
.igrid input,.igrid select,.igrid textarea{display:block;width:100%;margin-top:5px}
.iline{display:grid;grid-template-columns:minmax(0,1fr) 84px 110px 110px 44px;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}
.iline input{width:100%}.iline .n{font-weight:800}.iline .min{grid-column:1/-1;font-weight:400;display:flex;gap:7px;align-items:center}.iline .min input{width:auto}
.iline button{border:0;background:#fff0f0;color:#a32020;border-radius:8px;height:44px;font-size:20px;cursor:pointer}
.iadd{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.iadd select{flex:1 1 260px}
.itot{margin-inline-start:auto;width:min(100%,360px);background:#f3fbfc;border:1px solid var(--line);border-radius:12px;padding:12px 16px}
.itot div{display:flex;justify-content:space-between;gap:12px;padding:3px 0}.itot .g{font-size:22px;font-weight:800;color:#0d7680;border-top:1px solid var(--line);margin-top:6px;padding-top:8px}
.isave{display:flex;flex-wrap:wrap;gap:9px;margin-top:16px}.isave button{min-height:46px}
#invMsg{min-height:24px;font-weight:700;color:#0d7680;margin:0 0 8px}#invMsg.bad{color:var(--danger)}
#invDialog form{padding:22px}#invDialog input,#invDialog select{font-size:16px}
#invoices .kpis>div{min-width:0}#invoices .kpis strong{font-size:clamp(18px,2.3vw,30px)}#invoices td bdi{white-space:nowrap}#invoices .iline .n{direction:rtl}.ihead{color:var(--muted);font-size:13px;font-weight:700;border:0;padding-bottom:0}
#printRoot{display:none}
@media(max-width:900px){#invoices .ilist thead{display:none}#invoices .ilist tbody,#invoices .ilist tr,#invoices .ilist td{display:block}#invoices .ilist tr{border-bottom:2px solid var(--line);padding:10px 0}#invoices .ilist td{border:0;padding:3px 4px}#invoices .ilist td[data-l]::before{content:attr(data-l) ": ";color:var(--muted)}#invoices .ilist .n{direction:rtl}}
@media(max-width:600px){.iline{grid-template-columns:1fr 1fr 44px}.iline .nm{grid-column:1/-1}.ihead .nm,.ihead .n{display:none}.iline .n{grid-column:1/3}.iline{position:relative}.iline button{grid-column:3;grid-row:2}}
@media print{body.printing{background:#fff!important}body.printing>*:not(#printRoot){display:none!important}body.printing #printRoot{display:block}}
/* printed papers */
.pp{color:#000;background:#fff;font-family:Cairo,Tahoma,sans-serif;direction:rtl;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pp *{box-sizing:border-box}.pp table{width:100%;min-width:0;border-collapse:collapse}.pp th,.pp td{color:#000;background:none}.pp p{margin:0}.pp bdi{white-space:nowrap}
.pp.a4{font-size:11pt;line-height:1.6}
.a4 .hd{display:flex;justify-content:space-between;align-items:center;gap:20px;border-bottom:3px solid #14b1bb;padding-bottom:12px}.a4 .hd img{width:210px}.a4 h1{margin:0;font-size:22pt;line-height:1.3;color:#0b2a4a}
.a4 .two{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:16px 0}.a4 .two b{color:#0d7680}
.a4 th{background:#0d7680;color:#fff;font-size:10.5pt;padding:7px 9px;text-align:right}.a4 td{font-size:10.5pt;padding:7px 9px;border-bottom:1px solid #cfdfe2;text-align:right;vertical-align:top}.a4 tr,.a4 .sum,.a4 .sg{break-inside:avoid}
.a4 .sum{width:290px;margin:14px auto 0 0}.a4 .sum td{border:0;padding:3px 9px}.a4 .sum .g td{font-size:14pt;font-weight:800;color:#0d7680;border-top:2px solid #14b1bb}
.a4 .sg{display:flex;justify-content:space-between;margin-top:44px}.a4 .ft{margin-top:26px;border-top:1px solid #cfdfe2;padding-top:8px;text-align:center;font-size:10pt}
.pp.th{font-size:12px;line-height:1.5;font-weight:600}.th .c{text-align:center}.th img{width:62%;display:block;margin:0 auto 4px;filter:grayscale(1) contrast(1.3)}
.th hr{border:0;border-top:1px dashed #000;margin:6px 0}.th td{font-size:12px;padding:2px 0;border:0;text-align:right;vertical-align:top}.th td:last-child{text-align:left;white-space:nowrap;padding-inline-start:6px}.th .g td{font-size:17px;font-weight:800}.th .b{font-size:15px;font-weight:800}
.stamp{border:3px solid #a32020;color:#a32020;font-weight:800;text-align:center;padding:4px;margin:8px 0}
`;
document.head.appendChild(st);
document.body.insertAdjacentHTML('beforeend', '<div id="printRoot"></div><dialog id="invDialog"></dialog>');

const say = (t, bad) => { const m = $('invMsg'); if (m) { m.textContent = t || ''; m.className = bad ? 'bad' : ''; } };
const opt = (a, v) => a.map(([k, l]) => `<option value="${E(k)}" ${String(k) === String(v) ? 'selected' : ''}>${E(l)}</option>`).join('');

// ---------------- list ----------------
function renderList(){
  cur = null;
  $('invoices').innerHTML = `<div class="kpis" id="invKpi"></div><div class="panel"><div class="panel-head wrap"><h3>🧾 الفواتير والكاشير</h3><div class="filters"><button class="primary" id="iNew">+ فاتورة جديدة</button><button class="secondary" id="iQuote">+ عرض سعر</button><button class="secondary" id="iCsv">تصدير Excel (CSV)</button><button class="secondary" id="iCfg">إعدادات الفاتورة</button></div></div>
   <p id="invMsg" role="status"></p>
   <div class="filters" style="margin-bottom:12px"><input id="iQ" type="search" placeholder="بحث بالرقم أو العميل أو الهاتف" aria-label="بحث"><select id="iF" aria-label="فلترة">${opt([['','الكل'],['due','عليها باقي'],['paid','مدفوعة'],['quote','عروض أسعار'],['void','ملغاة']],'')}</select></div>
   <table class="ilist"><thead><tr><th>الرقم</th><th>العميل</th><th>الإجمالي</th><th>المدفوع</th><th>الباقي</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody id="iRows"></tbody></table></div>`;
  $('iNew').onclick = () => edit(blank('invoice')); $('iQuote').onclick = () => edit(blank('quote')); $('iCsv').onclick = csv; $('iCfg').onclick = settings;
  $('iQ').oninput = $('iF').onchange = rows; $('iRows').onclick = act; rows(); kpis();
}
function kpis(){
  const d = cairo(), m = d.slice(0, 7), inv = list.filter(x => !isQ(x)), live = inv.filter(x => x.status !== 'ملغاة');
  const pays = inv.flatMap(x => x.payments || []), sum = a => a.reduce((s, x) => s + Number(x), 0);
  $('invKpi').innerHTML = [['متحصلات اليوم', sum(pays.filter(p => p.date === d).map(p => p.amount))], ['متحصلات الشهر', sum(pays.filter(p => String(p.date).startsWith(m)).map(p => p.amount))], ['فواتير الشهر', sum(live.filter(x => x.issue_date.startsWith(m)).map(x => x.total))], ['باقي على العملاء', sum(live.map(due))]].map(([l, v]) => `<div><span>${l} (ج)</span><strong>${money(v)}</strong></div>`).join('');
}
function rows(){
  const q = $('iQ').value.trim().toLowerCase(), f = $('iF').value;
  const a = list.filter(x => (!q || [x.number, x.customer_name, x.customer_phone].join(' ').toLowerCase().includes(q)) && (!f || (f === 'due' ? due(x) > 0 : f === 'paid' ? !isQ(x) && x.status !== 'ملغاة' && due(x) <= 0 : f === 'quote' ? isQ(x) : x.status === 'ملغاة')));
  $('iRows').innerHTML = a.length ? a.map(x => { const [l, c] = state(x), on = x.status !== 'ملغاة', w = waLink(x);
    return `<tr data-id="${E(x.id)}"><td><b><bdi dir="ltr">${E(x.number)}</bdi></b><small>${E(x.issue_date)}</small></td><td>${E(x.customer_name)}<small>${x.customer_phone ? phoneLink(x.customer_phone) : ''}</small></td><td class="n" data-l="الإجمالي">${money(x.total)}</td><td class="n" data-l="المدفوع">${isQ(x) ? '' : money(x.paid)}</td><td class="n" data-l="الباقي">${isQ(x) ? '' : money(due(x))}</td><td><span class="badge ${c}">${l}</span></td>
    <td><div class="iact"><button data-a="th">طباعة إيصال</button><button data-a="a4">طباعة A4</button>${due(x) > 0 ? '<button data-a="pay">تسجيل دفعة</button>' : ''}${isQ(x) && x.status === 'صادرة' ? '<button data-a="conv">تحويل لفاتورة</button>' : ''}${on && w ? `<a target="_blank" rel="noopener" href="${E(w)}">واتساب</a>` : ''}${x.status === 'صادرة' ? '<button data-a="edit">تعديل</button><button class="danger" data-a="void">إلغاء</button>' : ''}</div></td></tr>`; }).join('')
   : `<tr><td colspan="7" class="empty">${list.length ? 'لا توجد نتائج.' : 'لا توجد فواتير حتى الآن. اضغط «فاتورة جديدة» لإصدار أول فاتورة.'}</td></tr>`;
}
function act(e){
  const b = e.target.closest('[data-a]'), x = b && list.find(y => y.id === b.closest('tr').dataset.id); if (!x) return;
  ({ th: () => print(x, 'th'), a4: () => print(x, 'a4'), pay: () => pay(x), edit: () => edit(structuredClone(x)), void: () => cancel(x),
     conv: () => edit({ ...blank('invoice'), ...pickCopy(x), source_id: x.id }) })[b.dataset.a]();
}
const pickCopy = x => structuredClone({ customer_name: x.customer_name, customer_phone: x.customer_phone, customer_address: x.customer_address, customer_tax_id: x.customer_tax_id, items: x.items, discount: x.discount, vat_mode: x.vat_mode, vat_rate: x.vat_rate, notes: x.notes, booking_id: x.booking_id });
function waLink(x){
  const n = kamlinPhone.wa(x.customer_phone); if (!n) return '';
  const t = `السلام عليكم ${x.customer_name}،\n\n${isQ(x) ? 'عرض السعر' : 'الفاتورة'} رقم ${x.number} من شركة *كاملين للنظافة*:\n\n${x.items.map(l => `- ${l.name}: ${money(lineTotal(l))} ج`).join('\n')}${Number(x.discount) ? `\nخصم: ${money(x.discount)} ج` : ''}\n\n*الإجمالي: ${money(x.total)} ج*${x.vat_mode === 'none' ? '' : ' شامل الضريبة'}${isQ(x) ? '' : `\nالمدفوع: ${money(x.paid)} ج\nالباقي: ${money(due(x))} ج`}\n\nشركة كاملين للنظافة\n+201030438805\nwww.kamlinclean.com`;
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(t);
}

// ---------------- editor ----------------
const blank = t => ({ doc_type: t, issue_date: cairo(), customer_name: '', customer_phone: '', customer_address: '', customer_tax_id: '', items: [], discount: 0, vat_mode: cfg.vatMode, vat_rate: cfg.vatRate, notes: '', eta_number: '', payments: [], isNew: true, id: crypto.randomUUID() });
const HEAD = [['customer_name','اسم العميل *'],['customer_phone','الهاتف / واتساب'],['customer_address','العنوان'],['customer_tax_id','الرقم الضريبي للعميل (للشركات)'],['issue_date','التاريخ']];
function edit(d){
  cur = d; if (!d.items.length) d.items = [];
  const q = isQ(d);
  $('invoices').innerHTML = `<div class="panel"><div class="panel-head wrap"><h3>${d.isNew ? (q ? 'عرض سعر جديد' : 'فاتورة جديدة') : 'تعديل ' + E(d.number)}</h3><button id="iBack" class="secondary">رجوع للقائمة</button></div><p id="invMsg" role="status"></p>
   <div class="igrid">${HEAD.map(([k, l]) => `<label>${l}<input id="i_${k}" data-h="${k}" value="${E(d[k])}" ${k === 'issue_date' ? `type="date" ${d.isNew ? '' : 'disabled'}` : k === 'customer_phone' ? 'type="tel" dir="ltr"' : ''} ${k === 'customer_name' ? 'list="iClients"' : ''}></label>`).join('')}</div><datalist id="iClients">${clients().map(c => `<option value="${E(c.name)}">${E(c.phone)}</option>`).join('')}</datalist>
   <div class="iadd"><select id="iPick" aria-label="اختر خدمة"><option value="">+ أضف خدمة من قائمة الأسعار</option>${prices.map(p => `<option value="${p.id}">${E(p.service)} · ${p.price == null ? 'بدون سعر' : money(p.price) + ' ج'} ${E(p.unit)}${p.status === 'معتمد' ? '' : ' (' + E(p.status) + ')'}</option>`).join('')}</select><button class="secondary" id="iFree">+ بند حر</button></div>
   <div id="iLines"></div>
   <div class="igrid"><label>خصم (ج)<input id="i_discount" data-h="discount" type="number" min="0" step="any" value="${E(d.discount)}"></label><label>الضريبة<select id="i_vat_mode" data-h="vat_mode">${opt(Object.entries(VAT), d.vat_mode)}</select></label><label>نسبة الضريبة %<input id="i_vat_rate" data-h="vat_rate" type="number" min="0" max="100" step="any" value="${E(d.vat_rate)}"></label>
   ${q ? '' : `<label>رقم الفاتورة الإلكترونية (الضرائب)<input id="i_eta_number" data-h="eta_number" dir="ltr" value="${E(d.eta_number)}"></label>`}${!q && d.isNew ? `<label>المدفوع الآن (ج)<input id="iPaid" type="number" min="0" step="any" value="0"></label><label>طريقة الدفع<select id="iMethod">${opt(METHODS.map(m => [m, m]))}</select></label>` : ''}<label>ملاحظات<input id="i_notes" data-h="notes" value="${E(d.notes)}"></label></div>
   <div class="itot" id="iTot"></div>
   <div class="isave"><button class="primary" data-s="th">حفظ وطباعة إيصال</button><button class="primary" data-s="a4">حفظ وطباعة A4</button><button class="secondary" data-s="">حفظ فقط</button>${!q && d.isNew ? '<button class="secondary" id="iAll">مدفوع بالكامل</button>' : ''}</div></div>`;
  $('iBack').onclick = () => { if (!d.touched || confirm('الرجوع بدون حفظ؟')) renderList(); };
  $('invoices').querySelectorAll('[data-h]').forEach(i => i.oninput = () => { d.touched = true; d[i.dataset.h] = i.value; if (i.dataset.h === 'customer_name') { const c = clients().find(c => c.name === i.value); if (c && !d.customer_phone) $('i_customer_phone').value = d.customer_phone = c.phone; } tot(); });
  $('iPick').onchange = e => { const p = prices.find(p => String(p.id) === e.target.value); e.target.value = ''; if (p) { d.touched = true; d.items.push({ name: p.service, unit: p.unit || '', qty: 1, price: Number(p.price) || 0, min: Number(p.min_order) || 0, useMin: !!Number(p.min_order) }); lines(); } };
  $('iFree').onclick = () => { d.touched = true; d.items.push({ name: '', unit: '', qty: 1, price: 0, min: 0, useMin: false }); lines(); $('iLines').querySelector('.iline:last-child input').focus(); };
  if ($('iAll')) $('iAll').onclick = () => { d.touched = true; $('iPaid').value = totals(d).total; tot(); };
  if ($('iPaid')) $('iPaid').oninput = () => { d.touched = true; tot(); };
  $('invoices').querySelectorAll('[data-s]').forEach(b => b.onclick = () => save(b.dataset.s));
  lines();
}
const clients = () => { const m = new Map(); bookings.forEach(b => m.set(b.name, { name: b.name, phone: b.phone })); list.forEach(x => m.set(x.customer_name, { name: x.customer_name, phone: x.customer_phone || '' })); return [...m.values()]; };
function lines(){
  const box = $('iLines'), d = cur;
  box.innerHTML = (d.items.length ? '<div class="iline ihead"><span class="nm">الخدمة</span><span>الكمية</span><span>السعر</span><span class="n">الإجمالي</span><span></span></div>' : '') + (d.items.map((l, i) => `<div class="iline" data-i="${i}"><input class="nm" data-k="name" value="${E(l.name)}" placeholder="اسم الخدمة" aria-label="الخدمة"><input data-k="qty" type="number" min="0" step="any" value="${E(l.qty)}" aria-label="الكمية"><input data-k="price" type="number" min="0" step="any" value="${E(l.price)}" aria-label="السعر"><span class="n"></span><button type="button" aria-label="حذف البند">×</button>${l.min ? `<label class="min"><input type="checkbox" data-k="useMin" ${l.useMin ? 'checked' : ''}> تطبيق الحد الأدنى ${money(l.min)} ج${l.unit ? ' · السعر ' + E(l.unit) : ''}</label>` : l.unit ? `<span class="min muted">السعر ${E(l.unit)}</span>` : ''}</div>`).join('') || '<div class="empty">اختر خدمة من القائمة أو أضف بنداً حراً.</div>');
  box.oninput = e => { const r = e.target.closest('.iline'), k = e.target.dataset.k; if (!k) return; d.touched = true; d.items[r.dataset.i][k] = k === 'useMin' ? e.target.checked : k === 'name' ? e.target.value : Math.max(Number(e.target.value) || 0, 0); tot(); };
  box.onclick = e => { const b = e.target.closest('button'); if (b) { d.touched = true; d.items.splice(b.closest('.iline').dataset.i, 1); lines(); } };
  tot();
}
function tot(){
  const d = cur, t = totals(d);
  $('iLines').querySelectorAll('[data-i]').forEach(r => r.querySelector('.n').textContent = money(lineTotal(d.items[r.dataset.i])) + ' ج');
  const paid = $('iPaid') ? r2($('iPaid').value) : r2(d.paid);
  $('iTot').innerHTML = [['المجموع', t.subtotal], ...(r2(d.discount) ? [['الخصم', -r2(d.discount)]] : []), ...(d.vat_mode === 'none' ? [] : [['قبل الضريبة', t.net], [`ضريبة القيمة المضافة ${money(d.vat_rate)}%`, t.vat]])].map(([l, v]) => `<div><span>${l}</span><bdi dir="ltr">${money(v)}</bdi></div>`).join('') + `<div class="g"><span>الإجمالي</span><span>${money(t.total)} ج</span></div>` + (isQ(d) || !paid ? '' : `<div><span>المدفوع</span><bdi dir="ltr">${money(paid)}</bdi></div><div><b>الباقي</b><b>${money(t.total - paid)}</b></div>`);
}
const failed = e => /paid_within_total/.test(e.message) ? 'المدفوع أكبر من الإجمالي.' : /JWT|401/.test(e.message) ? 'انتهت الجلسة. سجّل الدخول من جديد.' : e.message;
// Every change checks updated_at, so two devices cannot overwrite each other's payments.
async function patch(x, p){
  const { data, error } = await sb.from('invoices').update(p).eq('id', x.id).eq('updated_at', x.updated_at).select();
  if (error) { say('لم يتم الحفظ: ' + failed(error), true); return null; }
  if (!data.length) { await load(true); say('الفاتورة اتعدلت من جهاز تاني. حدّثت البيانات، راجعها وجرّب مرة تانية.', true); return null; }
  const n = list.findIndex(y => y.id === x.id); if (n >= 0) list[n] = data[0]; return data[0];
}
let busy = false;
async function save(out){
  if (busy) return; const d = cur, t = totals(d), name = d.customer_name.trim();
  if (!name) { say('اكتب اسم العميل.', true); return $('i_customer_name').focus(); }
  d.items = d.items.filter(l => l.name.trim() || lineTotal(l)); if (!d.items.length) { lines(); return say('أضف خدمة واحدة على الأقل.', true); }
  if (d.items.some(l => !l.name.trim() || !(l.qty > 0))) return say('كل بند محتاج اسم وكمية أكبر من صفر.', true);
  if (!(t.total > 0)) return say('الإجمالي لازم يكون أكبر من صفر.', true);
  if (r2(d.discount) < 0 || r2(d.discount) > t.subtotal) return say('راجع قيمة الخصم.', true);
  if (!d.issue_date) return say('اختر التاريخ.', true);
  const row = { customer_name: name, customer_phone: String(d.customer_phone || '').trim() || null, customer_address: d.customer_address || null, customer_tax_id: d.customer_tax_id || null, items: d.items, discount: r2(d.discount), vat_mode: d.vat_mode, vat_rate: r2(d.vat_rate), ...t, notes: d.notes || null, eta_number: d.eta_number || null };
  let x;
  busy = true; say('جاري الحفظ…');
  try {
    if (d.isNew) {
      const paid = $('iPaid') ? r2($('iPaid').value) : 0;
      if (paid < 0 || paid > t.total) return say('المدفوع لازم يكون بين صفر والإجمالي.', true);
      const res = await sb.from('invoices').insert({ id: d.id, doc_type: d.doc_type, issue_date: d.issue_date, booking_id: d.booking_id || null, source_id: d.source_id || null, payments: paid ? [{ date: cairo(), amount: paid, method: $('iMethod').value }] : [], ...row }).select().single();
      if (res.error && res.error.code === '23505') { await load(true); return say('الفاتورة دي اتحفظت بالفعل. هتلاقيها في القائمة.'); }
      if (res.error) return say('لم يتم الحفظ: ' + failed(res.error), true);
      x = res.data; list.unshift(x);
      const src = d.source_id && list.find(y => y.id === d.source_id); if (src) await patch(src, { status: 'محولة' });
    } else { x = await patch(d, row); if (!x) return; }
    renderList(); say('تم حفظ ' + x.number);
    if (out) await print(x, out);
  } catch (e) { say('لم يتم التأكد من الحفظ: ' + e.message, true); } finally { busy = false; }
}

// ---------------- payments and cancelling ----------------
function dialog(title, body, ok, fn){
  const g = $('invDialog');
  g.innerHTML = `<form><div class="dialog-head"><h3>${E(title)}</h3><button type="button" class="x" aria-label="إغلاق">×</button></div><div class="form-grid">${body}</div><div class="dialog-actions"><button type="button" class="secondary">رجوع</button><button class="primary">${ok}</button></div></form>`;
  g.querySelectorAll('[type=button]').forEach(b => b.onclick = () => g.close());
  g.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = g.querySelector('.primary'); b.disabled = true; try { await fn(Object.fromEntries(new FormData(e.target))); } catch (err) { say('لم يتم الحفظ: ' + err.message, true); } finally { g.close(); } };
  g.showModal();
}
function pay(x){
  dialog('دفعة على ' + x.number, `<label>المبلغ (الباقي ${money(due(x))} ج)<input name="amount" type="number" min="0.01" max="${due(x)}" step="0.01" value="${due(x)}" required></label><label>طريقة الدفع<select name="method">${opt(METHODS.map(m => [m, m]))}</select></label><label>التاريخ<input name="date" type="date" value="${cairo()}" required></label>`, 'تسجيل الدفعة', async f => {
    const y = await patch(x, { payments: [...x.payments, { date: f.date, amount: r2(f.amount), method: f.method }] }); if (y) { rows(); kpis(); say('تم تسجيل الدفعة على ' + y.number); } });
}
async function cancel(x){
  const p = Number(x.paid);
  if (!confirm(`إلغاء ${x.number}؟ الرقم يفضل محفوظ ومكتوب عليه «ملغاة».` + (p ? `\n\nالمدفوع ${money(p)} ج هيتسجل كمرتجع للعميل بتاريخ اليوم.` : ''))) return;
  const y = await patch(x, { status: 'ملغاة', ...(p ? { payments: [...x.payments, { date: cairo(), amount: -p, method: 'مرتجع' }] } : {}) });
  if (y) { rows(); kpis(); say('تم إلغاء ' + y.number); }
}

// ---------------- settings ----------------
function settings(){
  const F = [['address','عنوان الشركة على الفاتورة'],['taxId','رقم التسجيل الضريبي'],['cr','رقم السجل التجاري'],['phone','الهاتف'],['footer','الجملة في آخر الفاتورة']];
  dialog('إعدادات الفاتورة', F.map(([k, l]) => `<label class="wide">${l}<input name="${k}" value="${E(cfg[k])}"></label>`).join('') + `<label>الضريبة الافتراضية<select name="vatMode">${opt(Object.entries(VAT), cfg.vatMode)}</select></label><label>نسبة الضريبة %<input name="vatRate" type="number" min="0" max="100" step="any" value="${E(cfg.vatRate)}"></label><label>عرض ورق طابعة الكاشير<select name="width">${opt([[80, '80 مم'], [58, '58 مم']], cfg.width)}</select></label>`, 'حفظ', async f => {
    const v = { ...cfg, ...f, vatRate: r2(f.vatRate), width: Number(f.width) };
    const { error } = await sb.from('site_settings').upsert({ key: 'invoice', value: v, updated_at: new Date().toISOString() });
    if (error) return say('لم يتم الحفظ: ' + failed(error), true); cfg = v; say('تم حفظ الإعدادات'); });
}

// ---------------- printing ----------------
function paper(x, kind){
  const q = isQ(x), title = q ? 'عرض سعر' : 'فاتورة', V = x.vat_mode !== 'none';
  const sums = [['المجموع', x.subtotal], ...(Number(x.discount) ? [['الخصم', -x.discount]] : []), ...(V ? [['قبل الضريبة', x.net], [`ضريبة القيمة المضافة ${money(x.vat_rate)}%`, x.vat]] : [])].map(([l, v]) => `<tr><td>${l}</td><td><bdi dir="ltr">${money(v)}</bdi></td></tr>`).join('') + `<tr class="g"><td>الإجمالي</td><td><bdi dir="ltr">${money(x.total)}</bdi> ج</td></tr>` + (q ? '' : `<tr><td>المدفوع</td><td><bdi dir="ltr">${money(x.paid)}</bdi></td></tr><tr><td><b>الباقي</b></td><td><b><bdi dir="ltr">${money(due(x))}</bdi></b></td></tr>`);
  const stamp = x.status === 'ملغاة' ? '<div class="stamp">ملغاة</div>' : '';
  const ids = [cfg.taxId && 'رقم التسجيل الضريبي: ' + E(cfg.taxId), cfg.cr && 'سجل تجاري: ' + E(cfg.cr)].filter(Boolean);
  const eta = q ? '' : x.eta_number ? `<p>رقم الفاتورة الإلكترونية: <bdi dir="ltr" style="white-space:normal;overflow-wrap:anywhere">${E(x.eta_number)}</bdi></p>` : '<p>هذا المستند لا يغني عن الفاتورة أو الإيصال الإلكتروني الضريبي.</p>';
  const min = l => l.useMin && l.min > l.qty * l.price ? ` (الحد الأدنى للطلب ${money(l.min)} ج)` : '';
  const pays = [...new Set((x.payments || []).map(p => p.method))].join('، ');
  if (kind === 'th') return `<div class="pp th"><div class="c"><img src="kamlin-logo.png" alt="كاملين"><p>كاملين للنظافة الفائقة</p>${cfg.address ? `<p>${E(cfg.address)}</p>` : ''}<p><bdi dir="ltr">${E(cfg.phone)}</bdi></p>${ids.map(i => `<p>${i}</p>`).join('')}</div><hr><div class="c b">${title}</div>${stamp}<p>رقم: <bdi dir="ltr">${E(x.number)}</bdi></p><p>التاريخ: <bdi dir="ltr">${E(x.issue_date)}</bdi></p><p>العميل: ${E(x.customer_name)}</p>${x.customer_phone ? `<p>الهاتف: <bdi dir="ltr">${E(x.customer_phone)}</bdi></p>` : ''}<hr><table>${x.items.map(l => `<tr><td>${E(l.name)}${min(l)}<br><bdi dir="ltr">${money(l.qty)} × ${money(l.price)}</bdi></td><td><bdi dir="ltr">${money(lineTotal(l))}</bdi></td></tr>`).join('')}</table><hr><table>${sums}</table>${pays ? `<p>طريقة الدفع: ${E(pays)}</p>` : ''}${x.notes ? `<hr><p>${E(x.notes)}</p>` : ''}<hr><div class="c">${eta}<p>${E(cfg.footer)}</p><p><bdi dir="ltr">${E(cfg.site)}</bdi></p></div></div>`;
  return `<div class="pp a4"><div class="hd"><div><h1>${title}</h1><p>رقم <b><bdi dir="ltr">${E(x.number)}</bdi></b></p><p>التاريخ <bdi dir="ltr">${E(x.issue_date)}</bdi></p></div><img src="kamlin-logo.png" alt="كاملين"></div>${stamp}
   <div class="two"><div><b>من</b><p>كاملين للنظافة الفائقة</p>${cfg.address ? `<p>${E(cfg.address)}</p>` : ''}<p><bdi dir="ltr">${E(cfg.phone)}</bdi></p><p><bdi dir="ltr">${E(cfg.email)}</bdi></p>${ids.map(i => `<p>${i}</p>`).join('')}</div><div><b>إلى</b><p>${E(x.customer_name)}</p>${x.customer_phone ? `<p><bdi dir="ltr">${E(x.customer_phone)}</bdi></p>` : ''}${x.customer_address ? `<p>${E(x.customer_address)}</p>` : ''}${x.customer_tax_id ? `<p>الرقم الضريبي: <bdi dir="ltr">${E(x.customer_tax_id)}</bdi></p>` : ''}</div></div>
   <table><thead><tr><th>#</th><th>الخدمة</th><th>الوحدة</th><th>الكمية</th><th>السعر</th><th>الإجمالي (ج)</th></tr></thead><tbody>${x.items.map((l, i) => `<tr><td>${i + 1}</td><td>${E(l.name)}${min(l)}</td><td>${E(l.unit)}</td><td><bdi dir="ltr">${money(l.qty)}</bdi></td><td><bdi dir="ltr">${money(l.price)}</bdi></td><td><bdi dir="ltr">${money(lineTotal(l))}</bdi></td></tr>`).join('')}</tbody></table>
   <table class="sum">${sums}</table>${pays ? `<p>طريقة الدفع: ${E(pays)}</p>` : ''}<p>السعر شامل المعدات والأدوات والمنظفات.</p>${x.notes ? `<p>ملاحظات: ${E(x.notes)}</p>` : ''}
   <div class="sg"><span>توقيع العميل: ....................</span><span>توقيع الشركة: ....................</span></div><div class="ft">${eta}<p>${E(cfg.footer)} · <bdi dir="ltr">${E(cfg.site)}</bdi></p></div></div>`;
}
async function print(x, kind){
  const root = $('printRoot'); let pg = $('printPage'); if (!pg) { pg = document.createElement('style'); pg.id = 'printPage'; document.head.appendChild(pg); }
  root.innerHTML = paper(x, kind);
  const img = root.querySelector('img'); try { await img.decode(); } catch (e) {}
  if (document.fonts) await document.fonts.ready;
  if (kind === 'th') {
    // One page exactly as long as the receipt, so the printer does not feed blank paper.
    const w = Number(cfg.width) || 80, inner = w === 58 ? 48 : 72;
    root.style.cssText = `display:block;position:absolute;top:0;left:-9999px;width:${inner}mm`;
    const h = Math.ceil(root.offsetHeight / 96 * 25.4) + 8; root.style.cssText = '';
    pg.textContent = `@page{size:${w}mm ${Math.max(h, w + 1)}mm;margin:2mm ${(w - inner) / 2}mm}`;
  } else pg.textContent = '@page{size:A4;margin:14mm}';
  document.body.classList.add('printing');
  // Phones read the page after print() returns, so it is put back on the next touch and not right away.
  setTimeout(() => ['pointerdown', 'keydown'].forEach(t => addEventListener(t, () => document.body.classList.remove('printing'), { once: true, capture: true })), 0);
  window.print();
}

// ---------------- export, load ----------------
function csv(){
  // A leading = + - @ would run as a formula in Excel.
  const cell = v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v) && isNaN(v)) v = "'" + v; return '"' + v.replaceAll('"', '""') + '"'; };
  const a = [['الرقم','النوع','التاريخ','العميل','الهاتف','البنود','المجموع','الخصم','قبل الضريبة','الضريبة','الإجمالي','المدفوع','الباقي','الحالة','رقم الفاتورة الإلكترونية'], ...list.map(x => [x.number, isQ(x) ? 'عرض سعر' : 'فاتورة', x.issue_date, x.customer_name, x.customer_phone, x.items.map(l => l.name + ' × ' + l.qty).join(' | '), x.subtotal, x.discount, x.net, x.vat, x.total, x.paid, due(x), state(x)[0], x.eta_number])];
  const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob(['\ufeff' + a.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); l.download = 'kamlin-invoices-' + cairo() + '.csv'; l.click(); URL.revokeObjectURL(l.href);
}
async function all(){ const a = []; for (;;) { const { data, error } = await sb.from('invoices').select('*').order('created_at', { ascending: false }).order('id').range(a.length, a.length + 999); if (error) throw error; a.push(...data); if (data.length < 1000) return a; } }
async function load(force){
  try {
    const [inv, pr, se] = await Promise.all([all(), sb.from('price_list').select('id,service,price,unit,status,min_order').order('sort'), sb.from('site_settings').select('value').eq('key', 'invoice').maybeSingle()]);
    if (pr.error || se.error) throw pr.error || se.error;
    list = inv; prices = pr.data; cfg = { ...DEF, ...(se.data?.value || {}) }; ready = true;
    if (!cur || force) renderList();
  } catch (e) { console.error(e); if (!cur) $('invoices').innerHTML = `<div class="panel"><p class="empty">تعذر تحميل الفواتير: ${E(e.message)}</p></div>`; }
}
$('invoices').innerHTML = '<div class="panel"><p class="empty">جاري تحميل الفواتير…</p></div>';
document.querySelector('[data-view="invoices"]').addEventListener('click', () => { if (ready && !cur) load(); });

// Called from the requests table and from the tenders calculator.
function start(p){
  if (!ready) return alert('الفواتير لسه بتتحمل، جرّب بعد ثواني.');
  if (cur && cur.touched && !confirm('فيه فاتورة مفتوحة لم تُحفظ. تبدأ واحدة جديدة؟')) return switchView('invoices');
  switchView('invoices'); edit({ ...blank(p.doc_type || 'invoice'), ...p }); scrollTo(0, 0);
}
window.kamlinInvoices = {
  fromBooking(i){ const b = bookings.find(x => x.id === i); if (!b) return; const old = list.find(x => x.booking_id === i && !isQ(x) && x.status !== 'ملغاة'); if (old && !confirm('الطلب ده له فاتورة بالفعل (' + old.number + '). تعمل فاتورة تانية؟')) return;
    start({ customer_name: b.name || '', customer_phone: b.phone || '', customer_address: b.area || '', booking_id: b.id, items: [{ name: b.service || 'خدمة نظافة', unit: '', qty: 1, price: Number(b.quote) || 0, min: 0, useMin: false }] }); },
  start
};
const prev = window.kamlinAfterLoad;
window.kamlinAfterLoad = () => { prev && prev(); load(); };
sb.auth.getSession().then(r => { if (r.data && r.data.session && !ready) load(); });
})();
