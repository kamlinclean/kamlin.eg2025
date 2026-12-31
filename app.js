// Invite / password-reset links from Supabase land here: send them to the admin page
if (/type=(invite|recovery)/.test(location.hash)) location.replace('admin.html' + location.hash);

const SB_URL = "https://beqlkgniktlnqtadlyrr.supabase.co";
const SB_KEY = "sb_publishable_EdY7tXEtPVGnBqL56ialKw_5_bfnRU5";
function sendToSupabase(item){
  // public may only INSERT new bookings (RLS); nothing is read back
  return fetch(SB_URL + "/rest/v1/bookings", {
    method: "POST", keepalive: true,
    headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ id:item.id, name:item.name.slice(0,120), phone:item.phone.slice(0,25), service:item.service||null, area:item.area||null, notes:(item.notes||"").slice(0,2000)||null })
  }).catch(() => {});
}
const STORAGE_KEY = "kamlin_bookings_v2";

function getBookings(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function saveBookings(items){ localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }

function createBooking(data){
  const items = getBookings();
  const ref = "KML-" + Date.now().toString().slice(-8);
  const item = {
    id: ref,
    createdAt: new Date().toISOString(),
    name: data.name || "",
    phone: data.phone || "",
    service: data.service || "",
    area: data.area || "",
    notes: data.notes || "",
    status: "جديد",
    assignedTo: "",
    followUp: "",
    quote: "",
    warranty: "",
    source: "الموقع"
  };
  items.unshift(item);
  saveBookings(items);
  return item;
}

function validPhone(phone){ return String(phone).replace(/\D/g,"").length >= 10; }

function bindForm(id,statusId){
  const form=document.getElementById(id), status=document.getElementById(statusId);
  if(!form) return;
  form.addEventListener("submit", e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(form).entries());
    if(!validPhone(data.phone)){
      status.className="form-status error";
      status.textContent="يرجى إدخال رقم هاتف صحيح.";
      return;
    }
    const item=createBooking(data);
    sendToSupabase(item);
    const msg=[`طلب جديد من موقع كاملين`,`رقم الطلب: ${item.id}`,`الاسم: ${item.name}`,`الهاتف: ${item.phone}`,`الخدمة: ${item.service}`,item.area?`المنطقة: ${item.area}`:"",item.notes?`ملاحظات: ${item.notes}`:""].filter(Boolean).join("\n");
    const wa=`https://wa.me/201030438805?text=${encodeURIComponent(msg)}`;
    status.className="form-status success";
    status.innerHTML=`تم تجهيز طلبك برقم <b>${item.id}</b>. لإتمام الإرسال اضغط «إرسال» في واتساب. لو لم يفتح واتساب <a href="${wa}" target="_blank" rel="noopener">اضغط هنا</a> أو اتصل بنا على 01030438805.`;
    window.open(wa,"_blank","noopener");
    form.reset();
  });
}
bindForm("quickBooking","quickStatus");
bindForm("bookingForm","bookingStatus");

function bookService(service){
  const select=document.getElementById("serviceSelect");
  if(select) select.value=service;
  document.getElementById("booking")?.scrollIntoView({behavior:"smooth"});
}
function toggleMenu(){ document.getElementById("mainNav")?.classList.toggle("open"); }
document.getElementById("year").textContent=new Date().getFullYear();

// Videos: load the YouTube player only when a visitor taps play
document.querySelectorAll("[data-yt]").forEach(a => a.addEventListener("click", e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || !navigator.onLine) return;
  e.preventDefault();
  const f = document.createElement("iframe");
  f.src = "https://www.youtube-nocookie.com/embed/" + a.dataset.yt + "?autoplay=1&rel=0&playsinline=1&hl=ar";
  f.title = a.dataset.title;
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  f.allowFullscreen = true;
  f.referrerPolicy = "strict-origin-when-cross-origin";
  a.replaceWith(f);
  f.focus();
}));
