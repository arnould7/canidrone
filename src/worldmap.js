/* Interactive world map: hover = quick panel, click/tap = pinned panel with links. */
(function () {
  const el = document.getElementById("worldmap"); if (!el) return;
  const { t, L, esc } = FL;
  const idx = {}; FL.countryIndex.forEach(c => idx[c.iso2] = c);
  let ready = new Set(), personal = false; // personalised map for logged-in users, from the certificates in their account
  const isReady = c => personal && c && c.tier === "verified" && ready.has(c.iso2);
  const color = c => !c ? "var(--m-none)" : isReady(c) ? "var(--m-ready)" : c.tier === "verified" ? `var(--m-${c.verdict})` : c.tier === "eu" ? "var(--m-eu)" : "var(--m-none)";
  const status = c => isReady(c) ? t("ready") : c.tier === "verified" ? t("verdict_" + c.verdict) : c.tier === "eu" ? t("tier_eu") : t("tier_basic");

  fetch(FL.root + "assets/world.json").then(r => r.json()).then(W => {
    const shapes = W.countries.map(c => {
      const ci = idx[c.iso2]; const fill = color(ci);
      return c.dot
        ? `<circle class="cty dot" data-iso="${c.iso2}" cx="${c.cx}" cy="${c.cy}" r="2.6" fill="${fill}"/>`
        : `<path class="cty" data-iso="${c.iso2}" d="${c.d}" fill="${fill}"/>`;
    }).join("");
    el.innerHTML = `
      <div class="map-tools">
        <input type="search" list="ctylist" placeholder="${t("searchCountry")}" aria-label="${t("searchCountry")}">
        <datalist id="ctylist">${FL.countryIndex.map(c => `<option value="${esc(L(c.name))}">`).join("")}</datalist>
        <div class="zoom"><button type="button" data-z="1.5" aria-label="Zoom in">+</button><button type="button" data-z="0.667" aria-label="Zoom out">−</button></div>
      </div>
      <svg viewBox="0 0 ${W.w} ${W.h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="World map of drone rules">${shapes}</svg>
      <div class="map-tip" hidden></div>
      <div class="map-panel" hidden></div>
      <ul class="legend">
        <li class="lg-ready" hidden><i style="background:var(--m-ready)"></i>${t("ready")}</li>
        <li><i style="background:var(--m-easy)"></i>${t("verdict_easy")}</li>
        <li><i style="background:var(--m-paperwork)"></i>${t("verdict_paperwork")}</li>
        <li><i style="background:var(--m-restricted)"></i>${t("verdict_restricted")}</li>
        <li><i style="background:var(--m-none)"></i>${t("tier_basic")}</li>
      </ul>
      <p class="legend-note">${t("legendNote")}</p>
      <p class="map-personal"></p>`;
    const svg = el.querySelector("svg"), tip = el.querySelector(".map-tip"), panel = el.querySelector(".map-panel");
    const bar = el.querySelector(".map-personal"), lgReady = el.querySelector(".lg-ready");
    const recolor = () => { svg.querySelectorAll("[data-iso]").forEach(n => n.setAttribute("fill", color(idx[n.dataset.iso]))); lgReady.hidden = !personal; };
    (async () => {
      const st = FL.store; if (!st) return; await st.ready; const u = st.user();
      const acc = `<a href="${FL.langRoot}account.html">${t("account")} →</a>`;
      if (!u) { bar.innerHTML = `${t("personalLogin")} ${acc}`; return; }
      let certs = [], drones = [];
      try { [certs, drones] = await Promise.all([st.listCerts(), st.listDrones()]); } catch (e) { return; }
      ready = FL.userReady(certs, drones);
      if (!ready.size) { bar.innerHTML = `${t("personalAddCerts")} ${acc}`; return; }
      personal = true; recolor();
      const draw = () => {
        bar.innerHTML = personal ? `<b>${t("personalOn")}</b> <button type="button" class="linkbtn">${t("personalOff")}</button>` : `<button type="button" class="linkbtn">${t("personalShow")}</button>`;
        bar.querySelector("button").onclick = () => { personal = !personal; recolor(); draw(); };
      };
      draw();
    })();
    const R = el.clientWidth < 700 ? 0.9 : W.h / W.w; // taller view on phones
    let vb = [0, 0, W.w, W.w * R > W.h ? W.h : W.w * R];
    const setVB = () => svg.setAttribute("viewBox", vb.map(v => v.toFixed(1)).join(" "));
    function zoom(f, cx, cy) {
      const nw = Math.min(R < W.h / W.w + 0.01 ? W.w : W.h / R, Math.max(60, vb[2] / f)), nh = nw * R;
      cx = cx ?? vb[0] + vb[2] / 2; cy = cy ?? vb[1] + vb[3] / 2;
      vb = [Math.max(0, Math.min(W.w - nw, cx - (cx - vb[0]) * nw / vb[2])), Math.max(0, Math.min(W.h - nh, cy - (cy - vb[1]) * nh / vb[3])), nw, nh]; setVB();
    }
    function card(iso, pinned) {
      const c = idx[iso]; const w = W.countries.find(x => x.iso2 === iso);
      const name = c ? L(c.name) : (FL.lang === "fr" ? w.fr : w.en);
      const sum = c && c.summary ? `<p>${esc(L(c.summary))}</p>` : "";
      const st = c ? status(c) : t("tier_basic");
      const dotc = color(c);
      return `<div class="pc-head"><i style="background:${dotc}"></i><strong>${esc(name)}</strong>${pinned ? `<button class="x" type="button" aria-label="Close">×</button>` : ""}</div>
        <div class="pc-status">${esc(st)}</div>${sum}
        ${pinned && c ? `<div class="pc-actions"><a class="btn" href="${FL.langRoot}countries/${c.slug}.html">${t("seeDetails")} →</a><button class="btn ghost" type="button" data-check="${iso}">${t("checklist")} ↓</button></div>` : ""}`;
    }
    const isTouch = matchMedia("(hover: none)").matches;
    svg.addEventListener("pointermove", e => {
      if (isTouch || drag) return;
      const p = e.target.closest(".cty");
      if (!p) { tip.hidden = true; return; }
      tip.innerHTML = card(p.dataset.iso, false); tip.hidden = false;
      const r = el.getBoundingClientRect();
      let x = e.clientX - r.left + 14, y = e.clientY - r.top + 14;
      if (x + 260 > r.width) x = e.clientX - r.left - 270;
      tip.style.transform = `translate(${x}px,${y}px)`;
    });
    svg.addEventListener("pointerleave", () => tip.hidden = true);
    function pin(iso) {
      svg.querySelectorAll(".on").forEach(n => n.classList.remove("on"));
      const n = svg.querySelector(`[data-iso="${iso}"]`); if (n) n.classList.add("on");
      panel.innerHTML = card(iso, true); panel.hidden = false; tip.hidden = true;
    }
    let drag = null, moved = false;
    svg.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, vb: vb.slice() }; moved = false; });
    window.addEventListener("pointermove", e => {
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) moved = true; if (!moved) return;
      const k = vb[2] / svg.clientWidth;
      vb[0] = Math.max(0, Math.min(W.w - vb[2], drag.vb[0] - dx * k)); vb[1] = Math.max(0, Math.min(W.h - vb[3], drag.vb[1] - dy * k)); setVB();
    });
    window.addEventListener("pointerup", e => {
      if (drag && !moved) { const p = e.target.closest && e.target.closest(".cty"); if (p) pin(p.dataset.iso); }
      drag = null;
    });
    svg.addEventListener("wheel", e => {
      e.preventDefault(); const r = svg.getBoundingClientRect();
      zoom(e.deltaY < 0 ? 1.25 : 0.8, vb[0] + (e.clientX - r.left) / r.width * vb[2], vb[1] + (e.clientY - r.top) / r.height * vb[3]);
    }, { passive: false });
    el.querySelectorAll("[data-z]").forEach(b => b.onclick = () => zoom(+b.dataset.z));
    if (el.clientWidth < 700) { const de = W.countries.find(x => x.iso2 === "DE"); const w0 = 230; vb = [Math.max(0, de.cx - w0 * .55), Math.max(0, de.cy - w0 * R * .45), w0, w0 * R]; }
    setVB();
    panel.addEventListener("click", e => {
      if (e.target.closest(".x")) { panel.hidden = true; svg.querySelectorAll(".on").forEach(n => n.classList.remove("on")); }
      const b = e.target.closest("[data-check]");
      if (b) { const ck = document.querySelector("[data-checker]"); if (ck && ck.flSet) { ck.flSet(b.dataset.check); ck.scrollIntoView({ behavior: "smooth", block: "start" }); } }
    });
    el.querySelector("input").addEventListener("change", e => {
      const v = e.target.value.trim().toLowerCase();
      const c = FL.countryIndex.find(x => L(x.name).toLowerCase() === v) || FL.countryIndex.find(x => L(x.name).toLowerCase().startsWith(v));
      if (!c) return; const w = W.countries.find(x => x.iso2 === c.iso2);
      if (w) { const nw = 260; vb = [Math.max(0, Math.min(W.w - nw, w.cx - nw / 2)), Math.max(0, Math.min(W.h - nw * R, w.cy - nw * R / 2)), nw, nw * R]; setVB(); }
      pin(c.iso2);
    });
  });
})();
