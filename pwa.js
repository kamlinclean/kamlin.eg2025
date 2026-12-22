// Install button, offline notice and service worker registration
(() => {
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));

  const installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const mobile = ios || /Android/.test(ua);
  const KEY = "kamlin_install_later";
  const bar = document.getElementById("installBar"), link = document.getElementById("installLink"), help = document.getElementById("installHelp");
  let prompt = null;

  const snoozed = () => { try { return Date.now() < Number(localStorage.getItem(KEY) || 0); } catch { return false; } };
  const showBar = () => { if (!installed && !snoozed()) bar.hidden = false; };

  async function install() {
    if (prompt) {
      const p = prompt; prompt = null;
      p.prompt();
      await p.userChoice;
      bar.hidden = true;
      return;
    }
    help.querySelector(".for-ios").hidden = !ios;
    help.querySelector(".for-other").hidden = ios;
    help.showModal();
  }

  if (!installed) {
    link.hidden = false;
    if (ios) showBar();
  }
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); prompt = e; if (mobile) showBar(); });
  addEventListener("appinstalled", () => { bar.hidden = true; link.hidden = true; });
  link.addEventListener("click", install);
  document.getElementById("installBtn").addEventListener("click", install);
  document.getElementById("installLater").addEventListener("click", () => {
    bar.hidden = true;
    try { localStorage.setItem(KEY, Date.now() + 14 * 864e5); } catch {}
  });

  const off = document.getElementById("offlineNote");
  const net = () => { off.hidden = navigator.onLine; };
  addEventListener("online", net); addEventListener("offline", net); net();

  // Offline: keep what the customer typed instead of clearing the form for a request that cannot be sent
  document.addEventListener("submit", e => {
    if (navigator.onLine || e.target.id !== "bookingForm") return;
    e.preventDefault(); e.stopImmediatePropagation();
    const s = document.getElementById("bookingStatus");
    s.className = "form-status error";
    s.textContent = "لا يوجد اتصال بالإنترنت. بياناتك محفوظة في النموذج، اضغط إرسال بعد رجوع الاتصال أو اتصل بنا على 01030438805.";
  }, true);
})();
