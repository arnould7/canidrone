/* Counts the visit, on the real site only: which page, and for someone who arrives, from which site.
   No cookie, nothing written on the visitor's device (supabase/schema.sql, "Visits" and "Visitors, steps and origins").
   ?via=name in a link we share (video, forum, email) counts as that origin.
   FL.step("checklist" | "signup" | "alert") counts how far visitors go. A device where the admin page was opened is not counted ("cid_me", src/admin.js). */
window.FL = window.FL || {};
FL.step = () => {};
(function () {
  const c = window.FLYLEGAL_CONFIG, host = "canidrone.com";
  if (!c || !c.supabaseUrl || location.hostname !== host || navigator.webdriver || /\/(admin|moderation)\.html$/.test(location.pathname)) return;
  try { if (localStorage.getItem("cid_me")) return; } catch (e) {}
  const post = (fn, body) => fetch(c.supabaseUrl + "/rest/v1/rpc/" + fn, { method: "POST", keepalive: true, headers: { apikey: c.supabaseAnonKey, "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});
  const told = {};
  FL.step = s => { if (!told[s]) { told[s] = 1; post("count_step", { p_step: s }); } };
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
  const send = () => post("count_visit", { p_path: location.pathname.replace(/index\.html$/, "").toLowerCase(), p_from: from, p_new: fresh });
  if (document.prerendering) document.addEventListener("prerenderingchange", send, { once: true }); else send();
})();
