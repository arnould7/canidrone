/* Step-by-step guide on each country page: from today to the flight, in order.
   It follows the checklist above it (same drone, same country of residence) and shows each step with its link,
   price, time, what to have ready, and a box to tick. The screen-by-screen detail of a form is Premium. */
window.FL = window.FL || {};
(function () {
  const { L, esc } = FL;
  const fr = FL.lang === "fr";
  const T = (en, frs) => (fr ? frs : en);
  let detail = null;
  const loadDetail = async () => detail || (detail = await fetch(FL.root + "assets/guide_detail.json").then(r => r.ok ? r.json() : {}).catch(() => ({})));

  // How many days ahead a step needs, read from its English "time" text ("Allow several weeks", "About 10 min"…)
  function leadDays(sp) {
    const s = sp && sp.time && (sp.time.en || "").toLowerCase(); if (!s) return 0;
    const n = (s.match(/(\d+)/) || [])[1], few = /several|few/.test(s);
    if (/month/.test(s)) return (+n || 1) * 30;
    if (/week/.test(s)) return few ? 21 : (+n || 1) * 7;
    if (/day/.test(s)) return few ? 7 : Math.max(7, +n || 1);
    return 0;
  }
  const lead = d => d >= 60 ? T(`${Math.round(d / 30)} months`, `${Math.round(d / 30)} mois`) : d >= 14 ? T(`${Math.round(d / 7)} weeks`, `${Math.round(d / 7)} semaines`) : T(`${d} days`, `${d} jours`);

  // What to have at hand, guessed from the kind of step (a hint, not an official list)
  function kit(it) {
    const s = ((it.title || "") + " " + ((it.step && (it.step.name + " " + L(it.step.label || { en: "", fr: "" }))) || "")).toLowerCase();
    const paid = it.step && it.step.cost && !/free|gratuit/i.test(L(it.step.cost));
    const k = [];
    if (/permit|authori|approval|autoris|sarpas|permission/.test(s)) k.push(T("Passport", "Passeport"), T("Drone model, serial number and weight", "Modèle, numéro de série et poids du drone"), T("Insurance certificate", "Attestation d'assurance"), T("Dates and places of your flights", "Dates et lieux de tes vols"));
    else if (/test|exam|quiz|course|trust|a1\/a3|flyer|formation|examen/.test(s)) k.push(T("ID card or passport", "Carte d'identité ou passeport"), T("An email address", "Une adresse e-mail"), T("About an hour of quiet", "Environ une heure au calme"));
    else if (/regist|sign up|inscri|enregistr|operator|dips|nbtc|sisant|caat/.test(s)) k.push(T("Passport", "Passeport"), T("Drone model and serial number (on the drone, often under the battery)", "Modèle et numéro de série du drone (sur le drone, souvent sous la batterie)"), T("An email address", "Une adresse e-mail"));
    if (paid) k.push(T("A bank card", "Une carte bancaire"));
    return k;
  }
  const tags = sp => {
    if (!sp) return "";
    const b = [];
    if (sp.cost) b.push(`<b class="tag ${/free|gratuit/i.test(L(sp.cost)) ? "tag-free" : ""}">💶 ${esc(L(sp.cost))}</b>`);
    if (sp.time) b.push(`<b class="tag">⏱ ${esc(L(sp.time))}</b>`);
    if (sp.valid) b.push(`<b class="tag">📅 ${esc(L(sp.valid))}</b>`);
    return b.length ? `<div class="tags">${b.join("")}</div>` : "";
  };
  const go = sp => sp && sp.url ? `<a class="btn sm go" href="${esc(sp.url)}" target="_blank" rel="noopener">${sp.unofficial ? T("Open", "Ouvrir") : T("Go to the official site", "Aller sur le site officiel")} – ${esc(sp.name)} ↗</a>` : "";
  const hash = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };

  function render(root, ev) {
    const { iso, c, d, items } = ev;
    const KEY = "cid_guide_" + iso; let done = {}; try { done = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    const by = k => items.filter(i => i.kind === k || (k === "customs" && i.kind && i.kind.startsWith("customs_")));
    const paper = by("paper").filter(i => i.state !== "ok"), okPaper = by("paper").filter(i => i.state === "ok");
    const permit = by("customs").filter(i => i.kind !== "customs_check" && i.kind !== "customs_ban" && i.state !== "stop");
    const stops = items.filter(i => i.state === "stop");
    const ins = by("ins")[0], bat = by("battery")[0], map = by("map")[0], basic = by("basic")[0], cust = by("customs")[0];
    const local = by("local"), early = by("early"), prep = by("prep");
    const perFlight = paper.filter(i => /each flight|every flight|chaque vol/i.test(i.body));
    const days = Math.max(0, ...paper.map(i => leadDays(i.step)), ...early.map(i => i.lead || 0));
    const dets = [];
    let n = 0;
    const step = (it, tick, extra = "") => {
      const id = hash(it.kind === "early" ? it.body : it.title); n++;
      const kt = it.step && tick ? kit(it) : [];
      const dx = tick || it.state === "warn" ? detailFor(it, c, iso) : null; if (dx) dets.push(dx);
      const det = !dx ? "" : dx.kind === "mail" ? `<button type="button" class="btn ghost sm pro-btn free gd-det" data-det="${dets.length - 1}">✉️ <span>${T("Request ready to send", "Demande toute prête")}</span> <span class="pro-star" aria-hidden="true">★</span></button>`
        : `<button type="button" class="btn ghost sm pro-btn free gd-det" data-det="${dets.length - 1}">📋 <span>${T("Screen by screen", "Écran par écran")}</span> <span class="pro-star" aria-hidden="true">★</span></button>`;
      return `<li class="gd-step st-${it.state}${tick && done[id] ? " gd-ok" : ""}">
        ${tick ? `<label class="gd-tick"><input type="checkbox" data-id="${id}"${done[id] ? " checked" : ""}><span class="sr">${T("Done", "Fait")}</span></label>` : `<span class="gd-dot" aria-hidden="true"></span>`}
        <div class="gd-body"><strong>${esc(it.title)}</strong><p>${it.body}</p>${tags(it.step)}
        ${it.step && it.step.note ? `<p class="step-note">${esc(L(it.step.note))}</p>` : ""}${it.step && it.step.src === "guide" ? `<p class="step-src">${T("Price taken from a specialised guide: confirm it on the official site.", "Prix relevé sur un guide spécialisé : à confirmer sur le site officiel.")}</p>` : ""}
        ${kt.length ? `<p class="gd-kit"><span>${T("Have at hand:", "À avoir sous la main :")}</span> ${kt.map(esc).join(" · ")}</p>` : ""}
        ${extra}<div class="gd-act">${go(it.step)}${det}</div></div></li>`;
    };
    const own = (title, body, state = "info", tick = true, extra = "") => step({ title, body: esc(body), state }, tick, extra);
    const ph = (ico, title, when, inner) => inner ? `<li class="gd-phase"><div class="gd-ph-head"><span class="gd-ico" aria-hidden="true">${ico}</span><div><h3>${title}</h3>${when ? `<p class="gd-when">${when}</p>` : ""}</div></div><ol class="gd-steps">${inner}</ol></li>` : "";

    // 1. before leaving: the paperwork, in the checklist order
    const before = stops.filter(i => i.kind === "paper").map(i => step(i, false)).join("") +
      paper.filter(i => i.state !== "stop").map(i => step(i, i.state === "todo" || i.state === "warn")).join("") +
      permit.map(i => step(i, true)).join("") + early.map(i => step(i, true)).join("") +
      (ins && ins.state !== "ok" ? step(ins, ins.state === "todo") : "") +
      okPaper.map(i => step(i, false)).join("");
    const when1 = stops.length ? T("Read the red step first: drones are banned or very restricted here.", "Lis d'abord l'étape en rouge : les drones sont interdits ou très limités ici.")
      : paper.some(i => i.state === "todo" || i.state === "warn") || early.length
      ? (days ? T(`Start at least ${lead(days + 7)} before you leave: the longest step takes about ${lead(days)}.`, `Commence au moins ${lead(days + 7)} avant le départ : l'étape la plus longue prend environ ${lead(days)}.`)
        : T("Start at least a week before you leave: each step takes minutes, but keep some margin.", "Commence au moins une semaine avant le départ : chaque étape prend quelques minutes, mais garde de la marge."))
      : T("Nothing to do online for this drone.", "Rien à faire en ligne pour ce drone.");
    // 2. packing
    const hasPapers = paper.some(i => i.state === "todo") || items.some(i => i.done);
    const pack = (hasPapers ? own(T("Keep your certificates and numbers on your phone, plus a paper copy", "Garde tes certificats et numéros sur ton téléphone, plus une copie papier"),
      T("Police or customs may ask for them. A screenshot works offline.", "La police ou la douane peuvent les demander. Une capture d'écran marche sans réseau.")) : "") +
      (["eu", "uk", "us", "ca", "jp"].includes(c.regime) && paper.some(i => i.state === "todo" && i.step && /regist|operator|inscri|enregistr/i.test(i.title)) ?
        own(T("Stick your number on the drone", "Colle ton numéro sur le drone"), T("Once you have your registration number, write it or stick it on the outside of the drone, where it can be read.", "Une fois ton numéro reçu, écris-le ou colle-le à l'extérieur du drone, là où on peut le lire.")) : "") +
      prep.map(i => step(i, true)).join("") +
      (ins && ins.state !== "ok" ? own(T("Take your insurance certificate", "Emporte ton attestation d'assurance"), T("On your phone or on paper: it must say that it covers drones.", "Sur ton téléphone ou sur papier : elle doit dire qu'elle couvre les drones.")) : "") +
      (stops.length || (!FL.premium.on && !FL.premium.free("sheet")) ? "" : own(T("Print the customs and police sheet in the local language", "Imprime la fiche douane et police dans la langue du pays"), T("It explains in the local language that you are a tourist with a leisure drone and lists your papers.", "Elle explique dans la langue du pays que tu es un touriste avec un drone de loisir et liste tes papiers."), "info", true,
        `<div class="gd-act"><button type="button" class="btn ghost sm pro-btn free" data-gd-sheet>🛂 <span>${FL.t("csBtn")}</span> <span class="pro-star" aria-hidden="true">★</span></button></div>`));
    // 3. airport
    const air = (bat ? step(bat, true, `<div class="gd-act"><button type="button" class="btn ghost sm pro-btn free" data-gd-bat>🔋 <span>${FL.t("btBtn")}</span> <span class="pro-star" aria-hidden="true">★</span></button></div>`) : "") +
      own(T("Drone and batteries in your cabin bag", "Drone et batteries dans ton bagage cabine"), T("Easiest: everything in the cabin. Some airlines refuse the drone in the hold, and spare batteries are never allowed there.", "Le plus simple : tout en cabine. Certaines compagnies refusent le drone en soute, et les batteries de rechange n'y sont jamais acceptées."), "info", false);
    // 4. arrival
    const arr = cust ? step(cust, false) : own(T("Customs: no special drone rule found", "Douane : pas de règle drone spéciale relevée"), T("The drone goes through like normal luggage. Keep your papers at hand in case you are asked about it.", "Le drone passe comme un bagage normal. Garde tes papiers à portée de main au cas où on te pose des questions."), "ok", false);
    // 5. before each flight
    const flight = perFlight.map(i => step({ state: "todo", title: T("Flight authorisation, before each flight", "Autorisation de vol, avant chaque vol"),
        body: esc(T("This country asks for one before each flight, on the site of this step:", "Ce pays en demande une avant chaque vol, sur le site de cette étape :")) + `</p><p class="gd-ref">${esc(i.title)}` }, false)).join("") +
      (map ? step(map, false) : "") + local.map(i => step(i, false)).join("") +
      own(T("Check the wind and the light", "Regarde le vent et la lumière"), T("Wind at the drone's height, gusts, rain and sunset time for the exact place.", "Vent à la hauteur du drone, rafales, pluie et heure du coucher du soleil pour l'endroit exact."), "info", false,
        `<div class="gd-act"><a class="btn ghost sm pro-btn" href="${FL.langRoot}here.html">📍 <span>${FL.t("hrLockT")}</span> <span class="pro-star" aria-hidden="true">★</span></a></div>`);
    // 6. in flight
    const fly = basic ? step(basic, false) : own(T("The basic rules almost everywhere", "Les règles de base presque partout"), T("Keep the drone in sight, never over crowds, far from airports, military sites and people who did not agree. Respect the country's maximum height (often 120 m).", "Garde le drone en vue, jamais au-dessus d'une foule, loin des aéroports, des sites militaires et des gens qui ne sont pas d'accord. Respecte la hauteur maximale du pays (souvent 120 m)."), "info", false);
    // 7. after: tell the community
    const after = own(T("Tell the next pilots how it went", "Raconte aux prochains pilotes comment ça s'est passé"), T("Customs, police, the best spots: your experience is what others look for before leaving. Each country you fly in adds a stamp to your drone passport.", "Douane, police, meilleurs spots : ton expérience, c'est ce que les autres cherchent avant de partir. Chaque pays où tu voles ajoute un tampon à ton passeport drone."), "info", false,
      `<div class="gd-act"><a class="btn sm" href="${c.slug ? FL.langRoot + "countries/" + c.slug + ".html" : ""}#community">✍️ <span>${T("Share my experience", "Raconter mon expérience")}</span></a> <a class="btn ghost sm" href="${FL.langRoot}feed.html">🚁 <span>${T("Post a flight", "Poster un vol")}</span></a></div>`);

    const stop = stops.length ? `<p class="gd-stop">⛔ <span class="gd-stop-t">${T("With this drone, the safest is to travel without it.", "Avec ce drone, le plus sûr est de voyager sans lui.")}</span> <span>${T("Read the red steps below first.", "Lis d'abord les étapes en rouge ci-dessous.")}</span></p>` : "";
    root.innerHTML = `<p class="print-head"><strong>CanIDrone</strong> · ${esc(L(c.name))}${d.name ? " · " + esc(d.name) : ""} · ${new Date().toLocaleDateString(FL.lang)}</p>
      <h2>${T("Your checklist, step by step", "Ta checklist, étape par étape")}</h2>
      <p class="muted"><span>${T("For", "Pour")} ${esc(d.name || T("your drone", "ton drone"))}</span> · <span>${esc(L(c.name))}</span></p>
      ${stop}<p class="gd-progress" aria-live="polite"></p>
      <ol class="gd-phases">${ph("🗓", T("Before you leave", "Avant de partir"), when1, before)}${ph("🧳", T("Packing", "En faisant ta valise"), "", pack)}${ph("✈️", T("At the airport", "À l'aéroport"), "", air)}
      ${ph("🛂", T("On arrival", "À l'arrivée"), "", arr)}${ph("📍", T("On site, before each flight", "Sur place, avant chaque vol"), "", flight)}${ph("🚁", T("In flight", "En vol"), "", fly)}${ph("💬", T("After the trip", "Après le voyage"), "", after)}</ol>
      <p class="note">${T("The guide follows the official sources listed at the bottom of the page. The 'have at hand' lists are practical advice, not official lists.", "Le guide suit les sources officielles listées en bas de page. Les listes « à avoir sous la main » sont des conseils pratiques, pas des listes officielles.")}</p>
      <p class="row-actions"><button class="btn ghost sm print" type="button" data-print>🖨 ${T("Print / save as PDF", "Imprimer / enregistrer en PDF")}</button></p>`;
    root.querySelector("[data-print]").onclick = () => window.print();
    const prog = root.querySelector(".gd-progress");
    const count = () => { const b = root.querySelectorAll(".gd-tick input"), k = [...b].filter(x => x.checked).length; prog.innerHTML = b.length ? `<span class="gd-bar"><i style="width:${Math.round(100 * k / b.length)}%"></i></span> <span>${T(`${k} of ${b.length} done`, `${k} sur ${b.length} faites`)}</span>` : ""; };
    root.querySelectorAll(".gd-tick input").forEach(x => x.onchange = () => {
      done[x.dataset.id] = x.checked; if (!x.checked) delete done[x.dataset.id];
      try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {}
      x.closest(".gd-step").classList.toggle("gd-ok", x.checked); count();
    });
    count();
    root.querySelectorAll("[data-gd-sheet]").forEach(b => b.onclick = () => FL.openSheet(iso, d));
    root.querySelectorAll("[data-gd-bat]").forEach(b => b.onclick = () => FL.openBatteries());
    root.querySelectorAll("[data-det]").forEach(b => b.onclick = () => openDetail(dets[+b.dataset.det], ev));
  }

  // ----- which Premium detail goes with a step -----
  const D = window.FLYLEGAL;
  const isEU = i => D.eu.includes(i) || ["NO", "IS", "LI", "CH"].includes(i);
  const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
  function reqType(en) {
    if (/import permit/i.test(en)) return "import";
    if (/notify|report each flight/i.test(en)) return "notify";
    if (/permit|authori[sz]ation|approval|clearance|permission/i.test(en)) return "permit";
    if (/^register/i.test(en)) return "register";
    return "ask";
  }
  function detailFor(it, c, iso) {
    const sp = it.step;
    if (sp && sp.key) {
      const k = (sp.iso || iso) + ":" + sp.key, a = detail && detail._alias && detail._alias[k];
      if (detail && detail[k]) return { kind: "screens", x: detail[k] };
      if (a && detail[a]) return { kind: "screens", x: detail[a] };
      if ((sp.key === "register" || sp.key === "a1a3") && isEU(sp.iso || iso)) return { kind: "eu", key: sp.key, sp, iso: sp.iso || iso };
      if (/^mailto:/i.test(sp.url) || EMAIL.test(sp.name || "")) return { kind: "mail", type: "permit", sp, c, it };
      return null;
    }
    if (c.regime !== "gen" || it.kind !== "paper" || !(it.state === "todo" || it.state === "warn")) return null;
    const src = (c.todo || []).find(x => L(x.title) === it.title);
    if (!src) return null;
    return { kind: "mail", type: reqType(src.title.en), c, it, src };
  }

  // Same screens in every European country (EU regulation 2019/947), with the country's own site, price and notes
  function euDetail(dx) {
    const sp = dx.sp, cname = L((FL.countryFor(dx.iso) || {}).name) || dx.iso, t = (en, frs) => ({ en, fr: frs });
    const cost = sp.cost ? L(sp.cost) : "", free = /free|gratuit/i.test(cost);
    const site = t("Open the official site", "Ouvre le site officiel");
    const note = sp.note ? [sp.note] : [];
    if (dx.key === "register") return {
      title: { en: `Operator registration – ${cname}`, fr: `Inscription comme exploitant – ${cname}` },
      intro: t("Required from 250 g, or for a drone with a camera (except toys). Done once, in your country of residence: the number is valid in all of Europe.", "Obligatoire dès 250 g, ou pour un drone avec caméra (sauf jouets). Une seule fois, dans ton pays de résidence : le numéro est valable dans toute l'Europe."),
      url: sp.url, checked: "2026-12-16",
      screens: [
        { t: site, f: [{ en: sp.name, fr: sp.name }, ...note] },
        { t: t("Create your account", "Crée ton compte"), f: [t("With your email and a password. Some countries use their national digital identity login instead.", "Avec ton e-mail et un mot de passe. Certains pays passent à la place par leur identité numérique nationale.")] },
        { t: t("Your details", "Tes informations"), f: [t("The EU rules list what is asked: full name and date of birth, address, email and phone number.", "Les règles européennes listent ce qui est demandé : nom complet et date de naissance, adresse, e-mail et téléphone."), t("The insurance policy number, if your country requires insurance.", "Le numéro de ta police d'assurance, si ton pays exige une assurance.")] },
        { t: t("Payment", "Paiement"), f: [cost ? (free ? t("Free in this country.", "Gratuit dans ce pays.") : { en: cost, fr: cost }) : t("The price is shown on the site before you pay.", "Le prix est affiché sur le site avant de payer.")] },
        { t: t("Your operator number", "Ton numéro d'exploitant"), f: [t("It starts with your country's 3-letter code, then 12 characters, plus 3 secret characters.", "Il commence par le code à 3 lettres de ton pays, puis 12 caractères, plus 3 caractères secrets."), t("Stick it on every drone WITHOUT the 3 secret characters.", "Colle-le sur chaque drone SANS les 3 caractères secrets."), t("Type the full number, secret characters included, into the drone's app for its electronic ID (Remote ID, drones labelled C1, C2, C3).", "Tape le numéro complet, caractères secrets compris, dans l'appli du drone pour son identité électronique (Remote ID, drones marqués C1, C2, C3).")] }],
      traps: [t("Never register a second time in the country you visit: one number per person, valid in the EU, Norway, Iceland, Liechtenstein and Switzerland.", "Ne t'inscris jamais une deuxième fois dans le pays visité : un numéro par personne, valable dans l'UE, en Norvège, en Islande, au Liechtenstein et en Suisse."),
        t("You live outside Europe? Register in the first European country where you will fly.", "Tu vis hors d'Europe ? Inscris-toi dans le premier pays européen où tu voleras."),
        ...(sp.valid ? [t("Check that it is still valid on your travel dates.", "Vérifie qu'il est encore valable à tes dates de voyage."), sp.valid] : [])],
      sources: [{ name: "EUR-Lex – Regulation (EU) 2019/947", url: "https://eur-lex.europa.eu/eli/reg_impl/2019/947/oj" }, { name: "EASA – Open category", url: "https://www.easa.europa.eu/en/domains/drones-air-mobility/operating-drone/open-category-low-risk-civil-drones" }, { name: sp.name, url: sp.url }]
    };
    return {
      title: { en: `A1/A3 online test – ${cname}`, fr: `Examen en ligne A1/A3 – ${cname}` },
      intro: t("Required from 250 g. An online course and a multiple-choice test, valid 5 years in all of Europe.", "Obligatoire dès 250 g. Une formation en ligne et un QCM, valables 5 ans dans toute l'Europe."),
      url: sp.url, checked: "2026-12-16",
      screens: [
        { t: site, f: [{ en: sp.name, fr: sp.name }, ...note] },
        { t: t("Sign in", "Connecte-toi"), f: [t("Often with the same account as your operator registration.", "Souvent avec le même compte que ton inscription comme exploitant.")] },
        { t: t("The online course", "La formation en ligne"), f: [t("The 9 subjects set by the EU: air safety, airspace restrictions, aviation rules, human limits, operational procedures, general knowledge of drones, privacy and data protection, insurance, security.", "Les 9 thèmes fixés par l'UE : sécurité aérienne, restrictions d'espace aérien, règles aériennes, limites humaines, procédures opérationnelles, connaissances générales sur les drones, vie privée et protection des données, assurance, sûreté.")] },
        { t: t("The test", "L'examen"), f: [t("At least 40 multiple-choice questions on these subjects. You pass with 75% of correct answers.", "Au moins 40 questions à choix multiples sur ces thèmes. Tu réussis avec 75 % de bonnes réponses."), ...(sp.time ? [sp.time] : [])] },
        { t: t("Your certificate", "Ton certificat"), f: [t("Download the PDF and keep it on your phone: police may ask for it.", "Télécharge le PDF et garde-le sur ton téléphone : la police peut le demander."), ...(cost ? [free ? t("Free in this country.", "Gratuit dans ce pays.") : { en: cost, fr: cost }] : [])] }],
      traps: [t("Take it in your country of residence: the certificate is valid everywhere in Europe.", "Passe-le dans ton pays de résidence : le certificat est valable partout en Europe."),
        t("With a C2 drone, flying close to people needs a second certificate (A2) with an extra exam.", "Avec un drone C2, voler près des gens demande un second certificat (A2) avec un examen en plus.")],
      sources: [{ name: "EUR-Lex – Regulation (EU) 2019/947", url: "https://eur-lex.europa.eu/eli/reg_impl/2019/947/oj" }, { name: "EASA – Open category", url: "https://www.easa.europa.eu/en/domains/drones-air-mobility/operating-drone/open-category-low-risk-civil-drones" }, { name: sp.name, url: sp.url }]
    };
  }

  async function openDetail(dx, ev) {
    const pro = await FL.premium.get();
    if (!pro.active && !FL.premium.free("guide")) {
      FL.modal(dx.kind === "mail" ? FL.premium.lock(T("Request ready to send", "Demande toute prête"), T("The email to the authority written for you in its language, filled in with your drone and your trip, with the list of documents to attach.", "L'e-mail à l'autorité rédigé pour toi dans sa langue, rempli avec ton drone et ton voyage, avec la liste des pièces à joindre."))
        : FL.premium.lock(T("Screen-by-screen guide", "Guide écran par écran"), T("Every screen of the official form, what to type in each field, and the traps that get applications refused.", "Chaque écran du formulaire officiel, quoi mettre dans chaque champ, et les pièges qui font refuser une demande.")));
      return;
    }
    if (dx.kind === "mail") return FL.openRequest(dx, ev);
    const x = dx.kind === "eu" ? euDetail(dx) : dx.x; if (!x) return;
    const day = new Date(x.checked).toLocaleDateString(document.documentElement.lang || FL.lang, { day: "numeric", month: "long", year: "numeric" });
    FL.modal(`<div class="gd-detail-box">${FL.premium.on ? `<p class="pro-badge"><span aria-hidden="true">★</span> Premium</p>` : ""}<h2>${esc(L(x.title))}</h2>${x.intro ? `<p class="gd-intro">${esc(L(x.intro))}</p>` : ""}
      <ol class="gd-detail">${x.screens.map(s => `<li><strong>${esc(L(s.t))}</strong>${s.f ? `<ul>${s.f.map(f => `<li>${esc(L(f))}</li>`).join("")}</ul>` : ""}${s.tip ? `<p class="gd-tip"><span aria-hidden="true">💡</span> <span>${esc(L(s.tip))}</span></p>` : ""}</li>`).join("")}</ol>
      ${x.traps && x.traps.length ? `<h3>⚠️ <span>${T("Traps to avoid", "Pièges à éviter")}</span></h3><ul class="gd-traps">${x.traps.map(f => `<li>${esc(L(f))}</li>`).join("")}</ul>` : ""}
      <p class="gd-go"><a class="btn sm go" href="${esc(x.url)}" target="_blank" rel="noopener">${T("Official site", "Site officiel")} ↗</a></p>
      <p class="note"><span>${T("Checked on", "Vérifié le")}</span> <span translate="no">${esc(day)}</span>. <span>${T("Screens can change: if something differs, follow the official site.", "Les écrans peuvent changer : si quelque chose diffère, suis le site officiel.")}</span></p>
      ${x.sources ? `<p class="note"><span>${T("Sources", "Sources")}</span> : ${x.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener" translate="no">${esc(s.name)}</a>`).join(" · ")}</p>` : ""}</div>`);
  }

  const roots = () => document.querySelectorAll("[data-guide]");
  document.addEventListener("fl:check", async ev => {
    const list = [...roots()].filter(r => r.dataset.country === ev.detail.iso); if (!list.length) return;
    await loadDetail(); list.forEach(r => render(r, ev.detail));
  });
})();

/* Premium: the request to the authority, written for the visitor in the authority's language */
(function () {
  const { L, esc } = FL;
  const fr = FL.lang === "fr";
  const T = (en, frs) => (fr ? frs : en);
  const D = window.FLYLEGAL;
  const EM = {
    en: { subj: { permit: "Request for a drone flight permit – tourist visit", register: "Drone registration – tourist visit", ask: "Flying a drone as a tourist – question", import: "Temporary import of a leisure drone – request", notify: "Notification of a leisure drone flight" },
      hello: "Dear Sir or Madam,", intro: "I am a tourist and I will visit {country} from {from} to {to}.",
      ask: { permit: "I would like to fly my drone for leisure photography only, with no commercial use. Could you please tell me how to obtain a flight permit, and send me the application form if there is one?",
        register: "I would like to register my drone before flying it for leisure, as your rules require. Could you please tell me how a visitor can do it, and send me the form if there is one?",
        ask: "I would like to fly my drone for leisure only. Could you please tell me what a visitor must do before flying (registration, permit, insurance), and whether a drone may be brought into the country temporarily?",
        import: "I would like to bring my drone into the country temporarily for leisure photography, and take it back with me when I leave. Could you please tell me how to obtain the import authorisation and which documents you need?",
        notify: "As your rules require, I am notifying you of my drone flight below, for leisure photography only." },
      head: "My details:", name: "Name", nat: "Nationality", pass: "Passport number", drone: "Drone", serial: "Serial number", places: "Places", dates: "Dates", ins: "Insurance",
      rules: "I will follow all your rules: daylight only, drone always in sight, far from airports, crowds and sensitive sites.",
      att: "Attached:", docs: { pass: "a copy of my passport", ins: "my insurance certificate", photo: "a photo of the drone showing its serial number", cert: "my drone registration and pilot certificate from my country" },
      thanks: "Thank you in advance for your help.", bye: "Kind regards," },
    fr: { subj: { permit: "Demande d'autorisation de vol de drone – séjour touristique", register: "Enregistrement d'un drone – séjour touristique", ask: "Vol de drone en tant que touriste – question", import: "Importation temporaire d'un drone de loisir – demande", notify: "Déclaration d'un vol de drone de loisir" },
      hello: "Madame, Monsieur,", intro: "Je suis touriste et je séjournerai dans votre pays ({country}) du {from} au {to}.",
      ask: { permit: "Je souhaite faire voler mon drone uniquement pour de la photographie de loisir, sans usage commercial. Pourriez-vous m'indiquer comment obtenir une autorisation de vol, et m'envoyer le formulaire s'il en existe un ?",
        register: "Je souhaite enregistrer mon drone avant de le faire voler pour mes loisirs, comme vos règles le demandent. Pourriez-vous m'indiquer comment un visiteur peut le faire, et m'envoyer le formulaire s'il en existe un ?",
        ask: "Je souhaite faire voler mon drone uniquement pour mes loisirs. Pourriez-vous m'indiquer ce qu'un visiteur doit faire avant de voler (enregistrement, autorisation, assurance), et si un drone peut entrer temporairement dans le pays ?",
        import: "Je souhaite entrer temporairement dans le pays avec mon drone pour de la photographie de loisir, et repartir avec lui. Pourriez-vous m'indiquer comment obtenir l'autorisation d'importation et quels documents vous sont nécessaires ?",
        notify: "Comme vos règles le demandent, je vous déclare ci-dessous mon vol de drone, uniquement pour de la photographie de loisir." },
      head: "Mes informations :", name: "Nom", nat: "Nationalité", pass: "Numéro de passeport", drone: "Drone", serial: "Numéro de série", places: "Lieux", dates: "Dates", ins: "Assurance",
      rules: "Je respecterai toutes vos règles : vol de jour uniquement, drone toujours à vue, loin des aéroports, de la foule et des sites sensibles.",
      att: "Pièces jointes :", docs: { pass: "une copie de mon passeport", ins: "mon attestation d'assurance", photo: "une photo du drone montrant son numéro de série", cert: "l'enregistrement de mon drone et mon certificat de pilote de mon pays" },
      thanks: "Je vous remercie par avance pour votre aide.", bye: "Cordialement," },
    es: { subj: { permit: "Solicitud de permiso de vuelo de dron – visita turística", register: "Registro de un dron – visita turística", ask: "Volar un dron como turista – consulta", import: "Importación temporal de un dron recreativo – solicitud", notify: "Notificación de un vuelo recreativo de dron" },
      hello: "Estimados señores:", intro: "Soy turista y visitaré {country} del {from} al {to}.",
      ask: { permit: "Me gustaría volar mi dron solo para fotografía recreativa, sin uso comercial. ¿Podrían indicarme cómo obtener un permiso de vuelo y enviarme el formulario si existe?",
        register: "Me gustaría registrar mi dron antes de volarlo de forma recreativa, como exigen sus normas. ¿Podrían indicarme cómo puede hacerlo un visitante y enviarme el formulario si existe?",
        ask: "Me gustaría volar mi dron solo de forma recreativa. ¿Podrían indicarme qué debe hacer un visitante antes de volar (registro, permiso, seguro) y si se puede entrar temporalmente al país con un dron?",
        import: "Me gustaría entrar temporalmente al país con mi dron para fotografía recreativa y llevármelo al salir. ¿Podrían indicarme cómo obtener la autorización de importación y qué documentos necesitan?",
        notify: "Como exigen sus normas, les notifico a continuación mi vuelo de dron, solo para fotografía recreativa." },
      head: "Mis datos:", name: "Nombre", nat: "Nacionalidad", pass: "Número de pasaporte", drone: "Dron", serial: "Número de serie", places: "Lugares", dates: "Fechas", ins: "Seguro",
      rules: "Respetaré todas sus normas: solo de día, dron siempre a la vista, lejos de aeropuertos, multitudes y lugares sensibles.",
      att: "Adjunto:", docs: { pass: "una copia de mi pasaporte", ins: "mi certificado de seguro", photo: "una foto del dron con su número de serie", cert: "el registro de mi dron y mi certificado de piloto de mi país" },
      thanks: "Muchas gracias de antemano por su ayuda.", bye: "Atentamente," },
    pt: { subj: { permit: "Pedido de autorização de voo de drone – visita turística", register: "Registo de um drone – visita turística", ask: "Voar um drone como turista – pergunta", import: "Importação temporária de um drone de lazer – pedido", notify: "Notificação de um voo de drone de lazer" },
      hello: "Exmos. Senhores,", intro: "Sou turista e vou visitar {country} de {from} a {to}.",
      ask: { permit: "Gostaria de voar o meu drone apenas para fotografia de lazer, sem uso comercial. Poderiam indicar-me como obter uma autorização de voo e enviar-me o formulário, se existir?",
        register: "Gostaria de registar o meu drone antes de o voar para lazer, como exigem as vossas regras. Poderiam indicar-me como um visitante o pode fazer e enviar-me o formulário, se existir?",
        ask: "Gostaria de voar o meu drone apenas para lazer. Poderiam indicar-me o que um visitante deve fazer antes de voar (registo, autorização, seguro) e se um drone pode entrar temporariamente no país?",
        import: "Gostaria de entrar temporariamente no país com o meu drone para fotografia de lazer e levá-lo comigo à saída. Poderiam indicar-me como obter a autorização de importação e que documentos são necessários?",
        notify: "Como exigem as vossas regras, notifico abaixo o meu voo de drone, apenas para fotografia de lazer." },
      head: "Os meus dados:", name: "Nome", nat: "Nacionalidade", pass: "Número do passaporte", drone: "Drone", serial: "Número de série", places: "Locais", dates: "Datas", ins: "Seguro",
      rules: "Cumprirei todas as vossas regras: apenas de dia, drone sempre à vista, longe de aeroportos, multidões e locais sensíveis.",
      att: "Em anexo:", docs: { pass: "uma cópia do meu passaporte", ins: "o meu certificado de seguro", photo: "uma foto do drone com o número de série", cert: "o registo do meu drone e o meu certificado de piloto do meu país" },
      thanks: "Agradeço desde já a vossa ajuda.", bye: "Com os melhores cumprimentos," },
    it: { subj: { permit: "Richiesta di autorizzazione al volo con drone – visita turistica", register: "Registrazione di un drone – visita turistica", ask: "Volare con un drone da turista – domanda", import: "Importazione temporanea di un drone ricreativo – richiesta", notify: "Notifica di un volo ricreativo con drone" },
      hello: "Gentili Signori,", intro: "Sono un turista e visiterò {country} dal {from} al {to}.",
      ask: { permit: "Vorrei far volare il mio drone solo per fotografia amatoriale, senza uso commerciale. Potreste indicarmi come ottenere un'autorizzazione al volo e inviarmi il modulo, se esiste?",
        register: "Vorrei registrare il mio drone prima di farlo volare per svago, come richiesto dalle vostre regole. Potreste indicarmi come può farlo un visitatore e inviarmi il modulo, se esiste?",
        ask: "Vorrei far volare il mio drone solo per svago. Potreste indicarmi cosa deve fare un visitatore prima di volare (registrazione, autorizzazione, assicurazione) e se un drone può entrare temporaneamente nel paese?",
        import: "Vorrei entrare temporaneamente nel paese con il mio drone per fotografia amatoriale e riportarlo con me alla partenza. Potreste indicarmi come ottenere l'autorizzazione all'importazione e quali documenti servono?",
        notify: "Come richiesto dalle vostre regole, vi notifico qui sotto il mio volo con drone, solo per fotografia amatoriale." },
      head: "I miei dati:", name: "Nome", nat: "Nazionalità", pass: "Numero di passaporto", drone: "Drone", serial: "Numero di serie", places: "Luoghi", dates: "Date", ins: "Assicurazione",
      rules: "Rispetterò tutte le vostre regole: solo di giorno, drone sempre in vista, lontano da aeroporti, folla e luoghi sensibili.",
      att: "In allegato:", docs: { pass: "una copia del mio passaporto", ins: "il mio certificato di assicurazione", photo: "una foto del drone con il numero di serie", cert: "la registrazione del mio drone e il mio attestato di pilota del mio paese" },
      thanks: "Vi ringrazio in anticipo per il vostro aiuto.", bye: "Cordiali saluti," },
    de: { subj: { permit: "Antrag auf Fluggenehmigung für eine Drohne – touristischer Aufenthalt", register: "Registrierung einer Drohne – touristischer Aufenthalt", ask: "Drohnenflug als Tourist – Anfrage", import: "Vorübergehende Einfuhr einer Freizeitdrohne – Anfrage", notify: "Meldung eines Freizeit-Drohnenflugs" },
      hello: "Sehr geehrte Damen und Herren,", intro: "ich bin Tourist und werde {country} vom {from} bis zum {to} besuchen.",
      ask: { permit: "Ich möchte meine Drohne nur für Freizeitfotografie fliegen, ohne gewerbliche Nutzung. Könnten Sie mir bitte mitteilen, wie ich eine Fluggenehmigung erhalte, und mir das Antragsformular schicken, falls es eines gibt?",
        register: "Ich möchte meine Drohne vor dem Freizeitflug registrieren, wie es Ihre Regeln verlangen. Könnten Sie mir bitte mitteilen, wie ein Besucher das tun kann, und mir das Formular schicken, falls es eines gibt?",
        ask: "Ich möchte meine Drohne nur in der Freizeit fliegen. Könnten Sie mir bitte mitteilen, was ein Besucher vor dem Flug tun muss (Registrierung, Genehmigung, Versicherung) und ob eine Drohne vorübergehend eingeführt werden darf?",
        import: "Ich möchte meine Drohne für Freizeitfotografie vorübergehend einführen und bei der Ausreise wieder mitnehmen. Könnten Sie mir bitte mitteilen, wie ich die Einfuhrgenehmigung erhalte und welche Unterlagen Sie benötigen?",
        notify: "Wie es Ihre Regeln verlangen, melde ich Ihnen unten meinen Drohnenflug, nur für Freizeitfotografie." },
      head: "Meine Angaben:", name: "Name", nat: "Staatsangehörigkeit", pass: "Reisepassnummer", drone: "Drohne", serial: "Seriennummer", places: "Orte", dates: "Daten", ins: "Versicherung",
      rules: "Ich halte alle Ihre Regeln ein: nur bei Tag, Drohne immer in Sichtweite, fern von Flughäfen, Menschenmengen und sensiblen Orten.",
      att: "Anlagen:", docs: { pass: "eine Kopie meines Reisepasses", ins: "meine Versicherungsbestätigung", photo: "ein Foto der Drohne mit ihrer Seriennummer", cert: "die Registrierung meiner Drohne und mein Pilotenzeugnis aus meinem Land" },
      thanks: "Vielen Dank im Voraus für Ihre Hilfe.", bye: "Mit freundlichen Grüßen," }
  };
  const LANGS = { en: "English", fr: "Français", es: "Español", pt: "Português", it: "Italiano", de: "Deutsch" };
  const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
  let sheet = null;
  const cName = (iso, lg) => lg === "en" || lg === "fr" ? L((FL.countryFor(iso) || {}).name, lg) || "" : ((D.names && D.names[iso] && D.names[iso][lg]) || L((FL.countryFor(iso) || {}).name));
  const docsFor = type => type === "permit" ? ["pass", "ins", "photo", "cert"] : type === "register" ? ["pass", "photo", "ins"] : type === "import" ? ["pass", "photo"] : type === "notify" ? ["pass", "cert"] : [];
  function recipient(dx) {
    const c = dx.c, sp = dx.it.step, texts = [sp && sp.url, sp && sp.name, dx.src && dx.src.body && dx.src.body.en, c.register_portal && c.register_portal.url,
      ...(c.todo || []).map(x => x.body && x.body.en), ...(c.extras || []).map(x => x.text && x.text.en)];
    for (const x of texts) { const m = x && String(x).match(EMAIL); if (m) return { email: m[0] }; }
    return { link: c.register_portal || (c.sources || [])[0] };
  }
  FL.openRequest = async function (dx, ev) {
    if (!sheet) sheet = await fetch(FL.root + "assets/customs_sheet.json").then(r => r.json()).catch(() => ({ country: {} }));
    const c = dx.c, iso = c.iso2, d = ev.d || {}, to = recipient(dx);
    let lg = sheet.country[iso]; if (!EM[lg]) lg = "en";
    let saved = {}; try { saved = JSON.parse(localStorage.getItem("cid_req") || "{}"); } catch (e) {}
    const m = FL.modal(`<div class="gd-detail-box">${FL.premium.on ? `<p class="pro-badge"><span aria-hidden="true">★</span> Premium</p>` : ""}
      <h2>✉️ <span>${T("Request ready to send", "Demande toute prête")}</span> · <span>${esc(L(c.name))}</span></h2>
      <p class="gd-intro">${T("Fill in the boxes, check the text, then send it from your own mailbox. Nothing is sent by CanIDrone and nothing you type is saved on our servers.", "Remplis les cases, relis le texte, puis envoie-le depuis ta propre messagerie. CanIDrone n'envoie rien et ce que tu tapes n'est pas enregistré sur nos serveurs.")}</p>
      <form class="checker-form rq-form" onsubmit="return false">
        <label>${T("Language of the email", "Langue de l'e-mail")}<select name="lg" translate="no">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === lg ? " selected" : ""}>${v}</option>`).join("")}</select></label>
        <label>${T("Your name", "Ton nom")}<input name="name" autocomplete="name" value="${esc(saved.name || "")}"></label>
        <label>${T("Nationality", "Nationalité")}<input name="nat" value="${esc(saved.nat || "")}"></label>
        <label>${T("Passport number (optional)", "Numéro de passeport (facultatif)")}<input name="pass" autocomplete="off"></label>
        <label>${T("Arrival", "Arrivée")}<input name="from" type="date"></label><label>${T("Departure", "Départ")}<input name="to" type="date"></label>
        <label class="sc-wide">${T("Places where you want to fly", "Lieux où tu veux voler")}<input name="places" placeholder="${T("e.g. cities, beaches, parks", "ex. villes, plages, parcs")}"></label>
        <label>${T("Drone serial number", "Numéro de série du drone")}<input name="serial" autocomplete="off"></label>
        <label>${T("Insurance (company and policy number)", "Assurance (compagnie et numéro de contrat)")}<input name="ins" value="${esc(saved.ins || "")}"></label>
      </form>
      <p class="rq-to"><strong>${T("To:", "À :")}</strong> ${to.email ? `<span translate="no">${esc(to.email)}</span>` : to.link ? `<span>${T("find the authority's email address on", "trouve l'adresse e-mail de l'autorité sur")}</span> <a href="${esc(to.link.url)}" target="_blank" rel="noopener" translate="no">${esc(to.link.name || to.link.title || to.link.url)} ↗</a>` : ""}</p>
      <label class="rq-l">${T("Subject", "Objet")}<input class="rq-subj" readonly translate="no"></label>
      <label class="rq-l">${T("Message", "Message")}<textarea class="rq-body" rows="16" readonly translate="no"></textarea></label>
      <div class="row-actions"><button class="btn" type="button" data-rq-copy>📋 <span>${T("Copy the message", "Copier le message")}</span></button>${to.email ? `<a class="btn ghost" data-rq-mail href="#">✉️ <span>${T("Open in my email app", "Ouvrir dans ma messagerie")}</span></a>` : ""}</div>
      <h3>📎 <span>${T("Attach", "À joindre")}</span></h3><ul class="rq-docs"></ul>
      <h3>💡 <span>${T("Tips", "Conseils")}</span></h3><ul>
        <li>${T("Send it at least 4 weeks before leaving: authorities often answer slowly.", "Envoie-le au moins 4 semaines avant le départ : les autorités répondent souvent lentement.")}</li>
        <li>${T("No answer after 2 weeks? Write again, and also ask the country's embassy.", "Pas de réponse après 2 semaines ? Relance, et demande aussi à l'ambassade du pays.")}</li>
        <li>${T("Keep the answer on your phone and on paper: show it if you are checked.", "Garde la réponse sur ton téléphone et sur papier : montre-la en cas de contrôle.")}</li>
        <li>${T("If they answer that drones are not allowed for tourists, travel without yours.", "S'ils répondent que les drones sont interdits aux touristes, voyage sans le tien.")}</li></ul></div>`);
    const f = m.querySelector("form"), subj = m.querySelector(".rq-subj"), body = m.querySelector(".rq-body"), docs = m.querySelector(".rq-docs"), mail = m.querySelector("[data-rq-mail]");
    const blank = x => (x || "").trim() || "[…]";
    const date = (x, l) => x ? new Date(x + "T12:00").toLocaleDateString(l, { day: "numeric", month: "long", year: "numeric" }) : "[…]";
    function draw() {
      const E = EM[f.lg.value], v = n => f[n].value.trim(), l = f.lg.value;
      const docList = docsFor(dx.type);
      subj.value = `${E.subj[dx.type]}${v("from") ? ` (${date(v("from"), l)} – ${date(v("to"), l)})` : ""}`;
      body.value = [E.hello, "", E.intro.replace("{country}", cName(iso, l)).replace("{from}", date(v("from"), l)).replace("{to}", date(v("to"), l)), "", E.ask[dx.type], "", E.head,
        `- ${E.name}: ${blank(v("name"))}`, `- ${E.nat}: ${blank(v("nat"))}`, ...(v("pass") ? [`- ${E.pass}: ${v("pass")}`] : []),
        `- ${E.drone}: ${blank(d.name)}${d.w ? `, ${d.w} g` : ""}`, `- ${E.serial}: ${blank(v("serial"))}`, `- ${E.places}: ${blank(v("places"))}`,
        `- ${E.dates}: ${date(v("from"), l)} – ${date(v("to"), l)}`, `- ${E.ins}: ${blank(v("ins"))}`, "", E.rules,
        ...(docList.length ? ["", E.att, ...docList.map(k => `- ${E.docs[k]}`)] : []), "", E.thanks, "", E.bye, blank(v("name"))].join("\n");
      docs.innerHTML = docList.map(k => `<li>${esc(EM[fr ? "fr" : "en"].docs[k].replace(/^./, ch => ch.toUpperCase()))}</li>`).join("") || `<li>${T("Nothing: it is a question.", "Rien : c'est une question.")}</li>`;
      if (mail) mail.href = `mailto:${to.email}?subject=${encodeURIComponent(subj.value)}&body=${encodeURIComponent(body.value)}`;
      try { localStorage.setItem("cid_req", JSON.stringify({ name: v("name"), nat: v("nat"), ins: v("ins") })); } catch (e) {}
    }
    f.addEventListener("input", draw); f.addEventListener("change", draw); draw();
    m.querySelector("[data-rq-copy]").onclick = async e => {
      const b = e.currentTarget; try { await navigator.clipboard.writeText(`${subj.value}\n\n${body.value}`); } catch (x) { body.select(); document.execCommand("copy"); }
      b.querySelector("span").textContent = T("Copied", "Copié");
    };
  };
})();
