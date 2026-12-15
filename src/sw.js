/* CanIDrone offline support: the site's own pages and files are kept on the phone after a first visit,
   so checklists and country pages still open without network abroad. Online maps and weather stay online-only. */
const V = "cid-v3";
const CORE = ["fr/index.html", "index.html", "fr/spots.html", "spots.html", "fr/account.html", "account.html", "404.html",
  "assets/style.css", "assets/i18n.js", "assets/config.js", "assets/data.js", "assets/store.js", "assets/checker.js",
  "assets/worldmap.js", "assets/spots.js", "assets/account.js", "assets/app.js", "assets/world.json",
  "assets/vendor/leaflet.js", "assets/vendor/leaflet.css", "assets/icon.svg", "assets/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // other sites (maps, weather, accounts) are not cached
  // network first (always the latest rules), the saved copy when offline
  // pages are always re-checked with the server, so an update shows up at once
  const req = e.request.mode === "navigate" ? new Request(e.request, { cache: "no-cache" }) : e.request;
  e.respondWith(fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then(m => m || (e.request.mode === "navigate" ? caches.match("fr/index.html") : undefined))));
});
