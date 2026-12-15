// Country names in es/de/it/pt from the browser's own database (ICU) -> data/names_i18n.json
const w = require('../data/world.json').countries;
const out = {};
for (const [lang, loc] of [['es', 'es'], ['de', 'de'], ['it', 'it'], ['pt', 'pt-PT'], ['br', 'pt-BR']]) {
  const dn = new Intl.DisplayNames([loc], { type: 'region' });
  for (const c of w) {
    let n; try { n = dn.of(c.iso2); } catch (e) { n = null; }
    (out[c.iso2] = out[c.iso2] || {})[lang] = n && n !== c.iso2 ? n : c.en;
  }
}
require('fs').writeFileSync(__dirname + '/../data/names_i18n.json', JSON.stringify(out, null, 0));
console.log(Object.keys(out).length, JSON.stringify(out.IT), JSON.stringify(out.US), JSON.stringify(out.XK), JSON.stringify(out.GB));
