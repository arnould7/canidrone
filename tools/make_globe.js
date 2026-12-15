// Generates data/globe.json (country shapes in longitude/latitude for the 3D globe) and vendor/d3-geo.min.js.
// Run once: npm i d3-geo topojson-client world-atlas i18n-iso-countries esbuild && node tools/make_globe.js
const path = require('path'), fs = require('fs');
const NM = process.env.NODE_PATH_LIBS || path.join(__dirname, '..', 'node_modules');
const req = m => require(path.join(NM, m));
const { feature } = req('topojson-client');
const d3 = req('d3-geo');
const iso = req('i18n-iso-countries');
const t110 = req('world-atlas/countries-110m.json'), t50 = req('world-atlas/countries-50m.json');
const q = g => JSON.parse(JSON.stringify(g, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v));
const code = f => f.properties.name === 'Kosovo' ? 'XK' : (f.id ? iso.numericToAlpha2(f.id) : null);
const out = [], seen = new Set();
for (const f of feature(t110, t110.objects.countries).features) {
  const a2 = code(f); if (!a2 || a2 === 'AQ' || seen.has(a2)) continue;
  out.push({ i: a2, g: q(f.geometry) }); seen.add(a2);
}
for (const f of feature(t50, t50.objects.countries).features) { // small countries missing at 110m: a dot at their centre
  const a2 = code(f); if (!a2 || a2 === 'AQ' || seen.has(a2)) continue;
  const c = d3.geoCentroid(f); if (!isFinite(c[0])) continue;
  out.push({ i: a2, p: c.map(v => Math.round(v * 100) / 100) }); seen.add(a2);
}
fs.writeFileSync(path.join(__dirname, '..', 'data', 'globe.json'), JSON.stringify({ countries: out }));
console.log(out.length, 'shapes,', (fs.statSync(path.join(__dirname, '..', 'data', 'globe.json')).size / 1024).toFixed(0), 'KB');
req('esbuild').buildSync({ stdin: { contents: 'export * from "d3-geo";', resolveDir: NM }, bundle: true, minify: true, format: 'iife', globalName: 'd3',
  banner: { js: '/* d3-geo (ISC licence, Mike Bostock) – bundled for the CanIDrone globe */' }, outfile: path.join(__dirname, '..', 'vendor', 'd3-geo.min.js') });
console.log('vendor/d3-geo.min.js', (fs.statSync(path.join(__dirname, '..', 'vendor', 'd3-geo.min.js')).size / 1024).toFixed(0), 'KB');
