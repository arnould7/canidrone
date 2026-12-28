/* CanIDrone offline support: the pages already opened and the files they need stay on the phone,
   so a checklist or a country page still opens without network abroad.
   __BUILD__ and __CORE__ are filled in by build.py. */
const V = "cid-db563b3e";
const CORE = ["index.html","offline.html","assets/globe.json","assets/fonts/b612-latin-400-normal.woff2","assets/fonts/b612-latin-700-normal.woff2","assets/icon.svg","assets/style.css?v=db563b3e","assets/icons.svg?v=db563b3e","assets/config.js?v=db563b3e","assets/i18n.js?v=db563b3e","assets/ui.js?v=db563b3e","assets/store.js?v=db563b3e","assets/checker.js?v=db563b3e","assets/guide.js?v=db563b3e","assets/social.js?v=db563b3e","assets/app.js?v=db563b3e","assets/globe.js?v=db563b3e","assets/worldmap.js?v=db563b3e","assets/data/core-en.js?v=db563b3e","assets/vendor/d3-geo.min.js?v=db563b3e"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    // pages saved by an older version stay readable offline: they are copied, then the old version is removed
    const now = await caches.open(V);
    for (const k of await caches.keys()) if (k !== V) {
      const old = await caches.open(k);
      for (const r of await old.keys()) if (/\.html$|\/$/.test(new URL(r.url).pathname) && !(await now.match(r))) { const m = await old.match(r); if (m) await now.put(r, m); }
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
});
const saved = async req => {
  const c = await caches.open(V), m = await c.match(req, { ignoreSearch: true }); if (m) return m;
  if (req.mode !== "navigate") return Response.error();
  return await c.match(new URL("offline.html", self.registration.scope)) || Response.error(); // never opened: says so, and lists the pages kept
};
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // other sites (accounts, official pages) are not kept
  // files with a version number never change: the saved copy is used at once
  if (u.searchParams.has("v") || /\.woff2$/.test(u.pathname)) {
    e.respondWith(caches.open(V).then(async c => { const m = await c.match(e.request); if (m) return m; const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => saved(e.request)));
    return;
  }
  // pages: always the latest rules first, the saved copy without network
  const req = e.request.mode === "navigate" ? new Request(e.request, { cache: "no-cache" }) : e.request;
  e.respondWith(fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); } return r; }).catch(() => saved(e.request)));
});
