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
    const out = []; const add = (state, title, body, step, key) => {
      if (key && own && own[key]) {
        const exp = own[key].expires ? T(` (valid until ${own[key].expires})`, ` (valable jusqu'au ${own[key].expires})`) : "";
        return out.push({ state: "ok", title: T("Already done: ", "Déjà fait : ") + title, body: T(`You saved it in your account${exp}. It is valid here.`, `Tu l'as enregistré dans ton compte${exp}. Il est valable ici.`) });
      }
      out.push({ state, title, body, step });
    };
    const R = c.regime;
    const resEU = D.eu.includes(resIso);
    const home = full[resIso];
    const st = (cc, k) => cc && cc.steps && cc.steps[k];
    const homeName = home ? L(home.name) : ((byIso[resIso] && L(byIso[resIso].name)) || "");
    const cu = D.customs && D.customs[c.iso2];
    if (cu && R !== "ma") {
      const ttl = { ban: T("Customs: don't bring your drone", "Douane : n'emportez pas votre drone"), permit: T("Customs: get an authorisation before you arrive", "Douane : autorisation à obtenir avant d'arriver"), check: T("Local restrictions to know", "Restrictions locales à connaître") }[cu.lvl];
      add(cu.lvl === "ban" ? "stop" : "warn", ttl, esc(fr ? cu.fr : cu.en), { url: cu.src[0].url, name: cu.src[0].name });
    }
    if (R === "ma") {
      add("stop", T("Do not bring your drone without an authorisation", "N'emportez pas votre drone sans autorisation"), L(c.extras[0].text));
    } else if (R === "ae") {
      add("stop", T("Tourists cannot fly recreationally for now", "Les touristes ne peuvent pas voler en loisir pour l'instant"), L(c.extras[0].text));
    } else if (R === "uk") {
      if (w < 100) add("ok", T("No UK test or drone number needed", "Pas de test ni de numéro britannique"), T("Under 100 g, no UK registration, but the basic rules still apply.", "Sous 100 g, pas d'enregistrement britannique, mais les règles de base s'appliquent."));
      else add("todo", T("Pass the free UK online drone test ('Flyer ID')", "Passer le test drone britannique gratuit en ligne (« Flyer ID »)"), T("A short online quiz from the UK aviation authority (CAA). Required for any drone of 100 g or more, even for visitors.", "Un court QCM en ligne de l'aviation civile britannique (CAA). Obligatoire pour tout drone de 100 g ou plus, même pour les visiteurs."), st(c, "flyer"), "uk_flyer");
      if (w >= 250 || (w >= 100 && cam)) add("todo", T("Get a UK drone number ('Operator ID') and stick it on your drone", "Obtenir un numéro de drone britannique (« Operator ID ») et le coller sur le drone"), T("Required from 250 g, or from 100 g with a camera. Your European number does not count in the UK.", "Obligatoire dès 250 g, ou dès 100 g avec caméra. Votre numéro européen ne compte pas au Royaume-Uni."), st(c, "operator"), "uk_op");
    } else if (R === "us") {
      add("todo", T("Pass the free US online safety test ('TRUST')", "Passer le test de sécurité américain gratuit en ligne (« TRUST »)"), T("Required for everyone flying for fun, visitors included. Keep the certificate on your phone.", "Obligatoire pour tout vol de loisir, visiteurs compris. Gardez le certificat sur votre téléphone."), st(c, "trust"), "us_trust");
      if (w >= 250) add("todo", T("Register your drone with the FAA", "Enregistrer votre drone auprès de la FAA"), T("Required from 250 g. Write the number on the outside of the drone; the drone must broadcast an electronic ID.", "Obligatoire dès 250 g. Écrivez le numéro à l'extérieur du drone ; le drone doit diffuser une identité électronique."), st(c, "register"), "us_faa");
      else add("ok", T("No registration needed", "Pas d'enregistrement"), T("Under 250 g for flying for fun.", "Sous 250 g pour un vol de loisir."));
    } else if (R === "ca") {
      if (w >= 250) {
        add("todo", T("Pass the Canadian online drone exam", "Passer l'examen drone canadien en ligne"), T("Required for foreign pilots too, even if you are licensed at home. Passing it gives you the 'Basic' pilot certificate.", "Obligatoire aussi pour les pilotes étrangers, même brevetés chez eux. La réussite donne le certificat de pilote « de base »."), st(c, "exam"), "ca_cert");
        add("todo", T("Register your drone in Canada", "Enregistrer votre drone au Canada"), T("Required from 250 g (filters and accessories count in the weight). Write the number on the drone.", "Obligatoire dès 250 g (filtres et accessoires comptent dans le poids). Écrivez le numéro sur le drone."), st(c, "register"), "ca_reg");
      } else add("ok", T("No exam or registration", "Ni examen ni enregistrement"), T("Under 250 g, but the safety rules apply.", "Sous 250 g, mais les règles de sécurité s'appliquent."));
    } else if (R === "jp") {
      if (w >= 100) add("todo", T("Register your drone in Japan (DIPS 2.0)", "Enregistrer votre drone au Japon (DIPS 2.0)"), T("Required from 100 g, visitors included. Show the registration ID on the drone and turn on its electronic ID (Remote ID).", "Obligatoire dès 100 g, visiteurs compris. Affichez l'identifiant sur le drone et activez son identité électronique (Remote ID)."), st(c, "register"));
      else add("ok", T("Under 100 g: no registration", "Moins de 100 g : pas d'enregistrement"), T("Considered a model aircraft.", "Considéré comme un aéromodèle."));
    } else if (R === "th") {
      add("todo", T("Register your drone with the NBTC", "Enregistrer votre drone auprès de la NBTC"), T("Every drone, whatever the weight (it's about the radio frequencies).", "Tout drone, quel que soit son poids (c'est pour les fréquences radio)."), st(c, "nbtc"));
      if (cam || w >= 250) add("todo", T("Register yourself and the drone with the CAAT", "Vous enregistrer, vous et le drone, auprès de la CAAT"), T("Thai civil aviation. Then ask for approval on the same site before each flight.", "L'aviation civile thaïlandaise. Ensuite, demandez l'autorisation sur le même site avant chaque vol."), st(c, "caat"));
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
      const regWhat = T("An online sign-up as a 'drone operator'. You get a number that you write on a sticker on your drone, valid in all of Europe.", "Une inscription en ligne comme « exploitant de drone ». Vous recevez un numéro à coller sur votre drone, valable dans toute l'Europe.");
      // where to do the paperwork: country of residence if in Europe, otherwise the destination
      const where = resEU ? home : c;
      const whereTxt = resEU
        ? T(`Do it in the country where you live (${homeName}), not in the country you visit. Already done? Nothing more to do.`, `À faire dans votre pays de résidence (${homeName}), pas dans le pays visité. Déjà fait ? Rien de plus à faire.`)
        : T(`You live outside Europe: do it in the first European country where you fly (here, ${L(c.name)}).`, `Vous vivez hors d'Europe : faites-le dans le premier pays européen où vous volez (ici, ${L(c.name)}).`);
      const fallback = k => st(where, k) || { url: EUA.url, name: EUA.name };
      if (!needsReg) add("ok", T("No sign-up needed", "Pas d'inscription à faire"), T("Your drone is under 250 g and has no camera.", "Votre drone pèse moins de 250 g et n'a pas de caméra."));
      else add("todo", T("Sign up as a drone operator", "Vous inscrire comme exploitant de drone"), regWhat + " " + whereTxt, fallback("register"), "eu_op");
      if (w < 250) add("ok", T("No exam needed", "Pas d'examen à passer"), T("Drones under 250 g need no training. Still read the basic rules below.", "Les drones de moins de 250 g ne demandent aucune formation. Lisez quand même les règles de base ci-dessous."));
      else {
        add("todo", T("Pass the basic online drone test (called 'A1/A3')", "Passer le petit examen drone en ligne (appelé « A1/A3 »)"), T("A short online course with a multiple-choice quiz. The certificate is valid in all of Europe: keep it on your phone. ", "Une courte formation en ligne avec un QCM. Le certificat est valable dans toute l'Europe : gardez-le sur votre téléphone. ") + (resEU ? T(`Take it in ${homeName}.`, `À passer dans votre pays (${homeName}).`) : ""), fallback("a1a3"), "eu_a13");
        if (cls === "C2") add("info", T("Want to fly close to people? There's an extra exam", "Voler près des gens ? Il faut un examen en plus"), T("With this drone, flying near people (closer than about 30 m) needs a second, harder certificate (called 'A2', usually a supervised exam and a fee). Without it, stay far from people: at least 150 m from homes, shops and parks.", "Avec ce drone, voler près des gens (à moins de 30 m environ) demande un second certificat plus poussé (appelé « A2 », en général un examen surveillé et payant). Sans lui, restez loin des gens : au moins 150 m des maisons, commerces et parcs."));
        if (!cls) add("warn", T("Stay far from people with this drone", "Restez loin des gens avec ce drone"), T("This model is older (sold before the 2024 European labels) or not labelled. It may only fly far from people: at least 150 m from homes, shops, parks and busy beaches.", "Ce modèle est ancien (vendu avant les étiquettes européennes de 2024) ou sans étiquette. Il ne peut voler que loin des gens : au moins 150 m des maisons, commerces, parcs et plages fréquentées."));
      }
      if (cls === "C1" || cls === "C2" || cls === "C3") add("info", T("Enter your number in the drone's app", "Entrez votre numéro dans l'appli du drone"), T("Your drone broadcasts an electronic ID in flight (called 'Remote ID'). Type your operator number into the drone's app settings once. Free, 2 minutes.", "Votre drone diffuse une identité électronique en vol (appelée « Remote ID »). Tapez une fois votre numéro d'exploitant dans les réglages de l'appli. Gratuit, 2 minutes."));
      if (c.generic) add("warn", T("Country details not checked yet", "Détails du pays pas encore vérifiés"), T("The European rules apply. Check insurance and no-fly zones with the country's aviation authority.", "Les règles européennes s'appliquent. Vérifiez l'assurance et les zones interdites auprès de l'aviation civile du pays."), { url: EUA.url, name: EUA.name });
      add("info", T("The basic rules in flight", "Les règles de base en vol"), T("Max 120 m high, always keep the drone in sight, never fly over crowds, stay away from airports.", "120 m de hauteur maximum, gardez toujours le drone en vue, jamais au-dessus d'une foule, loin des aéroports."));
    } else {
      add("warn", T("We have not verified this country yet", "Nous n'avons pas encore vérifié ce pays"), T("Before travelling, check with the national civil aviation authority and the embassy: registration, permits, insurance and whether drones may be imported at all. Meanwhile, DJI's map shows known no-fly zones (unofficial).", "Avant de partir, renseignez-vous auprès de l'aviation civile du pays et de l'ambassade : enregistrement, permis, assurance, et si l'importation de drones est même autorisée. En attendant, la carte DJI montre les zones interdites connues (non officielle)."),
        { url: "https://fly-safe.dji.com/nfz/nfz-query", name: T("DJI FlySafe map (unofficial)", "Carte DJI FlySafe (non officielle)"), cost: T("Free", "Gratuit"), unofficial: true });
    }
    const ins = insurance(c, w, cam);
    if (ins) add({ required: "todo", recommended: "info", depends: "warn", check: "warn" }[ins.s], t("ins_" + ins.s), esc(ins.text), null, ins.s === "required" ? "ins" : null);
    (c.extras || []).forEach((x, i) => {
      if ((R === "ma" || R === "ae") && i === 0) return;
      const k = x.if || {};
      if (k.min_weight && w < k.min_weight) return;
      if (k.camera === true && !cam) return;
      add("warn", t("localRule"), esc(L(x.text)));
    });
    const heavyBat = w >= 1500;
    add("info", T("On the plane: batteries in the cabin", "Dans l'avion : batteries en cabine"),
      heavyBat ? T("Professional batteries are often over 100 Wh (it's printed on them). 100 to 160 Wh: airline approval needed, max 2 spares. Over 160 Wh: not allowed in passenger baggage. Never in the hold.", "Les batteries pros dépassent souvent 100 Wh (c'est écrit dessus). De 100 à 160 Wh : accord de la compagnie obligatoire, 2 de rechange maximum. Plus de 160 Wh : interdit en bagage passager. Jamais en soute.")
        : T("This kind of drone normally has batteries under 100 Wh (check the label): no airline approval needed. Batteries always go in the cabin with their terminals protected; the drone may go in the hold without its batteries.", "Ce type de drone a normalement des batteries de moins de 100 Wh (regardez l'étiquette) : pas besoin d'accord de la compagnie. Les batteries vont toujours en cabine, bornes protégées ; le drone peut aller en soute sans ses batteries."),
      D.batterySrc ? { url: D.batterySrc.url, name: D.batterySrc.name } : null);
    if (c.map) add("info", t("checkMap"), T("Airports, military sites, national parks and many city centres are off-limits. Check the official map on the day of the flight.", "Aéroports, sites militaires, parcs nationaux et beaucoup de centres-villes sont interdits. Regardez la carte officielle le jour du vol."), { url: c.map.url, name: c.map.name, cost: { en: "Free", fr: "Gratuit" }, time: { en: "2 min", fr: "2 min" } });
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
        ${fixed ? "" : `<label>${T("1. Where are you going?", "1. Où allez-vous ?")}<select name="country">${opts}</select></label>`}
        <label>${fixed ? "1" : "2"}. ${T("Which drone do you have?", "Quel drone avez-vous ?")}
          <select name="drone">
            ${mine.length ? `<optgroup label="${T("My drones", "Mes drones")}">${mine.map(d => `<option value="u:${d.id}">${esc(d.name)}</option>`).join("")}</optgroup>` : ""}
            ${models}
            <option value="x">${T("I can't find my drone / I don't know", "Je ne trouve pas mon drone / je ne sais pas")}</option>
          </select></label>
        <label class="m">${T("How heavy is it?", "Il pèse combien ?")}<select name="w">${SIZES.map(o => `<option value="${o[0]}">${o[1]}</option>`).join("")}</select></label>
        <label class="m">${T("Does it film or take photos?", "Il filme ou prend des photos ?")}<select name="cam"><option value="1">${t("yes")}</option><option value="0">${t("no")}</option></select></label>
        <label>${fixed ? "2" : "3"}. ${T("Which country do you live in?", "Dans quel pays habitez-vous ?")}<select name="res">${opts}</select></label>
      </form>
      <p class="drone-info" hidden></p>
      ${user ? "" : `<p class="hint">${T("Tip: create a free account and save your drone, you won't have to answer again.", "Astuce : créez un compte gratuit et enregistrez votre drone, vous n'aurez plus à répondre.")} <a href="${FL.langRoot}account.html">${t("account")} →</a></p>`}
      <div class="checker-out" aria-live="polite"></div>`;
    const f = root.querySelector("form"), out = root.querySelector(".checker-out"), info = root.querySelector(".drone-info");
    f.res.value = resDefault;
    f.drone.value = mine.length ? "u:" + mine[0].id : "m:dji-mini-4-pro";
    if (!fixed) f.country.value = root.dataset.default || "ES";
    const qs = new URLSearchParams(location.search);
    if (!fixed && qs.get("c") && byIso[qs.get("c")]) f.country.value = qs.get("c");
    if (qs.get("d") && mine.some(d => d.id === qs.get("d"))) f.drone.value = "u:" + qs.get("d");
    const pre = root.dataset.drone || qs.get("m");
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
      const href = c.slug ? `${FL.langRoot}countries/${c.slug}.html` : "";
      out.innerHTML = `<h3>${t("checklistFor")} ${esc(L(c.name))}${d.name ? ` · ${esc(d.name)}` : ""}</h3><ul class="checklist">` +
        items.map(i => `<li class="st-${i.state}"><strong>${esc(i.title)}</strong><span>${i.body}</span>${stepHtml(i.step)}</li>`).join("") + `</ul>` +
        `<p class="legend-mini"><span class="st-todo">${T("to do", "à faire")}</span> <span class="st-warn">${T("be careful", "attention")}</span> <span class="st-ok">${T("nothing to do", "rien à faire")}</span> <span class="st-info">${T("good to know", "bon à savoir")}</span></p>` +
        (!fixed && href ? `<p class="more"><a class="btn" href="${href}">${t("fullDetails")} – ${esc(L(c.name))} →</a></p>` : "") +
        `<p><button class="btn ghost sm print" type="button" data-print>🖨 ${T("Print / save as PDF", "Imprimer / enregistrer en PDF")}</button></p>`;
      out.insertAdjacentHTML("afterbegin", `<p class="print-head"><strong>CanIDrone</strong> · ${esc(L(c.name))}${d.name ? " · " + esc(d.name) : ""} · ${new Date().toLocaleDateString(FL.lang)}</p>`);
      out.querySelector("[data-print]").onclick = () => window.print();
    }
    f.addEventListener("change", update); update();
    root.flSet = iso => { if (f.country) { f.country.value = iso; update(); } };
  }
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
        <label>1. ${T("Add the countries of your trip", "Ajoutez les pays du voyage")}<span class="trip-add"><select name="pick"><option value="">${T("Choose a country…", "Choisir un pays…")}</option>${opts}</select></span></label>
        <div class="trip-chips" aria-live="polite"></div>
        <label>2. ${T("Which drone do you have?", "Quel drone avez-vous ?")}<select name="drone">
          ${mine.length ? `<optgroup label="${T("My drones", "Mes drones")}">${mine.map(d => `<option value="u:${d.id}">${esc(d.name)}</option>`).join("")}</optgroup>` : ""}${models}</select></label>
        <label>3. ${T("Which country do you live in?", "Dans quel pays habitez-vous ?")}<select name="res">${opts}</select></label>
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
      out.innerHTML = `<h3>${T("Your trip", "Votre voyage")} · ${esc(d.name)}</h3><ul class="checklist">` +
        items.map(i => `<li class="st-${i.state}"><strong>${esc(i.title)}</strong><em class="where">📍 ${esc(names(i.where))}</em><span>${i.body}</span>${stepHtml(i.step)}</li>`).join("") + `</ul>` +
        `<p class="legend-mini"><span class="st-todo">${T("to do", "à faire")}</span> <span class="st-warn">${T("be careful", "attention")}</span> <span class="st-ok">${T("nothing to do", "rien à faire")}</span> <span class="st-info">${T("good to know", "bon à savoir")}</span></p>` +
        `<p><button class="btn ghost sm print" type="button" data-print>🖨 ${T("Print / save as PDF", "Imprimer / enregistrer en PDF")}</button></p>`;
      out.insertAdjacentHTML("afterbegin", `<p class="print-head"><strong>CanIDrone</strong> · ${esc(list.map(i => L(byIso[i].name)).join(", "))} · ${esc(d.name)} · ${new Date().toLocaleDateString(FL.lang)}</p>`);
      out.querySelector("[data-print]").onclick = () => window.print();
      const u = new URL(location.href); u.searchParams.set("c", list.join(",")); history.replaceState(null, "", u);
    }
    f.pick.onchange = () => { const v = f.pick.value; if (v && !list.includes(v)) list.push(v); f.pick.value = ""; update(); };
    f.drone.onchange = update; f.res.onchange = update;
    update();
  }
  FL.renderCheckers = () => { document.querySelectorAll("[data-checker]").forEach(render); document.querySelectorAll("[data-trip]").forEach(renderTrip); };
})();
