// Draws the chart assets from Natural Earth borders (public domain):
//   data/maps/<iso>.svg   the country and its neighbours, shown at the top of each country page
//   data/shapes.svg       one small silhouette per country (planner, trip, messages), used with <use href="assets/shapes.svg#FR">
//   data/globe50.json     finer borders for the globe, loaded after the first drawing
// Run once: npm i d3-geo topojson-client topojson-server topojson-simplify world-atlas i18n-iso-countries && node tools/make_charts.mjs [node_modules]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const NM = path.resolve(process.argv[2] || path.join(ROOT, "node_modules"));
const req = createRequire(path.join(NM, "x.js"));
const d3 = await import(path.join(NM, "d3-geo/dist/d3-geo.mjs"));
const { feature } = req("topojson-client"), { topology } = req("topojson-server"), simp = req("topojson-simplify");
const iso = req("i18n-iso-countries");
const T = Object.fromEntries(["110m", "50m", "10m"].map(k => [k, JSON.parse(fs.readFileSync(path.join(NM, `world-atlas/countries-${k}.json`)))]));
const BY_NAME = { Kosovo: "XK", "Brunei": "BN", "Falkland Is.": "FK", Moldova: "MD", Syria: "SY" };
const code = f => BY_NAME[f.properties.name] || (f.id ? iso.numericToAlpha2(f.id) : null);
const WANT = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "data/world.json"))).countries.map(c => c.iso2));
const F = {};
for (const k in T) { F[k] = {}; for (const f of feature(T[k], T[k].objects.countries).features) { const a = code(f); if (a && (WANT.has(a) || a === "AQ") && !F[k][a]) F[k][a] = { type: "Feature", iso: a, geometry: f.geometry }; } }
// some very small islands are wound the wrong way round and would cover the whole sphere
for (const k in F) for (const a in F[k]) { const g = F[k][a].geometry, ps = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  F[k][a] = { ...F[k][a], geometry: { type: "MultiPolygon", coordinates: ps.map(c => d3.geoArea({ type: "Polygon", coordinates: c }) > 2 * Math.PI ? c.map(r => r.slice().reverse()) : c) } }; }
const polys = f => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).map(c => ({ type: "Polygon", coordinates: c }));
const KM = 6371;
const dist = (a, b) => d3.geoDistance(a, b) * KM;
const thin = (r, n) => r.filter((_, i) => i % Math.max(1, Math.floor(r.length / n)) === 0);
const ALL = new Set(["MY", "GQ"]); // keep every part of these countries
const WIDE = new Set(["MV", "MH", "TC", "BS", "VC", "GD", "KY", "AX"]); // chains of small islands

// The part of a country to frame: its largest piece and whatever lies close to it (no overseas territories)
function cluster(f) {
  const P = polys(f).map(g => ({ g, a: d3.geoArea(g) * KM * KM, r: thin(g.coordinates[0], 60) })).sort((x, y) => y.a - x.a);
  if (ALL.has(f.iso)) return P.map(p => p.g);
  const inn = [P[0]], rest = P.slice(1);
  for (let again = true; again;) {
    again = false; const pts = inn.flatMap(p => p.r), b = pts.length > 160 ? thin(pts, 160) : pts;
    let diag = 0; for (const x of b) diag = Math.max(diag, dist(b[0], x));
    const lim = Math.max(0.12 * diag, WIDE.has(f.iso) ? 220 : Math.min(260, Math.max(60, 5 * Math.sqrt(P[0].a))));
    for (let i = rest.length; i--;) if (rest[i].r.some(q => b.some(z => dist(q, z) < lim))) { inn.push(rest.splice(i, 1)[0]); again = true; }
  }
  return inn.map(p => p.g);
}
// Drops the points closer than `tol` pixels, rounds the others
function draw(proj, geo, tol, dec) {
  let out = "", last = null, ring = [];
  const q = v => +v.toFixed(dec), flush = close => { if (ring.length > 2) { let s = "", px, py; ring.forEach(([x, y], i) => { s += i ? `l${q(q(x) - px)} ${q(q(y) - py)}` : `M${q(x)} ${q(y)}`; px = q(x); py = q(y); }); out += s.replace(/ -/g, "-") + (close ? "z" : ""); } else if (ring.length === 2 && !close) out += `M${ring.map(p => p.map(q).join(" ")).join("L")}`; ring = []; last = null; };
  const add = (x, y) => { if (!last || Math.hypot(x - last[0], y - last[1]) >= tol) { ring.push([x, y]); last = [x, y]; } };
  d3.geoPath(proj, { beginPath() {}, moveTo(x, y) { flush(false); add(x, y); }, lineTo: add, closePath() { flush(true); }, arc() {} })(geo);
  flush(false); return out;
}
const W = 1000, H = 900, X = 210, Y = 190; // the country fits the middle; the edges may be cropped by the page
const STYLE = `<style>.g{fill:none;stroke:#1c1330;stroke-opacity:.17}.n{fill:#fff;fill-opacity:.4;stroke:#1c1330;stroke-opacity:.42;stroke-linejoin:round}.c{fill:#fff;stroke:#1c1330;stroke-width:3;stroke-linejoin:round}@media(prefers-color-scheme:dark){.g{stroke:#f1edf8;stroke-opacity:.14}.n{fill:#0d0a16;fill-opacity:.3;stroke:#f1edf8;stroke-opacity:.35}.c{fill:#f1edf8;stroke:#0d0a16}}</style>`;
fs.mkdirSync(path.join(ROOT, "data/maps"), { recursive: true });
let total = 0; const symbols = [];
for (const a of [...WANT].sort()) {
  const probe = F["50m"][a] || F["10m"][a]; if (!probe) { console.log("no shape", a); continue; }
  const parts0 = cluster(probe), box = { type: "MultiPolygon", coordinates: parts0.map(p => p.coordinates) };
  const c0 = d3.geoCentroid(box), rad = Math.max(...parts0.flatMap(p => p.coordinates[0].map(q => dist(c0, q))));
  const src = rad < 160 && F["10m"][a] ? F["10m"] : F["50m"], own = src === F["50m"] ? parts0 : cluster(src[a]);
  const main = { type: "MultiPolygon", coordinates: own.map(p => p.coordinates) };
  const c = d3.geoCentroid(main);
  const proj = d3.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).precision(0.4).clipAngle(80);
  proj.fitExtent([[X, Y], [W - X, H - Y]], main);
  if (rad < 6) proj.scale(proj.scale() * 0.62).translate([W / 2, H / 2]);
  proj.clipExtent([[-6, -6], [W + 6, H + 6]]);
  const span = Math.min(60, 2 * rad / 111), step = [0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15].find(s => span / s < 7) || 15;
  const snap = v => Math.round(v / step) * step, g = d3.geoGraticule().step([step, step]).precision(step).extent([[snap(c[0]) - 14 * step, Math.max(-85, snap(c[1]) - 10 * step)], [snap(c[0]) + 14 * step, Math.min(85, snap(c[1]) + 10 * step)]]);
  let near = ""; for (const b in src) if (b !== a) near += draw(proj, src[b], 2.6, 0);
  const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`;
  const rest = draw(proj, src[a], 1.8, 1) || disc(W / 2, H / 2, 120);
  // islands too small to see are marked with a dot, unless the country also has large land
  const dots = (pr, min, r, big) => Math.max(...own.map(g => { const b = d3.geoPath(pr).bounds(g); return Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1]); })) > big ? "" : own.map(g => { const b = d3.geoPath(pr).bounds(g), s = Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1]); return s < min ? [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, r] : null; }).filter(Boolean)
    .map(([x, y, q]) => `M${(x - q).toFixed(1)} ${y.toFixed(1)}a${q} ${q} 0 1 0 ${2 * q} 0a${q} ${q} 0 1 0-${2 * q} 0z`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${STYLE}<path class="g" d="${draw(proj, g(), 6, 0)}"/>${near ? `<path class="n" d="${near}"/>` : ""}<path class="c" d="${rest}${dots(proj, 14, 7, 240)}"/></svg>`;
  fs.writeFileSync(path.join(ROOT, "data/maps", a.toLowerCase() + ".svg"), svg); total += svg.length;
  const small = d3.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).precision(0.4).fitExtent([[2.5, 2.5], [29.5, 29.5]], main);
  // two or three islands far apart would be specks at this size: only the main one is kept
  let mini = main; { const [[x0, y0], [x1, y1]] = d3.geoPath(small).bounds(own[0]); if (own.length > 1 && !WIDE.has(a) && !ALL.has(a) && Math.max(x1 - x0, y1 - y0) < 10 && own.length < 8) { mini = own[0]; small.fitExtent([[2.5, 2.5], [29.5, 29.5]], mini); } }
  const d = (draw(small, mini, 1.1, 1) || disc(16, 16, 9)) + (mini === main ? dots(small, 2.6, 1.6, 14) : "");
  symbols.push(`<symbol id="${a}" viewBox="0 0 32 32"><path d="${d}"/></symbol>`);
}
fs.writeFileSync(path.join(ROOT, "data/shapes.svg"), `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join("")}</svg>`);
// finer globe
let tp = topology({ c: { type: "FeatureCollection", features: Object.values(F["50m"]).filter(f => f.iso !== "AQ").map(f => ({ type: "Feature", id: f.iso, properties: {}, geometry: f.geometry })) } });
tp = simp.simplify(simp.presimplify(tp), 0.004);
const { quantize } = req("topojson-client"); tp = quantize(tp, 2e4);
fs.writeFileSync(path.join(ROOT, "data/globe50.json"), JSON.stringify(tp));
console.log(symbols.length, "maps", (total / 1024).toFixed(0), "KB; shapes", (fs.statSync(path.join(ROOT, "data/shapes.svg")).size / 1024).toFixed(0), "KB; globe50", (fs.statSync(path.join(ROOT, "data/globe50.json")).size / 1024).toFixed(0), "KB");
