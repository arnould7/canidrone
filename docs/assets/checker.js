/* Checklist engine + checker widget.
   Inputs: country × drone (weight, EU class, camera) × residence → list of steps. */
window.FL = window.FL || {};
(function () {
  const D = window.FLYLEGAL; if (!D) return;
  const { t, L, esc } = FL;
  const fr = FL.lang === "fr";
  const T = (en, frs) => (fr ? frs : en);
  const byIso = FL.byIso;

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
  FL.check = function (c, d, resIso, own) {
    const w = +d.w, cls = d.cls || null, cam = !!d.cam;
    // kind: where the item goes in the step-by-step guide (paper = paperwork before leaving)
    const out = []; let kind = "paper"; const add = (state, title, body, step, key) => {
      if (key && own && own[key]) {
        const exp = own[key].expires ? T(` (valid until ${own[key].expires})`, ` (valable jusqu'au ${own[key].expires})`) : "";
        return out.push({ state: "ok", kind, done: true, title, body: T(`You saved it in your account${exp}. It is valid here.`, `Tu l'as enregistré dans ton compte${exp}. Il est valable ici.`) });
      }
      out.push({ state, kind, title, body, step });
    };
    const R = c.regime;
    const resEU = D.eu.includes(resIso);
    const home = resEU ? FL.countryFor(resIso) : null;
    const st = (cc, k) => cc && cc.steps && cc.steps[k] ? { ...cc.steps[k], key: k, iso: cc.iso2 } : null;
    const homeName = FL.keyName(resIso), hereName = FL.keyName(c.iso2);
    const cu = D.customs && D.customs[c.iso2];
    if (cu && R !== "ma") {
      const ttl = { ban: T("Customs: don't bring your drone", "Douane : n'emporte pas ton drone"), permit: T("Customs: get an authorisation before you arrive", "Douane : autorisation à obtenir avant d'arriver"), check: T("Local restrictions to know", "Restrictions locales à connaître") }[cu.lvl];
      kind = "customs_" + cu.lvl; const src = cu.src.find(s => /GOV\.UK/.test(s.name) !== fr) || cu.src[0]; add(cu.lvl === "ban" ? "stop" : "warn", ttl, esc(L(cu)), { url: src.url, name: src.name, advice: true }); if (cu.lvl === "permit") out[out.length - 1].lead = 28; kind = "paper";
    }
    if (R === "ma") {
      add("stop", T("Do not bring your drone without an authorisation", "N'emporte pas ton drone sans autorisation"), esc(L(c.extras[0].text)));
    } else if (R === "ae") {
      add("stop", T("Tourists cannot fly recreationally for now", "Les touristes ne peuvent pas voler en loisir pour l'instant"), esc(L(c.extras[0].text)));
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
        Object.assign(out[out.length - 1], { en: x.title.en, enBody: x.body.en, cond: !!(x.min_weight || x.max_weight), lead: x.lead || 0 });
      });
    } else if (R === "eu") {
      const needsReg = w >= 250 || cam;
      const regWhat = T("An online sign-up as a 'drone operator'. You get a number that you write on a sticker on your drone, valid in all of Europe.", "Une inscription en ligne comme « exploitant de drone ». Tu reçois un numéro à coller sur ton drone, valable dans toute l'Europe.");
      // where to do the paperwork: country of residence if in Europe, otherwise the destination
      const where = resEU ? home : c;
      const whereTxt = resEU
        ? T(`Do it in the country where you live (${homeName}), not in the country you visit. Already done? Nothing more to do.`, `À faire dans ton pays de résidence (${homeName}), pas dans le pays visité. Déjà fait ? Rien de plus à faire.`)
        : T(`You live outside Europe: do it in the first European country where you fly (here, ${hereName}).`, `Tu vis hors d'Europe : fais-le dans le premier pays européen où tu voles (ici, ${hereName}).`);
      const fallback = k => st(where, k) || { url: EUA.url, name: EUA.name };
      if (!needsReg) add("ok", T("No sign-up needed", "Pas d'inscription à faire"), T("Your drone is under 250 g and has no camera.", "Ton drone pèse moins de 250 g et n'a pas de caméra."));
      else add("todo", T("Sign up as a drone operator", "T'inscrire comme exploitant de drone"), regWhat + " " + whereTxt, fallback("register"), "eu_op"), out[out.length - 1].once = true;
      if (w < 250) add("ok", T("No exam needed", "Pas d'examen à passer"), T("Drones under 250 g need no training. Still read the basic rules below.", "Les drones de moins de 250 g ne demandent aucune formation. Lis quand même les règles de base ci-dessous."));
      else {
        add("todo", T("Pass the basic online drone test (called 'A1/A3')", "Passer le petit examen drone en ligne (appelé « A1/A3 »)"), T("A short online course with a multiple-choice quiz. The certificate is valid in all of Europe: keep it on your phone. ", "Une courte formation en ligne avec un QCM. Le certificat est valable dans toute l'Europe : garde-le sur ton téléphone. ") + (resEU ? T(`Take it in ${homeName}.`, `À passer dans ton pays (${homeName}).`) : T("You live outside Europe: you can take it in the European country of your choice. Luxembourg's is free, online and in English, French or German.", "Tu vis hors d'Europe : tu peux le passer dans le pays européen de ton choix. Celui du Luxembourg est gratuit, en ligne, en français, anglais ou allemand.")), resEU ? fallback("a1a3") : st(FL.countryFor("LU"), "a1a3") || fallback("a1a3"), "eu_a13"); out[out.length - 1].once = true;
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
      if (k.camera === true && !cam || k.eu_res && !resEU) return;
      kind = x.early ? "early" : "local"; // early: a rule to act on before leaving. need: everyone has to do it (counted in the answer); otherwise it depends on where you fly
      add(x.need ? "todo" : "warn", x.title ? L(x.title) : t("localRule"), esc(L(x.text)));
      if (x.early) Object.assign(out[out.length - 1], { need: !!x.need, lead: x.lead || 1, enBody: x.text.en });
    });
    const heavyBat = w >= 1500; kind = "battery";
    add("info", T("On the plane: all batteries in the cabin", "Dans l'avion : toutes les batteries en cabine"),
      heavyBat ? T("All batteries in the cabin, never in the hold, with the terminals of each spare covered (original box, pouch or tape). Professional batteries are often over 100 Wh (it's printed on them). 100 to 160 Wh: airline approval needed, max 2 spares. Over 160 Wh: not allowed in passenger baggage.", "Toutes les batteries en cabine, jamais en soute, avec les contacts de chaque batterie de rechange protégés (boîte d'origine, pochette ou scotch). Les batteries pros dépassent souvent 100 Wh (c'est écrit dessus). De 100 à 160 Wh : accord de la compagnie obligatoire, 2 de rechange maximum. Plus de 160 Wh : interdit en bagage passager.")
        : T("All batteries in the cabin, never in the hold. Easiest: take the battery out of the drone. Cover the terminals of each spare battery (original box, pouch or tape): rarely checked, but required. Under 100 Wh (most leisure drones, check the label): no airline approval, up to 18 spares. Some airlines have their own rules.", "Toutes les batteries en cabine, jamais en soute. Le plus simple : retire la batterie du drone. Protège les contacts de chaque batterie de rechange (boîte d'origine, pochette ou scotch) : rarement contrôlé, mais obligatoire. Moins de 100 Wh (la plupart des drones de loisir, regarde l'étiquette) : pas d'accord de la compagnie, jusqu'à 18 batteries de rechange. Certaines compagnies ont leurs propres règles."),
      D.batterySrc ? { url: D.batterySrc.url, name: D.batterySrc.name } : null);
    kind = "map"; const mapName = c.map && (typeof c.map.name === "string" ? c.map.name : (c.map.name || {}).en || ""), loose = /unofficial/i.test(mapName || "");
    if (c.map) add("info", loose ? T("Check the zone map on the day of the flight", "Regarde la carte des zones le jour du vol") : t("checkMap"),
      T("Airports, military sites, national parks and many city centres are off-limits.", "Aéroports, sites militaires, parcs nationaux et beaucoup de centres-villes sont interdits.") + (loose ? " " + T("This country has no official public map that we could find: this one is made by DJI and is only indicative.", "Nous n'avons pas trouvé de carte officielle publique pour ce pays : celle-ci est faite par DJI et n'est qu'indicative.") : ""),
      { url: c.map.url, name: L(c.map.name), unofficial: loose });
    return out;
  };

  // ----- the answer in a few words, for this drone (build.py writes the same one in the page: see answer()) -----
  const ASK_FIRST = /^(Ask|Registration|Filming permit)/, HARD_BAN = /^(Do not bring|Not open to|Foreign operators|Tourists cannot|No flights over)/;
  // What everyone must do before leaving: the number in the answer, and the boxes to tick under "Before you leave"
  FL.needs = items => items.filter(i => i.state === "todo" || i.kind === "customs_permit" || (i.kind === "paper" && i.state === "warn" && ASK_FIRST.test(i.en || "")));
  // How many days before the trip to start: worked out by build.py (start_days) for each step
  FL.lead = items => Math.max(0, ...FL.needs(items).map(i => i.lead || (i.step && i.step.lead) || 0), ...items.filter(i => i.kind === "early").map(i => i.lead || 1));
  FL.answer = function (c, items) {
    const a = verdict(c, items); a.lead = ["no", "best", "drone"].includes(a.k) ? 0 : FL.lead(items); return a;
  };
  function verdict(c, items) {
    const stops = items.filter(i => i.state === "stop" && (i.kind === "paper" || i.kind === "customs_ban")), n = FL.needs(items).length;
    if (c.regime === "ma" || c.regime === "ae" || stops.some(i => i.kind === "customs_ban")) return { k: "no", n: 0 };
    if (c.verdict === "restricted") return { k: stops.some(i => HARD_BAN.test(i.en || "")) ? "no" : stops.length ? "best" : "perm", n: 0 };
    if (stops.some(i => i.cond)) return { k: "drone", n: 0 };
    if (c.verdict === "unclear" || c.generic) return { k: "ask", n: 0 };
    return { k: n === 0 ? "go" : n === 1 ? "one" : "steps", n };
  }
  const BIG = { go: T("Yes, you can fly.", "Oui, tu peux voler."), one: T("Yes, after 1 step.", "Oui, après 1 étape."), perm: T("Only with permission.", "Seulement avec une autorisation."), drone: T("Not with this drone.", "Pas avec ce drone."),
    best: T("Best to leave it at home.", "Mieux vaut le laisser à la maison."), no: T("No. Leave it at home.", "Non. Laisse-\u2060le à la maison."), ask: T("Ask before you pack it.", "Demande avant de l'emporter."), w: T("How heavy is your drone?", "Ton drone pèse combien ?") };
  FL.answerText = a => a.k === "steps" ? T(`Yes, after ${a.n} steps.`, `Oui, après ${a.n} étapes.`) : BIG[a.k];
  const FIELD = { go: "f-go", one: "f-step", steps: "f-step", ask: "f-ask" };
  FL.answerField = (a, c) => (a.k === "one" || a.k === "steps") && c.verdict === "easy" ? "f-go" : a.k === "w" ? "f-ask" : FIELD[a.k] || "f-ban"; // same colour as on the map
  FL.startText = a => {
    if (a.k === "no" || a.k === "best" || a.k === "w") return "";
    if (a.k === "go" && !a.n && !a.lead) return T("No paperwork before you leave.", "Aucune démarche avant de partir.");
    if (a.lead <= 7) return a.k === "one" || a.k === "steps" ? T("Start about a week before you leave.", "Commence environ une semaine avant de partir.") : "";
    const w = Math.ceil(a.lead / 7), m = Math.ceil(a.lead / 30);
    return a.lead < 60 ? T(`Start at least ${w} weeks before you leave.`, `Commence au moins ${w} semaines avant de partir.`) : T(`Start at least ${m} months before you leave.`, `Commence au moins ${m} mois avant de partir.`);
  };

  // Weight bands for a drone that is not in the list. The heaviest weight of the band is used, so the strictest rules of the band apply.
  const SIZES = [["99", T("Under 100 g", "Moins de 100 g")], ["249", T("100 to 249 g", "De 100 à 249 g")], ["899", T("250 to 899 g", "De 250 à 899 g")], ["4000", T("900 g to 4 kg", "De 900 g à 4 kg")], ["25000", T("Over 4 kg", "Plus de 4 kg")]];
  const label = m => `${m.brand} ${m.model}`;
  FL.facts = sp => {
    if (!sp) return "";
    const b = [["cost", "coins"], ["time", "clock"], ["valid", "calendar-check"], ["ease", "thumbs-up"]].filter(([k]) => sp[k]).map(([k, i]) => `<span class="tag">${FL.icon(i)}<span>${esc(L(sp[k]))}</span></span>`);
    return b.length ? `<div class="tags">${b.join("")}</div>` : "";
  };
  FL.goLink = (sp, quiet) => sp && sp.url ? `<a class="btn sm go${quiet ? " ghost" : ""}" href="${esc(sp.url)}" target="_blank" rel="noopener">${sp.unofficial ? T("Open", "Ouvrir") : sp.advice ? T("Travel advice", "Conseils aux voyageurs") : T("Go to the official site", "Aller sur le site officiel")} – ${esc(L(sp.name))}</a>` : "";
  FL.stepNotes = sp => sp ? (sp.note ? `<p class="step-note">${esc(L(sp.note))}</p>` : "") + (sp.src === "guide" ? `<p class="step-src">${T("Price taken from a specialised guide: confirm it on the official site.", "Prix relevé sur un guide spécialisé : à confirmer sur le site officiel.")}</p>` : "") : "";

  // The drone and the country of residence, kept on this device from one page to the next. Another drone is kept as "x:<weight>:<camera>".
  FL.readChoice = () => { try { return { drone: localStorage.getItem("cid_map_drone") || "", res: localStorage.getItem("cid_res") || "" }; } catch (e) { return { drone: "", res: "" }; } };
  FL.saveChoice = (drone, res) => { try { if (drone) localStorage.setItem("cid_map_drone", drone); localStorage.setItem("cid_res", res); } catch (e) {} };
  FL.me = async () => {
    const st = FL.store; await st.ready; const user = st.user(); let mine = [], prof = null, own = {};
    if (user) { try { const [d, p, c] = await Promise.all([st.listDrones(), st.getProfile(), st.listCerts()]); mine = d; prof = p; own = FL.ownCerts(c); } catch (e) {} }
    return { user, mine, own, residence: (prof && prof.residence) || "" };
  };
  FL.droneOf = (v, mine) => {
    if (v && v.startsWith("x")) { const [, w, cam] = v.split(":"); return w ? { name: "", other: true, w: +w, size: (SIZES.find(s => s[0] === w) || [])[1], cls: null, cam: cam !== "0" } : null; }
    if (v && v.startsWith("u:")) { const d = mine.find(x => x.id === v.slice(2)); if (d) return { name: d.name, w: d.weight_g, cls: d.cls, cam: d.camera !== false }; }
    const d = D.drones.find(x => "m:" + x.id === v) || D.drones.find(x => x.id === "dji-mini-4-pro") || D.drones[0];
    return { name: label(d), w: d.w, cls: d.cls, cam: true, approx: d.approx, note: d.note, wh: d.wh };
  };
  // The questions "which drone, which country do you live in", the same on every page. pick.value() -> "m:…" | "u:…" | "x:249:1" ("x" while the weight is missing)
  FL.droneForm = function (f, mine, residence) {
    const saved = FL.readChoice(), qs = new URLSearchParams(location.search), keep = f.drone && f.dataset.touched ? value() : "";
    f.innerHTML = `<label id="drone">${T("Which drone do you have?", "Quel drone as-tu ?")}<select name="drone">${FL.droneOptions(mine, true)}</select></label>
      <label>${T("Which country do you live in?", "Dans quel pays habites-tu ?")}<select name="res">${FL.countryOptions()}</select></label>
      <label class="m" hidden>${T("How heavy is it?", "Il pèse combien ?")}<select name="w" aria-describedby="w-hint"><option value="">${T("Choose the weight…", "Choisis le poids…")}</option>${SIZES.map(o => `<option value="${o[0]}">${o[1]}</option>`).join("")}</select></label>
      <label class="m" hidden>${T("Does it film or take photos?", "Il filme ou prend des photos ?")}<select name="cam"><option value="1">${t("yes")}</option><option value="0">${t("no")}</option></select></label>
      <p class="hint m" id="w-hint" hidden>${T("The weight is on the box or under the battery. A kitchen scale works too, battery included.", "Le poids est écrit sur la boîte ou sous la batterie. Une balance de cuisine marche aussi, batterie comprise.")}</p>`;
    function value() { return f.drone.value === "x" ? "x" + (f.w.value ? `:${f.w.value}:${f.cam.value}` : "") : f.drone.value; }
    const has = v => v && (v[0] === "x" || [...f.drone.options].some(o => o.value === v));
    const v = [qs.get("m") && "m:" + qs.get("m"), qs.get("d") && "u:" + qs.get("d"), keep, saved.drone, mine.length && "u:" + mine[0].id, "m:dji-mini-4-pro"].find(has);
    const show = () => f.querySelectorAll(".m").forEach(x => { x.hidden = f.drone.value !== "x"; });
    if (v[0] === "x") { const p = v.split(":"); f.drone.value = "x"; f.w.value = p[1] || ""; f.cam.value = p[2] || "1"; } else f.drone.value = v;
    f.res.value = residence || (FL.byIso[saved.res] ? saved.res : FL.homeIso()); show();
    // an example until the visitor has chosen, here or on another page
    const mineNow = () => !!(f.dataset.touched || saved.drone || mine.length || qs.get("m") || qs.get("d"));
    return { value, chosen: mineNow, changed(e) { const own = e.target.name !== "res"; if (own) f.dataset.touched = "1"; show(); FL.saveChoice(own ? value() : "", f.res.value); if (e.target.name === "drone" && f.drone.value === "x") f.w.focus(); } };
  };

  // ----- the form at the top of a country page -----
  async function render(root) {
    const iso = root.dataset.country, c = FL.countryFor(iso), sec = document.querySelector("[data-answer]");
    function paint(me) {
      const { user, mine, own } = me;
      if (!root.firstChild) root.innerHTML = `<form class="checker-form" onsubmit="return false"></form><p class="drone-info"></p><p class="hint" hidden><span>${T("Save your drone in a free account and you won't have to answer again.", "Enregistre ton drone dans un compte gratuit et tu n'auras plus à répondre.")}</span> <a href="${FL.langRoot}account.html?signup=1">${T("Create my free account", "Créer mon compte gratuit")}</a></p>`;
      const f = root.querySelector("form"), info = root.querySelector(".drone-info"), pick = FL.droneForm(f, mine, me.residence); root.querySelector(".drone-info ~ .hint").hidden = !!user;
      const update = () => {
        let d = FL.droneOf(pick.value(), mine), a, items; const res = f.res.value, run = x => { items = FL.check(c, x, res, own); return FL.answer(c, items); };
        if (d) a = run(d); else { // weight not given yet: no answer, unless it is the same for every weight
          const l = SIZES.map(s => run({ name: "", other: true, w: +s[0], cls: null, cam: true }).k); a = l.every(k => k === l[0]) && ["no", "best", "perm", "ask"].includes(l[0]) ? run({ name: "", other: true, w: 25000, cls: null, cam: true }) : { k: "w", n: 0, lead: 0 };
          if (a.k !== "w") d = { name: "", other: true, w: 25000, cls: null, cam: true };
        }
        info.hidden = !d || d.other; if (!info.hidden) info.innerHTML = `<span>${T("Weight:", "Poids :")}</span> <span translate="no">${d.approx ? "≈ " : ""}${String(d.w).replace(".", FL.lang === "en" ? "." : ",")} g</span>${d.note ? `. <span>${T("Its weight is close to 250 g: filters and accessories can take it over.", "Poids proche de 250 g : les filtres et accessoires peuvent le faire dépasser.")}</span>` : ""}`;
        if (sec) {
          sec.className = "ans " + FL.answerField(a, c); const b = sec.querySelector("[data-big]"), key = a.k + a.n, w = sec.querySelector("[data-when]"), who = sec.querySelector("[data-for]");
          if (b.dataset.k !== key) { b.dataset.k = key; b.textContent = FL.answerText(a); } b.setAttribute("aria-live", "polite"); w.textContent = FL.startText(a);
          const nm = d && !d.other ? `<b translate="no">${esc(d.name)}</b>` : d && d.size ? `<b>${esc(d.size)}</b>` : `<b>${T("your drone", "ton drone")}</b>`;
          who.innerHTML = `<span>${pick.chosen() ? T("For:", "Pour :") : T("Example:", "Exemple :")}</span> ${nm}, <span>${T("living in:", "en habitant ici :")}</span> <b translate="no">${esc(FL.cname(res))}</b>. <span><a href="#drone">${pick.chosen() ? T("Change", "Changer") : T("Choose yours", "Choisis le tien")}</a></span>`;
        }
        document.dispatchEvent(new CustomEvent("fl:check", { detail: { iso, c, d, res, own, items, a, user: !!user, chosen: pick.chosen() } }));
      };
      f.onchange = e => { pick.changed(e); update(); FL.step("checklist"); };
      update();
    }
    if (sec) sec.addEventListener("click", e => { if (!e.target.closest('[href="#drone"]')) return; e.preventDefault(); const s = root.querySelector("[name=drone]"); s.scrollIntoView({ block: "center" }); s.focus(); });
    // the page answers at once; a signed-in visitor's own drones and certificates follow
    if (!FL.store.maybeUser || !FL.store.maybeUser()) return paint({ user: null, mine: [], own: {}, residence: "" });
    paint({ user: true, mine: [], own: {}, residence: "" }); paint(await FL.me());
  }
  // ----- Premium: customs & police sheet in the local language, and the complete trip file -----
  let sheetData = null;
  const loadSheet = async () => sheetData || (sheetData = await FL.json("customs_sheet.json"));
  const langName = code => { try { return new Intl.DisplayNames([document.documentElement.lang || FL.lang], { type: "language" }).of(code); } catch (e) { return code; } };
  async function myPapers() {
    const st = FL.store; await st.ready; const u = st.user(); if (!u) return { docs: [], name: "" };
    let certs = [], prof = null; try { [certs, prof] = await Promise.all([st.listCerts(), st.getProfile().catch(() => null)]); } catch (e) {}
    const today = new Date().toISOString().slice(0, 10);
    return { docs: certs.filter(c => !c.expires || c.expires >= today).map(c => `${c.type}${c.number ? ": " + c.number : ""}${c.expires ? " (exp. " + c.expires + ")" : ""}`), name: (prof && prof.display_name) || u.name || "" };
  }
  function sheetBlock(lang, d, papers, name) {
    const s = sheetData.strings[lang] || sheetData.strings.en, rtl = sheetData.rtl.includes(lang);
    return `<section class="cs-block" lang="${lang}" dir="${rtl ? "rtl" : "ltr"}" translate="no"><h2>${esc(s.title)}</h2><p>${esc(s.hello)}</p>
      <table class="cs-table"><tr><th>${esc(s.drone)}</th><td dir="ltr">${esc(d.name || "")}</td></tr><tr><th>${esc(s.weight)}</th><td dir="ltr">${d.w ? esc(String(d.w)) + " g" : ""}</td></tr></table>
      <p>${esc(s.rules)}</p>${papers.length ? `<h3>${esc(s.docs)}</h3><ul dir="ltr">${papers.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <p>${esc(s.ask)}</p><p><strong>${esc(s.thanks)}</strong></p><p class="cs-name">${esc(s.name)}: <span dir="ltr">${esc(name || "")}</span></p></section>`;
  }
  const sheetFor = (iso, d, papers, name, lang) => {
    const l = lang || sheetData.country[iso] || "en";
    return `<div class="cs-sheet">${sheetBlock(l, d, papers, name)}${l !== "en" ? sheetBlock("en", d, papers, name) : ""}<p class="cs-foot" translate="no">CanIDrone · ${esc(FL.cname(iso))} · ${new Date().toLocaleDateString(lang || sheetData.country[iso] || "en", { day: "numeric", month: "long", year: "numeric" })}</p></div>`;
  };
  async function needPremium(title, text, tool) {
    if (FL.premium.free(tool)) return true;
    const pro = await FL.premium.get(); if (pro.active) return true;
    FL.modal(FL.premium.lock(title, text)); return false;
  }
  // Papers typed for the sheet, kept on this device only. On the sheet their names stay in English, next to the number.
  const PAPERS = [["reg", "Drone registration no.", T("Registration number (optional)", "Numéro d'enregistrement (facultatif)")], ["ins", "Insurance policy no.", T("Insurance policy number (optional)", "Numéro de contrat d'assurance (facultatif)")], ["auth", "Flight or import permit no.", T("Permit number (optional)", "Numéro d'autorisation (facultatif)")]];
  FL.openSheet = async function (iso, d0, chosen) {
    if (!(await needPremium(t("csBtn"), t("csLockTxt"), "sheet"))) return;
    await loadSheet(); const p = await myPapers();
    const def = sheetData.country[iso] || "en", langs = Object.keys(sheetData.strings).sort((a, b) => langName(a).localeCompare(langName(b), FL.lang));
    const own = chosen && d0 && !d0.other; // never a drone the visitor did not give: this paper is shown to the police
    let kept = {}; try { kept = JSON.parse(localStorage.getItem("cid_papers") || "{}"); } catch (e) {}
    const m = FL.modal(`<div class="cs-tools no-print"><h2><span>${t("csFor")}</span> ${esc(FL.cname(iso))}</h2>
      <div class="checker-form"><label>${t("csLang")}<select name="lang" translate="no">${langs.map(l => `<option value="${l}"${l === def ? " selected" : ""}>${esc(langName(l))}</option>`).join("")}</select></label>
      <label>${t("csYourName")}<input name="name" maxlength="60" value="${esc(p.name)}" autocomplete="name"></label>
      <label>${T("Your drone", "Ton drone")}<input name="dn" maxlength="60" translate="no" list="cs-drones" value="${own ? esc(d0.name) : ""}"><datalist id="cs-drones">${D.drones.map(x => `<option value="${esc(label(x))}">`).join("")}</datalist></label><label>${T("Weight (g)", "Poids (g)")}<input name="dw" type="number" min="1" max="25000" inputmode="numeric" value="${own ? d0.w : ""}"></label>
      ${PAPERS.map(([k, , lbl]) => `<label>${lbl}<input name="${k}" maxlength="60" autocomplete="off" translate="no" value="${esc(kept[k] || "")}"></label>`).join("")}</div>
      <p class="muted">${t("csTip")}</p><button class="btn" type="button" data-cs-print>${FL.icon("printer")}<span>${t("csPrint")}</span></button></div><div class="cs-out print-area"></div>`);
    const out = m.querySelector(".cs-out"), sel = m.querySelector("[name=lang]"), nm = m.querySelector("[name=name]");
    const papers = PAPERS.map(q => m.querySelector(`.cs-tools [name=${q[0]}]`)), dn = m.querySelector("[name=dn]"), dw = m.querySelector("[name=dw]");
    const draw = () => { out.innerHTML = sheetFor(iso, { name: dn.value.trim(), w: dw.value }, p.docs.concat(papers.filter(x => x.value.trim()).map(x => `${PAPERS.find(q => q[0] === x.name)[1]}: ${x.value.trim()}`)), nm.value, sel.value); };
    papers.forEach(x => x.oninput = () => { kept[x.name] = x.value.trim(); try { localStorage.setItem("cid_papers", JSON.stringify(kept)); } catch (e) {} draw(); });
    dn.oninput = () => { const x = D.drones.find(z => label(z) === dn.value.trim()); if (x) dw.value = x.w; draw(); };
    sel.onchange = draw; nm.oninput = draw; dw.oninput = draw; draw();
    m.querySelector("[data-cs-print]").onclick = () => window.print();
  };
  FL.openDossier = async function (list, d, resIso, own) {
    if (!(await needPremium(t("dsBtn"), t("dsLockTxt")))) return;
    await loadSheet(); const p = await myPapers();
    const plain = h => { const x = document.createElement("div"); x.innerHTML = h; return x.textContent; };
    const countries = list.map(iso => {
      const items = FL.check(FL.countryFor(iso), d, resIso, own);
      return `<section class="ds-country"><h2>${esc(FL.cname(iso))}</h2><ul class="checklist">${items.map(i => `<li class="st-${i.state}"><div><strong>${esc(i.title)}</strong><p>${esc(plain(i.body))}</p>${i.step && i.step.url ? `<p class="ds-link">${esc(i.step.url)}</p>` : ""}</div></li>`).join("")}</ul>
        ${sheetFor(iso, d, p.docs, p.name)}</section>`;
    }).join("");
    const m = FL.modal(`<div class="cs-tools no-print"><h2>${t("dsBtn")}</h2><button class="btn" type="button" data-cs-print>${FL.icon("printer")}<span>${t("csPrint")}</span></button></div>
      <div class="print-area ds"><section class="ds-cover"><p class="logo" translate="no">CanIDrone</p><h1>${t("dsCover")}</h1>
      <p><strong><span>${t("dsCountries")}</span>${FL.colon}</strong> ${esc(list.map(i => FL.cname(i)).join(", "))}</p><p><strong><span>${t("dsDrone")}</span>${FL.colon}</strong> ${esc(d.name)} · ${esc(String(d.w))} g</p>
      <p class="muted"><span>${t("dsMade")}</span> ${FL.date(Date.now())}</p></section>${countries}</div>`);
    m.querySelector("[data-cs-print]").onclick = () => window.print();
  };

  FL.openBatteries = async function (d) {
    if (!(await needPremium(t("btBtn"), t("btLockTxt"), "batteries"))) return;
    const num = x => x.toLocaleString(FL.lang, { maximumFractionDigits: 1 });
    const m = FL.modal(`<h2>${t("btBtn")}</h2>
      <form class="checker-form bt-form" onsubmit="return false">
        <label>${t("btWh")}<input name="wh" type="number" min="1" max="1000" step="0.1" inputmode="decimal" aria-describedby="bt-h"${d && d.wh ? ` value="${d.wh}"` : ""}></label>
        <div class="bt-calc"><label>${t("btMah")}<input name="mah" type="number" min="1" max="100000" inputmode="numeric"></label><label>${t("btV")}<input name="v" type="number" min="1" max="60" step="0.01" inputmode="decimal"></label></div>
        <p class="hint" id="bt-h">${d && d.wh ? `<span translate="no">${esc(d.name)}</span>${FL.colon} <span>${T("filled in with the standard battery. Check the label of yours.", "rempli avec la batterie standard. Vérifie l'étiquette de la tienne.")}</span> ` : ""}<span>${t("btHelp")}</span></p>
        <label>${t("btCount")}<input name="n" type="number" min="1" max="50" value="3" inputmode="numeric"></label>
        <label>${t("alAirline")}<select name="al"><option value="">${t("alPick")}</option></select></label>
      </form><div class="bt-out" aria-live="polite"></div>
      ${D.batterySrc ? `<p class="note"><span>${t("btSrc")}</span> <a href="${esc(D.batterySrc.url)}" target="_blank" rel="noopener">${esc(D.batterySrc.name)}</a></p>` : ""}`);
    const f = m.querySelector("form"), out = m.querySelector(".bt-out");
    const li = (st, title, text = "") => `<li class="st-${st}">${FL.icon({ ok: "check", info: "info", warn: "triangle-alert", stop: "ban" }[st])}<div><strong>${title}</strong>${text ? `<span>${text}</span>` : ""}</div></li>`;
    let AL = null;
    // One answer: the general rule, or the airline's own when it is stricter
    const draw = () => {
      const a = AL && f.al.value !== "" ? AL.airlines[+f.al.value] : null; if (a) try { localStorage.setItem("cid_airline", a.name); } catch (e) {}
      const bad = ["wh", "mah", "v", "n"].find(k => f[k].value !== "" && !(+f[k].value > 0)), n = Math.max(1, Math.round(+f.n.value) || 1), spare = n - 1;
      let wh = +f.wh.value; if (!wh && +f.mah.value && +f.v.value) wh = Math.round(+f.mah.value * +f.v.value / 100) / 10;
      const yn = { y: ["ok", "alYes"], n: ["stop", "alNo"], nb: ["warn", "alNoBat"], "?": ["info", "alUnk"] };
      let head = "";
      if (bad) head = `<p class="err" role="alert">${T("Enter a number above zero.", "Entre un nombre plus grand que zéro.")}</p>`;
      else if (!wh) head = `<p class="muted">${t("btEnter")}</p>`;
      else {
        const W = `<span translate="no">${num(wh)} Wh</span> · `, big = wh > 100, max = big ? (a && a.s160) || 2 : (a && a.s100) || 18;
        const [st, ti, tx] = wh > 160 ? ["stop", t("btBadT"), t("btBadX")]
          : big && a && a.ap === "n" ? ["stop", T("Not accepted by this airline", "Refusé par cette compagnie"), T("It refuses batteries over 100 Wh, even with a request. Travel with another airline or rent on site.", "Elle refuse les batteries de plus de 100 Wh, même sur demande. Voyage avec une autre compagnie ou loue sur place.")]
          : big ? ["warn", t("btMidT"), t("btMidX")] : ["ok", t("btOkT"), t("btOkX")];
        const many = st !== "stop" && spare > max;
        head = `<ul class="checklist">${many ? li("stop", T(`Too many batteries: ${max} spare ones at most.`, `Trop de batteries : ${max} de rechange au maximum.`), T("Not counting the one in the drone.", "Sans compter celle du drone.")) : ""}${li(st, W + `<span>${ti}</span>`, tx)}</ul>`;
      }
      const cab = a && (yn[a.cabin] || yn["?"]), hold = a && (yn[a.hold] || yn["?"]);
      out.innerHTML = head + (a ? `<h3 class="al-h" translate="no">${esc(a.name)}</h3><ul class="checklist">${li(cab[0], t("alCabin"), t(cab[1]))}${li(hold[0], t("alHold"), t(hold[1]))}${li("info", t("alSpare"), a.s100 ? t("alMax").replace("{n}", a.s100) : t("alPersonal"))}
        ${a.ap === "n" ? li("stop", t("alBig"), t("alNoBig")) : a.s160 || a.ap === "y" ? li("warn", t("alBig"), (a.s160 ? `<span>${t("alMax").replace("{n}", a.s160)}</span>` : "") + (a.ap === "y" ? `${a.s160 ? " · " : ""}<span>${t("alApproval")}</span>` : "")) : ""}${a.flags.map(k => li("warn", t("fl_" + k))).join("")}</ul>
        <p class="note"><a href="${esc(a.url)}" target="_blank" rel="noopener"><span>${t("alOfficial")}</span> ${esc(a.name)}</a> · <span>${t("alChecked")}</span> ${FL.date(AL.checked)}</p>` : "");
    };
    f.wh.addEventListener("input", () => { if (f.wh.value) f.mah.value = f.v.value = ""; }); [f.mah, f.v].forEach(x => x.addEventListener("input", () => { if (x.value) f.wh.value = ""; }));
    f.addEventListener("input", draw); f.addEventListener("change", draw); draw();
    try {
      AL = await FL.json("airlines.json"); f.al.insertAdjacentHTML("beforeend", AL.airlines.map((a, i) => `<option value="${i}">${esc(a.name)}</option>`).join(""));
      const i = AL.airlines.findIndex(a => a.name === localStorage.getItem("cid_airline")); if (i >= 0) f.al.value = String(i); draw();
    } catch (e) {}
  };

  // after every script of the page (guide.js listens to the answer)
  const go = () => document.querySelectorAll("[data-checker]").forEach(render);
  if (document.readyState === "complete") go(); else document.addEventListener("DOMContentLoaded", go);
})();
