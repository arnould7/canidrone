/* Home page: the globe, the key that filters it, the country search and the list of every country. */
(function () {
  const box = document.getElementById("worldmap"); if (!box) return;
  const { L, esc } = FL, fr = FL.lang === "fr", T = (en, f) => (fr ? f : en);
  const idx = FL.byIso, TOK = { easy: "go", paperwork: "step", restricted: "ban", unclear: "unk" };
  const pick = document.getElementById("pick"), hint = pick.innerHTML;
  const status = c => FL.t("verdict_" + (c.verdict || "unclear"));
  let G = null, key = "", sum = null;

  // ----- the chosen country -----
  function show(iso) {
    const c = idx[iso]; if (!c) { pick.innerHTML = hint; return; }
    pick.innerHTML = `<div class="pick-h"><strong translate="no">${esc(FL.cname(c.iso2))}</strong><button class="x" type="button" aria-label="${T("Close", "Fermer")}">${FL.icon("x")}</button></div>
      <p class="st"><i class="sw sw-${c.verdict}" aria-hidden="true"></i><span${sum && sum[iso] ? ` translate="no">${esc(sum[iso])}` : `>${esc(status(c))}`}</span></p><a class="btn" href="${FL.langRoot}countries/${c.slug}.html">${c.verdict === "restricted" ? T("See the rules", "Voir les règles") : T("See the rules and the checklist", "Voir les règles et la checklist")}</a>`;
    pick.querySelector(".x").onclick = () => { show(null); G && G.select(null); };
    FL.reveal(pick);
  }
  const small = () => innerWidth <= 860;
  const HOME = { fr: [6, 40], es: [-28, 26], de: [12, 42], it: [13, 38], pt: document.documentElement.lang === "pt-BR" ? [-48, -8] : [-12, 34] };
  const to = HOME[FL.lang] || [4, 30];
  FL.globe(box, {
    label: T("Globe with each country coloured by its drone rules. The full list of countries is further down the page.", "Globe où chaque pays est coloré selon ses règles drone. La liste de tous les pays est plus bas dans la page."),
    lens: true, fill: i => idx[i] ? TOK[idx[i].verdict] : "unk", dim: i => key && (!idx[i] || idx[i].verdict !== key), name: FL.cname, pick: show,
    at: [to[0] - 46, to[1] - 8],
    place: (w, h) => { if (small()) return { x: w / 2, y: h / 2, r: Math.min(w, h) / 2 - 12 }; const r = Math.min(h * .56, w * .33); return { x: Math.min(w - r * .84, w - r * .62 - Math.max(0, (w - 1500) / 3)), y: h * .53, r }; }
  }).then(g => { G = g; g.turn(to, 1, small() ? 0 : 1100); return FL.json(`data/sum-${FL.lk}.json`).then(x => { sum = x; }, () => {}); }).catch(flat);

  // No globe (old browser, file missing): the flat map
  async function flat() {
    try {
      const W = await (await fetch(FL.root + "assets/world.json")).json(), col = i => { const c = idx[i]; return c && c.verdict !== "unclear" ? `var(--${TOK[c.verdict]})` : "var(--unk)"; };
      box.innerHTML = `<svg class="flat" viewBox="0 0 ${W.w} ${W.h}" role="img" aria-label="${T("World map of drone rules", "Carte du monde des règles drone")}">${W.countries.map(c => c.dot ? `<circle data-iso="${c.iso2}" cx="${c.cx}" cy="${c.cy}" r="2.6" fill="${col(c.iso2)}"></circle>` : `<path data-iso="${c.iso2}" d="${c.d}" fill="${col(c.iso2)}"></path>`).join("")}</svg>`;
      box.querySelector("svg").onclick = e => { const p = e.target.closest("[data-iso]"); if (p) show(p.dataset.iso); };
    } catch (e) { box.innerHTML = ""; }
  }

  // ----- the key and the list -----
  const names = document.querySelector(".names"), rows = [...names.children], wait = innerWidth <= 600 ? 24 : 40; let open = false;
  const more = document.createElement("button"); more.type = "button"; more.className = "btn more-btn"; more.textContent = T("Show the full list", "Voir toute la liste"); names.after(more); names.classList.add("cut");
  function list() {
    let n = 0; rows.forEach(li => { const on = !key || li.dataset.v === key; li.hidden = !on; if (on) n++; li.classList.toggle("over", on && !open && n > wait); });
    more.hidden = open || n <= wait;
  }
  more.onclick = () => { open = true; const first = rows.find(li => li.classList.contains("over")); list(); if (first) first.firstChild.focus({ preventScroll: true }); };
  function filter(v) {
    key = v; document.querySelectorAll("[data-key]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.key === key))); document.querySelectorAll("[data-chip]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.chip === key)));
    list(); G && G.draw(); all0.hidden = !key;
  }
  const all0 = document.querySelector(".key-all"); all0.onclick = () => { filter(""); document.querySelector("[data-key]").focus(); };
  document.querySelectorAll("[data-key]").forEach(b => b.onclick = () => filter(b.dataset.key === key ? "" : b.dataset.key));
  document.querySelectorAll("[data-chip]").forEach(b => b.onclick = () => filter(b.dataset.chip)); list();

  // ----- country search: suggestions while typing, opens the country page; accents ignored, typos tolerated, common names understood -----
  const norm = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  // famous places and other spellings, without accents: one country per line
  const AL = []; `US usa|us|etats unis|amerique|america|estados unidos|vereinigte staaten|stati uniti|new york|hawaii|hawai|californie|california|floride|florida|las vegas|chicago|los angeles|san francisco|miami|boston|washington|grand canyon|yosemite|yellowstone|alaska|texas|orlando|san diego|seattle|utah|arizona
GB uk|angleterre|england|inglaterra|inghilterra|grande bretagne|great britain|ecosse|scotland|schottland|escocia|pays de galles|wales|irlande du nord|northern ireland|londres|london|londra|edimbourg|edinburgh|manchester|liverpool|highlands|skye|cornouailles|cornwall|lake district|belfast
NL hollande|holland|holanda|olanda|amsterdam|rotterdam|la haye|utrecht
AE emirats|uae|eau|dubai|abu dhabi
KR coree|korea|corea|coreia|seoul|busan|jeju
CZ tchequie|czechia|chequia|prague|praga|prag
ID bali|indonesie|lombok|nusa penida|ubud|java|jakarta|komodo|labuan bajo|sumatra|gili
ES espagne|espana|canaries|canarias|tenerife|gran canaria|lanzarote|fuerteventura|majorque|mallorca|minorque|menorca|ibiza|formentera|baleares|barcelone|barcelona|madrid|seville|sevilla|valence|valencia|malaga|granada|andalousie|andalucia|bilbao
FR corse|corsica|korsika|paris|bretagne|brittany|alpes|alps|normandie|normandy|provence|nice|lyon|marseille|bordeaux|mont saint michel|chamonix|mont blanc|cote d azur|etretat|verdon
IT sicile|sicily|sicilia|sizilien|sardaigne|sardinia|sardegna|sardinien|rome|roma|rom|venise|venice|venezia|venedig|florence|firenze|florenz|milan|milano|naples|napoli|neapel|amalfi|cinque terre|pompei|capri|lac de come|lake como|dolomites|dolomiti|toscane|tuscany|toscana
GR crete|kreta|creta|santorin|santorini|mykonos|athenes|athens|athen|zakynthos|corfou|corfu|rhodes|rodos|meteora|paros|naxos|milos|kos|kefalonia
PT madere|madeira|acores|azores|lisbonne|lisbon|lisboa|lissabon|algarve|porto|sintra|faro
TH bangkok|phuket|koh samui|chiang mai|krabi|pattaya|phi phi|koh phi phi|koh phangan|koh tao
JP tokyo|tokio|kyoto|osaka|hiroshima|hokkaido|okinawa|mont fuji|mount fuji|fuji|nara|sapporo
MA marrakech|marrakesh|marrakesch|agadir|casablanca|fes|fez|essaouira|chefchaouen|merzouga|ouarzazate|tanger
TR turkey|turkei|istanbul|estambul|cappadoce|cappadocia|kappadokien|antalya|bodrum|pamukkale|izmir|ankara
HR dubrovnik|split|zadar|plitvice|hvar|zagreb|pula|istria|istrie
CH geneve|geneva|genf|zurich|berne|bern|lucerne|luzern|lausanne|interlaken|zermatt|cervin|matterhorn|grindelwald
NO lofoten|oslo|bergen|tromso|trolltunga|preikestolen|geiranger|stavanger|cap nord|north cape
IS reykjavik|blue lagoon|vik
MX cancun|tulum|playa del carmen|mexico city|cdmx|oaxaca|yucatan|cabo san lucas|puerto vallarta
BR rio|rio de janeiro|sao paulo|salvador de bahia|iguacu|florianopolis|amazonie|fernando de noronha
AU sydney|melbourne|brisbane|perth|cairns|uluru|tasmanie|tasmania|gold coast|adelaide|grande barriere|great barrier reef
CA quebec|montreal|toronto|vancouver|banff|jasper|niagara|ottawa|calgary|rocheuses
ZA le cap|cape town|kapstadt|ciudad del cabo|johannesburg|kruger|durban
EG egypte|le caire|cairo|kairo|hurghada|louxor|luxor|sharm el sheikh|gizeh|giza|pyramides|assouan|aswan
VN ha long|hanoi|ho chi minh|saigon|da nang|hoi an|sapa|phu quoc|ninh binh
PH palawan|cebu|boracay|manille|manila|siargao|el nido|bohol|coron
MV maldive|male
TZ zanzibar|sansibar|serengeti|kilimandjaro|kilimanjaro|dar es salaam|ngorongoro
PE machu picchu|cusco|cuzco|lima|nazca
KE nairobi|masai mara|maasai mara|mombasa|diani|amboseli
IN goa|delhi|new delhi|mumbai|bombay|taj mahal|agra|jaipur|kerala|rajasthan
KH angkor|siem reap|phnom penh
NP katmandou|kathmandu|everest|annapurna|pokhara
LK colombo|sigiriya|ella|ceylan
MU ile maurice|port louis
RE la reunion|piton de la fournaise
MG nosy be|antananarivo
CU la havane|havana|la habana|varadero
DO punta cana|saint domingue|santo domingo|samana
CR arenal|san jose|monteverde
CO carthagene|cartagena|bogota|medellin
EC galapagos|quito
CL santiago|atacama|torres del paine|patagonie|patagonia|ile de paques|easter island|rapa nui|isla de pascua
AR buenos aires|ushuaia|patagonie|patagonia|el calafate|perito moreno|mendoza|iguazu
BO uyuni|salar d uyuni|la paz
UY montevideo
NZ auckland|queenstown|milford sound|wellington|christchurch
PF tahiti|bora bora|moorea|papeete
NC noumea
JO petra|wadi rum|amman
IL tel aviv|jerusalem|eilat|mer morte|dead sea
SA riyad|riyadh|jeddah|djeddah|alula
QA doha
OM mascate|muscat|salalah
LB beyrouth|beirut
CN pekin|beijing|peking|shanghai|grande muraille|great wall|guilin
TW taipei
MY kuala lumpur|langkawi|borneo|penang
GE tbilissi|tbilisi|tiflis|kazbegi|svaneti|batumi
AM erevan|yerevan
AZ bakou|baku
RU moscou|moscow|moskau|saint petersbourg
UA kiev|kyiv
DE allemagne|deutschland|berlin|munich|munchen|hambourg|hamburg|baviere|bavaria|bayern|cologne|koln|neuschwanstein
AT vienne|vienna|wien|salzbourg|salzburg|hallstatt|tyrol|tirol|innsbruck
BE bruxelles|brussels|brussel|bruges|brugge|gand|gent
IE dublin|galway|connemara|cliffs of moher|falaises de moher
DK copenhague|copenhagen|kopenhagen
SE stockholm|goteborg|laponie|lapland|lappland
FI helsinki|laponie|lapland|lappland|rovaniemi
PL varsovie|warsaw|warschau|cracovie|krakow|krakau
HU budapest
RO bucarest|bucharest|transylvanie|transylvania
BG sofia
SI ljubljana|bled
SK bratislava|tatras
EE tallinn
LV riga
LT vilnius
MT gozo|comino|la valette|valletta
CY paphos|larnaca|ayia napa|limassol
AL tirana|ksamil|saranda
ME kotor|budva
RS belgrade|belgrad
BA sarajevo|mostar
MK skopje|ohrid
MC monte carlo
SN dakar
CV sal|boa vista|santo antao
NA sossusvlei|etosha|windhoek|skeleton coast
BW okavango
ZW chutes victoria|victoria falls
ZM chutes victoria|victoria falls|lusaka
TN tunis|djerba|hammamet|sousse
DZ alger|algiers
CI ivory coast|costa de marfil|elfenbeinkuste|costa d avorio|costa do marfim
SZ swaziland|swasiland|suazilandia
TL east timor|timor oriental
ET addis abeba|addis ababa|lalibela
RW kigali
SC mahe|praslin|la digue
BS nassau|exuma
JM montego bay|kingston
GT tikal|atitlan
BZ blue hole
HN roatan
MN oulan bator|ulaanbaatar|gobi
KZ almaty|astana
UZ samarcande|samarkand|boukhara|bukhara|tachkent|tashkent
KG bichkek|bishkek|issyk kul
LA luang prabang|vientiane|vang vieng
MM burma|birmanie|birmania|bagan|yangon
PK hunza|karachi|lahore
IR teheran|tehran|ispahan|isfahan
VA holy see|saint siege
US maui|oahu|kauai`.split("\n").forEach(l => l.slice(3).split("|").forEach(a => AL.push([a, l.slice(0, 2)])));
  // edit distance that also counts two swapped letters as one typo ("itlaie" -> "italie")
  const lev = (a, b) => { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    } return d[m][n]; };
  const NL = window.FLYLEGAL.names || {};
  const all = FL.countryIndex.map(c => ({ c, keys: [...new Set([c.name.fr, c.name.en, NL[c.iso2] && NL[c.iso2][FL.lk]].filter(Boolean).map(norm))] }));
  function findCountries(q) {
    const k = norm(q).replace(/^st /, "saint "); if (!k) return [];
    const best = {};
    const put = (c, score, via) => { if (!best[c.iso2] || score < best[c.iso2].score) best[c.iso2] = { c, score, via }; };
    all.forEach(({ c, keys }) => keys.forEach(n => {
      if (n === k) put(c, 0); else if (n.startsWith(k)) put(c, 1); else if (n.split(" ").some(w => w.startsWith(k))) put(c, 2);
      else if (k.length >= 4 && lev(k, n.slice(0, k.length)) <= (k.length >= 7 ? 2 : 1)) put(c, 4);
      else if (k.length >= 3 && n.includes(k)) put(c, 5);
    }));
    AL.forEach(([a, iso]) => { if (a.startsWith(k) && (k.length >= 2 || a === k)) { const c = idx[iso]; if (c) put(c, a === k ? 0.5 : 3, a); } });
    let out = Object.values(best);
    if (out.some(r => r.score <= 3)) out = out.filter(r => r.score < 4); // typo guesses only when nothing matches properly
    return out.sort((a, b) => a.score - b.score || (b.c.tier === "verified") - (a.c.tier === "verified") || FL.cname(a.c.iso2).localeCompare(FL.cname(b.c.iso2), FL.lang)).slice(0, 7);
  }
  const form = document.getElementById("home-search"), q = form.q, sugg = document.getElementById("ms-sugg"); let res = [], act = -1;
  // "Choose your destination" further down the page: back up to the search, ready to type
  document.querySelectorAll('a[href="#home-search"]').forEach(a => a.addEventListener("click", ev => { ev.preventDefault(); q.focus({ preventScroll: true }); form.scrollIntoView({ block: "center" }); }));
    const go = c => { q.value = FL.cname(c.iso2); shut(); location.href = `${FL.langRoot}countries/${c.slug}.html`; };
  const mark = () => { sugg.querySelectorAll("[role=option]").forEach((li, i) => li.setAttribute("aria-selected", String(i === act))); if (act >= 0) { q.setAttribute("aria-activedescendant", "opt" + act); const li = sugg.children[act]; li && li.scrollIntoView({ block: "nearest" }); } else q.removeAttribute("aria-activedescendant"); };
  const shut = () => { sugg.hidden = true; q.setAttribute("aria-expanded", "false"); q.removeAttribute("aria-activedescendant"); };
  const open_ = () => {
    res = findCountries(q.value); act = res.length ? 0 : -1; const typed = q.value.trim();
    if (!res.length && typed.length < 2) return shut();
    sugg.innerHTML = res.length ? res.map((r, i) => `<li role="option" id="opt${i}" data-i="${i}" aria-selected="${!i}"><i class="sw sw-${r.c.verdict}" aria-hidden="true"></i><span><strong translate="no">${esc(FL.cname(r.c.iso2))}</strong><small>${r.via && r.score ? `<span translate="no">${esc(typed.length > 1 && r.via !== typed.toLowerCase() ? r.via[0].toUpperCase() + r.via.slice(1) : typed)}</span> · ` : ""}<span>${esc(status(r.c))}</span></small></span></li>`).join("")
      : `<li class="none">${T("No country found. Check the spelling, or use the list at the bottom of the page.", "Aucun pays trouvé. Vérifie l'orthographe, ou cherche dans la liste en bas de page.")}</li>`;
    sugg.hidden = false; q.setAttribute("aria-expanded", "true"); mark();
  };
  q.addEventListener("input", open_); q.addEventListener("focus", () => { if (q.value) open_(); });
  q.addEventListener("keydown", e => {
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && res.length) { e.preventDefault(); if (sugg.hidden) return open_(); act = (act + (e.key === "ArrowDown" ? 1 : -1) + res.length) % res.length; mark(); }
    else if (e.key === "Escape") { e.preventDefault(); shut(); }
  });
  q.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== q) shut(); }, 150));
  sugg.addEventListener("pointerdown", e => e.preventDefault());
  sugg.addEventListener("click", e => { const li = e.target.closest("li[data-i]"); if (li) go(res[+li.dataset.i].c); });
  form.addEventListener("submit", e => { e.preventDefault(); if (!q.value.trim()) { sugg.innerHTML = `<li class="none">${T("Type a country, a city or an island first.", "Tape d'abord un pays, une ville ou une île.")}</li>`; sugg.hidden = false; return q.focus(); } if (sugg.hidden || !res.length) open_(); if (res.length) return go(res[Math.max(act, 0)].c); q.focus(); q.select(); });
})();
