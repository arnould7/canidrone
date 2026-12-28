/* The globe, drawn like a chart: drag to turn (it keeps the momentum), pinch or + and - to zoom, tap a country.
   FL.globe(box, { fill(iso) -> "go" | "step" | "ban" | "unk", dim(iso), pick(iso | null), name(iso), at: [lon, lat], place(w, h) -> {x, y, r}, label }) */
window.FL = window.FL || {};
FL.globe = async function (box, o) {
  const still = matchMedia("(prefers-reduced-motion: reduce)"), dark = matchMedia("(prefers-color-scheme: dark)");
  const T = (en, f) => (FL.lang === "fr" ? f : en);
  box.innerHTML = `<canvas role="img" aria-label="${FL.esc(o.label)}"></canvas><div class="globe-tip" hidden></div>
    <div class="globe-zoom"><button type="button" data-z="1.6" aria-label="${T("Zoom in", "Zoomer")}">${FL.icon("plus")}</button><button type="button" data-z=".625" aria-label="${T("Zoom out", "Dézoomer")}">${FL.icon("minus")}</button></div>`;
  const cv = box.querySelector("canvas"), tip = box.querySelector(".globe-tip"), cx = cv.getContext("2d");
  const [, G] = await Promise.all([window.d3 && d3.geoOrthographic ? 0 : FL.script("vendor/d3-geo.min.js"), fetch(FL.root + "assets/globe.json").then(r => r.json())]);
  const d3 = window.d3, proj = d3.geoOrthographic().clipAngle(90).precision(.4), path = d3.geoPath(proj, cx), grat = d3.geoGraticule().step([15, 15])();
  const start = o.at || [10, 26]; proj.rotate([-start[0], -start[1]]);
  const wrap = l => l.map(c => c.g ? { iso: c.i, f: { type: "Feature", geometry: c.g } } : { iso: c.i, p: c.p });
  const lo = wrap(G.countries); let hi = null;
  const mid = {}; lo.forEach(x => { // the middle of the largest piece: France without its overseas departments, the United States without Alaska
    if (x.p) { mid[x.iso] = x.p; return; }
    const g = x.f.geometry, big = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map(c => ({ type: "Polygon", coordinates: c })).sort((a, b) => d3.geoArea(b) - d3.geoArea(a))[0]; mid[x.iso] = d3.geoCentroid(big);
  }); FL.globeMid = mid;
  let W = 0, H = 0, base = 1, k = 1, X = 0, Y = 0, sel = null, hov = null, moving = false, raf = 0, anim = 0, pal = {}, route = [];

  function colours() {
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim(), r = Math.min(2, devicePixelRatio || 1);
    const p = document.createElement("canvas"); p.width = p.height = 8 * r; const g = p.getContext("2d"); g.scale(r, r); g.fillStyle = v("--hatch"); g.fillRect(0, 0, 8, 8);
    g.strokeStyle = v("--ban"); g.lineWidth = 2.1; g.beginPath(); for (const q of [-8, 0, 8]) { g.moveTo(q - 2, 10); g.lineTo(q + 10, -2); } g.stroke();
    const ban = cx.createPattern(p, "repeat"); ban.setTransform(new DOMMatrix().scale(1 / r));
    pal = { go: v("--go"), ready: v("--ready"), step: v("--step"), ban, unk: v("--unk"), ink: v("--ink"), disc: v("--disc"), mag: v("--mag"), paper: v("--paper") };
  }
  function size() {
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; W = w; H = h;
    const r = Math.min(2, devicePixelRatio || 1); cv.width = W * r; cv.height = H * r; cx.setTransform(r, 0, 0, r, 0, 0); colours();
    const p = o.place ? o.place(W, H) : { x: W / 2, y: H / 2, r: Math.min(W, H) / 2 - 14 }; X = p.x; Y = p.y; base = p.r; paint();
  }
  const draw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); };
  const seen = p => d3.geoDistance(p, [-proj.rotate()[0], -proj.rotate()[1]]) < Math.PI / 2 - .02;
  // countries on the far side are skipped: `near` keeps the centre and the reach of each shape
  const reach = new Map(), near = x => { let b = reach.get(x); if (!b) { const c = d3.geoCentroid(x.f), g = x.f.geometry; let m = 0; (g.type === "Polygon" ? [g.coordinates] : g.coordinates).forEach(p => p[0].forEach((q, i) => { if (i % 4 === 0) m = Math.max(m, d3.geoDistance(c, q)); })); reach.set(x, b = [c, m]); } const r = proj.rotate(); return d3.geoDistance(b[0], [-r[0], -r[1]]) < Math.PI / 2 + b[1] + .05; };
  let cost = 0, asked = false;
  function paint() {
    if (!W) return; const t0 = performance.now(); proj.translate([X, Y]).scale(base * k).precision(moving ? 0 : .4);
    if (!asked && base * k > 300) { asked = true; later(finer); } cx.clearRect(0, 0, W, H);
    // zoomed in, the globe stays inside its first circle, like a chart under a magnifying glass: it never slides under the text
    const lens = o.lens && k > 1; cx.save(); if (lens) { cx.beginPath(); cx.arc(X, Y, base, 0, 7); cx.clip(); }
    cx.beginPath(); path({ type: "Sphere" }); cx.fillStyle = pal.disc; cx.fill();
    cx.beginPath(); path(grat); cx.globalAlpha = .28; cx.strokeStyle = pal.mag; cx.lineWidth = 1; cx.stroke(); cx.globalAlpha = 1;
    const F = moving || !hi ? lo : hi;
    for (const x of F) if (x.f && near(x)) { cx.beginPath(); path(x.f); cx.globalAlpha = o.dim && o.dim(x.iso) ? .14 : 1; cx.fillStyle = pal[o.fill(x.iso)] || pal.unk; cx.fill(); cx.globalAlpha = 1; cx.strokeStyle = pal.ink; cx.lineWidth = .6; cx.stroke(); }
    for (const x of lo) if (x.p && seen(x.p)) { const q = proj(x.p); cx.beginPath(); cx.arc(q[0], q[1], Math.max(2.6, 2.4 * Math.sqrt(k)), 0, 7); cx.globalAlpha = o.dim && o.dim(x.iso) ? .14 : 1; cx.fillStyle = pal[o.fill(x.iso)] || pal.unk; cx.fill(); cx.strokeStyle = pal.ink; cx.lineWidth = .8; cx.stroke(); cx.globalAlpha = 1; }
    for (const i of new Set([hov, sel])) { if (!i) continue; const x = F.find(z => z.iso === i && z.f) || lo.find(z => z.iso === i); if (!x) continue; cx.beginPath(); if (x.f) path(x.f); else if (seen(x.p)) { const q = proj(x.p); cx.arc(q[0], q[1], 7, 0, 7); } cx.strokeStyle = pal.ink; cx.lineWidth = i === sel ? 3.5 : 2.2; cx.stroke(); }
    if (route.length > 1) { cx.beginPath(); path({ type: "LineString", coordinates: route }); cx.strokeStyle = pal.mag; cx.lineWidth = 3; cx.stroke(); }
    for (const p of route) if (seen(p)) { const q = proj(p); cx.beginPath(); cx.moveTo(q[0], q[1] - 11); cx.lineTo(q[0] + 11, q[1] + 8); cx.lineTo(q[0] - 11, q[1] + 8); cx.closePath(); cx.fillStyle = pal.paper; cx.fill(); cx.lineJoin = "round"; cx.strokeStyle = pal.mag; cx.lineWidth = 3; cx.stroke(); }
    cx.restore(); cx.beginPath(); if (lens) cx.arc(X, Y, base, 0, 7); else path({ type: "Sphere" }); cx.strokeStyle = pal.ink; cx.lineWidth = 2; cx.stroke(); cost = performance.now() - t0;
  }
  const clampLat = v => Math.max(-78, Math.min(78, v));
  function turn(to, z = k, ms = 900) {
    cancelAnimationFrame(anim); const s = proj.rotate(), e = [-to[0], clampLat(-to[1])], dx = ((e[0] - s[0] + 540) % 360 + 360) % 360 - 180, k0 = k;
    if (!ms || still.matches || document.hidden || cost > 24) { /* a slow phone goes straight to the result */ proj.rotate(e); k = z; moving = false; return draw(); }
    const t0 = performance.now(); moving = true;
    const step = t => { const u = Math.min(1, (t - t0) / ms), q = u < .5 ? 8 * u ** 4 : 1 - (-2 * u + 2) ** 4 / 2; proj.rotate([s[0] + dx * q, s[1] + (e[1] - s[1]) * q]); k = k0 + (z - k0) * q; if (u < 1) anim = requestAnimationFrame(step); else moving = false; paint(); };
    anim = requestAnimationFrame(step);
  }
  const bounds = new Map();
  function hit(x, y) {
    if (Math.hypot(x - X, y - Y) > (o.lens ? base * Math.min(1, k) : base * k)) return null; const g = proj.invert([x, y]); if (!g) return null;
    // a very small state inside a large one (San Marino, the Vatican) only answers right on its dot; an island also answers around it
    const dot = r => { let best = null, m = r; for (const z of lo) if (z.p && seen(z.p)) { const q = proj(z.p), d = Math.hypot(q[0] - x, q[1] - y); if (d < m) { m = d; best = z.iso; } } return best; };
    const on = dot(Math.min(7, 3 * k)); if (on) return on;
    for (const z of hi || lo) { if (!z.f) continue; let b = bounds.get(z); if (!b) bounds.set(z, b = d3.geoBounds(z.f)); const [[a, s], [c, n]] = b; if (g[1] < s || g[1] > n || (a <= c ? g[0] < a || g[0] > c : g[0] < a && g[0] > c)) continue; if (d3.geoContains(z.f, g)) return z.iso; }
    return dot(14);
  }
  // ----- fingers and mouse -----
  const pts = new Map(); let dn = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const grab = () => { const p = [...pts.values()]; dn = { p: p[0], rot: proj.rotate(), k, d: p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0, far: dn ? dn.far : 0, v: [0, 0], t: performance.now(), last: p[0] }; };
  cv.addEventListener("pointerdown", e => { cancelAnimationFrame(anim); moving = false; tip.hidden = true; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); if (pts.size === 1) dn = null; grab(); });
  cv.addEventListener("pointermove", e => {
    const p = pos(e);
    if (pts.has(e.pointerId)) {
      pts.set(e.pointerId, p); const a = [...pts.values()];
      if (a.length > 1 && dn.d) { k = Math.max(.85, Math.min(9, dn.k * Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) / dn.d)); dn.far = 99; moving = true; return draw(); }
      const dx = p[0] - dn.p[0], dy = p[1] - dn.p[1]; dn.far = Math.max(dn.far, Math.hypot(dx, dy)); if (dn.far < 5) return;
      const now = performance.now(), dt = Math.max(8, now - dn.t); dn.v = [(p[0] - dn.last[0]) / dt, (p[1] - dn.last[1]) / dt]; dn.t = now; dn.last = p; moving = true;
      const s = 57.3 / (base * k); proj.rotate([dn.rot[0] + dx * s, clampLat(dn.rot[1] - dy * s)]); return draw();
    }
    if (e.pointerType === "touch") return; const i = hit(p[0], p[1]); cv.style.cursor = i ? "pointer" : "";
    if (i !== hov) { hov = i; draw(); } tip.hidden = !i; if (i) { tip.textContent = o.name(i); tip.style.transform = `translate(${Math.max(4, Math.min(p[0] + 16, W - tip.offsetWidth - 8))}px,${Math.min(p[1] + 18, H - 40)}px)`; }
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return; const p = pos(e); pts.delete(e.pointerId); if (pts.size) return grab(); const d = dn; dn = null;
    if (e.type === "pointercancel") { moving = false; return draw(); }
    if (d.far < 5) { const i = hit(p[0], p[1]); if (i || sel) { sel = i === sel ? null : i; draw(); o.pick && o.pick(sel); } return; }
    // momentum: the globe slows down from the speed it had when released
    let [vx, vy] = performance.now() - d.t > 50 ? [0, 0] : d.v; if (still.matches || Math.hypot(vx, vy) < .05) { moving = false; return draw(); }
    let t0 = performance.now(); const slow = t => { const dt = Math.min(40, t - t0); t0 = t; const r = proj.rotate(), s = 57.3 / (base * k); proj.rotate([r[0] + vx * dt * s, clampLat(r[1] - vy * dt * s)]); const f = Math.exp(-dt / 325); vx *= f; vy *= f; if (Math.hypot(vx, vy) > .02) anim = requestAnimationFrame(slow); else moving = false; paint(); };
    anim = requestAnimationFrame(slow);
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("pointerleave", () => { if (hov) { hov = null; draw(); } tip.hidden = true; });
  // the wheel scrolls the page; with ctrl (or a trackpad pinch) it zooms the globe
  cv.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); k = Math.max(.85, Math.min(9, k * Math.exp(-e.deltaY / 180))); draw(); }, { passive: false });
  box.querySelectorAll("[data-z]").forEach(b => b.onclick = () => turn([-proj.rotate()[0], -proj.rotate()[1]], Math.max(.85, Math.min(9, k * +b.dataset.z)), 260));
  dark.addEventListener("change", () => { colours(); draw(); });
  new ResizeObserver(size).observe(box); size(); paint(); // the second drawing measures the real cost, once the shapes are known

  // finer borders, once the page is ready, when the globe is large enough to show them
  function later(f) { const c = navigator.connection; if (!(c && (c.saveData || /2g/.test(c.effectiveType || "")))) (window.requestIdleCallback || (g => setTimeout(g, 600)))(f, { timeout: 4000 }); }
  async function finer() {
    try {
      const t = await FL.json("globe50.json"), { scale: [sx, sy], translate: [tx, ty] } = t.transform;
      const arcs = t.arcs.map(a => { let x = 0, y = 0; return a.map(p => [(x += p[0]) * sx + tx, (y += p[1]) * sy + ty]); });
      const ring = r => { const out = []; r.forEach((i, n) => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; for (let j = n ? 1 : 0; j < a.length; j++) out.push(a[j]); }); return out; };
      const geo = g => g.type === "Polygon" ? { type: g.type, coordinates: g.arcs.map(ring) } : { type: g.type, coordinates: g.arcs.map(p => p.map(ring)) };
      hi = t.objects.c.geometries.filter(g => g.arcs).map(g => ({ iso: g.id, f: { type: "Feature", geometry: geo(g) } })); draw();
    } catch (e) { /* the light borders stay */ }
  }

  return {
    draw, turn, size,
    select(i, move) { sel = i; const m = i && mid[i]; if (m && move) turn(m, Math.max(k, lo.find(x => x.iso === i).p ? 2.2 : 1.15)); else draw(); },
    route(list, now) {
      route = list.map(i => mid[i]).filter(Boolean); if (!route.length) return draw();
      const c = d3.geoCentroid({ type: "MultiPoint", coordinates: route }), far = Math.max(.12, ...route.map(p => d3.geoDistance(p, c)));
      turn(c, Math.max(.95, Math.min(3.2, .62 / Math.sin(Math.min(1.5, far)))), now ? 0 : 900);
    }
  };
};
