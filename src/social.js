/* Community: experience reports and questions on each country page, the flight feed, public pilot profiles
   with a drone passport. Anyone can read; posting needs a free account and a pilot name. */
window.FL = window.FL || {};
(function () {
  const { L, esc } = FL;
  const fr = FL.lang === "fr";
  const T = (en, frs) => (fr ? frs : en);
  const st = () => FL.store;
  const idx = {}; (FL.countryIndex || []).forEach(c => idx[c.iso2] = c);
  const cname = iso => idx[iso] ? L(idx[iso].name) : iso || "";
  const flag = iso => iso && /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(...[...iso].map(ch => 0x1f1a5 + ch.charCodeAt(0))) : "🏳️";
  const loc = () => document.documentElement.lang || FL.lang;
  const ago = d => {
    const s = (Date.now() - new Date(d)) / 1000, rtf = new Intl.RelativeTimeFormat(loc(), { numeric: "auto" });
    if (s < 60) return rtf.format(0, "second");
    for (const [u, n] of [["minute", 60], ["hour", 3600], ["day", 86400], ["week", 604800]]) if (s < n * (u === "week" ? 5 : u === "day" ? 7 : u === "hour" ? 24 : 60)) return rtf.format(-Math.floor(s / n), u);
    return new Date(d).toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" });
  };
  const month = d => d ? new Date(d + (d.length === 7 ? "-01" : "")).toLocaleDateString(loc(), { month: "long", year: "numeric" }) : "";
  const para = s => esc(s || "").replace(/\n{2,}/g, "</p><p>").replace(/\n/g, "<br>");
  const ctyOpts = (sel, blank) => (blank ? `<option value="">${blank}</option>` : "") + (FL.countryIndex || []).slice().sort((a, b) => L(a.name).localeCompare(L(b.name), FL.lang))
    .map(c => `<option value="${c.iso2}"${c.iso2 === sel ? " selected" : ""}>${esc(L(c.name))}</option>`).join("");
  const CUSTOMS = { smooth: ["ok", T("Customs: no problem", "Douane : aucun souci"), T("No problem", "Aucun souci")], asked: ["info", T("Customs: questions asked", "Douane : questions posées"), T("Questions asked", "Questions posées")],
    declared: ["warn", T("Customs: had to declare it", "Douane : déclaration demandée"), T("Had to declare it", "Déclaration demandée")], seized: ["stop", T("Customs: drone held or seized", "Douane : drone retenu ou saisi"), T("Drone held or seized", "Drone retenu ou saisi")],
    none: ["info", T("No customs check", "Pas de contrôle douane"), T("No customs check", "Pas de contrôle douane")] };
  const ERR = { login: T("Sign in first.", "Connecte-toi d'abord."), moderation: T("Your text contains words that are not allowed.", "Ton texte contient des mots interdits."),
    rate: T("You posted a lot in the last hour: try again later.", "Tu as beaucoup posté dans la dernière heure : réessaie plus tard."), handle: T("3 to 20 characters: lowercase letters, numbers or _", "3 à 20 caractères : lettres minuscules, chiffres ou _"),
    banned: T("Your account can no longer publish. If you think it is a mistake, write to canidrone@gmail.com.", "Ton compte ne peut plus publier. Si tu penses que c'est une erreur, écris à canidrone@gmail.com."),
    taken: T("This pilot name is already taken.", "Ce nom de pilote est déjà pris."), pilot: T("Choose your pilot name first.", "Choisis d'abord ton nom de pilote."), url: T("The video link must start with https://", "Le lien vidéo doit commencer par https://") };
  const P = x => (FL.trPlain ? FL.trPlain(x) : x); // alerts and prompts are not part of the page: translate them here
  const errText = er => ERR[er && er.message] || T("Something went wrong, try again.", "Un problème est survenu, réessaie.");
  const profileUrl = h => `${FL.langRoot}pilot.html?u=${encodeURIComponent(h)}`;
  const avatar = p => `<span class="sc-av" aria-hidden="true">${esc(((p.display_name || p.handle || "?").trim()[0] || "?").toUpperCase())}</span>`;

  // ----- sign-in and pilot name, asked only when the visitor wants to post -----
  function askAccount(why) {
    FL.modal(`<div class="sc-ask"><p class="sc-big" aria-hidden="true">✍️</p><h2>${esc(why || T("Create a free account to post", "Crée un compte gratuit pour poster"))}</h2>
      <p>${T("Reading is open to everyone. To post, like or follow pilots, a free account is enough.", "Tout le monde peut lire. Pour poster, aimer ou suivre des pilotes, un compte gratuit suffit.")}</p>
      <div class="row-actions"><a class="btn" href="${FL.langRoot}account.html?signup=1">${T("Create my free account", "Créer mon compte gratuit")}</a><a class="btn ghost" href="${FL.langRoot}account.html">${T("Sign in", "Se connecter")}</a></div></div>`);
  }
  const suggest = u => (u.name || u.email || "pilot").split("@")[0].toLowerCase().normalize("NFD").replace(/[^a-z0-9_]/g, "").slice(0, 16).padEnd(3, "0");
  function pilotForm(p, u, extra = "") {
    return `<form class="checker-form sc-pilot-form" data-pilot-form onsubmit="return false">
      <label>${T("Pilot name (your public address)", "Nom de pilote (ton adresse publique)")}<span class="sc-handle"><b>@</b><input name="handle" required minlength="3" maxlength="20" pattern="[a-z0-9_]{3,20}" value="${esc(p ? p.handle : suggest(u))}" autocomplete="username" autocapitalize="none" spellcheck="false"></span></label>
      <label>${T("Name shown", "Nom affiché")}<input name="display_name" maxlength="40" required value="${esc(p ? p.display_name : (u.name || ""))}"></label>
      <label>${T("A few words about you (optional)", "Quelques mots sur toi (facultatif)")}<textarea name="bio" maxlength="300" rows="2" translate="no" placeholder="${T("e.g. Mavic 3 pilot, I love coasts and mountains", "ex. Pilote de Mavic 3, j'adore les côtes et la montagne")}">${esc(p ? p.bio : "")}</textarea></label>
      <label>${T("Country you live in", "Pays où tu habites")}<select name="home">${ctyOpts(p ? p.home : "", "—")}</select></label>
      ${extra}<p class="sc-err" role="alert" hidden></p>
      <button class="btn" type="submit">${p ? T("Save", "Enregistrer") : T("Create my pilot profile", "Créer mon profil pilote")}</button></form>`;
  }
  async function bindPilotForm(f, drones) {
    f.addEventListener("submit", async () => {
      const er = f.querySelector(".sc-err"); er.hidden = true;
      try {
        const chosen = [...f.querySelectorAll("[name=showdrone]:checked")].map(x => x.value);
        const old = await st().myPilot();
        const p = await st().savePilot({ handle: f.handle.value.trim(), display_name: f.display_name.value, bio: f.bio.value, home: f.home.value, drones: drones ? chosen : (old && old.drones) || [] });
        f.dispatchEvent(new CustomEvent("pilot:saved", { detail: p, bubbles: true }));
      } catch (x) { er.textContent = errText(x); er.hidden = false; }
    });
  }
  async function ensurePilot() {
    await st().ready; const u = st().user();
    if (!u) { askAccount(); return null; }
    const p = await st().myPilot(); if (p) return p;
    return new Promise(res => {
      const m = FL.modal(`<h2><span aria-hidden="true">🪪</span> <span>${T("Your pilot profile", "Ton profil pilote")}</span></h2><p class="muted">${T("It is shown on your posts. You can change it later in your account.", "Il s'affiche sur tes posts. Tu peux le changer plus tard dans ton compte.")}</p>${pilotForm(null, u)}`);
      const f = m.querySelector("form"); bindPilotForm(f, false);
      f.addEventListener("pilot:saved", ev => { m.querySelector(".fl-modal-x").click(); res(ev.detail); });
      new MutationObserver((_, o) => { if (!document.body.contains(m)) { o.disconnect(); res(null); } }).observe(document.body, { childList: true });
    });
  }

  // ----- one post -----
  const media = p => {
    let out = p.photo_url ? `<img class="sc-photo" src="${esc(p.photo_url)}" alt="" loading="lazy">` : "";
    if (p.media_url && /^https:\/\//.test(p.media_url)) { let host = ""; try { host = new URL(p.media_url).hostname.replace(/^www\./, ""); } catch (e) {} out += `<a class="sc-video" href="${esc(p.media_url)}" target="_blank" rel="noopener nofollow ugc">▶ <span>${T("Watch the video", "Voir la vidéo")}</span> · ${esc(host)} ↗</a>`; }
    return out;
  };
  function card(p, o = {}) {
    const me = st().user(), mine = me && me.id === p.user_id;
    const likeLbl = p.kind === "exp" || p.kind === "answer" ? T("Helpful", "Utile") : T("Like", "J'aime");
    const cu = p.kind === "exp" && p.customs && CUSTOMS[p.customs];
    const meta = [p.kind === "exp" && !o.noCountry ? `✍️ <span>${T("Experience", "Retour d'expérience")}</span>` : "", p.kind !== "answer" && p.kind !== "comment" && p.country && !o.noCountry ? `<span>${flag(p.country)} ${esc(cname(p.country))}</span>` : "",
      p.place ? `📍 <span translate="no">${esc(p.place)}</span>` : "", p.drone ? `🚁 <span translate="no">${esc(p.drone)}</span>` : "", p.trip_month ? `🗓 <span translate="no">${esc(month(p.trip_month))}</span>` : ""].filter(Boolean).join(" · ");
    const replies = p.kind === "question" ? T("Answers", "Réponses") : T("Comments", "Commentaires");
    return `<article class="sc-post sc-${p.kind}" data-post="${p.id}">
      <header>${avatar(p)}<div><a class="sc-name" href="${profileUrl(p.handle)}" translate="no">${esc(p.display_name)}</a>${p.is_premium ? ` <span class="pro-chip" title="Premium"><span aria-hidden="true">★</span> Premium</span>` : ""} <span class="muted"><span translate="no">@${esc(p.handle)}</span> · <span translate="no">${esc(ago(p.created_at))}</span></span>${meta ? `<p class="sc-meta">${meta}</p>` : ""}</div></header>
      ${p.title ? `<h3 class="sc-title" translate="no">${esc(p.title)}</h3>` : ""}${cu ? `<p class="sc-cust st-${cu[0]}">${esc(cu[1])}</p>` : ""}
      ${p.body ? `<div class="sc-body" translate="no"><p>${para(p.body)}</p></div>` : ""}${media(p)}
      <footer><button type="button" class="sc-act${o.liked ? " on" : ""}" data-like="${p.id}" aria-pressed="${!!o.liked}">${p.kind === "exp" || p.kind === "answer" ? "👍" : "❤️"} <span>${likeLbl}</span> <b>${p.like_count || 0}</b></button>
        ${o.replies !== false && (p.kind === "question" || p.kind === "flight" || p.kind === "exp") ? `<button type="button" class="sc-act" data-replies="${p.id}" data-kind="${p.kind}">💬 <span>${replies}</span> <b>${p.reply_count || 0}</b></button>` : ""}
        ${mine ? `<button type="button" class="sc-act" data-del="${p.id}">🗑 <span>${T("Delete", "Supprimer")}</span></button>` : `<button type="button" class="sc-act sc-rep" data-report="${p.id}">⚑ <span>${T("Report", "Signaler")}</span></button>`}</footer>
      <div class="sc-thread" hidden></div></article>`;
  }
  async function list(root, posts, o = {}) {
    const liked = await st().myReactions(posts.map(p => p.id)).catch(() => new Set());
    return posts.map(p => card(p, { ...o, liked: liked.has(p.id) })).join("");
  }
  // shared click handling for likes, replies, delete and report inside a container
  function bindActions(root, reload) {
    root.addEventListener("click", async e => {
      const b = e.target.closest("button"); if (!b || !root.contains(b)) return;
      if (b.dataset.like) {
        if (!st().user()) return askAccount();
        try { const on = await st().react(b.dataset.like); const n = b.querySelector("b"); n.textContent = Math.max(0, +n.textContent + (on ? 1 : -1)); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); } catch (x) { alert(P(errText(x))); }
      }
      if (b.dataset.del) { if (!confirm(P(T("Delete this post?", "Supprimer ce post ?")))) return; await st().deletePost(b.dataset.del); reload(); }
      if (b.dataset.report) {
        if (!st().user()) return askAccount();
        const why = prompt(P(T("Why are you reporting this post? (spam, insult, false or dangerous info…)", "Pourquoi signales-tu ce post ? (spam, insulte, info fausse ou dangereuse…)"))); if (why === null) return;
        await st().reportPost(b.dataset.report, why.slice(0, 300)); b.disabled = true; b.querySelector("span").textContent = T("Reported, thanks", "Signalé, merci");
      }
      if (b.dataset.replies) {
        const art = b.closest(".sc-post"), th = art.querySelector(".sc-thread");
        if (!th.hidden) { th.hidden = true; return; }
        th.hidden = false; await thread(th, b.dataset.replies, b.dataset.kind === "question" ? "answer" : "comment", () => { const n = b.querySelector("b"); n.textContent = +n.textContent + 1; });
      }
    });
  }
  async function thread(th, pid, kind, onAdd) {
    th.innerHTML = `<p class="muted">…</p>`;
    const rows = await st().listPosts({ parent_id: pid, asc: true, limit: 100 });
    th.innerHTML = `<div class="sc-replies">${await list(th, rows, { replies: false }) || `<p class="muted">${kind === "answer" ? T("No answer yet. Have you been there? Help out!", "Pas encore de réponse. Tu y es allé ? Aide-le !") : T("No comment yet.", "Pas encore de commentaire.")}</p>`}</div>
      <form class="sc-reply" onsubmit="return false"><textarea name="body" rows="2" maxlength="3000" required placeholder="${kind === "answer" ? T("Your answer…", "Ta réponse…") : T("Write a comment…", "Écris un commentaire…")}"></textarea><button class="btn sm" type="submit">${T("Send", "Envoyer")}</button></form>`;
    th.querySelector("form").onsubmit = async ev => {
      ev.preventDefault(); const f = ev.target; if (!(await ensurePilot())) return;
      try { await st().createPost({ kind, parent_id: pid, body: f.body.value }); onAdd && onAdd(); await thread(th, pid, kind, onAdd); } catch (x) { alert(P(errText(x))); }
    };
  }

  // ----- post forms -----
  const droneField = async () => {
    const mine = st().user() ? await st().listDrones().catch(() => []) : [];
    return `<label>${T("Drone", "Drone")}<input name="drone" maxlength="60" list="sc-drones" placeholder="DJI Mini 4 Pro" value="${esc(mine[0] ? mine[0].name : "")}"><datalist id="sc-drones">${mine.map(d => `<option value="${esc(d.name)}">`).join("")}${(FL.drones || []).map(d => `<option value="${esc(d.brand + " " + d.model)}">`).join("")}</datalist></label>`;
  };
  async function expForm(iso) {
    return `<form class="checker-form sc-form" data-sc-form="exp" onsubmit="return false">
      <label>${T("When did you go?", "Tu y es allé quand ?")}<input type="month" name="trip_month" required max="${new Date().toISOString().slice(0, 7)}"></label>
      ${await droneField()}
      <label>${T("At customs", "À la douane")}<select name="customs">${Object.entries(CUSTOMS).map(([k, v]) => `<option value="${k}">${esc(v[1])}</option>`).join("")}</select></label>
      <label class="sc-wide">${T("Your experience", "Ton expérience")}<textarea name="body" rows="5" maxlength="3000" required placeholder="${T("Customs, police, paperwork, where you could fly, tips for the next pilots…", "Douane, police, démarches, où tu as pu voler, conseils pour les prochains pilotes…")}"></textarea></label>
      <p class="hint sc-wide">${T("Share what you saw yourself. No personal details about other people.", "Partage ce que tu as vécu toi-même. Pas d'infos personnelles sur d'autres gens.")}</p>
      <button class="btn" type="submit">${T("Publish", "Publier")}</button></form>`;
  }
  const qForm = () => `<form class="checker-form sc-form" data-sc-form="question" onsubmit="return false">
      <label class="sc-wide">${T("Your question", "Ta question")}<input name="title" maxlength="120" required placeholder="${T("e.g. How long does the registration take?", "ex. Combien de temps prend l'enregistrement ?")}"></label>
      <label class="sc-wide">${T("Details (optional)", "Détails (facultatif)")}<textarea name="body" rows="3" maxlength="3000"></textarea></label>
      <button class="btn" type="submit">${T("Ask", "Poser la question")}</button></form>`;
  async function flightForm(iso) {
    return `<form class="checker-form sc-form" data-sc-form="flight" onsubmit="return false">
      <label>${T("Country", "Pays")}<select name="country" required>${ctyOpts(iso, T("Choose…", "Choisir…"))}</select></label>
      <label>${T("Place", "Lieu")}<input name="place" maxlength="80" placeholder="${T("e.g. Étretat cliffs", "ex. Falaises d'Étretat")}"></label>
      ${await droneField()}
      <label>${T("Date of the flight", "Date du vol")}<input type="date" name="flown" max="${new Date().toISOString().slice(0, 10)}"></label>
      <label class="sc-wide">${T("Title", "Titre")}<input name="title" maxlength="120" placeholder="${T("e.g. Sunset over the cliffs", "ex. Coucher de soleil sur les falaises")}"></label>
      <label class="sc-wide">${T("Tell the story (optional)", "Raconte (facultatif)")}<textarea name="body" rows="3" maxlength="3000" placeholder="${T("Conditions, settings, the rules on site…", "Conditions, réglages, les règles sur place…")}"></textarea></label>
      <label>${T("Photo", "Photo")}<input type="file" name="photo" accept="image/*"></label>
      <label>${T("Video link (YouTube, Instagram…)", "Lien vidéo (YouTube, Instagram…)")}<input type="url" name="media_url" maxlength="300" placeholder="https://"></label>
      <p class="hint sc-wide">${T("Only post flights that respected the local rules.", "Ne poste que des vols qui respectaient les règles locales.")}</p>
      <button class="btn" type="submit">${T("Publish the flight", "Publier le vol")}</button></form>`;
  }
  async function submitForm(f, iso) {
    const k = f.dataset.scForm; if (!(await ensurePilot())) return false;
    const btn = f.querySelector("[type=submit]"); btn.disabled = true;
    try {
      const v = n => f[n] ? f[n].value.trim() : "";
      if (v("media_url") && !/^https:\/\//.test(v("media_url"))) throw new Error("url");
      await st().createPost({ kind: k, country: v("country") || iso, title: v("title"), body: v("body"), drone: v("drone"), place: v("place"), media_url: v("media_url") || null,
        customs: v("customs") || null, trip_month: v("trip_month") ? v("trip_month") + "-01" : (v("flown") || null) }, f.photo && f.photo.files[0]);
      return true;
    } catch (x) { alert(P(errText(x))); return false; } finally { btn.disabled = false; }
  }

  // ----- country page: experiences, questions, flights -----
  async function renderCountry(root) {
    const iso = root.dataset.country; await st().ready;
    let tab = "exp", sort = "new";
    root.innerHTML = `<h2 id="community-h"><span>${T("Community", "Communauté")}</span> · <span>${flag(iso)} ${esc(cname(iso))}</span></h2>
      <p class="muted">${T("What pilots lived there: customs, police, paperwork and tips. Free to read; a free account to post.", "Ce que les pilotes ont vécu sur place : douane, police, démarches et conseils. Lecture libre ; un compte gratuit pour poster.")}</p>
      <div class="sc-tabs" role="tablist"><button type="button" role="tab" data-tab="exp">✍️ <span>${T("Experiences", "Retours d'expérience")}</span></button><button type="button" role="tab" data-tab="question">❓ <span>${T("Questions", "Questions")}</span></button><button type="button" role="tab" data-tab="flight">🚁 <span>${T("Flights", "Vols")}</span></button></div>
      <div class="sc-pane"></div>`;
    const pane = root.querySelector(".sc-pane");
    async function draw() {
      root.querySelectorAll("[data-tab]").forEach(b => { b.classList.toggle("on", b.dataset.tab === tab); b.setAttribute("aria-selected", b.dataset.tab === tab); });
      pane.innerHTML = `<p class="muted">…</p>`;
      let rows = await st().listPosts({ kind: tab, country: iso, limit: 50 }).catch(() => []);
      if (tab === "exp" && sort === "useful") rows = rows.slice().sort((a, b) => (b.like_count || 0) - (a.like_count || 0));
      const cnt = {}; rows.forEach(p => p.customs && (cnt[p.customs] = (cnt[p.customs] || 0) + 1));
      const n = rows.length, sum = tab === "exp" && n ? `<p class="sc-sum"><span>${n > 1 ? T(`Customs, according to ${n} pilots:`, `Douane, d'après ${n} pilotes :`) : T("Customs, according to 1 pilot:", "Douane, d'après 1 pilote :")}</span> ${Object.entries(cnt).map(([k, c]) => `<span class="sc-cust st-${CUSTOMS[k][0]}"><span>${esc(CUSTOMS[k][2])}</span> · ${c}</span>`).join(" ")}</p>` : "";
      const empty = { exp: T("No experience shared for this country yet. Been there with your drone? Be the first: it helps the next pilots a lot.", "Aucun retour d'expérience pour ce pays pour l'instant. Tu y es allé avec ton drone ? Sois le premier : ça aide beaucoup les prochains pilotes."),
        question: T("No question yet. Ask yours: pilots who have been there answer.", "Pas encore de question. Pose la tienne : les pilotes qui y sont allés répondent."),
        flight: T("No flight posted in this country yet.", "Aucun vol posté dans ce pays pour l'instant.") }[tab];
      const add = { exp: T("Share my experience", "Raconter mon expérience"), question: T("Ask a question", "Poser une question"), flight: T("Post a flight here", "Poster un vol ici") }[tab];
      pane.innerHTML = `<div class="sc-bar"><button class="btn sm" type="button" data-open>＋ <span>${add}</span></button>${tab === "exp" && rows.length > 1 ? `<label class="sc-sort">${T("Sort", "Trier")} <select data-sort><option value="new">${T("Newest", "Plus récents")}</option><option value="useful"${sort === "useful" ? " selected" : ""}>${T("Most helpful", "Plus utiles")}</option></select></label>` : ""}${tab === "flight" ? `<a class="btn ghost sm" href="${FL.langRoot}feed.html?c=${iso}"><span>${T("All flights", "Tous les vols")}</span> →</a>` : ""}</div>
        <div class="sc-form-slot" hidden></div>${sum}<div class="sc-list">${await list(pane, rows, { noCountry: true }) || `<p class="sc-empty">${esc(empty)}</p>`}</div>`;
      pane.querySelector("[data-open]").onclick = async () => {
        if (!st().user()) return askAccount();
        const slot = pane.querySelector(".sc-form-slot"); slot.hidden = !slot.hidden; if (slot.hidden) return;
        slot.innerHTML = tab === "exp" ? await expForm(iso) : tab === "question" ? qForm() : await flightForm(iso);
        const f = slot.querySelector("form"); if (f.country) f.country.disabled = true;
        f.onsubmit = async ev => { ev.preventDefault(); if (f.country) f.country.disabled = false; if (await submitForm(f, iso)) draw(); else if (f.country) f.country.disabled = true; };
        f.querySelector("input,textarea").focus();
      };
      const so = pane.querySelector("[data-sort]"); if (so) so.onchange = () => { sort = so.value; draw(); };
    }
    root.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
    bindActions(root, draw);
    if (/^#(community|experiences?)$/.test(location.hash)) setTimeout(() => root.scrollIntoView(), 50);
    draw();
  }

  // ----- the flight feed -----
  async function renderFeed(root) {
    await st().ready;
    const qs = new URLSearchParams(location.search); let mode = "all", country = qs.get("c") && idx[qs.get("c")] ? qs.get("c") : "", oldest = null;
    const u = st().user(), me = u ? await st().myPilot().catch(() => null) : null;
    root.innerHTML = `<div class="sc-feed-top"><button class="btn" type="button" data-open>＋ <span>${T("Post a flight", "Poster un vol")}</span></button>
        ${me ? `<a class="btn ghost" href="${profileUrl(me.handle)}">🪪 <span>${T("My pilot profile", "Mon profil pilote")}</span></a>` : ""}</div>
      <div class="sc-form-slot card" hidden></div>
      <div class="sc-bar"><div class="sc-tabs" role="tablist"><button type="button" role="tab" data-mode="all">🌍 <span>${T("Everyone", "Tout le monde")}</span></button><button type="button" role="tab" data-mode="following">⭐ <span>${T("Pilots I follow", "Pilotes que je suis")}</span></button></div>
        <label class="sc-sort">${T("Country", "Pays")} <select data-country>${ctyOpts(country, T("All countries", "Tous les pays"))}</select></label></div>
      <div class="sc-list"></div><p class="sc-more" hidden><button class="btn ghost" type="button" data-more>${T("See more", "Voir plus")}</button></p>`;
    const out = root.querySelector(".sc-list"), more = root.querySelector(".sc-more");
    async function draw(append) {
      root.querySelectorAll("[data-mode]").forEach(b => { b.classList.toggle("on", b.dataset.mode === mode); b.setAttribute("aria-selected", b.dataset.mode === mode); });
      if (!append) { out.innerHTML = `<p class="muted">…</p>`; oldest = null; }
      const q = { kind: ["flight", "exp"], limit: 20 }; if (country) q.country = country; if (oldest) q.before = oldest;
      if (mode === "following") { if (!st().user()) { out.innerHTML = `<p class="sc-empty">${T("Sign in to see the pilots you follow.", "Connecte-toi pour voir les pilotes que tu suis.")}</p>`; more.hidden = true; return; } q.users = await st().listFollowing(); }
      const rows = await st().listPosts(q).catch(() => []);
      if (rows.length) oldest = rows[rows.length - 1].created_at;
      const html = await list(out, rows);
      const empty = mode === "following" ? T("You don't follow anyone yet. Open a pilot's profile and tap Follow.", "Tu ne suis encore personne. Ouvre le profil d'un pilote et appuie sur Suivre.")
        : country ? T("No flight posted for this country yet. Post yours!", "Aucun vol posté pour ce pays pour l'instant. Poste le tien !") : T("No flight posted yet. Be the first!", "Aucun vol posté pour l'instant. Sois le premier !");
      if (append) out.insertAdjacentHTML("beforeend", html); else out.innerHTML = html || `<p class="sc-empty">${esc(empty)}</p>`;
      more.hidden = rows.length < 20;
    }
    root.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { mode = b.dataset.mode; draw(); });
    root.querySelector("[data-country]").onchange = e => { country = e.target.value; const x = new URL(location.href); if (country) x.searchParams.set("c", country); else x.searchParams.delete("c"); history.replaceState(null, "", x); draw(); };
    root.querySelector("[data-more]").onclick = () => draw(true);
    root.querySelector("[data-open]").onclick = async () => {
      if (!st().user()) return askAccount();
      const slot = root.querySelector(".sc-form-slot"); slot.hidden = !slot.hidden; if (slot.hidden) return;
      slot.innerHTML = `<h2>${T("Post a flight", "Poster un vol")}</h2>${await flightForm(country)}`;
      const f = slot.querySelector("form"); f.onsubmit = async ev => { ev.preventDefault(); if (await submitForm(f)) { slot.hidden = true; mode = "all"; draw(); } };
    };
    bindActions(root, () => draw());
    draw();
  }

  // ----- public pilot profile with the drone passport -----
  async function renderPilot(root) {
    await st().ready;
    const u = st().user(); let h = new URLSearchParams(location.search).get("u");
    if (!h && u) { const mine = await st().myPilot(); if (mine) h = mine.handle; else { root.innerHTML = `<section class="card sc-ask"><h1>${T("Your pilot profile", "Ton profil pilote")}</h1>${pilotForm(null, u)}</section>`; const f = root.querySelector("form"); bindPilotForm(f, false); f.addEventListener("pilot:saved", ev => { location.search = "?u=" + ev.detail.handle; }); return; } }
    if (!h) { root.innerHTML = `<section class="card sc-ask"><h1>${T("Pilot profiles", "Profils pilotes")}</h1><p>${T("Create a free account to get your own profile and drone passport.", "Crée un compte gratuit pour avoir ton profil et ton passeport drone.")}</p><p><a class="btn" href="${FL.langRoot}account.html?signup=1">${T("Create my free account", "Créer mon compte gratuit")}</a></p></section>`; return; }
    const p = await st().getPilot(h);
    if (!p) { root.innerHTML = `<section class="card"><h1 translate="no">@${esc(h)}</h1><p>${T("No pilot with this name.", "Aucun pilote avec ce nom.")}</p><p><a class="btn ghost" href="${FL.langRoot}feed.html"><span>${T("See the flight feed", "Voir le fil des vols")}</span> →</a></p></section>`; return; }
    document.title = `${p.display_name} (@${p.handle}) | CanIDrone`;
    const own = u && u.id === p.user_id;
    let tab = "flight";
    async function draw() {
      const [stats, stamps, following] = await Promise.all([st().pilotStats(p.user_id), st().listStamps(p.user_id), u ? st().listFollowing() : []]);
      const isF = following.includes(p.user_id);
      const stat = (n, lbl) => `<li><b>${n || 0}</b><span>${lbl}</span></li>`;
      root.innerHTML = `<section class="card sc-profile"><div class="sc-prof-head">${avatar(p).replace("sc-av", "sc-av sc-av-big")}<div><h1><span translate="no">${esc(p.display_name)}</span>${p.is_premium ? ` <span class="pro-chip" title="Premium"><span aria-hidden="true">★</span> Premium</span>` : ""}</h1><p class="muted"><span translate="no">@${esc(p.handle)}</span>${p.home ? ` · ${flag(p.home)} ${esc(cname(p.home))}` : ""}</p></div>
          ${own ? `<a class="btn ghost sm" href="${FL.langRoot}account.html#pilot">✏️ <span>${T("Edit", "Modifier")}</span></a>` : `<button class="btn sm${isF ? " ghost" : ""}" type="button" data-follow>${isF ? T("Following ✓", "Suivi ✓") : T("Follow", "Suivre")}</button>`}</div>
        ${p.bio ? `<p class="sc-bio" translate="no">${esc(p.bio)}</p>` : ""}
        <ul class="sc-stats">${stat(stats.countries, T("countries", "pays"))}${stat(stats.posts, T("posts", "posts"))}${stat(stats.followers, T("followers", "abonnés"))}${stat(stats.following, T("following", "abonnements"))}${stat(stats.likes, T("likes", "j'aime"))}</ul>
        ${p.drones && p.drones.length ? `<p class="sc-drones">🚁 ${p.drones.map(d => `<span class="chip" translate="no">${esc(d)}</span>`).join(" ")}</p>` : ""}
        <p class="sc-share"><button class="btn ghost sm" type="button" data-share>🔗 <span>${T("Share this profile", "Partager ce profil")}</span></button></p></section>
      <section class="card sc-passport"><h2><span aria-hidden="true">🛂</span> <span>${T("Drone passport", "Passeport drone")}</span></h2>
        <p class="muted">${stamps.length ? (own ? T("A stamp for each country where you flew. Posting a flight or an experience adds one.", "Un tampon pour chaque pays où tu as volé. Poster un vol ou un retour en ajoute un.") : T("A stamp for each country where this pilot flew.", "Un tampon pour chaque pays où ce pilote a volé."))
          : (own ? T("Empty for now: post a flight or an experience, or add a country where you have already flown.", "Vide pour l'instant : poste un vol ou un retour, ou ajoute un pays où tu as déjà volé.") : T("No stamp yet.", "Pas encore de tampon."))}</p>
        <ul class="pp-stamps">${stamps.map((s, i) => `<li class="pp-stamp" style="--r:${((i * 37) % 17) - 8}deg;--h:${(s.country.charCodeAt(0) * 13 + s.country.charCodeAt(1) * 7) % 360}"><span class="pp-flag" aria-hidden="true">${flag(s.country)}</span><b>${esc(cname(s.country))}</b><small>${new Date(s.first_on).getFullYear()}</small>${own ? `<button class="x" type="button" data-unstamp="${s.country}" aria-label="${T("Remove", "Retirer")}">×</button>` : ""}</li>`).join("")}</ul>
        ${own ? `<form class="inline sc-stamp-form" onsubmit="return false"><label>${T("I have already flown in", "J'ai déjà volé en/au")}<select name="c">${ctyOpts("", T("Choose a country…", "Choisir un pays…"))}</select></label><label>${T("Year", "Année")}<input name="y" type="number" min="1990" max="${new Date().getFullYear()}" value="${new Date().getFullYear()}"></label><button class="btn sm" type="submit">${T("Add the stamp", "Ajouter le tampon")}</button></form>` : ""}</section>
      <section class="sc-pilot-posts"><div class="sc-tabs" role="tablist"><button type="button" role="tab" data-ptab="flight">🚁 <span>${T("Flights", "Vols")}</span></button><button type="button" role="tab" data-ptab="exp">✍️ <span>${T("Experiences", "Retours d'expérience")}</span></button><button type="button" role="tab" data-ptab="question">❓ <span>${T("Questions", "Questions")}</span></button></div><div class="sc-list"></div></section>`;
      const fb = root.querySelector("[data-follow]");
      if (fb) fb.onclick = async () => { if (!st().user()) return askAccount(); if (!(await ensurePilot())) return; await st().follow(p.user_id); draw(); };
      root.querySelector("[data-share]").onclick = async () => { const url = location.href.split("#")[0]; try { if (navigator.share) await navigator.share({ title: p.display_name + " – CanIDrone", url }); else { await navigator.clipboard.writeText(url); alert(P(T("Link copied", "Lien copié"))); } } catch (e) {} };
      const sf = root.querySelector(".sc-stamp-form");
      if (sf) sf.onsubmit = async () => { if (!sf.c.value) return; await st().addStamp(sf.c.value, `${+sf.y.value || new Date().getFullYear()}-01-01`); draw(); };
      root.querySelectorAll("[data-unstamp]").forEach(b => b.onclick = async () => { await st().delStamp(b.dataset.unstamp); draw(); });
      root.querySelectorAll("[data-ptab]").forEach(b => b.onclick = () => { tab = b.dataset.ptab; posts(); });
      posts();
    }
    async function posts() {
      root.querySelectorAll("[data-ptab]").forEach(b => { b.classList.toggle("on", b.dataset.ptab === tab); b.setAttribute("aria-selected", b.dataset.ptab === tab); });
      const out = root.querySelector(".sc-pilot-posts .sc-list"); out.innerHTML = `<p class="muted">…</p>`;
      const rows = await st().listPosts({ kind: tab, user_id: p.user_id, limit: 50 }).catch(() => []);
      out.innerHTML = await list(out, rows) || `<p class="sc-empty">${T("Nothing here yet.", "Rien ici pour l'instant.")}</p>`;
    }
    bindActions(root, posts);
    draw();
  }

  // ----- moderation page (admins only; the database refuses the actions to anyone else) -----
  async function renderModeration(root) {
    await st().ready;
    const embed = root.dataset.embed === "1";
    if (!embed && !st().user()) { root.innerHTML = `<section class="card"><h1>${T("Moderation", "Modération")}</h1><p>${T("Sign in with the admin account.", "Connecte-toi avec le compte administrateur.")}</p><p><a class="btn" href="${FL.langRoot}account.html?next=moderation.html">${T("Sign in", "Se connecter")}</a></p></section>`; return; }
    if (!embed && !(await st().isAdmin())) { root.innerHTML = `<section class="card"><h1>${T("Moderation", "Modération")}</h1><p>${T("This page is for the site's administrator only.", "Cette page est réservée à l'administrateur du site.")}</p></section>`; return; }
    async function draw() {
      root.innerHTML = `<p class="muted">…</p>`;
      let q; try { q = await st().modQueue(); } catch (e) { root.innerHTML = `<p class="sc-err">${esc(errText(e))}</p>`; return; }
      const reasons = rs => rs.length ? `<ul class="md-reasons">${rs.map(r => `<li><span translate="no">${esc(r.reason || "—")}</span> <small class="muted">${esc(ago(r.created_at || new Date()))}</small></li>`).join("")}</ul>` : "";
      const status = (x, n) => `<p class="md-status"><span class="sc-cust st-${x.hidden ? "stop" : "warn"}">${x.hidden ? T("Hidden", "Masqué") : T("Visible", "Visible")}</span> <b>${n}</b> ${n > 1 ? T("reports", "signalements") : T("report", "signalement")}${x.hidden ? "" : ` <small class="muted">(${T("hidden automatically at 5", "masqué automatiquement à 5")})</small>`}</p>`;
      const acts = (kind, x) => `<div class="row-actions"><button class="btn sm" type="button" data-md-ok="${kind}:${x.id}">✅ ${x.hidden ? T("Make visible again", "Remettre visible") : T("Nothing wrong, clear the reports", "Rien à signaler, effacer les signalements")}</button><button class="btn danger sm" type="button" data-md-del="${kind}:${x.id}">🗑 ${T("Delete", "Supprimer")}</button></div>`;
      const posts = q.posts.sort((a, b) => b.reports.length - a.reports.length), spots = q.spots.sort((a, b) => b.reports.length - a.reports.length);
      root.innerHTML = `${embed ? `<p class="muted">${T("Posts and spots hidden after 5 reports, or already reported. Put back what is fine, delete the rest.", "Les posts et spots masqués après 5 signalements, ou déjà signalés. Remets visible ce qui est correct, supprime le reste.")}</p>` : `<section class="hero"><h1>🛡 ${T("Moderation", "Modération")}</h1><p>${T("Posts and spots hidden after 5 reports, or already reported. Put back what is fine, delete the rest.", "Les posts et spots masqués après 5 signalements, ou déjà signalés. Remets visible ce qui est correct, supprime le reste.")}</p></section>`}
        <h2>${T("Posts", "Posts")} (${posts.length})</h2>${posts.map(x => `<div class="card md-item">${status(x, x.reports.length)}${card({ ...x, like_count: 0, reply_count: 0 }, { replies: false })}${reasons(x.reports)}${acts("post", x)}</div>`).join("") || `<p class="sc-empty">${T("Nothing to review.", "Rien à modérer.")} 🎉</p>`}
        <h2>${T("Spots", "Spots")} (${spots.length})</h2>${spots.map(x => `<div class="card md-item">${status(x, x.reports.length)}<h3 translate="no">${esc(x.title)}</h3><p class="muted" translate="no">${esc(x.place_name || "")}</p>${x.description ? `<p translate="no">${esc(x.description)}</p>` : ""}${reasons(x.reports)}${acts("spot", x)}</div>`).join("") || `<p class="sc-empty">${T("Nothing to review.", "Rien à modérer.")} 🎉</p>`}`;
      root.querySelectorAll(".md-item .sc-post footer").forEach(f => f.remove());
      root.querySelectorAll("[data-md-ok]").forEach(b => b.onclick = async () => { const [k, id] = b.dataset.mdOk.split(":"); await st().modRestore(k, id); draw(); });
      root.querySelectorAll("[data-md-del]").forEach(b => b.onclick = async () => { if (!confirm(P(T("Delete for good?", "Supprimer définitivement ?")))) return; const [k, id] = b.dataset.mdDel.split(":"); await st().modDelete(k, id); draw(); });
    }
    draw();
  }

  FL.social = { ensurePilot, pilotForm, bindPilotForm, askAccount, profileUrl, renderModeration, errText };
  const start = () => {
    document.querySelectorAll("[data-social]").forEach(renderCountry);
    document.querySelectorAll("[data-feed]").forEach(renderFeed);
    document.querySelectorAll("[data-pilot]").forEach(renderPilot);
    document.querySelectorAll("[data-moderation]:not([data-embed])").forEach(renderModeration);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
