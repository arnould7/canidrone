/* Checklist engine + checker widget.
   Inputs: country × drone (weight, EU class, camera) × residence → list of steps. */
window.FL = window.FL || {};
(function () {
  const D = window.FLYLEGAL; if (!D) return;
  const { t, L, esc } = FL;
  const fr = FL.lang === "fr";
  const T = (en, frs) => (fr ? frs : en);
  const link = o => o ? `<a href="${esc(o.url)}" target="_blank" rel="noopener">${esc(o.name || o.title)}</a>` : "";
  const byIso = {}; D.index.forEach(c => byIso[c.iso2] = c);
  const full = {}; D.countries.forEach(c => full[c.iso2] = c);

  FL.countryFor = iso => full[iso] || { ...byIso[iso], regime: byIso[iso] && byIso[iso].tier === "eu" ? "eu" : "basic", generic: true };
  FL.countryIndex = D.index;
  FL.drones = D.drones;

  function insurance(c, w, cam) {
    if (!c.insurance) return null;
    const r = c.insurance.rule; let s = "recommended";
    if (r === "all") s = "required";
    else if (r === "min_weight") s = w >= c.insurance.min_weight ? "required" : "recommended";
    else if (r === "a2_only") s = "depends";
    else if (r === "aerial_work") s = cam ? "required" : "recommended";
    else if (r === "check") s = "check";
    return { s, text: L(c.insurance.text) };
  }

  const EUA = D.euAuthorities;
  // Certificates saved in the account -> what the user already has (expired ones don't count)
  const CERT_KEY = { "EU operator number": "eu_op", "EU A1/A3": "eu_a13", "UK Flyer ID": "uk_flyer", "UK Operator ID": "uk_op",
    "FAA TRUST": "us_trust", "FAA registration": "us_faa", "Canada pilot certificate": "ca_cert", "Canada drone registration": "ca_reg", "Drone liability insurance": "ins" };
  FL.ownCerts = certs => {
    const today = new Date().toISOString().slice(0, 10), own = {};
    (certs || []).forEach(x => { const k = CERT_KEY[x.type]; if (k && (!x.expires || x.expires >= today)) own[k] = { expires: x.expires || "" }; });
    return own;
  };
  // Countries where the user's saved certificates already cover everything (only countries whose rules are fully online)
  FL.userReady = (certs, drones) => {
    const own = FL.ownCerts(certs), heavy = !drones.length || drones.some(x => +x.weight_g >= 250), ready = new Set();
    if (own.eu_op && (own.eu_a13 || !heavy)) D.eu.forEach(i => ready.add(i));
    if (own.uk_flyer && own.uk_op) ready.add("GB");
    if (own.us_trust && (own.us_faa || !heavy)) ready.add("US");
    if (own.ca_cert && own.ca_reg) ready.add("CA");
    // keep only countries whose remaining steps are covered: fully-online ones, or ones whose only extra step is insurance
    [...ready].forEach(i => { const c = full[i]; if (!c || !(c.verdict === "easy" || (c.verdict === "paperwork" && c.extra === "insurance" && own.ins))) ready.delete(i); });
    return ready;
  };
  FL.check = function (c, d, resIso, own) {
    const w = +d.w, cls = d.cls || null, cam = !!d.cam;
    // kind: where the item goes in the step-by-step guide (paper = paperwork before leaving)
    const out = []; let kind = "paper"; const add = (state, title, body, step, key) => {
      if (key && own && own[key]) {
        const exp = own[key].expires ? T(` (valid until ${own[key].expires})`, ` (valable jusqu'au ${own[key].expires})`) : "";
        return out.push({ state: "ok", kind, done: true, title: T("Already done: ", "Déjà fait : ") + title, body: T(`You saved it in your account${exp}. It is valid here.`, `Tu l'as enregistré dans ton compte${exp}. Il est valable ici.`) });
      }
      out.push({ state, kind, title, body, step });
    };
    const R = c.regime;
    const resEU = D.eu.includes(resIso);
    const home = full[resIso];
    const st = (cc, k) => cc && cc.steps && cc.steps[k] ? { ...cc.steps[k], key: k, iso: cc.iso2 } : null;
    const homeName = home ? L(home.name) : ((byIso[resIso] && L(byIso[resIso].name)) || "");
    const cu = D.customs && D.customs[c.iso2];
    if (cu && R !== "ma") {
      const ttl = { ban: T("Customs: don't bring your drone", "Douane : n'emporte pas ton drone"), permit: T("Customs: get an authorisation before you arrive", "Douane : autorisation à obtenir avant d'arriver"), check: T("Local restrictions to know", "Restrictions locales à connaître") }[cu.lvl];
      kind = "customs_" + cu.lvl; add(cu.lvl === "ban" ? "stop" : "warn", ttl, esc(fr ? cu.fr : cu.en), { url: cu.src[0].url, name: cu.src[0].name }); kind = "paper";
    }
    if (R === "ma") {
      add("stop", T("Do not bring your drone without an authorisation", "N'emporte pas ton drone sans autorisation"), L(c.extras[0].text));
    } else if (R === "ae") {
      add("stop", T("Tourists cannot fly recreationally for now", "Les touristes ne peuvent pas voler en loisir pour l'instant"), L(c.extras[0].text));
    } else if (R === "uk") {
      if (w < 100) add("ok", T("No UK test or drone number needed", "Pas de test ni de numéro britannique"), T("Under 100 g, no UK registration, but the basic rules still apply.", "Sous 100 g, pas d'enregistrement britannique, mais les règles de base s'appliquent."));
      else add("todo", T("Pass the free UK online drone test ('Flyer ID')", "Passer le test drone britannique gratuit en ligne (« Flyer ID »)"), T("A short online quiz from the UK aviation authority (CAA). Required for any drone of 100 g or more, even for visitors.", "Un court QCM en ligne de l'aviation civile britannique (CAA). Obligatoire pour tout drone de 100 g ou plus, même pour les visiteurs."), st(c, "flyer"), "uk_flyer");
      if (w >= 250 || (w >= 100 && cam)) add("todo", T("Get a UK drone number ('Operator ID') and stick it on your drone", "Obtenir un numéro de drone britannique (« Operator ID ») et le coller sur le drone"), T("Required from 250 g, or from 100 g with a camera. Your European number does not count in the UK.", "Obligatoire dès 250 g, ou dès 100 g avec caméra. Ton numéro européen ne compte pas au Royaume-Uni."), st(c, "operator"), "uk_op");
    } else if (R === "us") {
      add("todo", T("Pass the free US online safety test ('TRUST')", "Passer le test de sécurité américain gratuit en ligne (« TRUST »)"), T("Required for everyone flying for fun, visitors included. Keep the certificate on your phone.", "Obligatoire pour tout vol de loisir, visiteurs compris. Garde le certificat sur ton téléphone."), st(c, "trust"), "us_trust");
      if (w >= 250) add("todo", T("Register your drone with the FAA", "Enregistrer ton drone auprès de la FAA"), T("Required from 250 g. Write the number on the outside of the drone; the drone must broadcast an electronic ID.", "Obligatoire dès 250 g. Écris le numéro à l'extérieur du drone ; le drone doit diffuser une identité électronique."), st(c, "register"), "us_faa");
      else add("ok", T("No registration needed", "Pas d'enregistrement"), T("Under 250 g for flying for fun.", "Sous 250 g pour un vol de loisir."));
    } else if (R === "ca") {
      if (w >= 250) {
        add("todo", T("Pass the Canadian online drone exam", "Passer l'examen drone canadien en ligne"), T("Required for foreign pilots too, even if you are licensed at home. Passing it gives you the 'Basic' pilot certificate.", "Obligatoire aussi pour les pilotes étrangers, même brevetés chez eux. La réussite donne le certificat de pilote « de base »."), st(c, "exam"), "ca_cert");
        if (resIso === "CA") add("todo", T("Register your drone in Canada", "Enregistrer ton drone au Canada"), T("Required from 250 g (filters and accessories count in the weight). Write the number on the drone.", "Obligatoire dès 250 g (filtres et accessoires comptent dans le poids). Écris le numéro sur le drone."), st(c, "register"), "ca_reg");
        else add("todo", T("Ask Transport Canada for the foreign pilot permission (Foreign SFOC-RPAS)", "Demander à Transports Canada l'autorisation pour pilote étranger (COAS-SATP étranger)"), T("Foreign pilots cannot register a drone in Canada: they need this permission instead. For flights that are not commercial, the process is simplified: one form sent by email, C$20.34, about 30 working days.", "Un pilote étranger ne peut pas enregistrer de drone au Canada : il lui faut cette autorisation à la place. Pour les vols non commerciaux, la procédure est simplifiée : un formulaire envoyé par e-mail, 20,34 $ CA, environ 30 jours ouvrables."), st(c, "sfoc"));
      } else add("ok", T("No exam or registration", "Ni examen ni enregistrement"), T("Under 250 g, but the safety rules apply.", "Sous 250 g, mais les règles de sécurité s'appliquent."));
    } else if (R === "jp") {
      if (w >= 100) add("todo", T("Register your drone in Japan (DIPS 2.0)", "Enregistrer ton drone au Japon (DIPS 2.0)"), T("Required from 100 g, visitors included. Show the registration ID on the drone and turn on its electronic ID (Remote ID).", "Obligatoire dès 100 g, visiteurs compris. Affiche l'identifiant sur le drone et active son identité électronique (Remote ID)."), st(c, "register"));
      else add("ok", T("Under 100 g: no registration", "Moins de 100 g : pas d'enregistrement"), T("Considered a model aircraft.", "Considéré comme un aéromodèle."));
    } else if (R === "th") {
      add("todo", T("Register your drone with the NBTC", "Enregistrer ton drone auprès de la NBTC"), T("Every drone, whatever the weight (it's about the radio frequencies).", "Tout drone, quel que soit son poids (c'est pour les fréquences radio)."), st(c, "nbtc"));
      if (cam || w >= 250) add("todo", T("Register yourself and the drone with the CAAT", "T'enregistrer, toi et le drone, auprès de la CAAT"), T("Thai civil aviation. Then ask for approval on the same site before each flight.", "L'aviation civile thaïlandaise. Ensuite, demande l'autorisation sur le même site avant chaque vol."), st(c, "caat"));
    } else if (R === "au") {
      add("ok", T("No registration or licence for fun", "Ni enregistrement ni licence en loisir"), T("Flying for paid work is different.", "Le travail rémunéré est différent."));
    } else if (R === "gen") {
      (c.todo || []).forEach(x => {
        if (x.min_weight && w < x.min_weight) return;
        if (x.max_weight && w > x.max_weight) return;
        if (x.camera === true && !cam) return;
        add(x.state || "todo", L(x.title), esc(L(x.body)), x.step ? st(c, x.step) : null);
      });
    } else if (R === "eu") {
      const needsReg = w >= 250 || cam;
      const regWhat = T("An online sign-up as a 'drone operator'. You get a number that you write on a sticker on your drone, valid in all of Europe.", "Une inscription en ligne comme « exploitant de drone ». Tu reçois un numéro à coller sur ton drone, valable dans toute l'Europe.");
      // where to do the paperwork: country of residence if in Europe, otherwise the destination
      const where = resEU ? home : c;
      const whereTxt = resEU
        ? T(`Do it in the country where you live (${homeName}), not in the country you visit. Already done? Nothing more to do.`, `À faire dans ton pays de résidence (${homeName}), pas dans le pays visité. Déjà fait ? Rien de plus à faire.`)
        : T(`You live outside Europe: do it in the first European country where you fly (here, ${L(c.name)}).`, `Tu vis hors d'Europe : fais-le dans le premier pays européen où tu voles (ici, ${L(c.name)}).`);
      const fallback = k => st(where, k) || { url: EUA.url, name: EUA.name };
      if (!needsReg) add("ok", T("No sign-up needed", "Pas d'inscription à faire"), T("Your drone is under 250 g and has no camera.", "Ton drone pèse moins de 250 g et n'a pas de caméra."));
      else add("todo", T("Sign up as a drone operator", "T'inscrire comme exploitant de drone"), regWhat + " " + whereTxt, fallback("register"), "eu_op");
      if (w < 250) add("ok", T("No exam needed", "Pas d'examen à passer"), T("Drones under 250 g need no training. Still read the basic rules below.", "Les drones de moins de 250 g ne demandent aucune formation. Lis quand même les règles de base ci-dessous."));
      else {
        add("todo", T("Pass the basic online drone test (called 'A1/A3')", "Passer le petit examen drone en ligne (appelé « A1/A3 »)"), T("A short online course with a multiple-choice quiz. The certificate is valid in all of Europe: keep it on your phone. ", "Une courte formation en ligne avec un QCM. Le certificat est valable dans toute l'Europe : garde-le sur ton téléphone. ") + (resEU ? T(`Take it in ${homeName}.`, `À passer dans ton pays (${homeName}).`) : ""), fallback("a1a3"), "eu_a13");
        if (cls === "C2") add("info", T("Want to fly close to people? There's an extra exam", "Voler près des gens ? Il faut un examen en plus"), T("With this drone, flying near people (closer than about 30 m) needs a second, harder certificate (called 'A2', usually a supervised exam and a fee). Without it, stay far from people: at least 150 m from homes, shops and parks.", "Avec ce drone, voler près des gens (à moins de 30 m environ) demande un second certificat plus poussé (appelé « A2 », en général un examen surveillé et payant). Sans lui, reste loin des gens : au moins 150 m des maisons, commerces et parcs."));
        if (!cls) add("warn", T("Stay far from people with this drone", "Reste loin des gens avec ce drone"), T("This model is older (sold before the 2024 European labels) or not labelled. It may only fly far from people: at least 150 m from homes, shops, parks and busy beaches.", "Ce modèle est ancien (vendu avant les étiquettes européennes de 2024) ou sans étiquette. Il ne peut voler que loin des gens : au moins 150 m des maisons, commerces, parcs et plages fréquentées."));
      }
      if (cls === "C1" || cls === "C2" || cls === "C3") kind = "prep", add("info", T("Enter your number in the drone's app", "Entre ton numéro dans l'appli du drone"), T("Your drone broadcasts an electronic ID in flight (called 'Remote ID'). Type your operator number into the drone's app settings once. Free, 2 minutes.", "Ton drone diffuse une identité électronique en vol (appelée « Remote ID »). Tape une fois ton numéro d'exploitant dans les réglages de l'appli. Gratuit, 2 minutes."));
      kind = "paper"; if (c.generic) add("warn", T("Country details not checked yet", "Détails du pays pas encore vérifiés"), T("The European rules apply. Check insurance and no-fly zones with the country's aviation authority.", "Les règles européennes s'appliquent. Vérifie l'assurance et les zones interdites auprès de l'aviation civile du pays."), { url: EUA.url, name: EUA.name });
      kind = "basic"; add("info", T("The basic rules in flight", "Les règles de base en vol"), T("Max 120 m high, always keep the drone in sight, never fly over crowds, stay away from airports.", "120 m de hauteur maximum, garde toujours le drone en vue, jamais au-dessus d'une foule, loin des aéroports."));
    } else {
      add("warn", T("We have not verified this country yet", "Nous n'avons pas encore vérifié ce pays"), T("Before travelling, check with the national civil aviation authority and the embassy: registration, permits, insurance and whether drones may be imported at all. Meanwhile, DJI's map shows known no-fly zones (unofficial).", "Avant de partir, renseigne-toi auprès de l'aviation civile du pays et de l'ambassade : enregistrement, permis, assurance, et si l'importation de drones est même autorisée. En attendant, la carte DJI montre les zones interdites connues (non officielle)."),
        { url: "https://fly-safe.dji.com/nfz/nfz-query", name: T("DJI FlySafe map (unofficial)", "Carte DJI FlySafe (non officielle)"), cost: T("Free", "Gratuit"), unofficial: true });
    }
    const ins = insurance(c, w, cam); kind = "ins";
    if (ins) add({ required: "todo", recommended: "info", depends: "warn", check: "warn" }[ins.s], t("ins_" + ins.s), esc(ins.text), null, ins.s === "required" ? "ins" : null);
    kind = "local"; (c.extras || []).forEach((x, i) => {
      if ((R === "ma" || R === "ae") && i === 0) return;
      const k = x.if || {};
      if (k.min_weight && w < k.min_weight) return;
      if (k.camera === true && !cam) return;
      kind = x.early ? "early" : "local"; // early: a rule to act on before leaving (permission to ask for in advance)
      add("warn", t("localRule"), esc(L(x.text)));
      if (x.lead) out[out.length - 1].lead = x.lead; // days it takes
    });
    const heavyBat = w >= 1500; kind = "battery";
    add("info", T("On the plane: all batteries in the cabin", "Dans l'avion : toutes les batteries en cabine"),
      heavyBat ? T("All batteries in the cabin, never in the hold, with the terminals of each spare covered (original box, pouch or tape). Professional batteries are often over 100 Wh (it's printed on them). 100 to 160 Wh: airline approval needed, max 2 spares. Over 160 Wh: not allowed in passenger baggage.", "Toutes les batteries en cabine, jamais en soute, avec les contacts de chaque batterie de rechange protégés (boîte d'origine, pochette ou scotch). Les batteries pros dépassent souvent 100 Wh (c'est écrit dessus). De 100 à 160 Wh : accord de la compagnie obligatoire, 2 de rechange maximum. Plus de 160 Wh : interdit en bagage passager.")
        : T("All batteries in the cabin, never in the hold. Easiest: take the battery out of the drone. Cover the terminals of each spare battery (original box, pouch or tape): rarely checked, but required. Under 100 Wh (most leisure drones, check the label): no airline approval, up to 20 spares. Some airlines have their own rules.", "Toutes les batteries en cabine, jamais en soute. Le plus simple : retire la batterie du drone. Protège les contacts de chaque batterie de rechange (boîte d'origine, pochette ou scotch) : rarement contrôlé, mais obligatoire. Moins de 100 Wh (la plupart des drones de loisir, regarde l'étiquette) : pas d'accord de la compagnie, jusqu'à 20 batteries de rechange. Certaines compagnies ont leurs propres règles."),
      D.batterySrc ? { url: D.batterySrc.url, name: D.batterySrc.name } : null);
    kind = "map"; if (c.map) add("info", t("checkMap"), T("Airports, military sites, national parks and many city centres are off-limits. Check the official map on the day of the flight.", "Aéroports, sites militaires, parcs nationaux et beaucoup de centres-villes sont interdits. Regarde la carte officielle le jour du vol."), { url: c.map.url, name: c.map.name, cost: { en: "Free", fr: "Gratuit" }, time: { en: "2 min", fr: "2 min" } });
    return out;
  };

  const SIZES = [
    [90, T("Very light – under 100 g (palm-size, toy-like)", "Très léger – moins de 100 g (tient dans la main, type jouet)")],
    [200, T("Light – under 250 g (it often says 249 g on the box)", "Léger – moins de 250 g (souvent « 249 g » sur la boîte)")],
    [500, T("Medium – 250 to 900 g (size of a water bottle folded)", "Moyen – de 250 à 900 g (taille d'une bouteille d'eau plié)")],
    [1000, T("Heavy – 900 g to 4 kg", "Lourd – de 900 g à 4 kg")],
    [5000, T("Very heavy – over 4 kg", "Très lourd – plus de 4 kg")]];
  const label = m => `${m.brand} ${m.model}`;
  function stepHtml(sp) {
    if (!sp) return "";
    const b = [];
    if (sp.cost) b.push(`<b class="tag ${/free|gratuit/i.test(L(sp.cost)) ? "tag-free" : ""}">💶 ${esc(L(sp.cost))}</b>`);
    if (sp.time) b.push(`<b class="tag">⏱ ${esc(L(sp.time))}</b>`);
    if (sp.valid) b.push(`<b class="tag">📅 ${esc(L(sp.valid))}</b>`);
    if (sp.ease) b.push(`<b class="tag tag-free">👍 ${esc(L(sp.ease))}</b>`);
    const srcNote = sp.src === "guide" ? `<p class="step-src">${T("Price taken from a specialised guide: confirm it on the official site.", "Prix relevé sur un guide spécialisé : à confirmer sur le site officiel.")}</p>` : "";
    return `<div class="step">${b.length ? `<div class="tags">${b.join("")}</div>` : ""}${sp.note ? `<p class="step-note">${esc(L(sp.note))}</p>` : ""}${srcNote}<a class="btn sm go" href="${esc(sp.url)}" target="_blank" rel="noopener">${sp.unofficial ? T("Open", "Ouvrir") : T("Go to the official site", "Aller sur le site officiel")} – ${esc(sp.name)} ↗</a></div>`;
  }

  async function render(root) {
    const fixed = root.dataset.country;
    const st = FL.store; await st.ready;
    const user = st.user(); const mine = user ? await st.listDrones() : [];
    let prof = null, own = {}; if (user) { try { prof = await st.getProfile(); own = FL.ownCerts(await st.listCerts()); } catch (e) {} }
    const resDefault = (prof && prof.residence) || (document.documentElement.lang === "pt-BR" ? "BR" : { fr: "FR", es: "ES", de: "DE", it: "IT", pt: "PT" }[FL.lang] || "GB");
    const opts = D.index.slice().sort((a, b) => L(a.name).localeCompare(L(b.name), FL.lang)).map(c => `<option value="${c.iso2}">${esc(L(c.name))}</option>`).join("");
    const brands = [...new Set(D.drones.map(d => d.brand))];
    const models = brands.map(b => `<optgroup label="${esc(b)}">${D.drones.filter(d => d.brand === b).map(d => `<option value="m:${d.id}">${esc(label(d))}</option>`).join("")}</optgroup>`).join("");
    root.innerHTML = `
      <form class="checker-form" onsubmit="return false">
        ${fixed ? "" : `<label>${T("1. Where are you going?", "1. Où vas-tu ?")}<select name="country">${opts}</select></label>`}
        <label>${fixed ? "1" : "2"}. ${T("Which drone do you have?", "Quel drone as-tu ?")}
          <select name="drone">
            ${mine.length ? `<optgroup label="${T("My drones", "Mes drones")}">${mine.map(d => `<option value="u:${d.id}">${esc(d.name)}</option>`).join("")}</optgroup>` : ""}
            ${models}
            <option value="x">${T("I can't find my drone / I don't know", "Je ne trouve pas mon drone / je ne sais pas")}</option>
          </select></label>
        <label class="m">${T("How heavy is it?", "Il pèse combien ?")}<select name="w">${SIZES.map(o => `<option value="${o[0]}">${o[1]}</option>`).join("")}</select></label>
        <label class="m">${T("Does it film or take photos?", "Il filme ou prend des photos ?")}<select name="cam"><option value="1">${t("yes")}</option><option value="0">${t("no")}</option></select></label>
        <label>${fixed ? "2" : "3"}. ${T("Which country do you live in?", "Dans quel pays habites-tu ?")}<select name="res">${opts}</select></label>
      </form>
      <p class="drone-info" hidden></p>
      ${user ? "" : `<p class="hint">${T("Tip: create a free account and save your drone, you won't have to answer again.", "Astuce : crée un compte gratuit et enregistre ton drone, tu n'auras plus à répondre.")} <a href="${FL.langRoot}account.html">${t("account")} →</a></p>`}
      <div class="checker-out" aria-live="polite"></div>`;
    const f = root.querySelector("form"), out = root.querySelector(".checker-out"), info = root.querySelector(".drone-info");
    f.res.value = resDefault;
    f.drone.value = mine.length ? "u:" + mine[0].id : "m:dji-mini-4-pro";
    if (!fixed) f.country.value = root.dataset.default || "ES";
    const qs = new URLSearchParams(location.search);
    if (!fixed && qs.get("c") && byIso[qs.get("c")]) f.country.value = qs.get("c");
    if (qs.get("d") && mine.some(d => d.id === qs.get("d"))) f.drone.value = "u:" + qs.get("d");
    // the last drone and country of residence chosen on this device are kept from one country page to the next
    try {
      const v = localStorage.getItem("cid_map_drone"), r = localStorage.getItem("cid_res");
      if (v && [...f.drone.options].some(o => o.value === v)) f.drone.value = v;
      if (r && byIso[r] && !(prof && prof.residence)) f.res.value = r;
    } catch (e) {}
    const pre = qs.get("m");
    if (pre && D.drones.some(d => d.id === pre)) f.drone.value = "m:" + pre;
    function current() {
      const v = f.drone.value;
      if (v.startsWith("u:")) { const d = mine.find(x => x.id === v.slice(2)); return { name: d.name, w: d.weight_g, cls: d.cls, cam: d.camera !== false }; }
      if (v.startsWith("m:")) { const d = D.drones.find(x => x.id === v.slice(2)); return { name: label(d), w: d.w, cls: d.cls, cam: true, approx: d.approx, note: d.note }; }
      return { name: "", w: +f.w.value, cls: null, cam: f.cam.value === "1" };
    }
    function update() {
      const iso = fixed || f.country.value; const c = FL.countryFor(iso);
      const manual = f.drone.value === "x";
      root.querySelectorAll(".m").forEach(el => el.style.display = manual ? "" : "none");
      const d = current();
      info.hidden = manual;
      if (!manual) info.innerHTML = `${esc(d.name)} · ${d.approx ? "≈ " : ""}${String(d.w).replace(".", FL.lang === "fr" ? "," : ".")} g${d.note ? ` · <span class="muted">${esc(FL.lang === "fr" ? "Poids proche de 250 g : les filtres et accessoires peuvent le faire dépasser." : d.note)}</span>` : ""}`;
      const items = FL.check(c, d, f.res.value, own);
      const tell = () => document.dispatchEvent(new CustomEvent("fl:check", { detail: { iso, c, d, res: f.res.value, own, items, user: !!user } }));
      if (fixed && document.querySelector("[data-guide]")) return tell(); // country pages: the step-by-step list just below shows every item (guide.js)
      const href = c.slug ? `${FL.langRoot}countries/${c.slug}.html` : "";
      out.innerHTML = `<h3>${t("checklistFor")} ${esc(L(c.name))}${d.name ? ` · ${esc(d.name)}` : ""}</h3><ul class="checklist">` +
        items.map(i => `<li class="st-${i.state}"><strong>${esc(i.title)}</strong><span>${i.body}</span>${stepHtml(i.step)}</li>`).join("") + `</ul>` +
        `<p class="legend-mini"><span class="st-todo">${T("to do", "à faire")}</span> <span class="st-warn">${T("be careful", "attention")}</span> <span class="st-ok">${T("nothing to do", "rien à faire")}</span> <span class="st-info">${T("good to know", "bon à savoir")}</span></p>` +
        (!fixed && href ? `<p class="more"><a class="btn" href="${href}">${t("fullDetails")} – ${esc(L(c.name))} →</a></p>` : "") +
        `<p class="row-actions"><button class="btn ghost sm print" type="button" data-print>🖨 ${T("Print / save as PDF", "Imprimer / enregistrer en PDF")}</button></p>`;
      out.insertAdjacentHTML("afterbegin", `<p class="print-head"><strong>CanIDrone</strong> · ${esc(L(c.name))}${d.name ? " · " + esc(d.name) : ""} · ${new Date().toLocaleDateString(FL.lang)}</p>`);
      out.querySelector("[data-print]").onclick = () => window.print();
      tell();
    }
    f.addEventListener("change", () => { try { localStorage.setItem("cid_map_drone", f.drone.value); localStorage.setItem("cid_res", f.res.value); } catch (e) {} update(); }); update();
  }
  // ----- Premium: customs & police sheet in the local language, and the complete trip file -----
  let sheetData = null;
  const loadSheet = async () => sheetData || (sheetData = await (await fetch(FL.root + "assets/customs_sheet.json")).json());
  const langName = code => { try { return new Intl.DisplayNames([document.documentElement.lang || FL.lang], { type: "language" }).of(code); } catch (e) { return code; } };
  FL.modal = function (html) {
    const m = document.createElement("div"); m.className = "fl-modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true");
    m.innerHTML = `<div class="fl-modal-box"><button class="fl-modal-x" type="button" aria-label="${T("Close", "Fermer")}">×</button><div class="fl-modal-body">${html}</div></div>`;
    const close = () => { m.remove(); document.body.classList.remove("modal-open"); document.removeEventListener("keydown", esc_); };
    const esc_ = e => { if (e.key === "Escape") close(); };
    m.addEventListener("click", e => { if (e.target === m || e.target.closest(".fl-modal-x")) close(); });
    document.addEventListener("keydown", esc_); document.body.appendChild(m); document.body.classList.add("modal-open"); m.querySelector(".fl-modal-x").focus();
    return m;
  };
  async function myPapers() {
    const st = FL.store; await st.ready; const u = st.user(); if (!u) return { docs: [], name: "" };
    let certs = [], prof = null; try { [certs, prof] = await Promise.all([st.listCerts(), st.getProfile().catch(() => null)]); } catch (e) {}
    const today = new Date().toISOString().slice(0, 10);
    return { docs: certs.filter(c => !c.expires || c.expires >= today).map(c => `${c.type}${c.number ? ": " + c.number : ""}${c.expires ? " (exp. " + c.expires + ")" : ""}`), name: (prof && prof.display_name) || u.name || "" };
  }
  function sheetBlock(lang, d, papers, name) {
    const s = sheetData.strings[lang] || sheetData.strings.en, rtl = sheetData.rtl.includes(lang);
    return `<section class="cs-block" lang="${lang}" dir="${rtl ? "rtl" : "ltr"}" translate="no"><h2>${esc(s.title)}</h2><p>${esc(s.hello)}</p>
      <table class="cs-table"><tr><th>${esc(s.drone)}</th><td dir="ltr">${esc(d.name || "—")}</td></tr><tr><th>${esc(s.weight)}</th><td dir="ltr">${esc(String(d.w))} g</td></tr></table>
      <p>${esc(s.rules)}</p>${papers.length ? `<h3>${esc(s.docs)}</h3><ul dir="ltr">${papers.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <p>${esc(s.ask)}</p><p><strong>${esc(s.thanks)}</strong></p><p class="cs-name">${esc(s.name)} : <span dir="ltr">${esc(name || "")}</span></p></section>`;
  }
  const sheetFor = (iso, d, papers, name, lang) => {
    const l = lang || sheetData.country[iso] || "en";
    return `<div class="cs-sheet">${sheetBlock(l, d, papers, name)}${l !== "en" ? sheetBlock("en", d, papers, name) : ""}<p class="cs-foot" translate="no">CanIDrone · ${esc(L(byIso[iso].name))} · ${new Date().toLocaleDateString(FL.lang)}</p></div>`;
  };
  async function needPremium(title, text, tool) {
    if (FL.premium.free(tool)) return true;
    const pro = await FL.premium.get(); if (pro.active) return true;
    FL.modal(FL.premium.lock(title, text)); return false;
  }
  FL.openSheet = async function (iso, d) {
    if (!(await needPremium(t("csBtn"), t("csLockTxt"), "sheet"))) return;
    await loadSheet(); const p = await myPapers();
    const def = sheetData.country[iso] || "en", langs = Object.keys(sheetData.strings).sort((a, b) => langName(a).localeCompare(langName(b), FL.lang));
    const m = FL.modal(`<div class="cs-tools no-print"><h2><span aria-hidden="true">🛂</span> <span>${t("csFor")}</span> ${esc(L(byIso[iso].name))}</h2>
      <div class="checker-form"><label>${t("csLang")}<select name="lang" translate="no">${langs.map(l => `<option value="${l}"${l === def ? " selected" : ""}>${esc(langName(l))}</option>`).join("")}</select></label>
      <label>${t("csYourName")}<input name="name" maxlength="60" value="${esc(p.name)}" autocomplete="name"></label></div>
      <p class="muted">${t("csTip")}</p><button class="btn" type="button" data-cs-print>🖨 ${t("csPrint")}</button></div><div class="cs-out print-area"></div>`);
    const out = m.querySelector(".cs-out"), sel = m.querySelector("[name=lang]"), nm = m.querySelector("[name=name]");
    const draw = () => { out.innerHTML = sheetFor(iso, d, p.docs, nm.value, sel.value); };
    sel.onchange = draw; nm.oninput = draw; draw();
    m.querySelector("[data-cs-print]").onclick = () => window.print();
  };
  FL.openDossier = async function (list, d, resIso, own) {
    if (!(await needPremium(t("dsBtn"), t("dsLockTxt")))) return;
    await loadSheet(); const p = await myPapers();
    const icon = { stop: "⛔", todo: "❗", warn: "⚠️", info: "ℹ️", ok: "✅" };
    const plain = h => { const x = document.createElement("div"); x.innerHTML = h; return x.textContent; };
    const countries = list.map(iso => {
      const items = FL.check(FL.countryFor(iso), d, resIso, own);
      return `<section class="ds-country"><h2>${esc(L(byIso[iso].name))}</h2><ul class="ds-list">${items.map(i => `<li><span aria-hidden="true">${icon[i.state] || "•"}</span><div><strong>${esc(i.title)}</strong><p>${esc(plain(i.body))}</p>${i.step && i.step.url ? `<p class="ds-link">${esc(i.step.url)}</p>` : ""}</div></li>`).join("")}</ul>
        ${sheetFor(iso, d, p.docs, p.name)}</section>`;
    }).join("");
    const m = FL.modal(`<div class="cs-tools no-print"><h2><span aria-hidden="true">📄</span> <span>${t("dsBtn")}</span></h2><button class="btn" type="button" data-cs-print>🖨 ${t("csPrint")}</button></div>
      <div class="print-area ds"><section class="ds-cover"><p class="logo">CanI<span>Drone</span></p><h1>${t("dsCover")}</h1>
      <p><strong><span>${t("dsCountries")}</span> :</strong> ${esc(list.map(i => L(byIso[i].name)).join(", "))}</p><p><strong><span>${t("dsDrone")}</span> :</strong> ${esc(d.name)} · ${esc(String(d.w))} g</p>
      <p class="muted"><span>${t("dsMade")}</span> ${new Date().toLocaleDateString(FL.lang)}</p></section>${countries}</div>`);
    m.querySelector("[data-cs-print]").onclick = () => window.print();
  };

  FL.openBatteries = async function () {
    if (!(await needPremium(t("btBtn"), t("btLockTxt"), "batteries"))) return;
    const m = FL.modal(`<h2><span aria-hidden="true">🔋</span> <span>${t("btBtn")}</span></h2>
      <form class="checker-form bt-form" onsubmit="return false">
        <label>${t("btWh")}<input name="wh" type="number" min="1" max="1000" step="0.1" inputmode="decimal"></label>
        <div class="bt-calc"><label>${t("btMah")}<input name="mah" type="number" min="1" max="100000" inputmode="numeric"></label><label>${t("btV")}<input name="v" type="number" min="1" max="60" step="0.01" inputmode="decimal"></label></div>
        <p class="hint">${t("btHelp")}</p>
        <label>${t("btCount")}<input name="n" type="number" min="1" max="50" value="3" inputmode="numeric"></label>
        <label>${t("alAirline")}<select name="al"><option value="">${t("alPick")}</option></select></label>
      </form><div class="bt-out" aria-live="polite"></div><div class="al-out" aria-live="polite"></div>
      ${D.batterySrc ? `<p class="note"><span>${t("btSrc")}</span> <a href="${esc(D.batterySrc.url)}" target="_blank" rel="noopener">${esc(D.batterySrc.name)} ↗</a></p>` : ""}`);
    const f = m.querySelector("form"), out = m.querySelector(".bt-out"), alOut = m.querySelector(".al-out");
    let AL = null;
    try { AL = await (await fetch(FL.root + "assets/airlines.json")).json(); f.al.insertAdjacentHTML("beforeend", AL.airlines.map((a, i) => `<option value="${i}">${esc(a.name)}</option>`).join("")); } catch (e) {}
    let savedAl = ""; try { savedAl = localStorage.getItem("cid_airline") || ""; } catch (e) {}
    if (AL && savedAl) { const i = AL.airlines.findIndex(a => a.name === savedAl); if (i >= 0) f.al.value = String(i); }
    const yn = { y: ["ok", "alYes"], n: ["stop", "alNo"], nb: ["warn", "alNoBat"], "?": ["info", "alUnk"] };
    const drawAl = () => {
      const a = AL && AL.airlines[+f.al.value]; if (!a || f.al.value === "") { alOut.innerHTML = ""; return; }
      try { localStorage.setItem("cid_airline", a.name); } catch (e) {}
      const n = Math.max(1, +f.n.value || 1), cab = yn[a.cabin] || yn["?"], hold = yn[a.hold] || yn["?"];
      const big = a.ap === "n" ? t("alNoBig") : (a.s160 ? t("alMax").replace("{n}", a.s160) : "") + (a.ap === "y" ? (a.s160 ? " · " : "") + t("alApproval") : "");
      alOut.innerHTML = `<h3 class="al-h"><span aria-hidden="true">✈️</span> ${esc(a.name)}</h3><ul class="checklist">
        <li class="st-${cab[0]}"><strong>${t("alCabin")}</strong><span>${t(cab[1])}</span></li>
        <li class="st-${hold[0]}"><strong>${t("alHold")}</strong><span>${t(hold[1])}</span></li>
        <li class="st-${a.s100 && n > a.s100 ? "stop" : "info"}"><strong>${t("alSpare")}</strong><span>${a.s100 ? t("alMax").replace("{n}", a.s100) : t("alPersonal")}</span></li>
        ${a.s100 && n > a.s100 ? `<li class="st-stop"><strong>${t("alTooMany").replace("{n}", a.s100)}</strong></li>` : ""}
        ${big ? `<li class="st-${a.ap === "n" ? "stop" : "warn"}"><strong>${t("alBig")}</strong><span>${big}</span></li>` : ""}
        ${a.flags.map(k => `<li class="st-warn"><span>${t("fl_" + k)}</span></li>`).join("")}</ul>
        <p class="note"><a href="${esc(a.url)}" target="_blank" rel="noopener"><span>${t("alOfficial")}</span> ${esc(a.name)} ↗</a> · <span>${t("alChecked")}</span> ${new Date(AL.checked).toLocaleDateString(FL.lang)}</p>`;
    };
    f.al.addEventListener("change", drawAl); f.n.addEventListener("input", drawAl); drawAl();
    const draw = () => {
      let wh = +f.wh.value; if (!wh && +f.mah.value && +f.v.value) wh = Math.round(+f.mah.value * +f.v.value / 100) / 10;
      const n = Math.max(1, +f.n.value || 1);
      if (!wh) { out.innerHTML = `<p class="muted">${t("btEnter")}</p>`; return; }
      const [st, ti, tx] = wh <= 100 ? ["ok", "btOkT", "btOkX"] : wh <= 160 ? ["warn", "btMidT", "btMidX"] : ["stop", "btBadT", "btBadX"];
      const fmt = x => x.toLocaleString(FL.lang, { maximumFractionDigits: 1 });
      out.innerHTML = `<ul class="checklist"><li class="st-${st}"><strong>${fmt(wh)} Wh · ${t(ti)}</strong><span>${t(tx)}</span></li>
        ${wh > 100 && wh <= 160 && n > 3 ? `<li class="st-stop"><strong>${t("btMidT")}</strong><span>${t("btMidX")}</span></li>` : ""}
        ${wh <= 100 && n > 20 ? `<li class="st-warn"><strong>${t("btMany")}</strong></li>` : ""}</ul>`;
    };
    f.addEventListener("input", draw); draw();
  };

  // ----- several countries on one trip: shared steps once, country-specific ones tagged -----
  async function renderTrip(root) {
    const st = FL.store; await st.ready;
    const user = st.user(); const mine = user ? await st.listDrones() : [];
    let prof = null, own = {}; if (user) { try { prof = await st.getProfile(); own = FL.ownCerts(await st.listCerts()); } catch (e) {} }
    const sorted = D.index.slice().sort((a, b) => L(a.name).localeCompare(L(b.name), FL.lang));
    const opts = sorted.map(c => `<option value="${c.iso2}">${esc(L(c.name))}</option>`).join("");
    const brands = [...new Set(D.drones.map(d => d.brand))];
    const models = brands.map(b => `<optgroup label="${esc(b)}">${D.drones.filter(d => d.brand === b).map(d => `<option value="m:${d.id}">${esc(label(d))}</option>`).join("")}</optgroup>`).join("");
    root.innerHTML = `<form class="checker-form" onsubmit="return false">
        <label>1. ${T("Add the countries of your trip", "Ajoute les pays du voyage")}<span class="trip-add"><select name="pick"><option value="">${T("Choose a country…", "Choisir un pays…")}</option>${opts}</select></span></label>
        <div class="trip-chips" aria-live="polite"></div>
        <label>2. ${T("Which drone do you have?", "Quel drone as-tu ?")}<select name="drone">
          ${mine.length ? `<optgroup label="${T("My drones", "Mes drones")}">${mine.map(d => `<option value="u:${d.id}">${esc(d.name)}</option>`).join("")}</optgroup>` : ""}${models}</select></label>
        <label>3. ${T("Which country do you live in?", "Dans quel pays habites-tu ?")}<select name="res">${opts}</select></label>
      </form><div class="checker-out" aria-live="polite"></div>`;
    const f = root.querySelector("form"), out = root.querySelector(".checker-out"), chips = root.querySelector(".trip-chips");
    f.res.value = (prof && prof.residence) || (document.documentElement.lang === "pt-BR" ? "BR" : { fr: "FR", es: "ES", de: "DE", it: "IT", pt: "PT" }[FL.lang] || "GB");
    f.drone.value = mine.length ? "u:" + mine[0].id : "m:dji-mini-4-pro";
    const qs = new URLSearchParams(location.search);
    let list = (qs.get("c") || "").split(",").filter(i => byIso[i]);
    const drone = () => { const v = f.drone.value; if (v.startsWith("u:")) { const d = mine.find(x => x.id === v.slice(2)); return { name: d.name, w: d.weight_g, cls: d.cls, cam: d.camera !== false }; } const d = D.drones.find(x => x.id === v.slice(2)); return { name: label(d), w: d.w, cls: d.cls, cam: true }; };
    const rank = { stop: 0, todo: 1, warn: 2, info: 3, ok: 4 };
    function update() {
      chips.innerHTML = list.map(i => `<button type="button" class="chip" data-rm="${i}">${esc(L(byIso[i].name))} ✕</button>`).join("") || `<p class="muted">${T("No country yet.", "Aucun pays pour l'instant.")}</p>`;
      chips.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { list = list.filter(x => x !== b.dataset.rm); update(); });
      if (!list.length) { out.innerHTML = ""; return; }
      const d = drone(), merged = new Map();
      list.forEach(iso => FL.check(FL.countryFor(iso), d, f.res.value, own).forEach(it => {
        const k = it.title + "|" + it.body;
        if (!merged.has(k)) merged.set(k, { ...it, where: [] });
        merged.get(k).where.push(iso);
      }));
      const items = [...merged.values()].sort((a, b) => rank[a.state] - rank[b.state]);
      const names = w => w.length === list.length && list.length > 1 ? T("All countries of the trip", "Tous les pays du voyage") : w.map(i => L(byIso[i].name)).join(", ");
      out.innerHTML = `<h3>${T("Your trip", "Ton voyage")} · ${esc(d.name)}</h3><ul class="checklist">` +
        items.map(i => `<li class="st-${i.state}"><strong>${esc(i.title)}</strong><em class="where">📍 ${esc(names(i.where))}</em><span>${i.body}</span>${stepHtml(i.step)}</li>`).join("") + `</ul>` +
        `<p class="legend-mini"><span class="st-todo">${T("to do", "à faire")}</span> <span class="st-warn">${T("be careful", "attention")}</span> <span class="st-ok">${T("nothing to do", "rien à faire")}</span> <span class="st-info">${T("good to know", "bon à savoir")}</span></p>` +
        `<p class="row-actions"><button class="btn ghost sm print" type="button" data-print>🖨 ${T("Print / save as PDF", "Imprimer / enregistrer en PDF")}</button><button class="btn sm pro-btn" type="button" data-dossier>📄 <span>${t("dsBtn")}</span> <span class="pro-star" aria-hidden="true">★</span></button><button class="btn ghost sm pro-btn free" type="button" data-bat>🔋 <span>${t("btBtn")}</span> <span class="pro-star" aria-hidden="true">★</span></button></p>`;
      out.insertAdjacentHTML("afterbegin", `<p class="print-head"><strong>CanIDrone</strong> · ${esc(list.map(i => L(byIso[i].name)).join(", "))} · ${esc(d.name)} · ${new Date().toLocaleDateString(FL.lang)}</p>`);
      out.querySelector("[data-print]").onclick = () => window.print();
      out.querySelector("[data-dossier]").onclick = () => FL.openDossier(list.slice(), d, f.res.value, own);
      out.querySelector("[data-bat]").onclick = () => FL.openBatteries();
      const u = new URL(location.href); u.searchParams.set("c", list.join(",")); history.replaceState(null, "", u);
    }
    f.pick.onchange = () => { const v = f.pick.value; if (v && !list.includes(v)) list.push(v); f.pick.value = ""; update(); };
    f.drone.onchange = update; f.res.onchange = update;
    update();
  }
  FL.renderCheckers = () => { document.querySelectorAll("[data-checker]").forEach(render); document.querySelectorAll("[data-trip]").forEach(renderTrip); };
})();
