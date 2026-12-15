/* Boot: header account state + checkers, offline mode, cookie consent. */
(function () {
  FL.renderCheckers && FL.renderCheckers();
  const a = document.querySelector("[data-nav-account]");
  const paint = u => { if (a) a.textContent = u ? "● " + u.name.split(" ")[0] : FL.t("nav_account"); };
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
