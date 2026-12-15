// For each country: capital first, then the biggest cities (max 6) -> data/country_cities.json
const cities = require('all-the-cities');
const by = {};
for (const c of cities) (by[c.country] = by[c.country] || []).push(c);
const out = {};
for (const [cc, arr] of Object.entries(by)) {
  arr.sort((a, b) => b.population - a.population);
  const cap = arr.find(c => c.featureCode === 'PPLC');
  const list = (cap ? [cap] : []).concat(arr.filter(c => c !== cap)).slice(0, 6);
  out[cc] = list.map(c => [c.name, +c.loc.coordinates[1].toFixed(3), +c.loc.coordinates[0].toFixed(3)]);
}
require('fs').writeFileSync(__dirname + '/../data/country_cities.json', JSON.stringify(out));
console.log(Object.keys(out).length, JSON.stringify(out.FR), JSON.stringify(out.MA));
