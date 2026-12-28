/* Counts the visit, on the real site only: which page, and for someone who arrives, from which site.
   No cookie, nothing written on the device, nothing about the person (supabase/schema.sql, "Visits").
   ?via=name in a link we share (video, forum, email) counts as that origin. */
(function () {
  const c = window.FLYLEGAL_CONFIG, host = "canidrone.com";
  if (!c || !c.supabaseUrl || location.hostname !== host || navigator.webdriver || /\/(admin|moderation)\.html$/.test(location.pathname)) return;
  let from = "", fresh = true;
  try {
    const r = document.referrer && new URL(document.referrer);
    if (r) { fresh = r.hostname !== host || /\/embed\.html$/.test(r.pathname); from = r.hostname === host ? "map-on-other-sites" : r.hostname; }
    const via = new URLSearchParams(location.search).get("via");
    if (fresh && via && /^[a-z0-9-]{3,30}$/.test(via)) from = via;
  } catch (e) {}
  const nav = performance.getEntriesByType("navigation")[0];
  if (nav && nav.type !== "navigate") return; // reload, back button: already counted
  if (/\/embed\.html$/.test(location.pathname)) fresh = false; // seen on another site: a page, not a visitor of ours
  const send = () => fetch(c.supabaseUrl + "/rest/v1/rpc/count_visit", {
    method: "POST", keepalive: true, headers: { apikey: c.supabaseAnonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ p_path: location.pathname.replace(/index\.html$/, "").toLowerCase(), p_from: from, p_new: fresh })
  }).catch(() => {});
  if (document.prerendering) document.addEventListener("prerenderingchange", send, { once: true }); else send();
})();
