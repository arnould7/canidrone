/* The checklist, from today to the flight, in order. FL.stages draws it for one country (country page) or several (trip.js).
   Each step shows its link, price, time, what to have ready, and a box to tick; what is ticked stays on this device. */
window.FL = window.FL || {};
(function () {
  const { L, esc } = FL;
  const fr = FL.lang === "fr";
  const T = (en, frs) => (fr ? frs : en);
  const detail = () => window.FLYLEGAL.detail || {};

  // What to have at hand, guessed from the kind of step (a hint, not an official list)
  function kit(it) {
    const en = x => (x && (x.en || (typeof x === "string" ? x : ""))) || "", s = ((it.en || it.title || "") + " " + (it.step ? en(it.step.name) + " " + en(it.step.label) : "")).toLowerCase(); // the English words of the rules, whatever the page's language
    const paid = it.step && it.step.cost && !/free|gratuit/i.test(en(it.step.cost));
    const k = [];
    if (/permit|authori|approval|autoris|sarpas|permission/.test(s)) k.push(T("Passport", "Passeport"), T("Drone model, serial number and weight", "Modèle, numéro de série et poids du drone"), T("Insurance certificate", "Attestation d'assurance"), T("Dates and places of your flights", "Dates et lieux de tes vols"));
    else if (/test|exam|quiz|course|trust|a1\/a3|flyer|formation|examen/.test(s)) k.push(T("ID card or passport", "Carte d'identité ou passeport"), T("An email address", "Une adresse e-mail"), T("About an hour of quiet", "Environ une heure au calme"));
    else if (/regist|sign up|inscri|enregistr|operator|dips|nbtc|sisant|caat/.test(s)) k.push(T("Passport", "Passeport"), T("Drone model and serial number (on the drone, often under the battery)", "Modèle et numéro de série du drone (sur le drone, souvent sous la batterie)"), T("An email address", "Une adresse e-mail"));
    if (paid) k.push(T("A bank card", "Une carte bancaire"));
    return k;
  }
  const hash = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };

  const load = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  const star = `<span class="pro-star" aria-hidden="true">${FL.icon("star")}</span>`, act = (attr, icon, txt) => `<button type="button" class="btn ghost sm pro-btn free" ${attr}>${FL.icon(icon)}<span>${txt}</span>${FL.premium.on ? star : ""}</button>`;
  // Steps without a box carry a sign: never colour alone, and never something that looks like a radio button
  const SIGN = { info: ["info", ""], ok: ["check", ""], todo: ["clock", ""], warn: ["triangle-alert", T("Take care:", "Attention :")], stop: ["ban", T("Not allowed:", "Interdit :")] };
  const MINE = /^(flyer|operator|trust|exam|a1a3)$/; // done once by the pilot, whatever the drone
  const isNo = a => a.k === "no" || a.k === "best";

  // The answer is no: why, what to do if it is already packed, and the legal way in folded away
  function nogo(set, inner) {
    const ban = set.items.some(i => i.kind === "customs_ban"), why = set.items.filter(i => i.state === "stop" && !(ban && i.en === "Do not bring your drone") || i.kind === "customs_permit").map(i => i.kind === "customs_permit" ? { ...i, title: T("Customs can hold a drone without a permit", "La douane peut retenir un drone sans autorisation") } : i);
    return `<div class="nogo"><h2>${T("Why you should travel without it", "Pourquoi voyager sans lui")}</h2>
      <ul class="nogo-why">${why.map(i => `<li>${FL.icon("ban")}<div><strong>${esc(i.title)}</strong><p>${i.body}</p>${i.step && !i.step.unofficial ? `<p>${FL.goLink(i.step, true)}</p>` : ""}</div></li>`).join("")}</ul>
      <h3>${T("If the drone is already in your luggage", "Si le drone est déjà dans tes bagages")}</h3><p>${T("Declare it at customs yourself rather than hide it, ask for a receipt if they keep it, and do not take it out to fly.", "Déclare-le toi-même à la douane au lieu de le cacher, demande un reçu si elle le garde, et ne le sors pas pour voler.")}</p>
      <p class="row-actions"><a class="btn" href="${FL.langRoot}planner.html">${T("See where you can fly it", "Voir où tu peux le faire voler")}</a></p>
      <details class="acc nogo-way"><summary><span>${T("You hold an authorisation, or want to ask for one", "Tu as une autorisation, ou tu veux en demander une")}</span>${FL.icon("chevron-down")}</summary><div class="acc-in"></div></details></div>`;
  }

  // sets: [{ iso, c, items, a }]. A step that is the same in several countries is written once, with the names of the countries.
  FL.stages = function (root, sets, o) {
    const { d } = o, many = sets.length > 1;
    if (!d) { root.innerHTML = `<p class="trip-none">${T("Choose the weight of your drone above: the checklist depends on it.", "Choisis le poids de ton drone plus haut : la checklist en dépend.")}</p>`; return; }
    if (!many && !o.trip && isNo(sets[0].a)) { root.innerHTML = nogo(sets[0]); const way = root.querySelector(".nogo-way"); way.addEventListener("toggle", () => { const x = way.querySelector(".acc-in"); if (way.open && !x.firstChild) stages(x, sets, o); }); return; }
    stages(root, sets, o);
  };
  function stages(root, sets, o) {
    const { d } = o, many = sets.length > 1 || o.total > 1, dets = [], done = load(o.key), dk = "-" + hash(d.name || "x" + d.w); if (o.also) o.also.forEach(k => Object.assign(done, { ...load(k), ...done }));
    let kits = false; const all = new Map(); // merged steps
    sets.forEach(({ iso, c, items }) => { const need = new Set(FL.needs(items)); items.forEach(it => { const k = it.title + "|" + it.body + (it.kind === "map" ? iso : ""); if (!all.has(k)) all.set(k, { ...it, tick: need.has(it), c, iso, where: [] }); all.get(k).where.push(iso); }); });
    const items = [...all.values()], by = (...ks) => items.filter(i => ks.includes(i.kind)), stops = items.filter(i => i.state === "stop" && i.kind !== "local"), needs = items.filter(i => i.tick);
    const step = (it, extra = "") => {
      const tick = it.tick, mine = it.own || it.once || it.kind === "ins" || MINE.test((it.step && it.step.key) || ""), id = hash(it.kind === "early" ? it.body : it.title) + (mine ? "" : dk), kt = it.step && tick && it.kind !== "battery" ? kit(it) : []; if (kt.length) kits = true;
      const dx = it.c && (tick || it.state === "warn") ? detailFor(it, it.c, it.iso) : null; if (dx) dets.push(dx);
      const det = !dx ? "" : dx.kind === "mail" ? act(`data-det="${dets.length - 1}"`, "mail", T("Write the request", "Écrire la demande")) : act(`data-det="${dets.length - 1}"`, "list-checks", T("Screen by screen", "Écran par écran"));
      const place = many && it.where ? `<p class="where">${FL.icon("map-pin")}<span>${it.where.length === (o.total || sets.length) ? T("All countries of the trip", "Tous les pays du voyage") : esc(it.where.map(FL.cname).join(", "))}</span></p>` : "";
      const [ico, say] = SIGN[it.state] || SIGN.info, acts = extra + FL.goLink(it.step, it.state !== "todo") + det;
      return `<li class="gd-step st-${it.state}${tick && done[id] ? " gd-ok" : ""}">${tick ? `<input type="checkbox" id="g-${id}" data-id="${id}"${done[id] ? " checked" : ""}>` : `<span class="gd-i">${FL.icon(ico)}</span>`}
        <div class="gd-body">${tick ? `<label for="g-${id}">${esc(it.title)}</label>` : `<strong>${say ? `<span class="vh">${say}</span> ` : ""}${it.done ? `<span>${T("Already done:", "Déjà fait :")}</span> <span>${esc(it.title)}</span>` : esc(it.title)}</strong>`}${place}${it.list ? (it.list.length > 1 ? `<ul class="gd-list">${it.list.map(x => `<li><p>${x}</p></li>`).join("")}</ul>` : `<p>${it.list[0]}</p>`) : it.body ? `<p>${it.body}</p>` : ""}${FL.facts(it.step)}${FL.stepNotes(it.step)}
        ${kt.length ? `<p class="gd-kit"><span>${T("Have at hand:", "À avoir sous la main :")}</span> ${kt.map(esc).join(" · ")}</p>` : ""}${acts ? `<div class="gd-act">${acts}</div>` : ""}</div></li>`;
    };
    const todo = (title, body, extra = "") => step({ title, body: esc(body), state: "info", tick: true, own: true }, extra), say = (title, body, state = "info", extra = "", where = null) => step({ title, body: esc(body), state, where }, extra);
    const ph = (title, inner) => inner ? `<li class="stage"><div class="stage-h">${FL.WP}<h3>${title}</h3></div><ol class="gd-steps">${inner}</ol></li>` : "", map = l => l.map(i => step(i)).join("");

    // 1. before leaving: what everyone must do (the boxes: as many as in the answer), then what depends on where you fly, then what is already fine
    const first = items.filter(i => i.kind === "paper" || i.kind === "ins" || i.kind === "early" || i.kind === "customs_permit" || i.kind === "customs_ban" && many);
    const before = map(stops.filter(i => first.includes(i))) + map(first.filter(i => i.tick)) + map(first.filter(i => !i.tick && i.state !== "ok" && i.state !== "stop")) + map(first.filter(i => i.state === "ok"));
    const lead = Math.max(0, ...sets.map(x => x.a ? FL.lead(x.items) : 0)), start = FL.startText({ k: needs.length ? "steps" : "go", n: needs.length, lead });
    // 2. packing
    const numbered = sets.some(x => ["eu", "uk", "us", "ca", "jp"].includes(x.c.regime)) && items.some(i => i.kind === "paper" && i.state === "todo" && /^(register|operator)$/.test((i.step && i.step.key) || "")), bat = by("battery")[0];
    const pack = (needs.some(i => i.kind !== "ins") || items.some(i => i.done) ? todo(T("Keep your certificates and numbers on your phone, plus a paper copy", "Garde tes certificats et numéros sur ton téléphone, plus une copie papier"), T("Police or customs may ask for them. A screenshot works offline.", "La police ou la douane peuvent les demander. Une capture d'écran marche sans réseau.")) : "") +
      (numbered ? step({ title: T("Stick your number on the drone", "Colle ton numéro sur le drone"), body: esc(T("Once you have your registration number, write it or stick it on the outside of the drone, where it can be read.", "Une fois ton numéro reçu, écris-le ou colle-le à l'extérieur du drone, là où on peut le lire.")), state: "info", tick: true }) : "") + map(by("prep").map(i => ({ ...i, tick: true }))) +
      (by("ins").some(i => i.state === "todo") ? todo(T("Take your insurance certificate", "Emporte ton attestation d'assurance"), T("On your phone or on paper: it must say that it covers drones.", "Sur ton téléphone ou sur papier : elle doit dire qu'elle couvre les drones.")) : "") +
      (!FL.premium.on && !FL.premium.free("sheet") ? "" : todo(T("Print the customs and police sheet in the local language", "Imprime la fiche douane et police dans la langue du pays"), T("It says in the local language that you are a tourist with a leisure drone, with your drone and your papers.", "Elle dit dans la langue du pays que tu es un touriste avec un drone de loisir, avec ton drone et tes papiers."),
        sets.map(x => act(`data-gd-sheet="${x.iso}"`, "file-text", many ? esc(FL.cname(x.iso)) : FL.t("csBtn"))).join("")));
    // 3. airport
    const air = bat ? step({ ...bat, where: null, own: true, tick: true, title: T("Drone and batteries in your cabin bag", "Drone et batteries dans ton bagage cabine") }, act("data-gd-bat", "battery-full", FL.t("btBtn"))) : "";
    // 4. arrival
    const where = f => { const l = sets.filter(f).map(x => x.iso); return l.length ? l : null; }, ruled = x => x.c.imports === "rule" || x.items.some(i => /^customs_(ban|permit)$/.test(i.kind || ""));
    const w1 = where(ruled), w2 = where(x => !ruled(x) && x.c.imports), w3 = where(x => !ruled(x) && !x.c.imports);
    const arr = map(by("customs_check")) + (w1 ? say(T("Customs: show the written approval", "Douane : montre l'accord écrit"), T("This country has a rule on bringing a drone in: see “Before you leave”. Keep the approval on your phone and on paper.", "Ce pays a une règle sur l'entrée des drones : voir « Avant de partir ». Garde l'accord sur ton téléphone et sur papier."), "warn", "", w1) : "") +
      (w2 ? say(T("Customs: ask before you leave", "Douane : demande avant de partir"), T("We found no official rule on bringing a drone in. Ask the authority or the embassy, and carry the written answer.", "Nous n'avons trouvé aucune règle officielle sur l'entrée des drones. Demande à l'aviation civile ou à l'ambassade, et garde la réponse écrite sur toi."), "warn", "", w2) : "") +
      (w3 ? say(T("Customs: no special drone rule found", "Douane : pas de règle drone spéciale relevée"), T("The drone goes through like normal luggage. Keep your papers at hand in case you are asked about it.", "Le drone passe comme un bagage normal. Garde tes papiers à portée de main au cas où on te pose des questions."), "ok", "", w3) : "");
    // 5. before each flight
    const perFlight = items.filter(i => i.kind === "paper" && i.state !== "stop" && /each flight|every flight/i.test(i.enBody || i.body) && i.step), maps = by("map");
    const flight = perFlight.map(i => step({ state: "todo", title: T("Flight authorisation, before each flight", "Autorisation de vol, avant chaque vol"), body: esc(T("This country asks for one before each flight, on the site of this step:", "Ce pays en demande une avant chaque vol, sur le site de cette étape :")) + `</p><p class="gd-ref">${esc(i.title)}`, where: i.where })).join("") +
      (maps.length > 1 ? step({ ...maps[0], step: null, where: null, body: esc(T("Airports, military sites, national parks and many city centres are off-limits. Each country has its own map.", "Aéroports, sites militaires, parcs nationaux et beaucoup de centres-villes sont interdits. Chaque pays a sa propre carte.")) },
        maps.map(i => `<a class="btn ghost sm go" href="${esc(i.step.url)}" target="_blank" rel="noopener" translate="no">${esc(FL.cname(i.where[0]))} – ${esc(L(i.step.name))}</a>`).join("")) : map(maps)) +
      sets.map(x => { const l = x.items.filter(i => i.kind === "local"); return l.length ? step({ title: T("Rules specific to this country", "Règles propres à ce pays"), list: l.map(i => i.body), state: "warn", where: [x.iso] }) : ""; }).join("");
    // 6. in flight, 7. after
    const basic = by("basic"), rest = sets.filter(x => !basic.length || !basic[0].where.includes(x.iso)), KEEP = T("Keep the drone in sight, never over crowds, far from airports, military sites and people who did not agree.", "Garde le drone en vue, jamais au-dessus d'une foule, loin des aéroports, des sites militaires et des gens qui ne sont pas d'accord.");
    const top = x => x.c.top ? T(`Maximum height here: ${x.c.top} m.`, `Hauteur maximale ici : ${x.c.top} m.`) : T("We could not confirm the maximum height here: 120 m is the usual limit elsewhere.", "Nous n'avons pas pu confirmer la hauteur maximale ici : 120 m est la limite habituelle ailleurs.");
    const fly = map(basic) + rest.map((x, i) => step({ title: T("The basic rules almost everywhere", "Les règles de base presque partout"), list: [`<span>${esc(KEEP)}</span> <span>${esc(top(x))}</span>`], state: "info", where: [x.iso] })).join("");
    const after = say(T("Tell the next pilots how it went", "Raconte aux prochains pilotes comment ça s'est passé"), T("Customs, police, paperwork: your experience is what others look for before leaving.", "Douane, police, démarches : ton expérience, c'est ce que les autres cherchent avant de partir."), "info",
      sets.map(x => `<a class="btn ghost sm" data-share href="${many || o.trip ? `${FL.langRoot}countries/${x.c.slug || FL.byIso[x.iso].slug}.html` : ""}#share">${FL.icon("pen-line")}<span>${many ? esc(FL.cname(x.iso)) : T("Share my experience", "Raconter mon expérience")}</span></a>`).join(""));

    root.innerHTML = `<p class="print-head"><strong>CanIDrone</strong> · ${esc(sets.map(x => FL.cname(x.iso)).join(", "))}${d.name ? " · " + esc(d.name) : ""} · ${FL.date(Date.now())}</p>
      <div class="log-hd"><div><h2>${o.trip ? T("Your trip", "Ton voyage") : T("Your checklist, step by step", "Ta checklist, étape par étape")}</h2><p class="for"><span>${o.chosen ? T("For:", "Pour :") : T("Example:", "Exemple :")}</span> ${d.name ? `<span translate="no">${esc(d.name)}</span>` : `<span>${esc(d.size || T("your drone", "ton drone"))}</span>`}</p>${o.left && o.left.length ? `<p class="for"><span>${T("This list leaves out:", "Cette liste ne couvre pas :")}</span> <span translate="no">${esc(o.left.map(FL.cname).join(", "))}</span></p>` : ""}</div><div class="gd-progress" aria-live="polite"></div></div>
      ${stops.length && !many ? `<p class="gd-stop">${FL.icon("ban")}<span>${T("With this drone, the safest is to travel without it. The reason is written under “Before you leave”.", "Avec ce drone, le plus sûr est de voyager sans lui. La raison est écrite sous « Avant de partir ».")}</span></p>` : ""}<p class="gd-when">${start}</p>
      <ol class="stages">${ph(T("Before you leave", "Avant de partir"), before)}${ph(T("Packing", "En faisant ta valise"), pack)}${ph(T("At the airport", "À l'aéroport"), air)}${ph(T("On arrival", "À l'arrivée"), arr)}${ph(T("On site, before each flight", "Sur place, avant chaque vol"), flight)}${ph(T("In flight", "En vol"), fly)}${ph(T("After the trip", "Après le voyage"), after)}</ol>
      <div class="log-ft"><p class="note">${kits ? `<span>${T("The 'have at hand' lists are practical advice, not official lists.", "Les listes « à avoir sous la main » sont des conseils pratiques, pas des listes officielles.")}</span> ` : ""}<span>${T("What you tick is saved on this device.", "Ce que tu coches est gardé sur cet appareil.")}</span></p><button class="btn print" type="button" data-print>${FL.icon("printer")}<span>${T("Print / save as PDF", "Imprimer / enregistrer en PDF")}</span></button></div>`;
    root.querySelector("[data-print]").onclick = () => window.print();
    const prog = root.querySelector(".gd-progress"), when = root.querySelector(".gd-when");
    const count = () => {
      const b = [...root.querySelectorAll("[data-id]")], k = b.filter(x => x.checked).length; if (!b.length) return;
      if (!prog.firstChild) prog.innerHTML = `<span class="gd-n"></span><span class="gd-bar" aria-hidden="true"><i></i></span>`;
      prog.querySelector(".gd-n").textContent = T(`${k} of ${b.length} done`, `${k} sur ${b.length} faites`); prog.querySelector("i").style.transform = `scaleX(${k / b.length})`;
      root.querySelectorAll(".stage").forEach(s => { const x = [...s.querySelectorAll("[data-id]")]; s.classList.toggle("is-done", x.length > 0 && x.every(y => y.checked)); });
      const one = root.querySelector(".stage"), left = one ? [...one.querySelectorAll("[data-id]")].filter(x => !x.checked).length : 0; // the delay no longer matters once the paperwork is done
      const txt = k === b.length ? T("Everything is ready. Print the list or keep this page: it also opens without network.", "Tout est prêt. Imprime la liste ou garde cette page : elle s'ouvre aussi sans réseau.") : needs.length && !left ? T("Your paperwork is done.", "Tes démarches sont faites.") : start;
      if (when.textContent !== txt) when.textContent = txt; when.hidden = !txt; when.classList.toggle("ok", k === b.length);
    };
    root.querySelectorAll("[data-id]").forEach(x => x.onchange = () => {
      FL.step("checklist");
      if (x.checked) done[x.dataset.id] = true; else delete done[x.dataset.id];
      try { localStorage.setItem(o.key, JSON.stringify(done)); } catch (e) {}
      x.closest(".gd-step").classList.toggle("gd-ok", x.checked); count();
    });
    count();
    root.querySelectorAll("[data-gd-sheet]").forEach(b => b.onclick = () => FL.openSheet(b.dataset.gdSheet, d, o.chosen));
    root.querySelectorAll("[data-gd-bat]").forEach(b => b.onclick = () => FL.openBatteries(d));
    root.querySelectorAll("[data-det]").forEach(b => b.onclick = () => openDetail(dets[+b.dataset.det], { d, chosen: o.chosen }));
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
      const k = (sp.iso || iso) + ":" + sp.key; if (detail()[k]) return { kind: "screens", x: detail()[k] };
      if ((sp.key === "register" || sp.key === "a1a3") && isEU(sp.iso || iso)) return { kind: "eu", key: sp.key, sp, iso: sp.iso || iso };
      if (/^mailto:/i.test(sp.url) || EMAIL.test(L(sp.name) || "")) return { kind: "mail", type: "permit", sp, c, it };
      return null;
    }
    if (c.regime !== "gen" || it.kind !== "paper" || !(it.state === "todo" || it.state === "warn")) return null;
    const src = (c.todo || []).find(x => L(x.title) === it.title);
    if (!src) return null;
    return { kind: "mail", type: reqType(src.title.en), c, it, src };
  }

  // Same screens in every European country (EU regulation 2019/947), with the country's own site, price and notes
  function euDetail(dx) {
    const sp = dx.sp, cname = FL.keyName(dx.iso) || dx.iso, t = (en, frs) => ({ en, fr: frs });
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
      FL.modal(dx.kind === "mail" ? FL.premium.lock(T("Write the request", "Écrire la demande"), T("The email to the authority written for you in its language, filled in with your drone and your trip, with the list of documents to attach.", "L'e-mail à l'autorité rédigé pour toi dans sa langue, rempli avec ton drone et ton voyage, avec la liste des pièces à joindre."))
        : FL.premium.lock(T("Screen-by-screen guide", "Guide écran par écran"), T("Every screen of the official form, what to type in each field, and the traps that get applications refused.", "Chaque écran du formulaire officiel, quoi mettre dans chaque champ, et les pièges qui font refuser une demande.")));
      return;
    }
    if (dx.kind === "mail") return FL.openRequest(dx, ev);
    const x = dx.kind === "eu" ? euDetail(dx) : dx.x; if (!x) return;
    const day = FL.date(x.checked);
    FL.modal(`<div class="gd-detail-box">${FL.premium.on ? `<p class="pro-badge">Premium</p>` : ""}<h2>${esc(L(x.title))}</h2>${x.intro ? `<p class="gd-intro">${esc(L(x.intro))}</p>` : ""}
      <ol class="gd-detail">${x.screens.map(s => `<li><strong>${esc(L(s.t))}</strong>${s.f ? `<ul>${s.f.map(f => `<li>${esc(L(f))}</li>`).join("")}</ul>` : ""}${s.tip ? `<p class="gd-tip">${FL.icon("lightbulb")}<span>${esc(L(s.tip))}</span></p>` : ""}</li>`).join("")}</ol>
      ${x.traps && x.traps.length ? `<h3>${T("Traps to avoid", "Pièges à éviter")}</h3><ul class="gd-traps">${x.traps.map(f => `<li>${esc(L(f))}</li>`).join("")}</ul>` : ""}
      <p class="gd-go"><a class="btn sm go" href="${esc(x.url)}" target="_blank" rel="noopener">${T("Official site", "Site officiel")}</a></p>
      <p class="note"><span>${T("Checked on", "Vérifié le")}</span> <span translate="no">${esc(day)}</span>. <span>${T("Screens can change: if something differs, follow the official site.", "Les écrans peuvent changer : si quelque chose diffère, suis le site officiel.")}</span></p>
      ${x.sources ? `<p class="note"><span>${T("Sources", "Sources")}</span>${FL.colon} ${x.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener" translate="no">${esc(s.name)}</a>`).join(" · ")}</p>` : ""}</div>`);
  }

  document.addEventListener("fl:check", ev => {
    const { iso, c, d, items, a, chosen } = ev.detail;
    document.querySelectorAll(`[data-guide][data-country="${iso}"]`).forEach(r => FL.stages(r, [{ iso, c, items, a }], { d, chosen, key: "cid_guide_" + iso }));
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
  const cName = (iso, lg) => { const n = (FL.byIso[iso] || {}).name || {}; return n[lg] || (D.names && D.names[iso] && D.names[iso][lg]) || n.en || ""; };
  const docsFor = type => type === "permit" ? ["pass", "ins", "photo", "cert"] : type === "register" ? ["pass", "photo", "ins"] : type === "import" ? ["pass", "photo"] : type === "notify" ? ["pass", "cert"] : [];
  function recipient(dx) {
    const c = dx.c, sp = dx.it.step, texts = [sp && sp.url, sp && sp.name, dx.src && dx.src.body && dx.src.body.en, c.register_portal && c.register_portal.url,
      ...(c.todo || []).map(x => x.body && x.body.en), ...(c.extras || []).map(x => x.text && x.text.en)];
    for (const x of texts) { const m = x && String(x).match(EMAIL); if (m) return { email: m[0] }; }
    return { link: c.register_portal || (c.sources || [])[0] };
  }
  FL.openRequest = async function (dx, ev) {
    if (!sheet) sheet = await FL.json("customs_sheet.json").catch(() => ({ country: {} }));
    const c = dx.c, iso = c.iso2, d = ev.d || {}, own = ev.chosen && d.name, to = recipient(dx);
    let lg = sheet.country[iso]; if (!EM[lg]) lg = "en";
    let saved = {}; try { saved = JSON.parse(localStorage.getItem("cid_req") || "{}"); } catch (e) {}
    const m = FL.modal(`<div class="gd-detail-box">${FL.premium.on ? `<p class="pro-badge">Premium</p>` : ""}
      <h2><span>${T("Write the request", "Écrire la demande")}</span> · <span translate="no">${esc(FL.cname(iso))}</span></h2>
      <p class="gd-intro">${T("Fill in the boxes, check the text, then send it from your own mailbox. Nothing is sent by CanIDrone and nothing you type is saved on our servers.", "Remplis les cases, relis le texte, puis envoie-le depuis ta propre messagerie. CanIDrone n'envoie rien et ce que tu tapes n'est pas enregistré sur nos serveurs.")}</p>
      <form class="checker-form rq-form" onsubmit="return false">
        <label>${T("Language of the email", "Langue de l'e-mail")}<select name="lg" translate="no">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === lg ? " selected" : ""}>${v}</option>`).join("")}</select></label>
        <label>${T("Your name", "Ton nom")}<input name="name" autocomplete="name" value="${esc(saved.name || "")}"></label>
        <label>${T("Nationality", "Nationalité")}<input name="nat" value="${esc(saved.nat || "")}"></label>
        <label>${T("Passport number (optional)", "Numéro de passeport (facultatif)")}<input name="pass" autocomplete="off"></label>
        <label>${T("Arrival", "Arrivée")}<input name="from" type="date"></label><label>${T("Departure", "Départ")}<input name="to" type="date"></label>
        <label class="sc-wide">${T("Places where you want to fly", "Lieux où tu veux voler")}<input name="places" placeholder="${T("e.g. cities, beaches, parks", "ex. villes, plages, parcs")}"></label>
        <label>${T("Your drone", "Ton drone")}<input name="dn" maxlength="60" translate="no" value="${own ? esc(d.name) : ""}"></label><label>${T("Weight (g)", "Poids (g)")}<input name="dw" type="number" min="1" max="25000" inputmode="numeric" value="${own ? d.w : ""}"></label>
        <label>${T("Drone serial number", "Numéro de série du drone")}<input name="serial" autocomplete="off"></label>
        <label>${T("Insurance (company and policy number)", "Assurance (compagnie et numéro de contrat)")}<input name="ins" value="${esc(saved.ins || "")}"></label>
      </form>
      <p class="rq-to"><strong>${T("To:", "À :")}</strong> ${to.email ? `<span translate="no">${esc(to.email)}</span>` : to.link ? `<span>${T("find the authority's email address on", "trouve l'adresse e-mail de l'autorité sur")}</span> <a href="${esc(to.link.url)}" target="_blank" rel="noopener" translate="no">${esc(to.link.name || to.link.title || to.link.url)}</a>` : ""}</p>
      <label class="rq-l">${T("Subject", "Objet")}<input class="rq-subj" readonly translate="no"></label>
      <label class="rq-l">${T("Message", "Message")}<textarea class="rq-body" rows="16" readonly translate="no"></textarea></label>
      <details class="acc rq-tr"><summary><span>${T("Read it in English", "Lire en français")}</span>${FL.icon("chevron-down")}</summary><p class="rq-own" translate="no"></p></details>
      <div class="row-actions"><button class="btn" type="button" data-rq-copy>${FL.icon("copy")}<span>${T("Copy the message", "Copier le message")}</span></button>${to.email ? `<a class="btn ghost" data-rq-mail href="#">${FL.icon("mail")}<span>${T("Open in my email app", "Ouvrir dans ma messagerie")}</span></a>` : ""}</div>
      <h3>${T("Attach", "À joindre")}</h3><ul class="rq-docs"></ul>
      <h3>${T("Tips", "Conseils")}</h3><ul>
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
      const text = l => { const E = EM[l]; return [E.hello, "", E.intro.replace("{country}", cName(iso, l)).replace("{from}", date(v("from"), l)).replace("{to}", date(v("to"), l)), "", E.ask[dx.type], "", E.head,
        `- ${E.name}: ${blank(v("name"))}`, `- ${E.nat}: ${blank(v("nat"))}`, ...(v("pass") ? [`- ${E.pass}: ${v("pass")}`] : []),
        `- ${E.drone}: ${blank(v("dn"))}${v("dw") ? `, ${v("dw")} g` : ""}`, `- ${E.serial}: ${blank(v("serial"))}`, `- ${E.places}: ${blank(v("places"))}`,
        `- ${E.dates}: ${date(v("from"), l)} – ${date(v("to"), l)}`, `- ${E.ins}: ${blank(v("ins"))}`, "", E.rules,
        ...(docList.length ? ["", E.att, ...docList.map(k => `- ${E.docs[k]}`)] : []), "", E.thanks, "", E.bye, blank(v("name"))].join("\n"); };
      body.value = text(l); const mineL = EM[FL.lang] ? FL.lang : "en"; m.querySelector(".rq-tr").hidden = l === mineL; m.querySelector(".rq-own").textContent = text(mineL); // the visitor reads what the letter says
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
