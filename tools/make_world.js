// Generates data/world.json (SVG paths + EN/FR names) from Natural Earth (world-atlas).
// Run once: npm i d3-geo d3-array topojson-client world-atlas i18n-iso-countries && node tools/make_world.js
const path = require('path');
const fs = require('fs');
const NM = process.env.NODE_PATH_LIBS || path.join(__dirname, '..', 'node_modules');
const req = m => require(path.join(NM, m));
const topo = req('world-atlas/countries-110m.json');
const topo50 = req('world-atlas/countries-50m.json');
const { feature } = req('topojson-client');
const d3 = req('d3-geo');
const iso = req('i18n-iso-countries');
iso.registerLocale(req('i18n-iso-countries/langs/en.json'));
iso.registerLocale(req('i18n-iso-countries/langs/fr.json'));
const W = 960, H = 500;
const fc = feature(topo, topo.objects.countries);
fc.features = fc.features.filter(f => f.properties.name !== 'Antarctica');
const proj = d3.geoNaturalEarth1().fitExtent([[4, 4], [W - 4, H - 4]], fc);
const gp = d3.geoPath(proj).digits(1);
// shorter everyday names instead of the long official ones
const NAME_FIX = {"TZ": {"en": "Tanzania"}, "RU": {"en": "Russia"}, "FK": {"en": "Falkland Islands"}, "PS": {"en": "Palestine"}, "GM": {"en": "The Gambia"}, "LA": {"en": "Laos"}, "IR": {"en": "Iran"}, "SY": {"en": "Syria"}, "MD": {"en": "Moldova"}, "CN": {"en": "China"}, "TW": {"en": "Taiwan"}, "MK": {"en": "North Macedonia"}, "VA": {"en": "Vatican City", "fr": "Vatican"}, "FM": {"en": "Micronesia"}, "VI": {"en": "US Virgin Islands", "fr": "Îles Vierges américaines"}, "VG": {"en": "British Virgin Islands", "fr": "Îles Vierges britanniques"}, "BN": {"en": "Brunei"}, "CI": {"en": "Côte d'Ivoire"}, "CD": {"en": "DR Congo"}};
const out = [];
const seen = new Set();
for (const f of fc.features) {
  let a2 = f.id ? iso.numericToAlpha2(f.id) : null;
  if (f.properties.name === 'Kosovo') a2 = 'XK';
  if (!a2) continue;
  const d = gp(f);
  if (!d) continue;
  const enShort = a2 === 'XK' ? 'Kosovo' : iso.getName(a2, 'en');
  const fr = a2 === 'XK' ? 'Kosovo' : iso.getName(a2, 'fr');
  const c = gp.centroid(f);
  out.push({ iso2: a2, en: enShort, fr, d, cx: Math.round(c[0]), cy: Math.round(c[1]) });
  seen.add(a2);
}
// small countries missing at 110m become dots
for (const f of feature(topo50, topo50.objects.countries).features) {
  const a2 = f.id ? iso.numericToAlpha2(f.id) : null;
  if (!a2 || a2 === 'AQ' || seen.has(a2)) continue;
  const c = gp.centroid(f); if (!isFinite(c[0])) continue;
  out.push({ iso2: a2, en: iso.getName(a2, 'en'), fr: iso.getName(a2, 'fr'), dot: true, cx: Math.round(c[0]*10)/10, cy: Math.round(c[1]*10)/10 });
  seen.add(a2);
}
out.forEach(c => Object.assign(c, NAME_FIX[c.iso2] || {}));
fs.writeFileSync(path.join(__dirname, '..', 'data', 'world.json'), JSON.stringify({ w: W, h: H, countries: out }));
console.log(out.length, 'countries,', (fs.statSync(path.join(__dirname, '..', 'data', 'world.json')).size / 1024).toFixed(0), 'KB');
