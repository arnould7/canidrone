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
