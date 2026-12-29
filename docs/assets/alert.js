/* "Email me if the rules change", on the page of a country. The emails are sent by supabase/functions/rule-alerts. */
(function () {
  const box = document.querySelector("[data-alert]"); if (!box || !FL.modal) return;
  const fr = FL.lang === "fr", T = (en, f) => (fr ? f : en), st = FL.store, iso = box.dataset.alert, html = box.innerHTML;
  const page = (location.pathname.match(/(countries\/[\w-]+\.html)$/) || [])[1];

  function paint(on, focus) {
    box.innerHTML = on ? `<p class="alert-on">${FL.icon("check")}<span>${T("We will email you if the rules change.", "On t'écrit si les règles changent.")}</span> <button type="button" class="linkish">${T("Stop", "Arrêter")}</button></p>` : html;
    const b = box.querySelector("button"); b.onclick = on ? remove : add; if (focus) b.focus({ preventScroll: true });
  }
  const oops = () => FL.toast(T("Something went wrong, try again.", "Un problème est survenu, réessaie."));
  async function add() {
    await st.ready; const u = st.user();
    if (!u) return ask();
    try { await st.addAlert(iso); FL.step("alert"); paint(true, true); FL.toast(T("Alert added. You can remove it in your account.", "Alerte ajoutée. Tu peux la retirer dans ton compte."), true); } catch (e) { oops(); }
  }
  async function remove() { try { await st.delAlert(iso); paint(false, true); } catch (e) { oops(); } }
  function ask() {
    const next = page ? "&next=" + encodeURIComponent(page + "#alert") : "";
    FL.modal(`<h2>${T("Get an email if the rules change", "Reçois un e-mail si les règles changent")}</h2>
      <p>${T("You need a free account, so that we know where to write. One email per change, nothing else, and you can stop at any time.", "Il faut un compte gratuit, pour savoir où t'écrire. Un e-mail par changement, rien d'autre, et tu arrêtes quand tu veux.")}</p>
      <div class="row-actions"><a class="btn" href="${FL.langRoot}account.html?signup=1${next}">${T("Create my free account", "Créer mon compte gratuit")}</a><a class="btn ghost" href="${FL.langRoot}account.html?signin=1${next}">${T("Sign in", "Se connecter")}</a></div>`);
  }
  paint(false);
  if (st.maybeUser && !st.maybeUser()) return; // not signed in: nothing to load
  (async () => {
    await st.ready; if (!st.user()) return;
    const mine = (await st.listAlerts().catch(() => [])).some(a => a.iso === iso);
    if (location.hash === "#alert") { history.replaceState(null, "", location.pathname + location.search); if (!mine) return add(); } // back from the sign-up
    paint(mine);
  })();
})();
