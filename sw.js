// Kamlin PWA service worker.
// Pages/CSS/JS: network first, so price and content edits show immediately; cache is only the offline fallback.
// Admin pages and Supabase are never touched or cached.
const CACHE = "kamlin-v1";
const CORE = ["/", "/style.css", "/app.js", "/pwa.js", "/kamlin-logo.png", "/hero-mobile.jpg", "/manifest.webmanifest", "/icons/icon-192.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("kamlin-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const isFont = u => u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";

async function put(key, res) {
  if (res.ok) { const c = await caches.open(CACHE); await c.put(key, res); }
}

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  const own = url.origin === self.location.origin;
  if (!own && !isFont(url)) return;
  if (own && url.pathname.startsWith("/admin")) return;

  // Fonts and images: cache first, refreshed in the background
  if (isFont(url) || req.destination === "image") {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(r => { e.waitUntil(put(req, r.clone())); return r; });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    }));
    return;
  }

  const home = req.mode === "navigate" && (url.pathname === "/" || url.pathname === "/index.html");
  const key = home ? "/" : req;
  e.respondWith(
    fetch(req).then(r => { e.waitUntil(put(key, r.clone())); return r; })
      .catch(async () => (await caches.match(key)) || (req.mode === "navigate" && await caches.match("/")) || Response.error())
  );
});
