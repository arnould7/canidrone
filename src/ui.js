/* Shared by every page: country index, icons, windows, short messages. */
window.FL = window.FL || {};
(function () {
  const D = window.FLYLEGAL; if (!D) return;
  const { L, esc } = FL, fr = FL.lang === "fr", T = (en, f) => (fr ? f : en);
  const B = document.documentElement.dataset.build || "";
  FL.asset = f => `${FL.root}assets/${f}?v=${B}`;
  FL.json = f => fetch(FL.asset(f)).then(r => { if (!r.ok) throw new Error("offline"); return r.json(); });
  FL.script = f => new Promise((ok, ko) => { const s = document.createElement("script"); s.src = FL.asset(f); s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
  FL.icon = n => `<svg class="ic" aria-hidden="true"><use href="${FL.asset("icons.svg")}#${n}"></use></svg>`;
  FL.shape = iso => `<svg class="shape" aria-hidden="true"><use href="${FL.asset("shapes.svg")}#${iso}"></use></svg>`;
  FL.WP = `<svg class="wp" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 20.5 1.5 1.5H22.5Z"></path></svg>`;

  // A country page carries its own rules (build.py: country_data)
  const own = document.getElementById("cdata");
  if (own) { const x = JSON.parse(own.textContent); if (x.c) { D.countries.push(x.c); if (x.cust) D.customs[x.c.iso2] = x.cust; if (x.names) D.names[x.c.iso2] = { ...D.names[x.c.iso2], ...x.names }; } D.detail = x.detail || {}; }

  const byIso = {}; D.index.forEach(c => byIso[c.iso2] = c);
  const full = {}; D.countries.forEach(c => full[c.iso2] = c);
  FL.countryIndex = D.index; FL.byIso = byIso; FL.drones = D.drones;
  // Rules when the page has them. For other European countries only their two sign-up pages are known here: enough for a resident.
  FL.countryFor = iso => full[iso] || (D.euHome[iso] ? { ...byIso[iso], regime: "eu", steps: D.euHome[iso], partial: true } : { ...byIso[iso], regime: byIso[iso] && byIso[iso].tier === "eu" ? "eu" : "basic", generic: true });
  FL.cname = iso => (D.names[iso] && D.names[iso][FL.lk]) || (byIso[iso] ? L(byIso[iso].name) : iso || "");
  FL.keyName = iso => byIso[iso] ? L(byIso[iso].name) : ""; // the name as the sentences of the dictionary expect it (English, or French on the French pages)
  FL.sorted = () => D.index.map(c => [FL.cname(c.iso2), c]).sort((a, b) => a[0].localeCompare(b[0], FL.lang)).map(x => x[1]);
  FL.countryOptions = sel => FL.sorted().map(c => `<option value="${c.iso2}"${c.iso2 === sel ? " selected" : ""} translate="no">${esc(FL.cname(c.iso2))}</option>`).join("");
  FL.droneOptions = (mine, unknown) => `${mine.length ? `<optgroup label="${T("My drones", "Mes drones")}">${mine.map(d => `<option value="u:${esc(d.id)}">${esc(d.name)}</option>`).join("")}</optgroup>` : ""}${[...new Set(D.drones.map(d => d.brand))].map(b => `<optgroup label="${esc(b)}">${D.drones.filter(d => d.brand === b).map(d => `<option value="m:${d.id}">${esc(d.brand + " " + d.model)}</option>`).join("")}</optgroup>`).join("")}${unknown ? `<option value="x">${T("Not in the list", "Pas dans la liste")}</option>` : ""}`;
  FL.homeIso = () => document.documentElement.lang === "pt-BR" ? "BR" : { fr: "FR", es: "ES", de: "DE", it: "IT", pt: "PT" }[FL.lang] || "GB";
  const date = d => new Date(d).toLocaleDateString(FL.lang === "en" ? "en-GB" : document.documentElement.lang || FL.lang, { day: "numeric", month: "long", year: "numeric" });
  FL.date = date; FL.colon = fr ? "\u00a0:" : ":";

  // ----- windows: a real <dialog> (keyboard focus stays inside, Escape closes). On a phone it is a sheet that can be pulled down. -----
  FL.modal = function (html, opt = {}) {
    const from = document.activeElement, m = document.createElement("dialog"); m.className = "fl-modal";
    m.innerHTML = `<div class="fl-modal-box"><div class="fl-modal-bar no-print"><button class="x fl-modal-x" type="button" aria-label="${T("Close", "Fermer")}">${FL.icon("x")}</button></div><div class="fl-modal-body">${html}</div></div>`;
    let gone = false;
    const end = () => { if (!m.isConnected) return; if (m.open) m.close(); m.remove(); if (from && from.isConnected) from.focus({ preventScroll: true }); if (opt.onClose) opt.onClose(); };
    const close = () => { if (gone) return; gone = true; m.classList.add("closing"); const t = setTimeout(end, 320); m.addEventListener("transitionend", e => { if (e.target === m && e.propertyName !== "overlay") { clearTimeout(t); end(); } }); };
    m.closeNow = close;
    m.addEventListener("cancel", e => { e.preventDefault(); close(); });
    m.addEventListener("click", e => { if (e.target === m || e.target.closest(".fl-modal-x")) close(); });
    // the page behind does not scroll (without touching its layout, so nothing moves)
    ["wheel", "touchmove"].forEach(k => m.addEventListener(k, e => { if (e.target === m) e.preventDefault(); }, { passive: false }));
    document.body.appendChild(m); m.showModal();
    const h = m.querySelector("h2"); if (h) { h.id = "fl-modal-t"; m.setAttribute("aria-labelledby", "fl-modal-t"); }
    // pull the sheet down to close it: it follows the finger, then finishes at the speed of the throw
    const bar = m.querySelector(".fl-modal-bar"); let g = null;
    bar.addEventListener("pointerdown", e => { if (e.target.closest("button") || !matchMedia("(max-width: 640px)").matches) return; bar.setPointerCapture(e.pointerId); const now = new DOMMatrix(getComputedStyle(m).transform).m42; g = { y: e.clientY - now, last: e.clientY, t: performance.now(), v: 0, d: now }; m.classList.add("drag"); });
    bar.addEventListener("pointermove", e => { if (!g) return; const now = performance.now(), dy = e.clientY - g.last; if (dy) { g.v = dy / Math.max(now - g.t, 8); g.t = now; g.last = e.clientY; } const d = e.clientY - g.y; g.d = d > 0 ? d : d * 0.2; m.style.transform = `translateY(${g.d}px)`; });
    const drop = e => { if (!g) return; const v = e.type === "pointercancel" || performance.now() - g.t > 50 ? 0 : g.v, far = g.d > m.offsetHeight * 0.4; const out = e.type !== "pointercancel" && v > -0.2 && (far || v > 0.5); g = null; m.classList.remove("drag"); m.style.transform = ""; if (out) close(); };
    bar.addEventListener("pointerup", drop); bar.addEventListener("pointercancel", drop);
    return m;
  };
  FL.toast = function (text, ok) {
    document.querySelectorAll(".fl-toast").forEach(x => x.remove());
    const d = document.createElement("p"); d.className = "fl-toast" + (ok ? " ok" : ""); d.setAttribute("role", ok ? "status" : "alert"); d.textContent = text;
    (document.querySelector("dialog[open]") || document.body).appendChild(d); setTimeout(() => d.remove(), 6000);
  };
  // "Share" on a country page: the phone's own share sheet, or the address copied
  document.querySelectorAll("[data-send]").forEach(b => {
    if (!navigator.share && !navigator.clipboard) return;
    b.hidden = false;
    b.onclick = async () => {
      const url = document.querySelector("link[rel=canonical]").href;
      try {
        if (navigator.share) await navigator.share({ title: document.title, url });
        else { await navigator.clipboard.writeText(url); FL.toast(T("Link copied", "Lien copié"), true); }
      } catch (e) {} // the visitor closed the share sheet
    };
  });
  // Asks before something that cannot be undone; resolves to true or false
  FL.confirm = (title, text, yes) => new Promise(res => {
    let ok = false; const m = FL.modal(`<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ""}<div class="row-actions"><button type="button" class="btn ghost" data-no>${T("Cancel", "Annuler")}</button><button type="button" class="btn danger" data-yes>${esc(yes)}</button></div>`, { onClose: () => res(ok) });
    m.querySelector("[data-no]").onclick = m.closeNow; m.querySelector("[data-yes]").onclick = () => { ok = true; m.closeNow(); }; m.querySelector("[data-no]").focus();
  });
  // Asks for a short text; resolves to the text, or null when closed
  FL.ask = (title, label, send, max = 300) => new Promise(res => {
    let v = null; const m = FL.modal(`<h2>${esc(title)}</h2><form class="checker-form" onsubmit="return false"><label class="sc-wide">${esc(label)}<textarea name="v" rows="4" maxlength="${max}" translate="no"></textarea></label><button class="btn" type="submit">${esc(send)}</button></form>`, { onClose: () => res(v) });
    const f = m.querySelector("form"); f.v.focus(); f.onsubmit = e => { e.preventDefault(); v = f.v.value.trim(); m.closeNow(); };
  });
})();
