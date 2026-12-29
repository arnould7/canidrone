/* Admin console (admin.html). Everything here is refused by the database to anyone but the admin
   (the "admins" table): this page only shows the buttons. */
window.FL = window.FL || {};
(function () {
  const root = document.querySelector("[data-admin]"); if (!root) return;
  const fr = FL.lang === "fr", T = (en, f) => (fr ? f : en), esc = FL.esc, L = FL.L;
  const st = () => FL.store;
  const REPO = root.dataset.repo || "";
  const loc = document.documentElement.lang || FL.lang;
  const dt = d => d ? new Date(d).toLocaleString(loc, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
  const day = d => d ? new Date(d).toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" }) : "—";
  const idx = {}; (FL.countryIndex || []).forEach(c => idx[c.iso2] = c);
  const cname = iso => idx[iso] ? L(idx[iso].name) : (iso || "");
  const flag = iso => (iso ? FL.shape(iso) : "");
  const ctyOpts = sel => `<option value="">${T("All countries", "Tous les pays")}</option>` + (FL.countryIndex || []).slice().sort((a, b) => L(a.name).localeCompare(L(b.name), FL.lang))
    .map(c => `<option value="${c.iso2}"${c.iso2 === sel ? " selected" : ""}>${esc(L(c.name))}</option>`).join("");
  const chip = (cls, txt) => `<span class="adm-chip ${cls}">${txt}</span>`;
  const ERR = { admin: T("Only the admin account can do this.", "Seul le compte admin peut faire ça."), self: T("You cannot do this to an admin account.", "Impossible sur un compte admin."),
    banner: T("Check the texts (300 characters max) and the link (must start with https://).", "Vérifie les textes (300 caractères max) et le lien (doit commencer par https://).") };
  const err = e => ERR[e && e.message] || (e && e.message) || T("Something went wrong.", "Un problème est survenu.");
  const fail = (box, e) => { box.insertAdjacentHTML("afterbegin", `<p class="sc-err" role="alert">${esc(err(e))}</p>`); };
  const KIND = { exp: T("Experience", "Retour d'expérience"), flight: T("Flight", "Vol"), question: T("Question", "Question"), answer: T("Answer", "Réponse"), comment: T("Comment", "Commentaire") };
  const PLAN = { pass: T("Travel Pass", "Pass Voyage"), year: T("Yearly", "Annuel"), founder: T("Founder", "Fondateur"), gift: T("Given by hand", "Offert à la main"), preview: T("Preview", "Aperçu") };
  const STATUS = { active: T("active", "actif"), trialing: T("trial", "essai"), canceled: T("cancelled, runs until the end", "résilié, court jusqu'à la fin"), expired: T("ended", "terminé") };
  const ACT = { ban: T("Account blocked from publishing", "Compte bloqué (publication)"), unban: T("Account unblocked", "Compte débloqué"), delete_user: T("Account deleted", "Compte supprimé"),
    premium_on: T("Premium given", "Premium offert"), premium_off: T("Premium removed", "Premium retiré"), banner: T("Banner changed", "Bandeau modifié"),
    rule_report_done: T("Rule error handled", "Erreur traitée"), rule_report_rejected: T("Rule error rejected", "Erreur rejetée"), rule_report_new: T("Rule error back to the list", "Erreur remise à traiter") };
  const actLabel = a => ACT[a] || (/^hide_/.test(a) ? T("Hidden", "Masqué") : /^restore_/.test(a) ? T("Made visible again", "Remis visible") : /^delete_/.test(a) ? T("Deleted", "Supprimé") : a)
    + (/_(post|spot|comment)$/.test(a) ? ` · ${{ post: "post", spot: "spot", comment: T("spot comment", "commentaire de spot") }[a.split("_").pop()]}` : "");
  const TABS = [["stats", "chart-column", T("Dashboard", "Tableau de bord")], ["users", "user-round", T("Accounts", "Comptes")], ["content", "folder", T("Content", "Contenu")],
    ["reports", "shield", T("Reports", "Signalements")], ["rules", "flag", T("Rule errors", "Erreurs signalées")], ["banner", "megaphone", T("Banner", "Bandeau")],
    ["agent", "bot", T("AI agent", "Agent IA")], ["premium", "star", "Premium"], ["log", "scroll-text", T("Log", "Journal")]].filter(x => x[0] !== "premium" || FL.premium.on);
  let filterUser = null; // { id, label } when the content tab shows one account only

  function modal(html) { return FL.modal(`<div class="adm-modal">${html}</div>`); }
  function confirmBox(title, text, okLabel, danger, field) {
    return new Promise(res => {
      const m = modal(`<h2>${title}</h2>${text ? `<p>${text}</p>` : ""}${field || ""}<p class="sc-err" role="alert" hidden></p>
        <div class="row-actions"><button class="btn ${danger ? "danger" : ""}" type="button" data-ok>${okLabel}</button><button class="btn ghost" type="button" data-no>${T("Cancel", "Annuler")}</button></div>`);
      const close = v => { const x = m.querySelector(".fl-modal-x"); if (x) x.click(); res(v); };
      m.querySelector("[data-no]").onclick = () => close(null);
      m.querySelector("[data-ok]").onclick = () => {
        const inp = m.querySelector("[data-val]");
        if (inp && inp.dataset.must && inp.value.trim().toLowerCase() !== inp.dataset.must.toLowerCase()) { const e = m.querySelector(".sc-err"); e.textContent = T("The text does not match.", "Le texte ne correspond pas."); e.hidden = false; return; }
        close(inp ? inp.value : true);
      };
    });
  }

  async function start() {
    await st().ready;
    if (!st().user()) { root.innerHTML = `<section class="card"><h1>Admin</h1><p>${T("Sign in with the admin account.", "Connecte-toi avec le compte admin.")}</p><p><a class="btn" href="${FL.langRoot}account.html?next=admin.html">${T("Sign in", "Se connecter")}</a></p></section>`; return; }
    if (!(await st().isAdmin())) { root.innerHTML = `<section class="card"><h1>Admin</h1><p>${T("This page is for the site's administrator only.", "Cette page est réservée à l'administrateur du site.")}</p></section>`; return; }
    try { localStorage.setItem("cid_me", "1"); } catch (e) {} // the administrator's own visits are not counted on this device (visit.js)
    root.innerHTML = `<section class="adm-head"><h1>Admin</h1>
      ${st().live ? "" : `<p class="banner warn">${T("Demo mode: you only see the data saved in this browser. The real accounts and posts will appear here once the database is connected (with the canidrone.com domain).", "Mode démo : tu vois seulement les données enregistrées dans ce navigateur. Les vrais comptes et posts apparaîtront ici dès que la base sera branchée (avec le domaine canidrone.com).")}</p>`}</section>
      <nav class="adm-tabs" role="tablist">${TABS.map(([k, i, n]) => `<button type="button" role="tab" data-tab="${k}">${FL.icon(i)}<span>${esc(n)}</span><b class="adm-badge" data-badge="${k}" hidden></b></button>`).join("")}</nav>
      <div class="adm-body" data-body></div>`;
    root.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { location.hash = b.dataset.tab; });
    window.addEventListener("hashchange", route);
    route(); badges();
  }
  async function badges() {
    try { const s = await st().admStats(); setBadge("reports", s.reports_open); setBadge("rules", s.rule_reports_new); } catch (e) {}
  }
  function setBadge(k, n) { const b = root.querySelector(`[data-badge="${k}"]`); if (b) { b.textContent = n; b.hidden = !n; } }
  function route() {
    const k = (location.hash || "#stats").slice(1), tab = TABS.find(t => t[0] === k) ? k : "stats";
    root.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === tab));
    const body = root.querySelector("[data-body]"); body.innerHTML = `<p class="muted">…</p>`;
    ({ stats, users, content, reports, rules, banner, agent, premium, log })[tab](body).catch(e => { body.innerHTML = ""; fail(body, e); });
  }

  // ----- dashboard -----
  async function stats(body) {
    const s = await st().admStats(), sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
    const posts = sum(s.posts), pro = sum(s.premium);
    const card = (n, label, sub, href) => `<${href ? `a href="${href}"` : "div"} class="adm-stat"><b>${n}</b><span>${label}</span>${sub ? `<small>${sub}</small>` : ""}</${href ? "a" : "div"}>`;
    body.innerHTML = `<div class="adm-stats">
        ${card(s.users, T("accounts", "comptes"), `${s.confirmed} ${T("confirmed", "confirmés")} · ${s.active7} ${T("active this week", "actifs cette semaine")}`, "#users")}
        ${card(s.pilots, T("accounts with a nickname", "comptes avec un pseudo"))}
        ${card(posts, T("messages", "messages"), Object.entries(s.posts || {}).map(([k, n]) => `${esc(KIND[k] || k)} ${n}`).join(" · ") + (s.posts_hidden ? ` · ${s.posts_hidden} ${T("hidden", "masqués")}` : ""), "#content")}
        ${card(s.reports_open, T("reported, to review", "signalés, à examiner"), "", "#reports")}
        ${card(s.rule_reports_new, T("rule errors to handle", "erreurs de règles à traiter"), "", "#rules")}
        ${!FL.premium.on ? "" : card(pro, T("Premium members", "membres Premium"), Object.entries(s.premium || {}).map(([k, n]) => `${esc(PLAN[k] || k)} ${n}`).join(" · ") + (s.trialing ? ` · ${s.trialing} ${T("in trial", "en essai")}` : ""), "#premium")}
        ${!FL.premium.on ? "" : card(Math.max(0, 100 - s.founders), T("founder places left", "places fondateur restantes"), `${s.founders}/100 ${T("taken", "prises")}`, "#premium")}
        ${card(s.bans, T("accounts blocked from publishing", "comptes bloqués (publication)"), "", "#users")}
      </div>
`;
    visits(body, card).catch(() => {});
  }

  // ----- does the site grow? Totals only, see src/visit.js and "Visitors, steps and origins" in supabase/schema.sql -----
  let period = 30;
  async function visits(body, card, v0) {
    const v = v0 || await st().admVisits(period), sum = (l, k) => l.reduce((a, x) => a + (x[k] || 0), 0), num = n => Number(n || 0).toLocaleString(FL.lang), days = v.days;
    const region = new Intl.DisplayNames([FL.lang], { type: "region" }), bySlug = {}; FL.countryIndex.forEach(c => bySlug[c.slug] = c.iso2);
    const country = k => { try { return /^[A-Z]{2}$/.test(k) ? region.of(k) : T("unknown", "inconnu"); } catch (e) { return k; } };
    const NAMES = { direct: T("typed or unknown", "adresse tapée ou inconnu"), "map-on-other-sites": T("your map on other sites", "ta carte sur d'autres sites"), "www.google.com": "Google", instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok", "email-alert": T("your alert emails", "tes e-mails d'alerte"), phone: T("phone", "téléphone"), computer: T("computer", "ordinateur"), tablet: T("tablet", "tablette") }, name = k => NAMES[k] || k.replace(/^www\./, "");
    const list = k => (v.top || {})[k] || [], step = k => (list("step").find(x => x.key === k) || { n: 0 }).n;
    const top = (k, title, f = name) => { const l = list(k).slice(0, 8), all = list(k).reduce((a, x) => a + x.n, 0); return `<div><h3>${title}</h3><ol>${l.map(x => `<li><span translate="no">${esc(f(x.key))}</span><b>${num(x.n)}${all ? ` <small class="muted">${Math.round(x.n / all * 100)} %</small>` : ""}</b></li>`).join("") || `<li>${T("Nothing yet", "Rien pour l'instant")}</li>`}</ol></div>`; };
    const u = sum(days, "u"), ac = v.accounts || { all: 0, new: 0, counted: 0, confirmed: 0 }, b4 = v.before || {}, P = { 7: T("7 days", "7 jours"), 30: T("30 days", "30 jours"), 90: T("90 days", "90 jours") };
    const versus = (now, was) => was == null || (!was && !now) ? T("no comparison yet", "pas encore de comparaison") : !was ? T("none before", "aucun avant") : `${now >= was ? "+" : "−"}${num(Math.abs(Math.round((now - was) / was * 100)))} % ${T("compared with the", "par rapport aux")} ${P[period]} ${T("before", "d'avant")} (${num(was)})`;
    const pct = (n, of) => of ? (n / of * 100).toLocaleString(FL.lang, { maximumFractionDigits: n / of < 0.1 ? 1 : 0 }) + " %" : "–";
    const kpi = (n, label, sub) => `<div><strong>${n}</strong><span>${label}</span><small>${sub}</small></div>`;
    // 90 days are shown week by week
    const rows = period > 31 ? days.reduce((r, x, i) => { const w = Math.floor((i + (7 - days.length % 7) % 7) / 7); (r[w] = r[w] || { day: x.day, u: null, n: 0, a: 0 }); if (x.u != null) r[w].u = (r[w].u || 0) + x.u; r[w].n += x.n; r[w].a += x.a || 0; return r; }, []).filter(Boolean) : days;
    const when = d => (period > 31 ? T("week of", "semaine du") + " " : "") + day(d);
    const chart = (k, small, unit) => { const max = Math.max(1, ...rows.map(x => x[k] || 0));
      return `<div class="adm-chart${small ? " small" : ""}"><span class="max">${num(max)}</span><div class="cols">${rows.map(x => { const n = x[k], say = `${when(x.day)}${FL.colon} ${n == null ? T("not counted yet", "pas encore compté") : num(n) + " " + unit(n)}`; return `<button type="button" aria-label="${esc(say)}" data-say="${esc(say)}"><i style="height:${n ? Math.max(2, Math.round(n / max * 100)) : 0}%"></i></button>`; }).join("")}</div>
        <div class="ends"><span>${esc(day(rows[0].day))}</span><span>${T("today", "aujourd'hui")}</span></div></div>`; };
    const FUN = [[u, T("Visitors", "Visiteurs")], [step("country"), T("Opened the page of a country", "Ont ouvert la fiche d'un pays")], [step("account"), T("Opened the account page", "Ont ouvert la page Compte")], [ac.counted, T("Created an account", "Ont créé un compte")], [ac.confirmed, T("Confirmed their email", "Ont confirmé leur e-mail")]];
    const box = document.createElement("section"); box.className = "card"; box.id = "growth";
    box.innerHTML = `<div class="adm-top"><h2>${T("Is the site growing?", "Ton site grandit-il ?")}</h2><div class="adm-seg" role="group" aria-label="${T("Period", "Période")}">${[7, 30, 90].map(n => `<button type="button" class="btn ${n === period ? "" : "ghost"} sm" aria-pressed="${n === period}" data-days="${n}">${P[n]}</button>`).join("")}</div></div>
      ${v.sample ? `<p class="banner warn">${T("Example figures: the test site does not count real visits. The real ones will be here on canidrone.com.", "Chiffres d'exemple : le site test ne compte pas les vraies visites. Les vrais seront ici sur canidrone.com.")}</p>` : ""}
      <div class="adm-kpi">${kpi(num(u), T("visitors", "visiteurs"), versus(u, b4.u))}${kpi(num(ac.new), T("accounts created", "comptes créés"), versus(ac.new, b4.a))}${kpi(pct(ac.counted, u), T("of visitors create an account", "des visiteurs créent un compte"), u ? `${num(ac.counted)} ${T("out of", "sur")} ${num(u)}` : "")}${kpi(num(ac.all), T("accounts in all", "comptes au total"), (window.FLYLEGAL_CONFIG || {}).alerts ? `${num(v.alerts)} ${T("email alerts asked for", "alertes par e-mail demandées")}` : T("since the opening", "depuis l'ouverture"))}</div>
      <h3 class="adm-h3">${period > 31 ? T("Visitors per week", "Visiteurs par semaine") : T("Visitors per day", "Visiteurs par jour")}</h3>${chart("u", false, n => n > 1 ? T("visitors", "visiteurs") : T("visitor", "visiteur"))}
      <h3 class="adm-h3">${period > 31 ? T("Accounts created per week", "Comptes créés par semaine") : T("Accounts created per day", "Comptes créés par jour")}</h3>${chart("a", true, n => n > 1 ? T("accounts", "comptes") : T("account", "compte"))}
      <details class="adm-more"><summary>${T("See the figures in a table", "Voir les chiffres en tableau")}</summary><div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>${period > 31 ? T("Week of", "Semaine du") : T("Day", "Jour")}</th><th>${T("Visitors", "Visiteurs")}</th><th>${T("Visits", "Visites")}</th><th>${T("Accounts", "Comptes")}</th></tr></thead><tbody>${rows.slice().reverse().map(x => `<tr><td>${esc(day(x.day))}</td><td>${x.u == null ? "–" : num(x.u)}</td><td>${num(x.n)}</td><td>${num(x.a)}</td></tr>`).join("")}</tbody></table></div></details>
      <h3 class="adm-h3">${T("From visitor to account", "Du visiteur au compte")}</h3>
      <ol class="adm-funnel">${FUN.map(([n, label]) => `<li><span>${label}</span><span class="bar" aria-hidden="true"><i style="width:${u ? Math.min(100, n / u * 100) : 0}%"></i></span><span><b>${num(n)}</b> <small>${pct(n, u)}</small></span></li>`).join("")}</ol>
      <div class="adm-tops">${top("from", T("Where visits come from", "D'où viennent les visites"))}${top("signup_from", T("Where new accounts come from", "D'où viennent les nouveaux comptes"))}${top("rules", T("Rules read the most", "Règles les plus lues"), k => bySlug[k] ? FL.cname(bySlug[k]) : k)}${top("country", T("Where visitors live", "Où sont les visiteurs"), country)}${top("device", T("Phone or computer", "Téléphone ou ordinateur"))}${top("page", T("Most opened pages", "Pages les plus ouvertes"))}</div>
      <p class="muted small">${v.start ? `${T("Visitors counted since", "Visiteurs comptés depuis le")} ${esc(day(v.start))}. ` : ""}${T("One person counts once a day: someone who comes back the next day counts again. No cookie. Your own visits are no longer counted on this device.", "Une personne compte une fois par jour : si elle revient le lendemain, elle compte à nouveau. Sans cookie. Tes propres visites ne comptent plus sur cet appareil.")}</p>`;
    const old = document.getElementById("growth");
    if (old) old.replaceWith(box); else if (body.isConnected && body.querySelector(".adm-stats")) body.prepend(box);
    box.querySelectorAll("[data-days]").forEach(b => b.onclick = async () => { period = +b.dataset.days; try { await visits(body, card, await st().admVisits(period)); const x = document.querySelector(`#growth [data-days="${period}"]`); if (x) x.focus(); } catch (e) { fail(body, e); } });
    box.querySelectorAll(".adm-chart").forEach(c => { // the figure under the finger, the mouse or the keyboard
      let tip = null; const hide = () => { if (tip) tip.remove(); tip = null; };
      const show = b => { hide(); if (!b) return; tip = document.createElement("span"); tip.className = "adm-tip"; tip.setAttribute("aria-hidden", "true"); tip.textContent = b.dataset.say; c.appendChild(tip); const r = c.getBoundingClientRect(), x = b.getBoundingClientRect(), w = tip.offsetWidth / 2; tip.style.left = Math.min(r.width - w, Math.max(w, x.left + x.width / 2 - r.left)) + "px"; };
      c.addEventListener("pointerover", e => show(e.target.closest("[data-say]"))); c.addEventListener("pointerleave", hide); c.addEventListener("focusin", e => show(e.target.closest("[data-say]"))); c.addEventListener("focusout", hide);
    });
  }

  // ----- accounts -----
  async function users(body) {
    let q = "", off = 0, rows = [];
    body.innerHTML = `<form class="adm-filters" data-f onsubmit="return false"><input type="search" name="q" placeholder="${T("Email, pilot name or account ID", "E-mail, nom de pilote ou identifiant")}" aria-label="${T("Search", "Rechercher")}"><button class="btn" type="submit">${T("Search", "Rechercher")}</button></form>
      <div data-list></div><p><button class="btn ghost" type="button" data-more hidden>${T("Show more", "Voir plus")}</button></p>`;
    const list = body.querySelector("[data-list]"), more = body.querySelector("[data-more]");
    body.querySelector("[data-f]").onsubmit = () => { q = body.querySelector("[name=q]").value.trim(); off = 0; rows = []; load(); return false; };
    more.onclick = () => { off += 50; load(); };
    async function load() {
      const got = await st().admUsers(q, off); rows = rows.concat(got); more.hidden = got.length < 50; draw();
    }
    function draw() {
      list.innerHTML = rows.length ? rows.map(u => {
        const proOn = u.premium_status && u.premium_status !== "expired" && (!u.premium_until || new Date(u.premium_until) > new Date());
        return `<div class="card adm-row" data-u="${esc(u.id)}">
          <p class="adm-line"><b translate="no">${esc(u.email)}</b> ${u.is_admin ? chip("c-admin", "Admin") : ""}${u.banned ? chip("c-stop", T("Blocked", "Bloqué")) : ""}${proOn ? chip("c-pro", `${esc(PLAN[u.premium_plan] || u.premium_plan)}`) : ""}${u.confirmed ? "" : chip("c-warn", T("Email not confirmed", "E-mail non confirmé"))}${u.provider && u.provider !== "email" ? chip("", esc(u.provider)) : ""}</p>
          <p class="muted small">${u.handle ? `<span translate="no">@${esc(u.handle)}</span> · ` : ""}<span translate="no">${esc(u.display_name || "")}</span> · ${T("joined", "inscrit le")} ${esc(day(u.created_at))} · ${T("last sign-in", "dernière connexion")} ${esc(dt(u.last_sign_in_at))} · ${u.posts} ${T("messages", "messages")}${proOn && u.premium_until ? ` · Premium ${T("until", "jusqu'au")} ${esc(day(u.premium_until))}` : ""}</p>
          ${u.banned && u.ban_reason ? `<p class="small">${FL.icon("ban")}<span translate="no">${esc(u.ban_reason)}</span></p>` : ""}
          <div class="row-actions">
            <button class="btn ghost sm" type="button" data-a="content">${FL.icon("folder")}${T("Their content", "Son contenu")}</button>
            ${u.is_admin ? "" : u.banned ? `<button class="btn sm" type="button" data-a="unban">${FL.icon("check")}${T("Unblock", "Débloquer")}</button>` : `<button class="btn ghost sm" type="button" data-a="ban">${FL.icon("ban")}${T("Block publishing", "Bloquer la publication")}</button>`}
            <label class="adm-pro pro-btn"><select data-a="pro" aria-label="${T("Give Premium", "Offrir le Premium")}"><option value="">${T("Give Premium…", "Offrir le Premium…")}</option><option value="30">${T("1 month", "1 mois")}</option><option value="365">${T("1 year", "1 an")}</option><option value="0">${T("No end date", "Sans fin")}</option></select></label>
            ${proOn ? `<button class="btn ghost sm" type="button" data-a="unpro">${T("Remove Premium", "Retirer le Premium")}</button>` : ""}
            ${u.is_admin ? "" : `<button class="btn danger sm" type="button" data-a="del">${FL.icon("trash-2")}${T("Delete the account", "Supprimer le compte")}</button>`}
          </div></div>`;
      }).join("") : `<p class="sc-empty">${T("No account found.", "Aucun compte trouvé.")}</p>`;
      list.querySelectorAll("[data-u]").forEach(row => {
        const u = rows.find(x => x.id === row.dataset.u), again = async f => { try { await f(); rows = []; const n = off; off = 0; for (let i = 0; i <= n; i += 50) { rows = rows.concat(await st().admUsers(q, i)); } off = n; draw(); } catch (e) { fail(row, e); } };
        row.querySelector('[data-a="content"]').onclick = () => { filterUser = { id: u.id, label: u.handle ? "@" + u.handle : u.email }; location.hash = "content"; };
        const ban = row.querySelector('[data-a="ban"]'); if (ban) ban.onclick = async () => {
          const why = await confirmBox(T("Block publishing", "Bloquer la publication"), T("The account keeps its drones and certificates, but can no longer post or comment.", "Le compte garde ses drones et certificats, mais ne peut plus poster ni commenter."),
            T("Block", "Bloquer"), true, `<label>${T("Reason (shown only to you)", "Raison (visible par toi seulement)")}<textarea data-val maxlength="300" rows="2"></textarea></label>`);
          if (why !== null) again(() => st().admBan(u.id, why));
        };
        const unban = row.querySelector('[data-a="unban"]'); if (unban) unban.onclick = () => again(() => st().admUnban(u.id));
        row.querySelector('[data-a="pro"]').onchange = async e => {
          const d = e.target.value; if (d === "") return; e.target.value = "";
          const until = d === "0" ? null : new Date(Date.now() + d * 864e5).toISOString();
          if (await confirmBox(T("Give Premium", "Offrir le Premium"), `${esc(u.email)} · ${until ? `${T("until", "jusqu'au")} ${esc(day(until))}` : T("no end date", "sans fin")}`, T("Give", "Offrir")) !== null) again(() => st().admSetPremium(u.id, until));
        };
        const unpro = row.querySelector('[data-a="unpro"]'); if (unpro) unpro.onclick = async () => { if (await confirmBox(T("Remove Premium", "Retirer le Premium"), esc(u.email), T("Remove", "Retirer"), true) !== null) again(() => st().admRemovePremium(u.id)); };
        const del = row.querySelector('[data-a="del"]'); if (del) del.onclick = async () => {
          const ok = await confirmBox(T("Delete the account for good", "Supprimer le compte définitivement"),
            T("Everything goes: account, drones, certificates, messages. It cannot be undone. Type the email address to confirm.", "Tout part : compte, drones, certificats, messages. C'est irréversible. Tape l'adresse e-mail pour confirmer."),
            T("Delete", "Supprimer"), true, `<label>${T("Email of the account", "E-mail du compte")}<input data-val data-must="${esc(u.email)}" autocomplete="off"></label>`);
          if (ok !== null) again(() => st().admDeleteUser(u.id));
        };
      });
    }
    await load();
  }

  // ----- all content -----
  async function content(body) {
    const type = "post"; let status = "all", country = "", rows = [], oldest = null;
    const head = () => `<form class="adm-filters" data-f onsubmit="return false">
        <select name="status" aria-label="${T("Status", "Statut")}"><option value="all">${T("Visible and hidden", "Visibles et masqués")}</option><option value="visible">${T("Visible", "Visibles")}</option><option value="hidden">${T("Hidden", "Masqués")}</option></select>
        <select name="country" aria-label="${T("Country", "Pays")}">${ctyOpts(country)}</select></form>
      ${filterUser ? `<p class="adm-filter-user">${T("Only", "Seulement")} <b translate="no">${esc(filterUser.label)}</b> <button class="btn ghost sm" type="button" data-clear>${FL.icon("x")}${T("Everyone", "Tout le monde")}</button></p>` : ""}
      <div data-list></div><p><button class="btn ghost" type="button" data-more hidden>${T("Show more", "Voir plus")}</button></p>`;
    body.innerHTML = head();
    const f = body.querySelector("[data-f]"), list = body.querySelector("[data-list]"), more = body.querySelector("[data-more]");
    f.onchange = () => { status = f.status.value; country = f.country.value; rows = []; oldest = null; load(); };
    const clr = body.querySelector("[data-clear]"); if (clr) clr.onclick = () => { filterUser = null; content(body); };
    more.onclick = () => load();
    async function load() {
      const got = await st().admContent({ type, status, country, user_id: filterUser && filterUser.id, before: oldest });
      rows = rows.concat(got); if (got.length) oldest = got[got.length - 1].created_at; more.hidden = got.length < 50; draw();
    }
    const view = x => x.country && idx[x.country] ? `${FL.langRoot}countries/${idx[x.country].slug}.html#community` : "";
    function draw() {
      list.innerHTML = rows.length ? rows.map(x => {
        const title = x.title || "";
        const text = x.body || "";
        const pics = x.photo_url ? [x.photo_url] : [];
        const iso = x.country;
        return `<div class="card adm-item" data-id="${esc(x.id)}">
          <p class="adm-line">${x.hidden ? chip("c-stop", T("Hidden", "Masqué")) : chip("c-ok", T("Visible", "Visible"))} <b>${esc(KIND[x.kind] || x.kind)}</b> ${iso ? `${flag(iso)} ${esc(cname(iso))}` : ""}
            · <span translate="no">${x.handle ? "@" + esc(x.handle) : esc(x.display_name || "?")}</span> · ${esc(dt(x.created_at))}${x.reports ? ` · ${chip("c-warn", `${x.reports} ${x.reports > 1 ? T("reports", "signalements") : T("report", "signalement")}`)}` : ""}</p>
          ${title ? `<h3 translate="no">${esc(title)}</h3>` : ""}${text ? `<p class="adm-text" translate="no">${esc(text.length > 400 ? text.slice(0, 400) + "…" : text)}</p>` : ""}
          ${x.media_url ? `<p class="small"><a href="${esc(x.media_url)}" target="_blank" rel="noopener noreferrer" translate="no">${esc(x.media_url)}</a></p>` : ""}
          ${pics.length ? `<div class="adm-pics">${pics.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="" loading="lazy"></a>`).join("")}</div>` : ""}
          <div class="row-actions">${view(x) ? `<a class="btn ghost sm" href="${esc(view(x))}" target="_blank" rel="noopener">${FL.icon("external-link")}${T("See on the site", "Voir sur le site")}</a>` : ""}
            ${x.hidden ? `<button class="btn sm" type="button" data-a="show">${FL.icon("check")}${T("Make visible", "Remettre visible")}</button>` : `<button class="btn ghost sm" type="button" data-a="hide">${FL.icon("ban")}${T("Hide", "Masquer")}</button>`}
            <button class="btn danger sm" type="button" data-a="del">${FL.icon("trash-2")}${T("Delete", "Supprimer")}</button></div></div>`;
      }).join("") : `<p class="sc-empty">${T("Nothing here.", "Rien ici.")}</p>`;
      list.querySelectorAll("[data-id]").forEach(el => {
        const x = rows.find(r => r.id === el.dataset.id), set = h => { x.hidden = h; draw(); };
        const hide = el.querySelector('[data-a="hide"]'), show = el.querySelector('[data-a="show"]');
        if (hide) hide.onclick = async () => { try { await st().admHide(type, x.id); set(true); } catch (e) { fail(el, e); } };
        if (show) show.onclick = async () => { try { await st().modRestore(type, x.id); set(false); } catch (e) { fail(el, e); } };
        el.querySelector('[data-a="del"]').onclick = async () => {
          if (await confirmBox(T("Delete for good?", "Supprimer définitivement ?"), T("Its replies and comments go too.", "Ses réponses et commentaires partent aussi."), T("Delete", "Supprimer"), true) === null) return;
          try { await st().modDelete(type, x.id); rows = rows.filter(r => r.id !== x.id); draw(); } catch (e) { fail(el, e); }
        };
      });
    }
    await load();
  }

  // ----- messages reported by visitors -----
  async function reports(body) {
    body.innerHTML = `<div data-moderation data-embed="1"></div>`;
    await FL.social.renderModeration(body.firstElementChild);
    body.addEventListener("click", e => { if (e.target.closest("[data-md-ok],[data-md-del]")) setTimeout(badges, 800); });
  }

  // ----- errors reported on the rules -----
  async function rules(body) {
    let status = "new";
    async function draw() {
      const rows = await st().admRuleReports(status);
      body.innerHTML = `<div class="adm-seg" role="tablist">${[["new", T("To handle", "À traiter")], ["done", T("Handled", "Traitées")], ["rejected", T("Rejected", "Rejetées")]].map(([k, n]) => `<button type="button" class="btn ${k === status ? "" : "ghost"} sm" data-s="${k}">${n}</button>`).join("")}</div>
        ${rows.length ? rows.map(r => `<div class="card adm-item" data-id="${esc(r.id)}">
          <p class="adm-line">${r.iso ? `${flag(r.iso)} <b>${esc(cname(r.iso))}</b> · ` : ""}${esc(dt(r.created_at))}${r.page ? ` · <a href="${esc(FL.root + r.page.replace(/^\/+/, ""))}" target="_blank" rel="noopener">${T("page", "page")} ${FL.icon("external-link")}</a>` : ""}${r.user_id ? ` · ${chip("", T("signed-in visitor", "visiteur connecté"))}` : ""}</p>
          <p class="adm-text" translate="no">${esc(r.message)}</p>
          ${r.source_url ? `<p class="small">${T("Source", "Source")} : <a href="${esc(r.source_url)}" target="_blank" rel="noopener noreferrer" translate="no">${esc(r.source_url)}</a></p>` : ""}
          ${r.email ? `<p class="small">${T("Reply to", "Répondre à")} : <a href="mailto:${esc(r.email)}?subject=${encodeURIComponent("CanIDrone – " + (r.iso ? cname(r.iso) : ""))}" translate="no">${esc(r.email)}</a></p>` : ""}
          <div class="row-actions">${status !== "done" ? `<button class="btn sm" type="button" data-to="done">${FL.icon("check")}${T("Handled", "Traité")}</button>` : ""}${status !== "rejected" ? `<button class="btn ghost sm" type="button" data-to="rejected">${FL.icon("x")}${T("Reject", "Rejeter")}</button>` : ""}${status !== "new" ? `<button class="btn ghost sm" type="button" data-to="new">↩ ${T("Back to the list", "Remettre à traiter")}</button>` : ""}</div></div>`).join("")
          : `<p class="sc-empty">${status === "new" ? T("Nothing to handle.", "Rien à traiter.") : T("Nothing here.", "Rien ici.")}</p>`}`;
      body.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { status = b.dataset.s; draw(); });
      body.querySelectorAll("[data-to]").forEach(b => b.onclick = async () => { const el = b.closest("[data-id]"); try { await st().admSetRuleReport(el.dataset.id, b.dataset.to); draw(); badges(); } catch (e) { fail(el, e); } });
    }
    await draw();
  }

  // ----- announcement banner -----
  async function banner(body) {
    const v = (await st().getBanner()) || { active: false, level: "info", fr: "", en: "", link: "" };
    body.innerHTML = `<section class="card"><h2>${FL.icon("megaphone")}${T("Banner at the top of every page", "Bandeau en haut de toutes les pages")}</h2>
      <form class="checker-form adm-banner" data-f onsubmit="return false">
        <label class="chk"><input type="checkbox" name="active"${v.active ? " checked" : ""}> ${T("Show the banner", "Afficher le bandeau")}</label>
        <label>${T("Type", "Type")}<select name="level"><option value="info"${v.level !== "warn" ? " selected" : ""}>${T("Information (blue)", "Information (bleu)")}</option><option value="warn"${v.level === "warn" ? " selected" : ""}>${T("Warning (orange)", "Alerte (orange)")}</option></select></label>
        <label>${T("Text in French", "Texte en français")}<textarea name="fr" maxlength="300" rows="2" translate="no">${esc(v.fr || "")}</textarea></label>
        <label>${T("Text in English (shown in the other languages)", "Texte en anglais (affiché dans les autres langues)")}<textarea name="en" maxlength="300" rows="2" translate="no">${esc(v.en || "")}</textarea></label>
        <label>${T("Link (optional, https://…)", "Lien (facultatif, https://…)")}<input name="link" type="url" maxlength="300" placeholder="https://" value="${esc(v.link || "")}" translate="no"></label>
        <p class="muted small">${T("Visitors can close it; a new text shows again for everyone.", "Les visiteurs peuvent le fermer ; un nouveau texte réapparaît pour tout le monde.")}</p>
        <p class="sc-err" role="alert" hidden></p><p class="banner ok" role="status" hidden></p>
        <h3>${T("Preview", "Aperçu")}</h3><div data-prev></div>
        <button class="btn" type="submit">${T("Save", "Enregistrer")}</button></form></section>`;
    const f = body.querySelector("[data-f]"), prev = body.querySelector("[data-prev]");
    const val = () => ({ active: f.active.checked, level: f.level.value, fr: f.fr.value.trim(), en: f.en.value.trim(), link: f.link.value.trim() });
    const paint = () => { const x = val(); prev.innerHTML = (x.fr || x.en) ? FL.bannerHTML({ ...x, active: true }, false) : `<p class="muted small">${T("Type a text to see it.", "Tape un texte pour le voir.")}</p>`; };
    f.oninput = paint; paint();
    f.addEventListener("submit", async ev => {
      ev.preventDefault(); const e = f.querySelector(".sc-err"), ok = f.querySelector(".banner.ok"); e.hidden = ok.hidden = true;
      try { await st().admSetBanner(val()); FL.bannerRefresh && FL.bannerRefresh(); ok.textContent = T("Saved.", "Enregistré."); ok.hidden = false; }
      catch (x) { e.textContent = err(x); e.hidden = false; }
    });
  }

  // ----- AI agent: its proposals are pull requests on GitHub -----
  async function agent(body) {
    const gh = (state, n) => fetch(`https://api.github.com/repos/${REPO}/pulls?state=${state}&per_page=${n}&sort=created&direction=desc`, { headers: { Accept: "application/vnd.github+json" } }).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)));
    const [open, closed, journal] = await Promise.all([gh("open", 30).catch(() => null), gh("closed", 10).catch(() => null), fetch(`${FL.root}assets/agent_journal.json`).then(r => r.ok ? r.json() : null).catch(() => null)]);
    const pr = p => `<div class="card adm-item"><p class="adm-line">${p.merged_at ? chip("c-ok", T("Accepted", "Acceptée")) : p.state === "closed" ? chip("c-stop", T("Refused", "Refusée")) : chip("c-warn", T("Waiting for you", "En attente"))} #${p.number} · ${esc(dt(p.created_at))}</p>
      <h3 translate="no">${esc(p.title)}</h3>${p.body ? `<p class="adm-text" translate="no">${esc(p.body.length > 500 ? p.body.slice(0, 500) + "…" : p.body)}</p>` : ""}
      <div class="row-actions"><a class="btn ${p.state === "open" ? "" : "ghost"} sm" href="${esc(p.html_url)}" target="_blank" rel="noopener">${p.state === "open" ? T("Review and accept on GitHub", "Voir et valider sur GitHub") : T("See on GitHub", "Voir sur GitHub")} ${FL.icon("external-link")}</a>${p.state === "open" ? `<a class="btn ghost sm" href="${esc(p.html_url)}/files" target="_blank" rel="noopener">${T("See the changes", "Voir les changements")} ${FL.icon("external-link")}</a>` : ""}</div></div>`;
    const entries = journal && journal.entries ? journal.entries.slice().reverse().slice(0, 20) : [];
    body.innerHTML = `<p class="muted">${T("Each change proposed by the daily agent is a pull request on GitHub. You accept it there (green 'Merge' button) or refuse it ('Close'): the site never keeps a key that can change its own code.", "Chaque changement proposé par l'agent du jour est une demande de modification (pull request) sur GitHub. Tu l'acceptes là-bas (bouton vert « Merge ») ou tu la refuses (« Close ») : le site ne garde jamais de clé capable de modifier son propre code.")}</p>
      <h2>${T("Waiting for your decision", "En attente de ta décision")}</h2>${open === null ? `<p class="sc-err">${T("GitHub cannot be reached right now.", "GitHub est injoignable pour le moment.")}</p>` : open.length ? open.map(pr).join("") : `<p class="sc-empty">${T("No proposal waiting.", "Aucune proposition en attente.")}</p>`}
      ${closed && closed.length ? `<h2>${T("Latest decisions", "Dernières décisions")}</h2>${closed.map(pr).join("")}` : ""}
      <h2>${T("Agent journal", "Journal de l'agent")}</h2>${entries.length ? `<ul class="adm-journal">${entries.map(x => `<li><b>${esc(x.date || "")}</b> · ${esc(x.action || "")}${x.page ? ` · ${esc(x.page)}` : ""}<br><span translate="no">${esc(x.change || "")}</span>${x.result ? ` <small class="muted">(${esc(x.result)})</small>` : ""}</li>`).join("")}</ul>` : `<p class="sc-empty">${T("Empty for now.", "Vide pour l'instant.")}</p>`}`;
  }

  // ----- Premium and payments -----
  async function premium(body) {
    const [list, s] = await Promise.all([st().admPremiumList(), st().admStats()]);
    const on = r => r.status !== "expired" && (!r.current_period_end || new Date(r.current_period_end) > new Date());
    const act = list.filter(on);
    body.innerHTML = `<div class="adm-stats">
        <div class="adm-stat"><b>${act.length}</b><span>${T("active Premium", "Premium actifs")}</span><small>${Object.entries(s.premium || {}).map(([k, n]) => `${esc(PLAN[k] || k)} ${n}`).join(" · ")}</small></div>
        <div class="adm-stat"><b>${s.trialing}</b><span>${T("in free trial", "en essai gratuit")}</span></div>
        <div class="adm-stat"><b>${s.founders}/100</b><span>${T("founder places taken", "places fondateur prises")}</span><small>${Math.max(0, 100 - s.founders)} ${T("left at €9.99 for life", "restantes à 9,99 € à vie")}</small></div></div>
      <section class="card"><h2>${T("Members", "Membres")}</h2>${list.length ? `<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>${T("Account", "Compte")}</th><th>${T("Plan", "Formule")}</th><th>${T("Status", "Statut")}</th><th>${T("Until", "Jusqu'au")}</th><th></th></tr></thead><tbody>
        ${list.map(r => `<tr data-u="${esc(r.user_id)}"><td><span translate="no">${esc(r.email || "")}</span>${r.handle ? `<br><small translate="no">@${esc(r.handle)}</small>` : ""}${r.founder ? `<br>${chip("c-pro", T("Founder", "Fondateur"))}` : ""}</td><td>${esc(PLAN[r.plan] || r.plan)}</td><td>${esc(STATUS[r.status] || r.status)}</td><td>${esc(r.current_period_end ? day(r.current_period_end) : T("no end", "sans fin"))}</td>
          <td>${r.stripe_customer_id ? `<a class="btn ghost sm" href="https://dashboard.stripe.com/customers/${encodeURIComponent(r.stripe_customer_id)}" target="_blank" rel="noopener">Stripe ${FL.icon("external-link")}</a> ` : ""}${on(r) ? `<button class="btn ghost sm" type="button" data-off>${T("Remove", "Retirer")}</button>` : ""}</td></tr>`).join("")}</tbody></table></div>`
        : `<p class="sc-empty">${T("No Premium member yet.", "Aucun membre Premium pour l'instant.")}</p>`}
        <p class="muted small">${T("To give Premium to someone: Accounts tab, 'Give Premium…' on their line.", "Pour offrir le Premium à quelqu'un : onglet Comptes, « Offrir le Premium… » sur sa ligne.")}</p></section>
      <section class="card"><h2>${T("Payments, refunds, referrals", "Paiements, remboursements, parrainages")}</h2>
        <p>${T("Payments are not connected yet. Once the separate CanIDrone Stripe account is set up, invoices, refunds and cancellations are handled in the Stripe dashboard (the 'Stripe' button opens the customer), and every payment updates the list above automatically.", "Les paiements ne sont pas encore branchés. Une fois le compte Stripe séparé de CanIDrone créé, factures, remboursements et résiliations se gèrent dans le tableau de bord Stripe (le bouton « Stripe » ouvre la fiche du client), et chaque paiement met à jour la liste ci-dessus tout seul.")}</p>
        <p class="muted small">${T("Referrals (1 free month for both) will appear here once they are built with the payments.", "Les parrainages (1 mois offert aux deux) apparaîtront ici quand ils seront construits avec les paiements.")}</p></section>`;
    body.querySelectorAll("[data-off]").forEach(b => b.onclick = async () => {
      const id = b.closest("[data-u]").dataset.u, r = list.find(x => x.user_id === id);
      if (await confirmBox(T("Remove Premium", "Retirer le Premium"), esc(r.email || ""), T("Remove", "Retirer"), true) === null) return;
      try { await st().admRemovePremium(id); premium(body); } catch (e) { fail(body, e); }
    });
  }

  // ----- log of admin actions -----
  async function log(body) {
    const rows = await st().admLog();
    body.innerHTML = rows.length ? `<div class="adm-table-wrap"><table class="adm-table"><thead><tr><th>${T("When", "Quand")}</th><th>${T("Action", "Action")}</th><th>${T("What", "Quoi")}</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(dt(r.created_at))}</td><td>${esc(actLabel(r.action))}<br><small class="muted" translate="no">${esc(r.admin_email || "")}</small></td><td><span translate="no">${esc(r.detail || "")}</span>${r.target ? `<br><small class="muted" translate="no">${esc(r.target)}</small>` : ""}</td></tr>`).join("")}</tbody></table></div>`
      : `<p class="sc-empty">${T("No admin action yet.", "Aucune action admin pour l'instant.")}</p>`;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
