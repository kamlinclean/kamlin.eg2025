(function(){
// ===== Kamlin admin: prospective clients (Supabase table: records, kind = 'leads') =====
// No client data in this file: the repository is public. Data is read after login only.
const S = ['جديد','تم التواصل','زيارة','عرض سعر','تعاقد','مغلق','لا يوجد واتساب بهذا الرقم'];
const FIELDS = [['name','الجهة'],['phone','التليفون'],['addr','العنوان'],['area','المنطقة'],['type','النوع'],['offer','العرض المقترح'],['status','الحالة'],['contact','اسم المسؤول'],['date','تاريخ التواصل'],['notes','ملاحظات']];
const TYPES = ['عام','مول','مستشفى','عيادة أو مركز طبي','حضانة أو مدرسة','مساحة عمل أو مكاتب','جيم','فندق','قاعة أفراح','إدارة عقارات'];
const done = x => !!x.sent || (!!x.status && x.status!=='جديد'), fresh = x => !!x.fresh && !done(x);
const COL = {"fresh":"#c9f2d1","تم التواصل":"#c62828","زيارة":"#1565c0","عرض سعر":"#b04a00","تعاقد":"#1b6e35","مغلق":"#5f6368","لا يوجد واتساب بهذا الرقم":"#6a1b9a"}, look = x => !done(x) ? '' : x.status && x.status!=='جديد' ? x.status : 'تم التواصل', tc = v => v==='fresh' ? '#12351b' : '#fff';
const E = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const $ = i => document.getElementById(i);
const newId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
let leads = [], editing = null; const drafts = {};
const M = () => window.kamlinMessages, msgOf = x => drafts[x.id] ?? M()?.textFor(x) ?? '';
const waHref = (x, t) => { const n = kamlinPhone.wa(x.phone); return n ? 'https://wa.me/'+n+'?text='+encodeURIComponent(t) : ''; };
function msgBox(x){ if (!M()) return ''; const t = msgOf(x), h = waHref(x, t), own = x.msg && drafts[x.id]==null, k = own ? 'own' : M().types.find(k=>M().template(k)===drafts[x.id]) || (M().types.includes(x.type) ? x.type : 'عام');
  return `<select data-act="kind" aria-label="نوع الرسالة">${x.msg?`<option value="own" ${own?'selected':''}>رسالة خاصة بالجهة</option>`:''}${M().types.map(y=>`<option value="${E(y)}" ${y===k?'selected':''}>رسالة: ${E(y)}</option>`).join('')}</select><textarea data-act="text" rows="7" aria-label="رسالة ${E(x.name)}">${E(t)}</textarea><div class="lact"><button class="primary" data-act="copymsg">نسخ الرسالة</button>${h?`<a class="primary" data-wa target="_blank" rel="noopener" href="${E(h)}">واتساب بالرسالة</a>`:''}<button class="secondary" data-act="sent">تم الإرسال</button><button class="secondary" data-act="savemsg">حفظ النص</button></div>${x.sent?`<small>اتبعتت يوم ${E(x.sent)}</small>`:''}`; }

const st = document.createElement('style');
st.textContent = `
#leads .filters{flex-wrap:wrap}
#leads .lsum{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 12px}
#leads .lsum span{background:#f3fbfc;border:1px solid var(--line);border-radius:99px;padding:5px 12px;font-size:13px}
#leads td{vertical-align:top}#leads td small{color:var(--muted);display:block}
#leads td select{border:1px solid var(--line);border-radius:8px;padding:7px;font-family:inherit;background:#fff}
#leads .lmsg{min-width:330px}#leads .lmsg select,#leads .lmsg textarea{width:100%;box-sizing:border-box}#leads .lmsg textarea{border:1px solid var(--line);border-radius:9px;padding:9px;margin:7px 0;font-family:inherit;font-size:14px;line-height:1.7;resize:vertical}
.lact{display:flex;flex-wrap:wrap;gap:6px}#leads .lact a.primary{color:#fff;direction:rtl;text-decoration:none;font-size:13px}
@media(max-width:1000px){#leads thead{display:none}#leads table,#leads tbody,#leads tr,#leads td{display:block;width:auto;min-width:0}#leads tr{border-bottom:2px solid var(--line);padding:10px 0}#leads td{border:0;padding:5px 8px}#leads td:empty{display:none}#leads .lmsg{min-width:0}}
#leads td a{direction:ltr;display:inline-block;color:#0d7680;font-weight:700}
#leads tr.fresh>td:nth-child(-n+2){background:#c9f2d1}#leads tr.fresh>td:nth-child(-n+2) small{color:#12351b}#leads tr.fresh>td:nth-child(2) a{color:#0d4a22}
#leads .lsum button{border:2px solid var(--sc,var(--line));background:var(--sc,#fff);color:var(--tc,inherit);border-radius:99px;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer}#leads .lsum button[aria-pressed=true]{outline:3px solid #0b2a4a;outline-offset:2px}
#leads tr.done>td:nth-child(-n+2){background:var(--sc);color:var(--tc)}#leads tr.done>td:nth-child(-n+2) small,#leads tr.done>td:nth-child(2) a{color:var(--tc)}
#leadForm,#leadImport{padding:22px}
#leadText{width:100%;border:1px solid var(--line);border-radius:9px;padding:10px;font-family:inherit}`;
document.head.appendChild(st);

$('leads').innerHTML = `<div class="panel"><div class="panel-head wrap"><h3>🎯 العملاء المحتملون</h3><div class="filters">
<input id="leadQ" placeholder="بحث بالاسم أو العنوان أو الرقم" aria-label="بحث"><select id="leadArea" aria-label="المنطقة"></select><select id="leadStatus" aria-label="الحالة"><option value="">كل الحالات</option><option value="fresh">الأرقام الجديدة (أخضر)</option>${S.map(s=>`<option>${s}</option>`).join('')}</select>
<button class="primary" id="leadAdd">+ عميل محتمل</button><button class="secondary" id="leadCopy">نسخ لواتساب</button><button class="secondary" id="leadImp">استيراد</button></div></div>
<div class="lsum" id="leadSum"></div>
<div class="table-wrap"><table><thead><tr><th>الجهة والعنوان</th><th>التليفون والحالة</th><th>الرسالة</th><th>المسؤول والملاحظات</th><th>إجراء</th></tr></thead><tbody id="leadRows"></tbody></table></div></div>`;
document.body.insertAdjacentHTML('beforeend', `<dialog id="leadDialog"><form id="leadForm"><div class="dialog-head"><h3 id="leadTitle"></h3><button type="button" class="x" data-lclose aria-label="إغلاق">×</button></div><div class="form-grid">${FIELDS.map(([k,l]) =>
 k==='status' ? `<label>${l}<select name="status">${S.map(s=>`<option>${s}</option>`).join('')}</select></label>`
 : k==='type' ? `<label>${l}<select name="type">${TYPES.map(s=>`<option>${s}</option>`).join('')}</select></label>`
 : k==='notes' ? `<label class="wide">${l}<textarea name="notes" rows="3"></textarea></label>`
 : `<label>${l}<input name="${k}" ${k==='date'?'type="date"':k==='phone'?'type="tel"':''} ${k==='name'?'required':''}></label>`).join('')}</div><div class="dialog-actions"><button type="button" class="secondary" data-lclose>إلغاء</button><button class="primary" type="submit">حفظ</button></div></form></dialog>
<dialog id="leadImportDialog"><form id="leadImport"><div class="dialog-head"><h3>استيراد عملاء محتملين</h3><button type="button" class="x" data-lclose aria-label="إغلاق">×</button></div><p>الصق القائمة المنسوخة من صفحة العملاء. الجهات الموجودة بنفس الاسم لا تتكرر.</p><textarea id="leadText" rows="10" required aria-label="نص القائمة"></textarea><div class="dialog-actions"><button type="button" class="secondary" data-lclose>إلغاء</button><button class="primary" type="submit">استيراد</button></div></form></dialog>`);
document.querySelectorAll('[data-lclose]').forEach(b => b.onclick = () => b.closest('dialog').close());
['leadDialog','leadImportDialog'].forEach(i => $(i).addEventListener('click', e => { if (e.target === $(i)) $(i).close(); }));

const row = d => { const { id, ...data } = d; return { kind:'leads', id, data, updated_at:new Date().toISOString() }; };
const shown = () => { const q = $('leadQ').value.trim().toLowerCase(), a = $('leadArea').value, s = $('leadStatus').value;
  return leads.filter(x => (!a || x.area===a) && (!s || (s==='fresh' ? fresh(x) : s==='جديد' ? x.status===s : look(x)===s)) && (!q || [x.name,x.addr,x.phone,x.contact,x.notes].join(' ').toLowerCase().includes(q))); };

function render(){
  const areas = [...new Set(leads.map(x=>x.area).filter(Boolean))], keep = $('leadArea').value;
  $('leadArea').innerHTML = '<option value="">كل المناطق</option>' + areas.map(a=>`<option>${E(a)}</option>`).join(''); $('leadArea').value = areas.includes(keep) ? keep : '';
  $('leadSum').innerHTML = [['','الكل',leads.length],['fresh','أرقام جديدة',leads.filter(fresh).length],...S.slice(1).map(s=>[s,s,leads.filter(x=>look(x)===s).length])].map(([v,l,n])=>`<button type="button" data-tab="${v}" aria-pressed="${$('leadStatus').value===v}" ${COL[v]?`style="--sc:${COL[v]};--tc:${tc(v)}"`:''}>${l} <b>${n}</b></button>`).join('');
  const a = shown();
  $('leadRows').innerHTML = a.length ? a.map(x => `<tr data-id="${E(x.id)}" class="${done(x)?'done':fresh(x)?'fresh':''}" style="--sc:${COL[look(x)]||'#fff'};--tc:${tc(look(x))}"><td><b>${E(x.name)}</b>${done(x)?`<small><b>${E(look(x))}</b></small>`:fresh(x)?'<small><b>رقم جديد</b></small>':''}<small>${E(x.addr)}</small><small>${E(x.offer)}</small></td><td>${phoneLink(x.phone)}${kamlinPhone.wa(x.phone)?'<small>فتح واتساب</small>':''}<br><select data-act="status" aria-label="حالة ${E(x.name)}">${S.map(s=>`<option ${s===x.status?'selected':''}>${s}</option>`).join('')}</select></td><td class="lmsg">${msgBox(x)}</td><td>${E(x.contact)}<small>${E(x.date)}</small><small>${E(x.notes)}</small></td>
   <td><button data-act="edit">تعديل</button> ${x.status==='تعاقد'?(x.moved?'<small>نُقل للعملاء</small>':'<button class="primary" data-act="move">نقل للعملاء</button> '):''}<button class="danger" data-act="del">حذف</button></td></tr>`).join('')
   : `<tr><td colspan="5" class="empty">${leads.length?'لا توجد نتائج.':'لا يوجد عملاء محتملون بعد.'}</td></tr>`;
  window.kamlinMessages?.refresh();
}
window.kamlinLeads = { list: () => leads, save };
async function save(d){
  const { error } = await sb.from('records').upsert(row(d));
  if (error) { alert('لم يتم الحفظ: ' + error.message); render(); return false; }
  const n = leads.findIndex(x=>x.id===d.id); if (n>=0) leads[n] = d; else leads.unshift(d);
  render(); return true;
}
function open(x){
  editing = x || null; const f = $('leadForm'); f.reset();
  if (x) FIELDS.forEach(([k]) => f.elements[k].value = x[k] || (k==='type' ? 'عام' : ''));
  $('leadTitle').textContent = x ? 'تعديل عميل محتمل' : 'عميل محتمل جديد'; $('leadDialog').showModal();
}
$('leadForm').onsubmit = async e => { e.preventDefault();
  const d = { ...(editing || { id:newId(), n:Date.now(), fresh:true }), ...Object.fromEntries(new FormData(e.currentTarget)) }; d.phone = kamlinPhone.nice(d.phone);
  if (await save(d)) $('leadDialog').close(); };
$('leadRows').oninput = e => { if (e.target.dataset.act!=='text') return; const r = e.target.closest('tr'), x = leads.find(x=>x.id===r.dataset.id), a = r.querySelector('[data-wa]'); drafts[x.id] = e.target.value; if (a) a.href = waHref(x, e.target.value); };
$('leadRows').onchange = e => { if (e.target.dataset.act==='kind') { const x = leads.find(x=>x.id===e.target.closest('tr').dataset.id), k = e.target.value; if (k==='own') { delete drafts[x.id]; render(); } else { drafts[x.id] = M().template(k); save({ ...x, type:k }); } return; }
  if (e.target.dataset.act!=='status') return; const x = leads.find(x=>x.id===e.target.closest('tr').dataset.id); if (x) save({ ...x, status:e.target.value }); };
$('leadRows').onclick = async e => {
  const b = e.target.closest('button[data-act]'); if (!b) return; const x = leads.find(x=>x.id===b.closest('tr').dataset.id); if (!x) return;
  if (b.dataset.act==='copymsg') { const t = b.closest('tr').querySelector('textarea'); try { await navigator.clipboard.writeText(t.value); b.textContent = 'تم النسخ'; setTimeout(() => b.textContent = 'نسخ الرسالة', 2000); } catch (e) { t.focus(); t.select(); } return; }
  if (b.dataset.act==='savemsg') { const t = msgOf(x); if (await save({ ...x, msg:t })) { delete drafts[x.id]; render(); } return; }
  if (b.dataset.act==='sent') { const d = M().day(); return save({ ...x, sent:d, date:d, status:x.status==='جديد'?'تم التواصل':x.status }); }
  if (b.dataset.act==='edit') return open(x);
  if (b.dataset.act==='del') { if (!confirm('حذف «'+x.name+'» نهائياً؟')) return;
    const { error } = await sb.from('records').delete().eq('kind','leads').eq('id',x.id); if (error) return alert('لم يتم الحذف: '+error.message);
    leads = leads.filter(y=>y.id!==x.id); return render(); }
  if (b.dataset.act==='move') { b.disabled = true;
    const c = { id:'KML-'+x.id, date:new Date().toISOString().slice(0,10), name:x.name, phone:x.phone||'غير مسجل', service:x.offer||'عقد نظافة', area:x.area||'', notes:[x.addr,x.notes].filter(Boolean).join(' | '), status:'تعاقد', assignedTo:'', followUp:'', quote:'', warranty:'' };
    if (!(await saveBooking(c))) { b.disabled = false; return; }
    if (!bookings.some(y=>y.id===c.id)) bookings.unshift(c); await save({ ...x, moved:true }); renderAll(); }
};
$('leadSum').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { $('leadStatus').value = b.dataset.tab; render(); } };
$('leadAdd').onclick = () => open(); $('leadQ').oninput = $('leadArea').onchange = $('leadStatus').onchange = render;
$('leadCopy').onclick = async () => { const a = shown(); if (!a.length) return alert('لا توجد جهات للنسخ.');
  const t = a.map((v,i)=>`*${i+1}. ${v.name}*\nالعنوان: ${v.addr||'غير مسجل'}\nالتليفون: ${kamlinPhone.nice(v.phone)||'غير منشور'}${kamlinPhone.wa(v.phone)?'\nواتساب: '+kamlinPhone.href(v.phone):''}`).join('\n\n');
  try { await navigator.clipboard.writeText(t); alert('تم نسخ '+a.length+' جهة'); } catch (e) { alert('المتصفح منع النسخ'); } };

// Accepts a JSON array, or the text copied by "نسخ لواتساب"
function parse(t){
  t = t.trim();
  if (t[0]==='[') return JSON.parse(t);
  const none = v => /^(غير مسجل|غير منشور)$/.test(v) ? '' : v;
  return t.split(/\n\s*\n/).map(b => { const l = b.split('\n').map(x=>x.trim()), m = l[0].match(/^\*?\s*\d+\.\s*(.+?)\s*\*?$/); if (!m) return null;
    const g = k => none((l.find(x=>x.startsWith(k+':'))||'').slice(k.length+1).trim()); return { name:m[1], addr:g('العنوان'), phone:g('التليفون') }; }).filter(Boolean);
}
$('leadImp').onclick = () => { $('leadText').value = ''; $('leadImportDialog').showModal(); };
$('leadImport').onsubmit = async e => { e.preventDefault(); let a;
  try { a = parse($('leadText').value); if (!Array.isArray(a)) throw 0; } catch (x) { return alert('النص غير مفهوم. انسخ القائمة كاملة وجرّب مرة ثانية.'); }
  const have = new Set(leads.map(x=>x.name)), t = Date.now(), add = [];
  a.forEach((x,i) => { const name = String(x?.name||'').trim(); if (!name || have.has(name)) return; have.add(name);
    const d = { id:newId(), n:t+i, fresh:true }; FIELDS.forEach(([k]) => d[k] = String(x[k] ?? '')); d.name = name; d.phone = kamlinPhone.nice(d.phone); d.status = S.includes(d.status) ? d.status : 'جديد'; if (typeof x.dist==='number') d.dist = x.dist; add.push(d); });
  if (!add.length) return alert('لا توجد جهات جديدة في النص.');
  const { error } = await sb.from('records').upsert(add.map(row)); if (error) return alert('لم يتم الاستيراد: '+error.message);
  leads.unshift(...add); $('leadImportDialog').close(); render(); alert('تمت إضافة '+add.length+' جهة'); };

async function load(){
  const { data, error } = await sb.from('records').select('id,data').eq('kind','leads');
  if (error) { console.error(error); return; }
  leads = data.map(x => ({ ...x.data, id:x.id, status:x.data.status==='متابعة' ? S[1] : x.data.status==='منتهي' ? S[6] : x.data.status })).sort((a,b)=>fresh(b)-fresh(a)||(a.n||0)-(b.n||0)); render();
}
const prev = window.kamlinAfterLoad;
window.kamlinAfterLoad = () => { prev && prev(); load(); };
render();
sb.auth.getSession().then(r => { if (r.data && r.data.session) load(); });
})();
