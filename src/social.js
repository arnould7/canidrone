/* Country pages: experience reports and questions from pilots. Anyone can read; posting needs a free account and a nickname. */
window.FL = window.FL || {};
(function () {
  const { L, esc } = FL;
  const fr = FL.lang === "fr";
  const T = (en, frs) => (fr ? frs : en);
  const st = () => FL.store;
  const cname = FL.cname;
  const loc = () => FL.lang === "en" ? "en-GB" : document.documentElement.lang || FL.lang;
  const ago = d => {
    const s = (Date.now() - new Date(d)) / 1000, rtf = new Intl.RelativeTimeFormat(loc(), { numeric: "auto" });
    if (s < 60) return rtf.format(0, "second");
    for (const [u, n] of [["minute", 60], ["hour", 3600], ["day", 86400], ["week", 604800]]) if (s < n * (u === "week" ? 5 : u === "day" ? 7 : u === "hour" ? 24 : 60)) return rtf.format(-Math.floor(s / n), u);
    return new Date(d).toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" });
  };
  const month = d => d ? new Date(d + (d.length === 7 ? "-01" : "")).toLocaleDateString(loc(), { month: "long", year: "numeric" }) : "";
  const para = s => esc(s || "").replace(/\n{2,}/g, "</p><p>").replace(/\n/g, "<br>");
  const CUSTOMS = { smooth: ["ok", T("Customs: no problem", "Douane : aucun souci"), T("No problem", "Aucun souci")], asked: ["info", T("Customs: questions asked", "Douane : questions posées"), T("Questions asked", "Questions posées")],
    declared: ["warn", T("Customs: had to declare it", "Douane : déclaration demandée"), T("Had to declare it", "Déclaration demandée")], seized: ["stop", T("Customs: drone held or seized", "Douane : drone retenu ou saisi"), T("Drone held or seized", "Drone retenu ou saisi")],
    none: ["info", T("No customs check", "Pas de contrôle douane"), T("No customs check", "Pas de contrôle douane")] };
  const ERR = { login: T("Sign in first.", "Connecte-toi d'abord."), moderation: T("Your text contains words that are not allowed.", "Ton texte contient des mots interdits."),
    rate: T("You posted a lot in the last hour: try again later.", "Tu as beaucoup posté dans la dernière heure : réessaie plus tard."), nick: T("Choose a nickname of 2 to 40 characters.", "Choisis un pseudo de 2 à 40 caractères."),
    banned: T("Your account can no longer publish. If you think it is a mistake, write to canidrone@gmail.com.", "Ton compte ne peut plus publier. Si tu penses que c'est une erreur, écris à canidrone@gmail.com."),
    image: T("This photo cannot be read. Try a JPG or PNG file.", "Cette photo est illisible. Essaie un fichier JPG ou PNG."), pilot: T("Choose your nickname first.", "Choisis d'abord ton pseudo.") };
  const errText = er => ERR[er && er.message] || T("Something went wrong, try again.", "Un problème est survenu, réessaie.");
  const avatar = p => `<span class="sc-av" aria-hidden="true">${esc(((p.display_name || p.handle || "?").trim()[0] || "?").toUpperCase())}</span>`;

  // ----- sign-in and nickname, asked only when the visitor wants to post -----
  const nextTo = () => { const m = location.pathname.match(/(countries\/[\w-]+\.html)$/); return m ? "&next=" + encodeURIComponent(m[1] + "#share") : ""; }; // after signing in, back to the form
  function askAccount(why) {
    FL.modal(`<div class="sc-ask gd-detail-box"><h2>${esc(why || T("Create a free account to post", "Crée un compte gratuit pour poster"))}</h2>
      <p>${T("Reading is open to everyone. To post, a free account is enough.", "Tout le monde peut lire. Pour poster, un compte gratuit suffit.")}</p>
      <div class="row-actions"><a class="btn" href="${FL.langRoot}account.html?signup=1${nextTo()}">${T("Create my free account", "Créer mon compte gratuit")}</a><a class="btn ghost" href="${FL.langRoot}account.html?signin=1${nextTo()}">${T("Sign in", "Se connecter")}</a></div></div>`);
  }
  // The nickname is the only public thing about an account. The database also wants a short unique code (handle): it is made from the nickname.
  async function saveNick(name) {
    const nick = String(name || "").trim().slice(0, 40); if (nick.length < 2) throw new Error("nick");
    const old = await st().myPilot();
    if (old) return st().savePilot({ ...old, display_name: nick });
    const base = nick.toLowerCase().normalize("NFD").replace(/[^a-z0-9_]/g, "").slice(0, 14) || "pilote";
    for (let i = 0; ; i++) {
      const handle = (i ? base + "_" + Math.random().toString(36).slice(2, 7) : base).padEnd(3, "0");
      try { return await st().savePilot({ handle, display_name: nick }); } catch (e) { if (e.message !== "taken" || i > 5) throw e; }
    }
  }
  async function ensurePilot() {
    await st().ready; const u = st().user();
    if (!u) { askAccount(); return null; }
    const p = await st().myPilot(); if (p) return p;
    if (u.nick) { try { return await saveNick(u.nick); } catch (e) { /* refused: ask for another one */ } } // chosen at sign-up, where its use is explained
    return new Promise(res => {
      const m = FL.modal(`<h2>${T("Your nickname", "Ton pseudo")}</h2><p class="muted">${T("It is shown with your messages. You can change it later in your account.", "Il s'affiche avec tes messages. Tu peux le changer plus tard dans ton compte.")}</p>
        <form class="checker-form" onsubmit="return false"><label>${T("Nickname", "Pseudo")}<input name="nick" required minlength="2" maxlength="40" value="${esc(u.nick || "")}" translate="no"></label><p class="sc-err" role="alert" hidden></p><button class="btn" type="submit">${T("Continue", "Continuer")}</button></form>`, { onClose: () => res(null) });
      const f = m.querySelector("form"), er = f.querySelector(".sc-err"); f.nick.focus();
      f.addEventListener("submit", async () => { er.hidden = true; try { const p2 = await saveNick(f.nick.value); res(p2); m.closeNow(); } catch (x) { er.textContent = errText(x); er.hidden = false; } });
    });
  }

  // ----- one post -----
  const media = p => {
    let out = p.photo_url ? `<img class="sc-photo" src="${esc(p.photo_url)}" alt="${T("Photo shared by the pilot", "Photo partagée par le pilote")}" loading="lazy">` : "";
    if (p.media_url && /^https:\/\//.test(p.media_url)) { let host = ""; try { host = new URL(p.media_url).hostname.replace(/^www\./, ""); } catch (e) {} out += `<a class="sc-video" href="${esc(p.media_url)}" target="_blank" rel="noopener nofollow ugc">${FL.icon("play")}<span>${T("Watch the video", "Voir la vidéo")}</span> · ${esc(host)}</a>`; }
    return out;
  };
  function card(p, o = {}) {
    const me = st().user(), mine = me && me.id === p.user_id;
    const likeLbl = p.kind === "exp" || p.kind === "answer" ? T("Helpful", "Utile") : T("Like", "J'aime");
    const cu = p.kind === "exp" && p.customs && CUSTOMS[p.customs];
    const meta = [p.kind === "exp" && !o.noCountry ? `<span>${FL.icon("pen-line")}${T("Experience", "Retour d'expérience")}</span>` : "", p.kind !== "answer" && p.kind !== "comment" && p.country && !o.noCountry ? `<span>${esc(cname(p.country))}</span>` : "",
      p.place ? `<span translate="no">${FL.icon("map-pin")}${esc(p.place)}</span>` : "", p.drone ? `<span translate="no">${FL.icon("drone")}${esc(p.drone)}</span>` : "", p.trip_month ? `<span translate="no">${FL.icon("calendar-check")}${esc(month(p.trip_month))}</span>` : ""].filter(Boolean).join("");
    const replies = p.kind === "question" ? T("Answers", "Réponses") : T("Comments", "Commentaires");
    return `<article class="sc-post sc-${p.kind}" data-post="${p.id}">
      <header>${avatar(p)}<div><strong class="sc-name" translate="no">${esc(p.display_name)}</strong> <span class="muted"><span translate="no">${esc(ago(p.created_at))}</span></span>${meta ? `<p class="sc-meta">${meta}</p>` : ""}</div></header>
      ${p.title ? `<h3 class="sc-title" translate="no">${esc(p.title)}</h3>` : ""}${cu ? `<p class="sc-cust st-${cu[0]}">${esc(cu[1])}</p>` : ""}
      ${p.body ? `<div class="sc-body" translate="no"><p>${para(p.body)}</p></div>` : ""}${media(p)}
      <footer><button type="button" class="sc-act${o.liked ? " on" : ""}" data-like="${p.id}" aria-pressed="${!!o.liked}">${FL.icon(p.kind === "exp" || p.kind === "answer" ? "thumbs-up" : "heart")}<span>${likeLbl}</span> <b>${p.like_count || 0}</b></button>
        ${o.replies !== false && (p.kind === "question" || p.kind === "flight" || p.kind === "exp") ? `<button type="button" class="sc-act" data-replies="${p.id}" data-kind="${p.kind}">${FL.icon("message-circle")}<span>${replies}</span> <b>${p.reply_count || 0}</b></button>` : ""}
        ${mine ? `<button type="button" class="sc-act" data-del="${p.id}">${FL.icon("trash-2")}<span>${T("Delete", "Supprimer")}</span></button>` : `<button type="button" class="sc-act sc-rep" data-report="${p.id}">${FL.icon("flag")}<span>${T("Report", "Signaler")}</span></button>`}</footer>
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
        try { const on = await st().react(b.dataset.like); const n = b.querySelector("b"); n.textContent = Math.max(0, +n.textContent + (on ? 1 : -1)); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); } catch (x) { FL.toast(errText(x)); }
      }
      if (b.dataset.del) { if (!(await FL.confirm(T("Delete this post?", "Supprimer ce post ?"), T("This cannot be undone.", "C'est irréversible."), T("Delete", "Supprimer")))) return; await st().deletePost(b.dataset.del); reload(); }
      if (b.dataset.report) {
        if (!st().user()) return askAccount();
        const why = await FL.ask(T("Report this post", "Signaler ce post"), T("What is wrong with it? (spam, insult, false or dangerous info…)", "Qu'est-ce qui ne va pas ? (spam, insulte, info fausse ou dangereuse…)"), T("Send", "Envoyer")); if (why === null) return;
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
      try { await st().createPost({ kind, parent_id: pid, body: f.body.value }); onAdd && onAdd(); await thread(th, pid, kind, onAdd); } catch (x) { FL.toast(errText(x)); }
    };
  }

  // ----- post forms -----
  const droneField = async () => {
    const mine = st().user() ? await st().listDrones().catch(() => []) : [], ch = FL.readChoice().drone, kept = /^m:/.test(ch) ? FL.droneOf(ch, []).name : "";
    return `<label>${T("Which drone did you take? (optional)", "Quel drone avais-tu ? (facultatif)")}<input name="drone" maxlength="60" list="sc-drones" value="${esc(mine[0] ? mine[0].name : kept)}"><datalist id="sc-drones">${mine.map(d => `<option value="${esc(d.name)}">`).join("")}${(FL.drones || []).map(d => `<option value="${esc(d.brand + " " + d.model)}">`).join("")}</datalist></label>`;
  };
  async function expForm(iso) {
    return `<form class="checker-form sc-form" data-sc-form="exp" onsubmit="return false">
      <label>${T("When did you go?", "Tu y es allé quand ?")}<input type="month" name="trip_month" required max="${new Date().toISOString().slice(0, 7)}"></label>
      ${await droneField()}
      <label>${T("At customs", "À la douane")}<select name="customs" required><option value="">${T("Choose…", "Choisis…")}</option>${Object.entries(CUSTOMS).map(([k, v]) => `<option value="${k}">${esc(v[2])}</option>`).join("")}</select></label>
      <label class="sc-wide">${T("Your experience", "Ton expérience")}<textarea name="body" rows="5" maxlength="3000" required placeholder="${T("Customs, police, paperwork, where you could fly, tips for the next pilots…", "Douane, police, démarches, où tu as pu voler, conseils pour les prochains pilotes…")}"></textarea></label>
      <label class="sc-wide">${T("Photo (optional)", "Photo (facultatif)")}<input type="file" name="photo" accept="image/*"></label>
      <p class="sc-wide sc-prev" hidden></p>
      <p class="hint sc-wide">${T("Share what you saw yourself. No personal details about other people.", "Partage ce que tu as vécu toi-même. Pas d'infos personnelles sur d'autres gens.")} <span>${T("The GPS position is removed from the photo.", "La position GPS est retirée de la photo.")}</span></p>
      <button class="btn" type="submit">${T("Publish", "Publier")}</button></form>`;
  }
  const qForm = () => `<form class="checker-form sc-form" data-sc-form="question" onsubmit="return false">
      <label class="sc-wide">${T("Your question", "Ta question")}<input name="title" maxlength="120" required placeholder="${T("e.g. How long does the registration take?", "ex. Combien de temps prend l'enregistrement ?")}"></label>
      <label class="sc-wide">${T("Details (optional)", "Détails (facultatif)")}<textarea name="body" rows="3" maxlength="3000"></textarea></label>
      <button class="btn" type="submit">${T("Ask", "Poser la question")}</button></form>`;
  async function submitForm(f, iso) {
    const k = f.dataset.scForm; if (!(await ensurePilot())) return false;
    const btn = f.querySelector("[type=submit]"), label = btn.textContent, photo = f.photo && f.photo.files[0]; btn.disabled = true; if (photo) btn.textContent = T("Sending…", "Envoi…");
    try {
      const v = n => f[n] ? f[n].value.trim() : "";
      return await st().createPost({ kind: k, country: iso, title: v("title"), body: v("body"), drone: v("drone"), customs: v("customs") || null, trip_month: v("trip_month") ? v("trip_month") + "-01" : null }, photo);
    } catch (x) { FL.toast(errText(x)); return false; } finally { btn.disabled = false; btn.textContent = label; }
  }

  // ----- country page: experiences and questions -----
  async function renderCountry(root) {
    const iso = root.dataset.country; await st().ready;
    let tab = "exp", sort = "new";
    root.innerHTML = `<h2 id="community-h">${T("From other pilots", "Retours de pilotes")}</h2>
      <p class="sub">${T("What happened to pilots there: customs, police, paperwork and tips.", "Ce que les pilotes ont vécu sur place : douane, police, démarches et conseils.")}</p>
      <div class="sc-tabs" role="tablist"><button type="button" role="tab" data-tab="exp">${T("Experiences", "Retours d'expérience")}</button><button type="button" role="tab" data-tab="question">${T("Questions", "Questions")}</button></div>
      <div class="sc-pane"></div>`;
    const pane = root.querySelector(".sc-pane");
    async function draw() {
      root.querySelectorAll("[data-tab]").forEach(b => { b.classList.toggle("on", b.dataset.tab === tab); b.setAttribute("aria-selected", b.dataset.tab === tab); });
      pane.setAttribute("aria-busy", "true");
      let rows = await st().listPosts({ kind: tab, country: iso, limit: 50 }).catch(() => null); pane.removeAttribute("aria-busy");
      if (!rows) { pane.innerHTML = `<p class="sc-empty">${T("The messages could not load. Check your connection, then try again.", "Les messages n'ont pas pu se charger. Vérifie ta connexion, puis réessaie.")}</p><div class="row-actions"><button type="button" class="btn sm" data-retry>${T("Try again", "Réessayer")}</button></div>`; pane.querySelector("[data-retry]").onclick = draw; return; }
      if (tab === "exp" && sort === "useful") rows = rows.slice().sort((a, b) => (b.like_count || 0) - (a.like_count || 0));
      const cnt = {}; rows.forEach(p => p.customs && (cnt[p.customs] = (cnt[p.customs] || 0) + 1));
      const n = rows.length, sum = tab === "exp" && n ? `<p class="sc-sum"><span>${n > 1 ? T(`Customs, according to ${n} pilots:`, `Douane, d'après ${n} pilotes :`) : T("Customs, according to 1 pilot:", "Douane, d'après 1 pilote :")}</span> ${Object.entries(cnt).map(([k, c]) => `<span class="sc-cust st-${CUSTOMS[k][0]}"><span>${esc(CUSTOMS[k][2])}</span> · ${c}</span>`).join(" ")}</p>` : "";
      const empty = { exp: T("No experience shared for this country yet. Been there with your drone? Be the first: it helps the next pilots a lot.", "Aucun retour d'expérience pour ce pays pour l'instant. Tu y es allé avec ton drone ? Sois le premier : ça aide beaucoup les prochains pilotes."),
        question: T("No question yet. Ask yours: pilots who have been there answer.", "Pas encore de question. Pose la tienne : les pilotes qui y sont allés répondent.") }[tab];
      const add = { exp: T("Share my experience", "Raconter mon expérience"), question: T("Ask a question", "Poser une question") }[tab];
      pane.innerHTML = `<div class="sc-bar"><button class="btn sm" type="button" data-open>${FL.icon("plus")}<span>${add}</span></button>${tab === "exp" && rows.length > 1 ? `<label class="sc-sort">${T("Sort", "Trier")} <select data-sort><option value="new">${T("Newest", "Plus récents")}</option><option value="useful"${sort === "useful" ? " selected" : ""}>${T("Most helpful", "Plus utiles")}</option></select></label>` : ""}</div>
        <div class="sc-form-slot" hidden></div>${sum}<div class="sc-list">${await list(pane, rows, { noCountry: true }) || `<p class="sc-empty">${esc(empty)}</p>`}</div>`;
      pane.querySelector("[data-open]").onclick = async () => {
        if (!st().user()) return askAccount();
        const slot = pane.querySelector(".sc-form-slot"); slot.hidden = !slot.hidden; if (slot.hidden) return slot.replaceChildren();
        slot.innerHTML = tab === "exp" ? await expForm(iso) : qForm();
        const f = slot.querySelector("form"); FL.markFields && FL.markFields(slot);
        f.onsubmit = async ev => { // published: the new message is shown, with a word that it worked
          ev.preventDefault(); const id = await submitForm(f, iso); if (!id) return; await draw();
          const art = pane.querySelector(`[data-post="${CSS.escape(String(id))}"]`); if (art) { art.classList.add("is-new"); art.tabIndex = -1; art.focus({ preventScroll: true }); art.scrollIntoView({ block: "center" }); }
          FL.toast(tab === "exp" ? T("Published. Thank you, it helps the next pilots.", "C'est publié. Merci, ça aide les prochains pilotes.") : T("Your question is published.", "Ta question est publiée."), true);
        };
        if (f.photo) f.photo.onchange = () => { // shows the chosen photo, with a button to take it off
          const box = f.querySelector(".sc-prev"), file = f.photo.files[0]; box.hidden = !file; box.innerHTML = ""; if (!file) return;
          const img = new Image(), x = document.createElement("button"); img.alt = ""; img.src = URL.createObjectURL(file); img.onload = () => URL.revokeObjectURL(img.src);
          img.onerror = () => { f.photo.value = ""; box.textContent = ERR.image; };
          x.type = "button"; x.className = "x"; x.innerHTML = FL.icon("x"); x.setAttribute("aria-label", T("Remove", "Retirer")); x.onclick = () => { f.photo.value = ""; f.photo.onchange(); };
          box.append(img, x);
        };
        f.querySelector("input,textarea").focus();
      };
      const so = pane.querySelector("[data-sort]"); if (so) so.onchange = () => { sort = so.value; draw(); };
    }
    root.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
    bindActions(root, draw);
    const share = async () => { tab = "exp"; await draw(); root.closest("section").scrollIntoView(); if (st().user() || !(FL.store.maybeUser && FL.store.maybeUser())) pane.querySelector("[data-open]").click(); };
    document.addEventListener("click", e => { const a = e.target.closest('a[data-share][href="#share"]'); if (a) { e.preventDefault(); share(); } });
    if (location.hash === "#share") { history.replaceState(null, "", location.pathname + location.search); return share(); }
    if (/^#(community|experiences?)$/.test(location.hash)) { setTimeout(() => root.closest("section").scrollIntoView(), 50); return draw(); }
    if (!("IntersectionObserver" in window) || FL.store.maybeUser()) return draw();
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); draw(); } }, { rootMargin: "600px 0px" }); io.observe(root);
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
      const acts = (kind, x) => `<div class="row-actions"><button class="btn sm" type="button" data-md-ok="${kind}:${x.id}">${FL.icon("check")}${x.hidden ? T("Make visible again", "Remettre visible") : T("Nothing wrong, clear the reports", "Rien à signaler, effacer les signalements")}</button><button class="btn danger sm" type="button" data-md-del="${kind}:${x.id}">${FL.icon("trash-2")}${T("Delete", "Supprimer")}</button></div>`;
      const posts = q.posts.sort((a, b) => b.reports.length - a.reports.length);
      root.innerHTML = `${embed ? `<p class="muted">${T("Messages hidden after 5 reports, or already reported. Put back what is fine, delete the rest.", "Les messages masqués après 5 signalements, ou déjà signalés. Remets visible ce qui est correct, supprime le reste.")}</p>` : `<section class="hero"><h1>${T("Moderation", "Modération")}</h1><p>${T("Messages hidden after 5 reports, or already reported. Put back what is fine, delete the rest.", "Les messages masqués après 5 signalements, ou déjà signalés. Remets visible ce qui est correct, supprime le reste.")}</p></section>`}
        <h2>${T("Messages", "Messages")} (${posts.length})</h2>${posts.map(x => `<div class="card md-item">${status(x, x.reports.length)}${card({ ...x, like_count: 0, reply_count: 0 }, { replies: false })}${reasons(x.reports)}${acts("post", x)}</div>`).join("") || `<p class="sc-empty">${T("Nothing to review.", "Rien à modérer.")}</p>`}`;
      root.querySelectorAll(".md-item .sc-post footer").forEach(f => f.remove());
      root.querySelectorAll("[data-md-ok]").forEach(b => b.onclick = async () => { const [k, id] = b.dataset.mdOk.split(":"); await st().modRestore(k, id); draw(); });
      root.querySelectorAll("[data-md-del]").forEach(b => b.onclick = async () => { if (!(await FL.confirm(T("Delete for good?", "Supprimer définitivement ?"), "", T("Delete", "Supprimer")))) return; const [k, id] = b.dataset.mdDel.split(":"); await st().modDelete(k, id); draw(); });
    }
    draw();
  }

  FL.social = { saveNick, askAccount, renderModeration, errText };
  const start = () => {
    document.querySelectorAll("[data-social]").forEach(renderCountry);
    document.querySelectorAll("[data-moderation]:not([data-embed])").forEach(renderModeration);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
