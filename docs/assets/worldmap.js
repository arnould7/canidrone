/* Interactive world map: hover = quick panel, click/tap = pinned panel with links. */
(function () {
  const el = document.getElementById("worldmap"); if (!el) return;
  const { t, L, esc } = FL;
  const idx = {}; FL.countryIndex.forEach(c => idx[c.iso2] = c);
  let ready = new Set(), personal = false; // personalised map for logged-in users, from the certificates in their account
  const isReady = c => personal && c && c.tier === "verified" && ready.has(c.iso2);
  const color = c => !c ? "var(--m-none)" : isReady(c) ? "var(--m-ready)" : c.tier === "verified" ? `var(--m-${c.verdict})` : c.cust === "ban" ? "var(--m-restricted)" : c.tier === "eu" ? "var(--m-eu)" : "var(--m-none)";
  const status = c => isReady(c) ? t("ready") : c.tier === "verified" ? t("verdict_" + c.verdict) : c.cust === "ban" ? t("verdict_restricted") : c.tier === "eu" ? t("tier_eu") : t("tier_basic");

  fetch(FL.root + "assets/world.json").then(r => r.json()).then(W => {
    const shapes = W.countries.map(c => {
      const ci = idx[c.iso2]; const fill = color(ci);
      return c.dot
        ? `<circle class="cty dot" data-iso="${c.iso2}" cx="${c.cx}" cy="${c.cy}" r="2.6" fill="${fill}"/>`
        : `<path class="cty" data-iso="${c.iso2}" d="${c.d}" fill="${fill}"/>`;
    }).join("");
    el.innerHTML = `
      <div class="map-tools">
        <div class="ms-field"><input type="search" placeholder="${t("searchCountry")}" aria-label="${t("searchCountry")}" autocomplete="off" aria-autocomplete="list" aria-controls="ms-sugg" enterkeyhint="search"><ul class="sb-sugg" id="ms-sugg" role="listbox" hidden></ul></div>
        <div class="zoom"><button type="button" class="mode" aria-pressed="false"></button><button type="button" data-z="1.5" aria-label="Zoom in">+</button><button type="button" data-z="0.667" aria-label="Zoom out">−</button></div>
      </div>
      <svg viewBox="0 0 ${W.w} ${W.h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="World map of drone rules">${shapes}</svg>
      <canvas class="globe" hidden role="img" aria-label="3D globe of drone rules"></canvas>
      <div class="map-tip" hidden></div>
      <div class="map-panel" hidden></div>
      <ul class="legend">
        <li class="lg-ready" hidden><i style="background:var(--m-ready)"></i>${t("ready")}</li>
        <li><i style="background:var(--m-easy)"></i>${t("verdict_easy")}</li>
        <li><i style="background:var(--m-paperwork)"></i>${t("verdict_paperwork")}</li>
        <li><i style="background:var(--m-restricted)"></i>${t("verdict_restricted")}</li>
      </ul>
      <div class="map-personal"></div>`;
    const svg = el.querySelector("svg"), tip = el.querySelector(".map-tip"), panel = el.querySelector(".map-panel");
    const bar = el.querySelector(".map-personal"), lgReady = el.querySelector(".lg-ready");
    const recolor = () => { svg.querySelectorAll("[data-iso]").forEach(n => n.setAttribute("fill", color(idx[n.dataset.iso]))); lgReady.hidden = !personal; if (G) G.draw(); };
    (async () => {
      const st = FL.store; if (!st) return; await st.ready; const u = st.user();
      const acc = `<a href="${FL.langRoot}account.html">${t("account")} →</a>`;
      if (!u) { bar.innerHTML = `${t("personalLogin")} ${acc}`; return; }
      let certs = [], drones = [];
      try { [certs, drones] = await Promise.all([st.listCerts(), st.listDrones()]); } catch (e) { return; }
      ready = FL.userReady(certs, drones);
      if (!ready.size) { bar.innerHTML = `${t("personalAddCerts")} ${acc}`; return; }
      // two-position switch: general view (same as everyone) or view adapted to the user's certificates; the choice is remembered
      // the choice is saved in the account (same on every device); this browser's copy is only a fallback
      let pref = null; try { const prof = await st.getProfile(); pref = prof && prof.map_view; } catch (e) {}
      if (!pref) { try { pref = localStorage.getItem("cid_map_mode"); } catch (e) {} }
      personal = pref !== "general"; recolor();
      el.parentNode.insertBefore(bar, el); bar.classList.add("top"); // the switch sits right above the map
      const draw = () => {
        bar.innerHTML = `<div class="seg" role="group" aria-label="${t("mapView")}">
          <button type="button" data-mode="general" aria-pressed="${!personal}">${t("viewGeneral")}</button>
          <button type="button" data-mode="personal" aria-pressed="${personal}">${t("viewMine")}</button></div>
          <small>${personal ? t("viewMineHelp") : t("viewGeneralHelp")}</small>`;
        bar.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => {
          personal = b.dataset.mode === "personal"; recolor(); draw();
          const v = personal ? "personal" : "general";
          try { localStorage.setItem("cid_map_mode", v); } catch (e) {}
          st.saveProfile({ map_view: v }).catch(() => {});
        });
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
      const cu = c && window.FLYLEGAL.customs && window.FLYLEGAL.customs[c.iso2];
      const sum = c && c.summary ? `<p>${esc(L(c.summary))}</p>` : cu && cu.lvl === "ban" ? `<p>${esc(FL.lang === "fr" ? cu.fr : cu.en)}</p>` : "";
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
      if (G) G.select(iso);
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
    el.querySelectorAll("[data-z]").forEach(b => b.onclick = () => globeOn && G ? G.zoom(+b.dataset.z) : zoom(+b.dataset.z));
    if (el.clientWidth < 700) { const de = W.countries.find(x => x.iso2 === "DE"); const w0 = 230; vb = [Math.max(0, de.cx - w0 * .55), Math.max(0, de.cy - w0 * R * .45), w0, w0 * R]; }
    setVB();
    panel.addEventListener("click", e => {
      if (e.target.closest(".x")) { panel.hidden = true; svg.querySelectorAll(".on").forEach(n => n.classList.remove("on")); if (G) G.select(null); }
      const b = e.target.closest("[data-check]");
      if (b) { const ck = document.querySelector("[data-checker]"); if (ck && ck.flSet) { ck.flSet(b.dataset.check); ck.scrollIntoView({ behavior: "smooth", block: "start" }); } }
    });
    // ----- 3D globe (default view): drag to turn, wheel/pinch to zoom, turns slowly by itself until touched -----
    const canvas = el.querySelector("canvas.globe"), modeBtn = el.querySelector(".mode");
    let globeOn = true, G = null;
    try { globeOn = localStorage.getItem("cid_map_globe") !== "flat"; } catch (e) {}
    function loadGlobe() {
      if (G) return Promise.resolve(G);
      const lib = window.d3 && window.d3.geoOrthographic ? Promise.resolve() : new Promise((ok, ko) => {
        const s = document.createElement("script"); s.src = FL.root + "assets/vendor/d3-geo.min.js"; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
      return Promise.all([lib, fetch(FL.root + "assets/globe.json").then(r => r.json())]).then(([, GJ]) => (G = makeGlobe(GJ)));
    }
    function setMode(on, save) {
      globeOn = on; svg.style.display = on ? "none" : ""; canvas.hidden = !on; el.classList.toggle("globe-mode", on);
      modeBtn.innerHTML = on ? `<span aria-hidden="true">🗺</span> <span>${t("flatMap")}</span>` : `<span aria-hidden="true">🌍</span> <span>${t("globe")}</span>`; modeBtn.setAttribute("aria-pressed", String(!on));
      if (save) try { localStorage.setItem("cid_map_globe", on ? "globe" : "flat"); } catch (e) {}
      if (on) loadGlobe().then(g => g.resize()).catch(() => setMode(false));
    }
    modeBtn.onclick = () => setMode(!globeOn, true);
    function makeGlobe(GJ) {
      const d3 = window.d3, ctx = canvas.getContext("2d");
      const feats = GJ.countries.map(c => c.g ? { iso: c.i, f: { type: "Feature", geometry: c.g } } : { iso: c.i, p: c.p });
      feats.forEach(x => { if (x.f) { x.b = d3.geoBounds(x.f); x.c = d3.geoCentroid(x.f); } else x.c = x.p; });
      const byIso = {}; feats.forEach(x => byIso[x.iso] = x);
      const proj = d3.geoOrthographic().clipAngle(90).precision(0.5), path = d3.geoPath(proj, ctx), grat = d3.geoGraticule10();
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let w = 0, h = 0, base = 1, k = 1, rot = [-10, -28, 0], sel = null, hov = null, auto = !reduce, raf = 0, CV = {};
      const readColors = () => { const cs = getComputedStyle(el); ["--m-ready", "--m-easy", "--m-paperwork", "--m-restricted", "--m-eu", "--m-none", "--ocean", "--card", "--ink", "--line"].forEach(v => CV[v] = cs.getPropertyValue(v).trim()); };
      const css = v => v.startsWith("var(") ? CV[v.slice(4, -1)] : v;
      readColors(); matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readColors(); draw(); });
      function resize() {
        w = canvas.clientWidth || el.clientWidth; h = Math.round(Math.min(w, Math.max(330, Math.min(620, w * (w < 700 ? 1 : 0.62)))));
        canvas.style.height = h + "px"; const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        base = Math.min(w, h) / 2 - (w < 700 ? 34 : 22); draw();
      }
      function outline(x, width, style) { ctx.beginPath(); if (x.f) path(x.f); else { const q = proj(x.p); if (!q || d3.geoDistance(x.p, [-rot[0], -rot[1]]) > Math.PI / 2) return; ctx.arc(q[0], q[1], 4.5, 0, 2 * Math.PI); } ctx.lineWidth = width; ctx.strokeStyle = style; ctx.stroke(); }
      function draw() {
        const r = base * k, cx = w / 2, cy = h / 2 + (w < 700 ? 14 : 8);
        proj.translate([cx, cy]).scale(r).rotate(rot);
        ctx.clearRect(0, 0, w, h);
        const halo = ctx.createRadialGradient(cx, cy, r * 0.96, cx, cy, r * 1.16);
        halo.addColorStop(0, "rgba(92,150,255,0.38)"); halo.addColorStop(1, "rgba(92,150,255,0)");
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, r * 1.16, 0, 2 * Math.PI); ctx.fill();
        ctx.beginPath(); path({ type: "Sphere" }); ctx.fillStyle = CV["--ocean"] || "#cfe0f1"; ctx.fill();
        ctx.beginPath(); path(grat); ctx.lineWidth = 0.4; ctx.strokeStyle = "rgba(120,140,170,0.35)"; ctx.stroke();
        const center = [-rot[0], -rot[1]];
        for (const x of feats) {
          const fill = css(color(idx[x.iso]));
          if (x.f) { ctx.beginPath(); path(x.f); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 0.5; ctx.strokeStyle = CV["--card"]; ctx.stroke(); }
          else if (d3.geoDistance(x.p, center) < Math.PI / 2) { const q = proj(x.p); ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(2.4, 2.2 * Math.sqrt(k)), 0, 2 * Math.PI); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 0.8; ctx.strokeStyle = CV["--card"]; ctx.stroke(); }
        }
        if (hov && hov !== sel && byIso[hov]) outline(byIso[hov], 1.2, CV["--ink"]);
        if (sel && byIso[sel]) outline(byIso[sel], 2, CV["--ink"]);
        const sh = ctx.createRadialGradient(cx - r * 0.38, cy - r * 0.42, r * 0.05, cx, cy, r);
        sh.addColorStop(0, "rgba(255,255,255,0.22)"); sh.addColorStop(0.55, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,0.30)");
        ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.fill();
      }
      const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
      let lastT = 0, visible = true;
      const spin = ts => { if (!auto) return; if (lastT && visible && !document.hidden) { rot[0] += Math.min(50, ts - lastT) * 0.006; draw(); } lastT = ts; requestAnimationFrame(spin); };
      if (auto) requestAnimationFrame(spin);
      if ("IntersectionObserver" in window) new IntersectionObserver(es => es.forEach(e => visible = e.isIntersecting)).observe(canvas);
      const stop = () => { auto = false; };
      function hit(px, py) {
        const ll = proj.invert([px, py]); if (!ll || d3.geoDistance(ll, [-rot[0], -rot[1]]) > Math.PI / 2) return null;
        for (const x of feats) if (!x.f) { const q = proj(x.p); if (q && Math.hypot(q[0] - px, q[1] - py) < 9 && d3.geoDistance(x.p, [-rot[0], -rot[1]]) < Math.PI / 2) return x.iso; }
        for (const x of feats) if (x.f) {
          const [[a, b], [c2, d]] = x.b; const inLon = a <= c2 ? ll[0] >= a && ll[0] <= c2 : ll[0] >= a || ll[0] <= c2;
          if (inLon && ll[1] >= b && ll[1] <= d && d3.geoContains(x.f, ll)) return x.iso;
        }
        return null;
      }
      const pts = new Map(); let start = null, moved = false;
      const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      canvas.addEventListener("pointerdown", e => {
        stop(); canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); moved = false;
        const ps = [...pts.values()]; start = { rot: rot.slice(), k, p: ps[0], d: ps.length > 1 ? Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]) : 0 };
        tip.hidden = true;
      });
      canvas.addEventListener("pointermove", e => {
        const p = pos(e);
        if (pts.has(e.pointerId)) {
          pts.set(e.pointerId, p); const ps = [...pts.values()];
          if (ps.length > 1 && start.d) { k = Math.max(0.8, Math.min(8, start.k * Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]) / start.d)); moved = true; redraw(); return; }
          const dx = p[0] - start.p[0], dy = p[1] - start.p[1]; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (!moved) return;
          const s = 0.28 / k; rot[0] = start.rot[0] + dx * s; rot[1] = Math.max(-85, Math.min(85, start.rot[1] - dy * s)); redraw(); return;
        }
        if (isTouch) return;
        const iso = hit(p[0], p[1]); canvas.style.cursor = iso ? "pointer" : "grab";
        if (iso !== hov) { hov = iso; redraw(); }
        if (!iso) { tip.hidden = true; return; }
        tip.innerHTML = card(iso, false); tip.hidden = false;
        const r = el.getBoundingClientRect(); let x = e.clientX - r.left + 14, y = e.clientY - r.top + 14;
        if (x + 260 > r.width) x = e.clientX - r.left - 270;
        tip.style.transform = `translate(${x}px,${y}px)`;
      });
      const up = e => {
        if (!pts.has(e.pointerId)) return; const p = pos(e); pts.delete(e.pointerId);
        if (!moved && !pts.size) { const iso = hit(p[0], p[1]); if (iso) pin(iso); }
        if (pts.size) { const ps = [...pts.values()]; start = { rot: rot.slice(), k, p: ps[0], d: 0 }; }
      };
      canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
      canvas.addEventListener("pointerleave", () => { if (hov) { hov = null; redraw(); } tip.hidden = true; });
      canvas.addEventListener("wheel", e => { e.preventDefault(); stop(); k = Math.max(0.8, Math.min(8, k * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); redraw(); }, { passive: false });
      window.addEventListener("resize", () => { if (globeOn) resize(); });
      return {
        draw: redraw, resize,
        select(iso) { sel = iso; redraw(); },
        zoom(f) { stop(); k = Math.max(0.8, Math.min(8, k * f)); redraw(); },
        goTo(iso) {
          const x = byIso[iso]; if (!x) return; stop(); sel = iso;
          const from = rot.slice(), to = [-x.c[0], -x.c[1], 0], k0 = k, k1 = Math.max(k, x.f ? 1.6 : 2.6);
          let dl = ((to[0] - from[0]) % 360 + 540) % 360 - 180; const t0 = performance.now();
          const step = now => { const u = Math.min(1, (now - t0) / 900), e2 = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
            rot = [from[0] + dl * e2, from[1] + (to[1] - from[1]) * e2, 0]; k = k0 + (k1 - k0) * e2; draw(); if (u < 1) requestAnimationFrame(step); };
          requestAnimationFrame(step);
        }
      };
    }
    setMode(globeOn, false);
    // ----- country search: suggestions while typing, accents ignored, typos tolerated, common names understood -----
    const norm = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const ALIAS = { US: "usa|us|etats unis|amerique|america|new york|hawaii|californie|california|floride|florida|las vegas", GB: "uk|angleterre|england|grande bretagne|great britain|ecosse|scotland|pays de galles|wales|londres|london",
      NL: "hollande|holland|amsterdam", AE: "emirats|uae|eau|dubai|abu dhabi", KR: "coree|korea|seoul", CZ: "tchequie|czechia|prague", ID: "bali|indonesie|lombok|nusa penida",
      ES: "canaries|tenerife|majorque|mallorca|ibiza|baleares|barcelone|barcelona|madrid|seville", FR: "corse|paris|bretagne|alpes", IT: "sicile|sicily|sardaigne|sardinia|rome|venise|venice|dolomites|toscane|tuscany",
      GR: "crete|santorin|santorini|mykonos|athenes|athens|zakynthos", PT: "madere|madeira|acores|azores|lisbonne|lisbon|algarve", TH: "bangkok|phuket|koh samui", JP: "tokyo|kyoto|osaka",
      MA: "marrakech|agadir", TR: "istanbul|cappadoce|cappadocia", HR: "dubrovnik|split", CH: "geneve|zurich", NO: "lofoten|oslo", IS: "reykjavik", MX: "cancun|tulum",
      BR: "rio", AU: "sydney|melbourne", CA: "quebec|montreal|toronto|vancouver", ZA: "le cap|cape town", EG: "egypte|le caire|cairo", VN: "ha long|hanoi", PH: "palawan", MV: "maldive" };
    const AL = []; Object.entries(ALIAS).forEach(([iso, v]) => v.split("|").forEach(a => AL.push([a, iso])));
    // edit distance that also counts two swapped letters as one typo ("itlaie" -> "italie")
    const lev = (a, b) => { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j;
      for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      } return d[m][n]; };
    const NL = window.FLYLEGAL.names || {};
    const names = FL.countryIndex.map(c => ({ c, keys: [...new Set([norm(c.name.fr), norm(c.name.en), ...(NL[c.iso2] && NL[c.iso2][FL.lang] ? [norm(NL[c.iso2][FL.lang])] : [])])] }));
    function findCountries(q) {
      const k = norm(q); if (!k) return [];
      const best = {};
      const put = (c, score, via) => { if (!best[c.iso2] || score < best[c.iso2].score) best[c.iso2] = { c, score, via }; };
      names.forEach(({ c, keys }) => keys.forEach(n => {
        if (n === k) put(c, 0); else if (n.startsWith(k)) put(c, 1); else if (n.split(" ").some(w => w.startsWith(k))) put(c, 2);
        else if (k.length >= 4 && lev(k, n.slice(0, k.length)) <= (k.length >= 7 ? 2 : 1)) put(c, 4);
        else if (k.length >= 3 && n.includes(k)) put(c, 5);
      }));
      AL.forEach(([a, iso]) => { if (a.startsWith(k) && (k.length >= 2 || a === k)) { const c = idx[iso]; if (c) put(c, a === k ? 0.5 : 3, a); } });
      let out = Object.values(best);
      if (out.some(r => r.score <= 3)) out = out.filter(r => r.score < 4); // typo guesses only when nothing matches properly
      return out.sort((a, b) => a.score - b.score || (b.c.tier === "verified") - (a.c.tier === "verified") || L(a.c.name).localeCompare(L(b.c.name), FL.lang)).slice(0, 7);
    }
    const qIn = el.querySelector(".ms-field input"), sugg = el.querySelector("#ms-sugg");
    let res = [], act = -1;
    function goTo(iso) {
      const w = W.countries.find(x => x.iso2 === iso);
      if (w) { const nw = 260; vb = [Math.max(0, Math.min(W.w - nw, w.cx - nw / 2)), Math.max(0, Math.min(W.h - nw * R, w.cy - nw * R / 2)), nw, nw * R]; setVB(); }
      if (globeOn && G) G.goTo(iso);
      pin(iso); sugg.hidden = true; qIn.value = L(idx[iso].name); qIn.blur();
    }
    function show() {
      res = findCountries(qIn.value); act = res.length ? 0 : -1;
      if (!res.length) { sugg.hidden = qIn.value.trim().length < 2; sugg.innerHTML = `<li class="none">${FL.lang === "fr" ? "Aucun pays trouvé" : "No country found"}</li>`; return; }
      sugg.innerHTML = res.map((r, i) => `<li role="option" data-i="${i}" class="${i === act ? "on" : ""}"><span class="ic"><i class="dotc" style="background:${color(r.c)}"></i></span><span><strong>${esc(L(r.c.name))}</strong><small>${r.via ? (FL.lang === "fr" ? "pour « " : "for “") + esc(r.via) + (FL.lang === "fr" ? " »" : "”") + " · " : ""}${esc(status(r.c))}</small></span></li>`).join("");
      sugg.hidden = false;
    }
    qIn.addEventListener("input", show);
    qIn.addEventListener("focus", () => { if (qIn.value) show(); });
    qIn.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!res.length) return; e.preventDefault(); act = (act + (e.key === "ArrowDown" ? 1 : -1) + res.length) % res.length; sugg.querySelectorAll("li").forEach((li, i) => li.classList.toggle("on", i === act)); }
      else if (e.key === "Enter") { e.preventDefault(); if (!res.length) res = findCountries(qIn.value); if (res.length) goTo(res[Math.max(act, 0)].c.iso2); }
      else if (e.key === "Escape") sugg.hidden = true;
    });
    qIn.addEventListener("blur", () => setTimeout(() => { sugg.hidden = true; }, 150));
    sugg.addEventListener("pointerdown", e => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); goTo(res[+li.dataset.i].c.iso2); } });
  });
})();
