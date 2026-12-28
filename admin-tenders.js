(function(){
// ===== Kamlin admin: tenders calculator + price list (Supabase tables: tenders, price_list) =====
const fmt = n => Math.round(Number(n) || 0).toLocaleString('en-US');
const E = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const $ = id => document.getElementById(id);

const st = document.createElement('style');
st.textContent = `
.tg{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px;margin-top:12px}
.tg fieldset{border:1px solid #d9e8ea;border-radius:12px;padding:10px 12px;margin:0;background:#fff;min-width:0;overflow-x:auto}
.tmeta input,.tmeta select,#t_warning{width:100%;box-sizing:border-box;border:1px solid #d9e8ea;border-radius:8px;padding:8px;font-family:inherit}
.tg legend{font-weight:800;color:#0d7680;padding:0 6px}
.tg label{display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:8px;align-items:center;padding:3px 0;font-size:14px}
.tg input{width:100%;direction:ltr;text-align:left}
.tmeta{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px;margin-top:10px}
.tmeta label{display:grid;gap:4px;font-size:14px}
.tkpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px;margin:14px 0}
.tkpi div{background:#f3fbfc;border:1px solid #d9e8ea;border-radius:12px;padding:12px}
.tkpi .big{background:#0d7680;color:#fff}
.tkpi b{display:block;font-size:24px;font-weight:800}
.ttab{width:100%;border-collapse:collapse;font-size:14px}
.ttab td{padding:6px 4px;border-bottom:1px solid #e5eef0}
.ttab td+td{direction:ltr;text-align:left;white-space:nowrap}
.ttab tr.t td{font-weight:800;color:#0d7680}.ttab tr.g td{font-weight:800;color:#990f3d;font-size:16px}
.twarn{background:#fff6f6;border-right:4px solid #990f3d;padding:10px 12px;border-radius:8px;margin-top:10px;white-space:pre-wrap}
.pl input,.pl select{width:100%;min-width:70px}
.pl td{vertical-align:top}
.st-معتمد{color:#0a7a3e;font-weight:700}.st-مقترح{color:#a36b00}.st-يحتاج{color:#990f3d}
`;
document.head.appendChild(st);

// ---------------- TENDERS ----------------
const F = [
 ['العمالة', [['nw','عدد العمال اليومي'],['rel','عمال بدلاء'],['ns','عدد المشرفين'],['nm','مدير موقع'],['ws','راتب العامل قبل التأمينات'],['ss','راتب المشرف'],['ms','راتب مدير الموقع'],['ins','تأمينات صاحب العمل %'],['tr','بدل انتقال للفرد شهرياً'],['uni','زي + شهادات للفرد سنوياً'],['ot','إضافي/طوارئ شهري']]],
 ['تشغيل ومعدات', [['mat','خامات شهرية'],['eqm','تحميل الأدوات والمعدات شهرياً'],['eqt','شراء الأدوات والمعدات (مرة واحدة)'],['fm','إدارة ميدانية شهرياً'],['admp','مصاريف إدارية %']]],
 ['الربح والضرائب', [['cont','احتياطي غرامات ومخاطر %'],['mg','هامش الربح % (على صافي الإيراد)'],['util','خصم مياه وكهرباء %'],['vat','ضريبة القيمة المضافة %'],['m','مدة العقد (شهر)'],['sum','شهور توقف الصيف']]],
 ['التأمينات والتمويل', [['dep1','التأمين الابتدائي'],['dep2','التأمين النهائي %'],['lg','عمولة خطاب الضمان سنوياً %'],['book','ثمن الكراسة'],['wc','شهور تأخير السداد'],['rate','تكلفة التمويل السنوية %']]]
];
const BASE = {nw:10,rel:0,ns:1,nm:0,ws:9000,ss:11000,ms:13000,ins:18.75,tr:500,uni:2900,ot:0,mat:20000,eqm:8000,eqt:100000,fm:6000,admp:3,cont:2,mg:20,util:0,vat:14,m:12,sum:0,dep1:16000,dep2:5,lg:2,book:299,wc:2,rate:20};
let tenders = [], cur = null, V = {};

function calc(v){
  const pc = x => x/100, heads = v.nw+v.rel+v.ns+v.nm;
  const per = s => s*(1+pc(v.ins)) + v.tr + v.uni/12;
  const lab = (v.nw+v.rel)*per(v.ws) + v.ns*per(v.ss) + v.nm*per(v.ms) + v.ot;
  const base0 = lab + v.mat + v.eqm + v.fm, adm = base0*pc(v.admp), direct = base0 + adm;
  const cont = direct*pc(v.cont), fin = direct*v.wc*pc(v.rate)/12 + direct*1.35*pc(v.dep2)*pc(v.lg);
  const cost = direct + cont + fin;
  const priceFor = (mg, c=cost) => c/(1-mg)/(1-pc(v.util));
  const pre = priceFor(pc(v.mg)), profit = cost/(1-pc(v.mg)) - cost, utl = pre-cost-profit;
  const vat = pre*pc(v.vat), tot = pre+vat, yr = tot*v.m, est = v.dep1/0.015;
  const matP = v.mat*(pre/direct), labP = pre - matP;
  const act = Math.max(v.m - v.sum, 1), costC = cost + lab*(1+pc(v.admp))*(1+pc(v.cont))*v.sum/act;
  const dep2 = yr*pc(v.dep2), wcap = (lab+v.mat+v.fm+adm)*v.wc, liq = v.book+v.dep1+dep2+v.eqt+wcap;
  return {heads,lab,adm,direct,cont,fin,cost,pre,profit,utl,vat,tot,yr,est,matP,labP,act,costC,dep2,wcap,liq,priceFor};
}
function row(a,b,c,cls){ return `<tr class="${cls||''}"><td>${a}</td><td>${b}</td><td>${c??''}</td></tr>`; }

function renderTenders(){
  const sec = $('tenders'); if(!sec) return;
  if(!cur){ sec.innerHTML = '<div class="panel"><h3>📑 المناقصات</h3><div class="empty">لا توجد مناقصات.</div><button class="primary" id="tNew">+ مناقصة جديدة</button></div>'; $('tNew').onclick = () => newTender(false); return; }
  const t = cur;
  sec.innerHTML = `<div class="panel">
   <div class="panel-head wrap"><h3>📑 حاسبة المناقصات</h3>
    <div class="filters tbar"><select id="tSel" aria-label="اختر المناقصة">${tenders.map(x=>`<option value="${E(x.id)}" ${x.id===t.id?'selected':''}>${E(x.name)}</option>`).join('')}</select>
    <button class="primary" id="tSave">حفظ</button><button class="secondary" id="tNew">+ مناقصة جديدة</button><button class="secondary" id="tInv">🧾 عرض سعر / فاتورة شهرية</button><button class="secondary" id="tCopy">نسخ كمناقصة جديدة</button><button class="danger" id="tDel">حذف</button></div></div>
   <div class="tmeta">
    <label>اسم المناقصة<input id="t_name" value="${E(t.name)}"></label>
    <label>الجهة<input id="t_entity" value="${E(t.entity)}"></label>
    <label>موعد فتح المظاريف<input id="t_opening_date" type="date" value="${E(t.opening_date)}"></label>
    <label>المكان<input id="t_location" value="${E(t.location)}"></label>
    <label>الحالة<select id="t_status">${['دراسة','سنتقدم','تم التقديم','فزنا','خسرنا','لا ندخل','قالب'].map(s=>`<option ${s===t.status?'selected':''}>${s}</option>`).join('')}</select></label>
   </div>
   <label style="display:grid;gap:4px;margin-top:10px">ملاحظات وتحذيرات الكراسة<textarea id="t_warning" rows="3">${E(t.warning)}</textarea></label>
   <div class="tkpi" id="tKpi"></div>
   <div class="tg" id="tInputs">${F.map(([g,fs])=>`<fieldset><legend>${g}</legend>${fs.map(([k,l])=>`<label>${l}<input type="number" step="any" data-k="${k}" value="${V[k]??0}"></label>`).join('')}</fieldset>`).join('')}</div>
   <div class="tg">
    <fieldset><legend>تفصيل السعر</legend><table class="ttab" id="tBreak"></table></fieldset>
    <fieldset><legend>العرض المالي والسيولة</legend><table class="ttab" id="tOffer"></table></fieldset>
    <fieldset><legend>السيناريوهات × الهوامش (35% معتمد · 20% تنافسي · 12% حد أدنى)</legend><table class="ttab" id="tScn"></table></fieldset>
   </div>
   <p class="empty" style="text-align:right">الأرقام تقديرات تُراجع قبل التقديم. تقدير الجهة = التأمين الابتدائي ÷ 1.5% (حد أدنى، قانون 182/2018).</p>
  </div>`;
  $('tSel').onchange = e => { pick(e.target.value); };
  $('tSave').onclick = saveTender; $('tNew').onclick = () => newTender(false); $('tCopy').onclick = copyTender; $('tInv').onclick = invoiceTender; $('tDel').onclick = delTender;
  $('tInputs').oninput = e => { const k = e.target.dataset.k; if(k){ V[k] = parseFloat(e.target.value)||0; recalc(); } };
  recalc();
}
function recalc(){
  const v = V, r = calc(v);
  $('tKpi').innerHTML = `<div class="big"><span>قيمة العطاء الشهرية شاملة الضريبة</span><b>${fmt(r.tot)}</b><span>سنوياً ${fmt(r.yr)} ج</span></div>
   <div><span>صافي الربح شهرياً</span><b>${fmt(r.profit)}</b><span>${fmt(r.profit*v.m)} سنوياً</span></div>
   <div><span>سعر الفرد شهرياً شامل الضريبة</span><b>${fmt(r.heads? r.labP*(1+v.vat/100)/r.heads : 0)}</b><span>${r.heads} فرد</span></div>
   <div><span>عرضنا ÷ الحد الأدنى لتقدير الجهة</span><b style="color:${r.yr>r.est?'#990f3d':'#0d7680'}">${(r.yr/r.est).toFixed(2)}×</b><span>التقدير ≥ ${fmt(r.est)}</span></div>
   <div><span>أقصى سيولة مطلوبة</span><b>${fmt(r.liq)}</b><span>ج</span></div>`;
  $('tBreak').innerHTML = row('البند','شهري','سنوي') + [['العمالة ('+r.heads+' فرد)',r.lab],['الخامات',v.mat],['الأدوات والمعدات',v.eqm],['الإدارة الميدانية',v.fm],['مصاريف إدارية '+v.admp+'%',r.adm]].map(([a,b])=>row(a,fmt(b),fmt(b*v.m))).join('')
   + row('التكلفة المباشرة',fmt(r.direct),fmt(r.direct*v.m),'t') + row('احتياطي غرامات',fmt(r.cont),fmt(r.cont*v.m)) + row('تمويل وخطاب ضمان',fmt(r.fin),fmt(r.fin*v.m))
   + row('إجمالي التكلفة',fmt(r.cost),fmt(r.cost*v.m),'t') + row('صافي الربح',fmt(r.profit),fmt(r.profit*v.m)) + (v.util? row('تعويض خصم المياه والكهرباء',fmt(r.utl),fmt(r.utl*v.m)) : '')
   + row('السعر قبل الضريبة',fmt(r.pre),fmt(r.pre*v.m),'t') + row('ضريبة '+v.vat+'%',fmt(r.vat),fmt(r.vat*v.m)) + row('الإجمالي شامل الضريبة',fmt(r.tot),fmt(r.yr),'g');
  $('tOffer').innerHTML = row('البند','قبل الضريبة','شامل الضريبة') + row('الخامات شهرياً',fmt(r.matP),fmt(r.matP*(1+v.vat/100))) + row('بند العمالة شهرياً',fmt(r.labP),fmt(r.labP*(1+v.vat/100)))
   + row('سعر الفرد شهرياً',fmt(r.heads?r.labP/r.heads:0),fmt(r.heads?r.labP*(1+v.vat/100)/r.heads:0),'t')
   + row('ثمن الكراسة',fmt(v.book),'') + row('التأمين الابتدائي',fmt(v.dep1),'') + row('التأمين النهائي '+v.dep2+'%',fmt(r.dep2),'') + row('المعدات والأدوات',fmt(v.eqt),'') + row('رأس مال عامل ('+v.wc+' شهر)',fmt(r.wcap),'') + row('أقصى سيولة مطلوبة',fmt(r.liq),'','g');
  const mgs = [35,20,12], sc = [['أ: سداد كامل المدة',r.cost,v.m],['ب: توقف صيف + تسريح',r.cost,r.act],['ج: توقف صيف + الشركة تتحمل العمالة',r.costC,r.act]];
  $('tScn').innerHTML = row('السيناريو','35% · 20% · 12%','') + sc.map(([n,c,mo])=>{ const ps = mgs.map(m=>r.priceFor(m/100,c)*(1+v.vat/100)); return row(n+' ('+mo+' شهر) شهرياً',ps.map(fmt).join(' · '),'') + row('قيمة العقد',ps.map(p=>fmt(p*mo)).join(' · '),''); }).join('');
}
function pick(id){ cur = tenders.find(x=>x.id===id) || tenders[0] || null; V = cur ? {...BASE, ...(cur.values||{})} : {}; renderTenders(); }
function readMeta(){ const g = k => $('t_'+k)?.value ?? ''; return { name:g('name').trim()||'مناقصة بدون اسم', entity:g('entity')||null, opening_date:g('opening_date')||null, location:g('location')||null, status:g('status'), warning:g('warning')||null }; }
async function saveTender(){
  const d = { id:cur.id, ...readMeta(), values:V, updated_at:new Date().toISOString() };
  const { error } = await sb.from('tenders').upsert(d); if(error) return alert('لم يتم الحفظ: '+error.message);
  Object.assign(cur, d); alert('✅ تم حفظ المناقصة'); renderTenders();
}
async function newTender(fromCur){
  const id = 't'+Date.now().toString(36);
  const t = fromCur && cur ? { ...cur, ...readMeta(), id, name:readMeta().name+' (نسخة)', values:{...V} } : { id, name:'مناقصة جديدة', status:'دراسة', values:{...BASE}, warning:'' };
  const { error } = await sb.from('tenders').insert({ id:t.id, name:t.name, entity:t.entity||null, opening_date:t.opening_date||null, location:t.location||null, status:t.status, values:t.values, warning:t.warning||null });
  if(error) return alert('لم يتم الإنشاء: '+error.message);
  tenders.unshift(t); pick(id);
}
// The calculator's monthly price before VAT becomes one line: an invoice for a won tender, a quote otherwise.
function invoiceTender(){
  const m = readMeta(), r = calc(V);
  window.kamlinInvoices.start({ doc_type: m.status==='فزنا' ? 'invoice' : 'quote', customer_name:m.entity||m.name, customer_address:m.location||'', vat_mode:'add', vat_rate:V.vat,
    items:[{ name:'أعمال نظافة شهرية – '+m.name, unit:'شهر', qty:1, price:Math.round(r.pre*100)/100, min:0, useMin:false }] });
}
function copyTender(){ newTender(true); }
async function delTender(){
  if(!confirm('حذف المناقصة «'+cur.name+'» نهائياً؟')) return;
  const { error } = await sb.from('tenders').delete().eq('id',cur.id); if(error) return alert('لم يتم الحذف: '+error.message);
  tenders = tenders.filter(x=>x.id!==cur.id); pick(tenders[0]?.id);
}
async function loadTenders(){
  const { data, error } = await sb.from('tenders').select('*').order('opening_date',{ascending:true,nullsFirst:false});
  if(error){ console.error(error); return; }
  tenders = data; pick(cur?.id || tenders[0]?.id);
}

// ---------------- PRICE LIST ----------------
let prices = [];
const STAT = ['معتمد','مقترح','يحتاج تأكيد'];
function renderPrices(){
  const sec = $('priceList'); if(!sec) return;
  sec.innerHTML = `<div class="panel"><div class="panel-head wrap"><h3>🏷️ قائمة أسعار كاملين – القاهرة والجيزة</h3><div class="filters"><button class="primary" id="plSave">حفظ كل التعديلات</button><button class="secondary" id="plAdd">+ خدمة جديدة</button></div></div>
   <p class="empty" style="text-align:right">كل الأسعار شاملة المعدات والأدوات والمنظفات. «معتمد» = سعر قررته الإدارة · «مقترح» = محتاج موافقتك · «يحتاج تأكيد» = لا توجد بيانات سوق كافية.</p>
   <div class="table-wrap"><table class="pl"><thead><tr><th>الخدمة</th><th>السعر (ج)</th><th>الوحدة</th><th>الحالة</th><th>أسعار السوق 2026</th><th>الحد الأدنى</th><th>ملاحظات</th><th></th></tr></thead>
   <tbody>${prices.map((p,i)=>`<tr data-i="${i}"><td><input data-f="service" value="${E(p.service)}" style="min-width:200px"></td><td><input data-f="price" type="number" step="any" value="${p.price??''}"></td><td><input data-f="unit" value="${E(p.unit)}"></td>
    <td><select data-f="status" class="st-${E((p.status||'').split(' ')[0])}">${STAT.map(s=>`<option ${s===p.status?'selected':''}>${s}</option>`).join('')}</select></td>
    <td><input data-f="market" value="${E(p.market)}"></td><td><input data-f="min_order" type="number" step="any" value="${p.min_order??''}"></td><td><input data-f="notes" value="${E(p.notes)}" style="min-width:200px"></td>
    <td><button class="danger" data-del="${i}">حذف</button></td></tr>`).join('')}</tbody></table></div></div>`;
  sec.querySelector('tbody').oninput = e => { const tr = e.target.closest('tr'), f = e.target.dataset.f; if(!tr||!f) return; const p = prices[tr.dataset.i]; p[f] = e.target.value; p._dirty = true; };
  sec.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { const p = prices[b.dataset.del]; if(!confirm('حذف «'+p.service+'»؟')) return; if(p.id){ const {error} = await sb.from('price_list').delete().eq('id',p.id); if(error) return alert(error.message); } prices.splice(b.dataset.del,1); renderPrices(); });
  $('plAdd').onclick = () => { prices.push({ service:'خدمة جديدة', price:null, unit:'', status:'مقترح', sort:prices.length+1, _dirty:true }); renderPrices(); };
  $('plSave').onclick = async () => {
    const dirty = prices.filter(p=>p._dirty); if(!dirty.length) return alert('لا توجد تعديلات');
    for(const p of dirty){
      const row = { service:p.service, price:p.price===''||p.price==null?null:Number(p.price), unit:p.unit||null, status:p.status, market:p.market||null, min_order:p.min_order===''||p.min_order==null?null:Number(p.min_order), notes:p.notes||null, sort:p.sort, updated_at:new Date().toISOString() };
      const res = p.id ? await sb.from('price_list').update(row).eq('id',p.id) : await sb.from('price_list').insert(row).select('id').single();
      if(res.error) return alert('لم يتم الحفظ: '+res.error.message);
      if(!p.id) p.id = res.data.id; delete p._dirty;
    }
    alert('✅ تم حفظ '+dirty.length+' تعديل'); renderPrices();
  };
}
async function loadPriceList(){
  const { data, error } = await sb.from('price_list').select('*').order('sort');
  if(error){ console.error(error); return; }
  prices = data; renderPrices();
}

window.kamlinAfterLoad = () => { loadTenders(); loadPriceList(); };
// in case the admin data loaded before this file did
sb.auth.getSession().then(r => { if (r.data && r.data.session) window.kamlinAfterLoad(); });
})();
