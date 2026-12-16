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
    const local = by("local"), prep = by("prep");
    const perFlight = paper.filter(i => /each flight|every flight|chaque vol/i.test(i.body));
    const days = Math.max(0, ...paper.map(i => leadDays(i.step)));
    const hasDetail = it => it.step && it.step.key && detail && detail[(it.step.iso || iso) + ":" + it.step.key];
    let n = 0;
    const step = (it, tick, extra = "") => {
      const id = hash(it.title); n++;
      const kt = it.step && tick ? kit(it) : [];
      const det = hasDetail(it) ? `<button type="button" class="btn ghost sm pro-btn gd-det" data-det="${esc((it.step.iso || iso) + ":" + it.step.key)}">📋 <span>${T("Screen by screen", "Écran par écran")}</span> <span class="pro-star" aria-hidden="true">★</span></button>` : "";
      return `<li class="gd-step st-${it.state}${tick && done[id] ? " gd-ok" : ""}">
        ${tick ? `<label class="gd-tick"><input type="checkbox" data-id="${id}"${done[id] ? " checked" : ""}><span class="sr">${T("Done", "Fait")}</span></label>` : `<span class="gd-dot" aria-hidden="true"></span>`}
        <div class="gd-body"><strong>${esc(it.title)}</strong><p>${it.body}</p>${tags(it.step)}
        ${it.step && it.step.note ? `<p class="step-note">${esc(L(it.step.note))}</p>` : ""}
        ${kt.length ? `<p class="gd-kit"><span>${T("Have at hand:", "À avoir sous la main :")}</span> ${kt.map(esc).join(" · ")}</p>` : ""}
        ${extra}<div class="gd-act">${go(it.step)}${det}</div></div></li>`;
    };
    const own = (title, body, state = "info", tick = true, extra = "") => step({ title, body: esc(body), state }, tick, extra);
    const ph = (ico, title, when, inner) => inner ? `<li class="gd-phase"><div class="gd-ph-head"><span class="gd-ico" aria-hidden="true">${ico}</span><div><h3>${title}</h3>${when ? `<p class="gd-when">${when}</p>` : ""}</div></div><ol class="gd-steps">${inner}</ol></li>` : "";

    // 1. before leaving: the paperwork, in the checklist order
    const before = stops.filter(i => i.kind === "paper").map(i => step(i, false)).join("") +
      paper.filter(i => i.state !== "stop").map(i => step(i, i.state === "todo" || i.state === "warn")).join("") +
      permit.map(i => step(i, true)).join("") +
      (ins && ins.state !== "ok" ? step(ins, ins.state === "todo") : "") +
      (okPaper.length ? `<li class="gd-step st-ok"><span class="gd-dot" aria-hidden="true"></span><div class="gd-body"><strong>${T("Nothing to do for:", "Rien à faire pour :")}</strong><p>${okPaper.map(i => esc(i.title)).join(" · ")}</p></div></li>` : "");
    const when1 = stops.length ? T("Read the red step first: drones are banned or very restricted here.", "Lis d'abord l'étape en rouge : les drones sont interdits ou très limités ici.")
      : paper.some(i => i.state === "todo" || i.state === "warn")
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
      own(T("Print the customs and police sheet in the local language", "Imprime la fiche douane et police dans la langue du pays"), T("It explains in the local language that you are a tourist with a leisure drone and lists your papers.", "Elle explique dans la langue du pays que tu es un touriste avec un drone de loisir et liste tes papiers."), "info", true,
        `<div class="gd-act"><button type="button" class="btn ghost sm pro-btn" data-gd-sheet>🛂 <span>${FL.t("csBtn")}</span> <span class="pro-star" aria-hidden="true">★</span></button></div>`);
    // 3. airport
    const air = (bat ? step(bat, true, `<div class="gd-act"><button type="button" class="btn ghost sm pro-btn" data-gd-bat>🔋 <span>${FL.t("btBtn")}</span> <span class="pro-star" aria-hidden="true">★</span></button></div>`) : "") +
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
    root.innerHTML = `<h2>${T("Step-by-step guide: from today to your flight", "Guide pas à pas : de maintenant jusqu'au vol")}</h2>
      <p class="muted"><span>${T("For", "Pour")} ${esc(d.name || T("your drone", "ton drone"))}</span> · <span>${esc(L(c.name))}</span> · <span>${T("Change the drone in the checklist above, the guide follows.", "Change le drone dans la checklist au-dessus, le guide suit.")}</span></p>
      ${stop}<p class="gd-progress" aria-live="polite"></p>
      <ol class="gd-phases">${ph("🗓", T("Before you leave", "Avant de partir"), when1, before)}${ph("🧳", T("Packing", "En faisant ta valise"), "", pack)}${ph("✈️", T("At the airport", "À l'aéroport"), "", air)}
      ${ph("🛂", T("On arrival", "À l'arrivée"), "", arr)}${ph("📍", T("On site, before each flight", "Sur place, avant chaque vol"), "", flight)}${ph("🚁", T("In flight", "En vol"), "", fly)}${ph("💬", T("After the trip", "Après le voyage"), "", after)}</ol>
      <p class="note">${T("The guide follows the official sources listed at the bottom of the page. The 'have at hand' lists are practical advice, not official lists.", "Le guide suit les sources officielles listées en bas de page. Les listes « à avoir sous la main » sont des conseils pratiques, pas des listes officielles.")}</p>`;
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
    root.querySelectorAll("[data-det]").forEach(b => b.onclick = () => openDetail(b.dataset.det));
  }

  async function openDetail(k) {
    const pro = await FL.premium.get();
    if (!pro.active) { FL.modal(FL.premium.lock(T("Screen-by-screen guide", "Guide écran par écran"), T("Every screen of the official form, what to type in each field, and the traps that get applications refused.", "Chaque écran du formulaire officiel, quoi mettre dans chaque champ, et les pièges qui font refuser une demande."))); return; }
    const x = (await loadDetail())[k]; if (!x) return;
    const day = new Date(x.checked).toLocaleDateString(document.documentElement.lang || FL.lang, { day: "numeric", month: "long", year: "numeric" });
    FL.modal(`<div class="gd-detail-box"><p class="pro-badge"><span aria-hidden="true">★</span> Premium</p><h2>${esc(L(x.title))}</h2>${x.intro ? `<p class="gd-intro">${esc(L(x.intro))}</p>` : ""}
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
