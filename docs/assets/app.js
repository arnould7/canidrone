/* Every page: name of the account in the menu, offline mode, cookie consent, announcement, error reports. */
(function () {
  const a = document.querySelector("[data-nav-account]");
  const paint = u => { if (a) a.querySelectorAll(".nav-l, .nav-s").forEach(l => { l.textContent = u ? u.name.split(" ")[0].slice(0, 16) : FL.t("nav_account"); }); };
  FL.store.ready.then(() => paint(FL.store.user()));
  FL.store.onChange(paint);

  // Offline mode: keeps the site's own pages on the phone after a first visit (needs https)
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    const sw = navigator.serviceWorker, first = !sw.controller; sw.register(FL.root + "sw.js").catch(() => {});
    // the page of the very first visit was loaded before the offline mode existed: ask for it again, with its files, so that it is kept too
    if (first) sw.addEventListener("controllerchange", () => [location.pathname, ...performance.getEntriesByType("resource").map(r => r.name)].forEach(u => { if (new URL(u, location).origin === location.origin) fetch(u).catch(() => {}); }), { once: true });
  }

  // Cookie consent: only shown once something that uses cookies is switched on in config.js (ads, cookie-based statistics)
  const cfg = window.FLYLEGAL_CONFIG || {};
  let choice = null; try { choice = localStorage.getItem("cid_consent"); } catch (e) {}
  FL.consent = { granted: () => choice === "yes" };
  if ((cfg.ads || cfg.cookieAnalytics) && !choice) {
    const fr = FL.lang === "fr";
    const bar = document.createElement("div"); bar.className = "consent"; bar.setAttribute("role", "dialog"); bar.setAttribute("aria-label", "Cookies");
    bar.innerHTML = `<p>${fr ? "On utilise des cookies pour la publicité et les statistiques. Tu peux refuser : le site marche pareil." : "We use cookies for ads and statistics. You can refuse: the site works the same."}
      <a href="${FL.langRoot}privacy.html">${fr ? "En savoir plus" : "Learn more"}</a></p>
      <div class="row-actions"><button class="btn ghost" type="button" data-c="no">${fr ? "Refuser" : "Refuse"}</button><button class="btn" type="button" data-c="yes">${fr ? "Accepter" : "Accept"}</button></div>`;
    document.body.appendChild(bar);
    bar.addEventListener("click", e => {
      const b = e.target.closest("[data-c]"); if (!b) return;
      choice = b.dataset.c; try { localStorage.setItem("cid_consent", choice); } catch (er) {}
      bar.remove(); document.dispatchEvent(new CustomEvent("cid-consent", { detail: choice }));
    });
  }
})();

/* Announcement banner (set in the admin page) and the "report an error" form of country pages */
(function () {
  const fr = FL.lang === "fr", T = (en, f) => (fr ? f : en), esc = FL.esc;
  const KEY = "cid_banner", CLOSED = "cid_banner_closed";
  FL.bannerHTML = (b, closable = true) => {
    if (!b || !b.active) return "";
    const txt = (fr ? b.fr : b.en) || b.en || b.fr; if (!txt) return "";
    return `<div class="site-banner sb-${b.level === "warn" ? "warn" : "info"}"${closable ? " data-live" : ""} role="status"><div class="wrap"><p><span translate="no">${esc(txt)}</span>${b.link ? ` <a href="${esc(b.link)}" target="_blank" rel="noopener">${T("Learn more", "En savoir plus")}</a>` : ""}</p>${closable ? `<button type="button" class="x sb-x" aria-label="${T("Close", "Fermer")}">${FL.icon("x")}</button>` : ""}</div></div>`;
  };
  async function show(fresh) {
    let b;
    try { const c = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (!fresh && c && Date.now() - c.t < 300e3) b = c.b; } catch (e) {}
    if (b === undefined) {
      try { await FL.store.ready; b = (await FL.store.getBanner()) || {}; } catch (e) { return; }
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), b })); } catch (e) {}
    }
    document.querySelectorAll(".site-banner[data-live]").forEach(x => x.remove());
    let closed = null; try { closed = localStorage.getItem(CLOSED); } catch (e) {}
    if (!b || !b.active || String(b.v) === closed) return;
    const html = FL.bannerHTML(b); if (!html) return;
    const head = document.querySelector("header.top");
    if (head) head.insertAdjacentHTML("afterend", html); else document.body.insertAdjacentHTML("afterbegin", html);
    const el = document.querySelector(".site-banner[data-live]");
    el.querySelector(".sb-x").onclick = () => { try { localStorage.setItem(CLOSED, String(b.v)); } catch (e) {} el.remove(); };
  }
  FL.bannerRefresh = () => { try { sessionStorage.removeItem(KEY); localStorage.removeItem(CLOSED); } catch (e) {} show(true); };
  if (FL.store && FL.store.getBanner) show(false);

  const ERR = { rate: T("You already sent several messages this hour: try again later.", "Tu as déjà envoyé plusieurs messages cette heure-ci : réessaie plus tard."),
    short: T("Write at least a few words.", "Écris au moins quelques mots."), url: T("The link must start with https://", "Le lien doit commencer par https://") };
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-rule-report]"); if (!a || !FL.store || !FL.store.sendRuleReport || !FL.modal) return;
    e.preventDefault();
    const u = FL.store.user && FL.store.user();
    const m = FL.modal(`<form class="checker-form rr-form" onsubmit="return false"><h2 class="sc-wide">${T("Report an error or suggest info", "Signaler une erreur ou proposer une info")}</h2>${FL.byIso && FL.byIso[a.dataset.ruleReport] ? `<p class="sc-wide rr-where">${FL.shape(a.dataset.ruleReport)}<strong translate="no">${esc(FL.cname(a.dataset.ruleReport))}</strong></p>` : ""}
      <p class="muted sc-wide">${T("Every message is read and checked against the official sources before the page is changed.", "Chaque message est lu et vérifié sur les sources officielles avant de modifier la page.")}</p>
      <label class="sc-wide">${T("What is wrong or missing?", "Qu'est-ce qui est faux ou manque ?")}<textarea name="message" required maxlength="2000" rows="5" translate="no"></textarea></label>
      <label>${T("Link to the official source (if you have it)", "Lien vers la source officielle (si tu l'as)")}<input name="source_url" type="url" maxlength="500" placeholder="https://" translate="no"></label>
      <label>${T("Your email, to get an answer (optional)", "Ton e-mail, pour avoir une réponse (facultatif)")}<input name="email" type="email" maxlength="200" autocomplete="email" value="${esc(u && u.email || "")}" translate="no"></label>
      <p class="sc-err sc-wide" role="alert" hidden></p>
      <div class="row-actions sc-wide"><button class="btn" type="submit">${T("Send", "Envoyer")}</button><a class="btn ghost" href="${esc(a.getAttribute("href"))}">${T("Or by email", "Ou par e-mail")}</a></div></form>`);
    const f = m.querySelector("form"), er = f.querySelector(".sc-err");
    f.message.focus();
    f.addEventListener("submit", async ev => {
      ev.preventDefault(); er.hidden = true;
      const msg = f.message.value.trim(), src = f.source_url.value.trim(), mail = f.email.value.trim();
      const bad = msg.length < 5 ? "short" : (src && !/^https?:\/\//i.test(src)) ? "url" : null;
      if (bad) { er.textContent = ERR[bad]; er.hidden = false; return false; }
      const btn = f.querySelector("[type=submit]"); btn.disabled = true;
      try {
        await FL.store.sendRuleReport({ iso: a.dataset.ruleReport || null, page: a.dataset.page || "", message: msg, source_url: src || null, email: mail || null });
        f.innerHTML = `<h2 class="sc-wide">${T("Sent, thank you!", "Envoyé, merci !")}</h2><p class="sc-wide">${T("We check it against the official sources and fix the page if needed.", "On vérifie sur les sources officielles et on corrige la page si besoin.")}</p>`;
      } catch (x) { er.textContent = ERR[x && x.message] || T("Something went wrong, try again.", "Un problème est survenu, réessaie."); er.hidden = false; btn.disabled = false; }
    });
  });
})();

// A link to something inside a closed block opens that block first
(function () {
  const open = () => { let x = null; try { x = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) {} const d = x && x.closest("details"); if (d && !d.open) { d.open = true; x.scrollIntoView(); } };
  addEventListener("hashchange", open); open();
})();

// Safety net: a click whose action failed always says so (instead of "nothing happens")
(function () {
  let last = 0; addEventListener("click", () => { last = Date.now(); }, true); addEventListener("submit", () => { last = Date.now(); }, true);
  addEventListener("unhandledrejection", () => {
    if (Date.now() - last > 15000) return;
    FL.toast(FL.lang === "fr" ? "Un problème est survenu, réessaie." : "Something went wrong, try again.");
  });
})();
