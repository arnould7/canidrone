/* Boot: header account state + checkers, offline mode, cookie consent. */
(function () {
  FL.renderCheckers && FL.renderCheckers();
  const a = document.querySelector("[data-nav-account]");
  const paint = u => { const l = a && (a.querySelector(".nav-l") || a); if (l) l.textContent = u ? "● " + u.name.split(" ")[0] : FL.t("nav_account"); };
  FL.store.ready.then(() => paint(FL.store.user()));
  FL.store.onChange(paint);

  // Offline mode: keeps the site's own pages on the phone after a first visit (needs https)
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register(FL.root + "sw.js").catch(() => {});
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

/* Flying weather on country pages: now + next 3 days for the main cities (Open-Meteo, no key, no cookie) */
(function () {
  const fr = FL.lang === "fr", T = (en, f) => (fr ? f : en), esc = FL.esc;
  const verdict = (g, p, code) => (g >= 38 || p >= 2 || code === 45 || code === 48 || code >= 95) ? ["🔴", T("Not good to fly", "Pas bon pour voler")]
    : (g >= 28 || p > 0.2) ? ["🟠", T("Careful", "Prudence")] : ["🟢", T("Good to fly", "Bon pour voler")];
  document.querySelectorAll("[data-wx]").forEach(box => {
    let cities; try { cities = JSON.parse(box.dataset.wx); } catch (e) { return; }
    box.innerHTML = `<label>${T("City", "Ville")} <select>${cities.map((c, i) => `<option value="${i}">${esc(c[0])}</option>`).join("")}</select></label><div class="wx-out" aria-live="polite"></div>
      <p class="muted small">${T("Indicative: wind at 10 m, gusts are stronger higher up. Most small drones struggle above 30–38 km/h.", "Indicatif : vent mesuré à 10 m, les rafales sont plus fortes en hauteur. La plupart des petits drones peinent au-delà de 30 à 38 km/h.")} · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></p>`;
    const sel = box.querySelector("select"), out = box.querySelector(".wx-out");
    async function load() {
      const c = cities[+sel.value];
      out.innerHTML = `<p class="muted">${T("Loading…", "Chargement…")}</p>`;
      try {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c[1]}&longitude=${c[2]}&current=temperature_2m,precipitation,wind_speed_10m,wind_gusts_10m,weather_code&daily=temperature_2m_max,wind_gusts_10m_max,precipitation_sum,weather_code,sunset&timezone=auto&forecast_days=4&wind_speed_unit=kmh`);
        const j = await r.json(), n = j.current, d = j.daily;
        const v = verdict(n.wind_gusts_10m, n.precipitation, n.weather_code);
        const day = i => new Date(d.time[i] + "T12:00").toLocaleDateString(FL.lang, { weekday: "short", day: "numeric" });
        out.innerHTML = `<p class="wx">${v[0]} <strong>${T("Now", "Maintenant")} : ${v[1]}</strong><br><small>${Math.round(n.temperature_2m)}°C · ${T("wind", "vent")} ${Math.round(n.wind_speed_10m)} km/h · ${T("gusts", "rafales")} ${Math.round(n.wind_gusts_10m)} km/h · ${T("sunset", "coucher du soleil")} ${d.sunset[0].slice(11, 16)}</small></p>
          <div class="wx-days">${[1, 2, 3].map(i => { const w = verdict(d.wind_gusts_10m_max[i], d.precipitation_sum[i], d.weather_code[i]); return `<div><b>${esc(day(i))}</b><span>${w[0]}</span><small>${Math.round(d.temperature_2m_max[i])}°C · ${T("gusts", "rafales")} ${Math.round(d.wind_gusts_10m_max[i])} km/h${d.precipitation_sum[i] > 0.2 ? ` · 💧 ${d.precipitation_sum[i].toFixed(1)} mm` : ""}</small></div>`; }).join("")}</div>`;
      } catch (e) { out.innerHTML = `<p class="muted">${T("Weather unavailable right now.", "Météo indisponible pour le moment.")}</p>`; }
    }
    sel.onchange = load; load();
  });
})();

/* Announcement banner (set in the admin page) and the "report an error" form of country pages */
(function () {
  const fr = FL.lang === "fr", T = (en, f) => (fr ? f : en), esc = FL.esc;
  const KEY = "cid_banner", CLOSED = "cid_banner_closed";
  FL.bannerHTML = (b, closable = true) => {
    if (!b || !b.active) return "";
    const txt = (fr ? b.fr : b.en) || b.en || b.fr; if (!txt) return "";
    return `<div class="site-banner sb-${b.level === "warn" ? "warn" : "info"}"${closable ? " data-live" : ""} role="status"><div class="wrap"><p><span translate="no">${esc(txt)}</span>${b.link ? ` <a href="${esc(b.link)}" target="_blank" rel="noopener">${T("Learn more", "En savoir plus")} →</a>` : ""}</p>${closable ? `<button type="button" class="sb-x" aria-label="${T("Close", "Fermer")}">×</button>` : ""}</div></div>`;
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
    const m = FL.modal(`<form class="checker-form rr-form" onsubmit="return false"><h2><span aria-hidden="true">⚑</span> ${T("Report an error or suggest info", "Signaler une erreur ou proposer une info")}</h2>
      <p class="muted">${T("Thank you! Every message is read and checked against the official sources before the page is changed.", "Merci ! Chaque message est lu et vérifié sur les sources officielles avant de modifier la page.")}</p>
      <label>${T("What is wrong or missing?", "Qu'est-ce qui est faux ou manque ?")}<textarea name="message" required maxlength="2000" rows="5" translate="no"></textarea></label>
      <label>${T("Link to the official source (if you have it)", "Lien vers la source officielle (si tu l'as)")}<input name="source_url" type="url" maxlength="500" placeholder="https://" translate="no"></label>
      <label>${T("Your email, to get an answer (optional)", "Ton e-mail, pour avoir une réponse (facultatif)")}<input name="email" type="email" maxlength="200" autocomplete="email" value="${esc(u && u.email || "")}" translate="no"></label>
      <p class="sc-err" role="alert" hidden></p>
      <div class="row-actions"><button class="btn" type="submit">${T("Send", "Envoyer")}</button><a class="btn ghost" href="${esc(a.getAttribute("href"))}">${T("Or by email", "Ou par e-mail")}</a></div></form>`);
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
        f.innerHTML = `<p class="sc-big" aria-hidden="true">✅</p><h2>${T("Sent, thank you!", "Envoyé, merci !")}</h2><p>${T("We check it against the official sources and fix the page if needed.", "On vérifie sur les sources officielles et on corrige la page si besoin.")}</p>`;
      } catch (x) { er.textContent = ERR[x && x.message] || T("Something went wrong, try again.", "Un problème est survenu, réessaie."); er.hidden = false; btn.disabled = false; }
    });
  });
})();

// A link to something inside a closed block opens that block first
(function () {
  const open = () => { let x = null; try { x = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) {} const d = x && x.closest("details:not([open])"); if (d) { d.open = true; x.scrollIntoView(); } };
  addEventListener("hashchange", open); open();
})();

// Safety net: a click whose action failed always says so (instead of "nothing happens")
(function () {
  let last = 0; addEventListener("click", () => { last = Date.now(); }, true); addEventListener("submit", () => { last = Date.now(); }, true);
  addEventListener("unhandledrejection", () => {
    if (Date.now() - last > 15000) return;
    document.querySelectorAll(".fl-toast").forEach(x => x.remove());
    const d = document.createElement("p"); d.className = "fl-toast"; d.setAttribute("role", "alert");
    d.textContent = FL.lang === "fr" ? "Un problème est survenu, réessaie." : "Something went wrong, try again.";
    document.body.appendChild(d); setTimeout(() => d.remove(), 6000);
  });
})();
