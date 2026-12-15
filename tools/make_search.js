// Builds the offline search data for the spots map:
//  data/cities.txt      one city per line, biggest first: name|CC|lat|lng|french name (GeoNames data, CC BY 4.0, via all-the-cities)
//  data/country_bbox.json  ISO2 -> [west, south, east, north] of the country's main land area
// Run: NODE_PATH=/tmp/libs/node_modules node tools/make_search.js
const fs = require("fs"), path = require("path");
const cities = require("all-the-cities");
const d3 = require("d3-geo"), topo = require("topojson-client"), iso = require("i18n-iso-countries");
const OUT = path.join(__dirname, "..", "data");
const FRANCO = new Set(["FR", "BE", "CH", "LU", "MC"]);
const keep = cities.filter(c => c.population >= 5000 || (FRANCO.has(c.country) && c.population >= 1000));
keep.sort((a, b) => b.population - a.population);
const r2 = x => Math.round(x * 100) / 100;
const FR = { London: "Londres", Venice: "Venise", Vienna: "Vienne", Lisbon: "Lisbonne", Sevilla: "Séville", Seville: "Séville", Barcelona: "Barcelone",
  Moscow: "Moscou", Beijing: "Pékin", Cairo: "Le Caire", Brussels: "Bruxelles", Geneva: "Genève", Genève: "Genève", Basel: "Bâle", Antwerpen: "Anvers", Antwerp: "Anvers",
  "The Hague": "La Haye", Copenhagen: "Copenhague", Warsaw: "Varsovie", Athens: "Athènes", Edinburgh: "Édimbourg", Kraków: "Cracovie", Gent: "Gand", Ghent: "Gand",
  Brugge: "Bruges", Genoa: "Gênes", "Mexico City": "Mexico", Zürich: "Zurich", Luzern: "Lucerne", "New York City": "New York", Marrakesh: "Marrakech", Seoul: "Séoul",
  Singapore: "Singapour", Bucharest: "Bucarest", Belgrade: "Belgrade", "Saint Petersburg": "Saint-Pétersbourg", Florence: "Florence", Naples: "Naples", Málaga: "Malaga",
  Mainz: "Mayence", Aachen: "Aix-la-Chapelle", Trier: "Trèves", Bern: "Berne", Dubai: "Dubaï", Tangier: "Tanger", Algiers: "Alger", Tunis: "Tunis", Havana: "La Havane",
  Valletta: "La Valette", Nicosia: "Nicosie", Reykjavik: "Reykjavik", Stockholm: "Stockholm", Munich: "Munich", Cologne: "Cologne", Rome: "Rome" };
const usedFR = new Set(); // the French name goes only to the biggest city of that name (London GB, not London CA)
const lines = keep.map(c => {
  let fr = FR[c.name] && FR[c.name] !== c.name && !usedFR.has(c.name) ? FR[c.name] : "";
  if (fr) usedFR.add(c.name);
  return [c.name.replace(/\|/g, " "), c.country, r2(c.loc.coordinates[1]), r2(c.loc.coordinates[0]), fr].join("|").replace(/\|$/, "");
});
fs.writeFileSync(path.join(OUT, "cities.txt"), lines.join("\n"));
const world = JSON.parse(fs.readFileSync(path.join(OUT, "countries-50m.json"), "utf8"));
const bb = {};
for (const f of topo.feature(world, world.objects.countries).features) {
  const a2 = f.id === undefined ? null : iso.numericToAlpha2(String(f.id).padStart(3, "0"));
  if (!a2) continue;
  const g = f.geometry; if (!g) continue;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  let best = null, area = -1;
  for (const p of polys) { const ft = { type: "Polygon", coordinates: p }; const ar = d3.geoArea(ft); if (ar > area) { area = ar; best = ft; } }
  let [[w, s], [e, n]] = d3.geoBounds(best);
  if (w > e) e += 360;
  bb[a2] = [w, s, e, n].map(r2);
}
fs.writeFileSync(path.join(OUT, "country_bbox.json"), JSON.stringify(bb));
console.log(lines.length, "cities,", Object.keys(bb).length, "country boxes,", (fs.statSync(path.join(OUT, "cities.txt")).size / 1024 | 0) + " KB");
