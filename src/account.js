/* Account page: sign in / sign up, profile, drones, certificates, trips, saved spots. */
(function () {
  const root = document.getElementById("account-app"); if (!root) return;
  const { t, L, esc } = FL; const st = FL.store; const fr = FL.lang === "fr";
  const ctys = () => FL.countryIndex.slice().sort((a, b) => L(a.name).localeCompare(L(b.name), FL.lang));
  const ctyOpts = sel => `<option value="">—</option>` + ctys().map(c => `<option value="${c.iso2}" ${c.iso2 === sel ? "selected" : ""}>${esc(L(c.name))}</option>`).join("");
  const CERTS = ["EU A1/A3", "EU A2", "EU operator number", "UK Flyer ID", "UK Operator ID", "FAA TRUST", "FAA registration", "Canada pilot certificate", "Canada drone registration", "Drone liability insurance", "Other"];
  const CERT_FR = { "EU A1/A3": "Certificat A1/A3 (Europe)", "EU A2": "Certificat A2 (Europe)", "EU operator number": "Numéro d'exploitant (Europe)", "UK Flyer ID": "Flyer ID (Royaume-Uni)",
    "UK Operator ID": "Operator ID (Royaume-Uni)", "FAA TRUST": "Test TRUST (États-Unis)", "FAA registration": "Enregistrement FAA (États-Unis)", "Canada pilot certificate": "Certificat de pilote (Canada)",
    "Canada drone registration": "Enregistrement du drone (Canada)", "Drone liability insurance": "Assurance responsabilité civile drone", "Other": "Autre" };
  const certLabel = x => (fr && CERT_FR[x]) || x;
  const daysTo = d => d ? Math.round((new Date(d + "T12:00:00") - new Date()) / 864e5) : null;

  const GOOGLE = !!(window.FLYLEGAL_CONFIG || {}).google;
  const ERR = { exists: "errExists", login: "errLogin", unconfirmed: "errUnconfirmed", weak: "errWeak", rate: "errRate", bademail: "errBadEmail", same: "errSame", demo: "errDemo", match: "errMatch" };
  const errText = er => { const m = (er && er.message) || String(er || ""); if (!ERR[m]) console.warn("account:", m); return ERR[m] ? t(ERR[m]) : t("errGeneric"); };
  const params = new URLSearchParams(location.search);

  function loginView(err, info, mode) {
    root.innerHTML = `
      <div class="auth card">
        ${info ? `<p class="ok-msg" role="status">${esc(info)}</p>` : ""}
        <div class="tabs"><button type="button" class="on" data-tab="in">${t("signIn")}</button><button type="button" data-tab="up">${t("signUp")}</button></div>
        ${!st.live || GOOGLE ? `<button class="btn google" type="button" data-act="google"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.4 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.9-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-3.9-13.5-9.5l-7.9 6C6.6 42.6 14.6 48 24 48z"/></svg>${t("google")}</button>
        <div class="or"><span>${fr ? "ou" : "or"}</span></div>` : ""}
        <form class="auth-form" data-mode="in">
          <label class="up-only" hidden>${t("name")}<input name="name" autocomplete="name" maxlength="60"></label>
          <label>${t("email")}<input name="email" type="email" required autocomplete="email"></label>
          <label>${t("password")}<input name="pw" type="password" required minlength="8" autocomplete="current-password"></label>
          <p class="hint up-only" hidden>${fr ? "8 caractères minimum." : "At least 8 characters."}</p>
          ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ""}
          ${err === t("errUnconfirmed") ? `<button class="btn ghost sm" type="button" data-act="resend">${t("resend")}</button>` : ""}
          <button class="btn wide" type="submit">${t("signIn")}</button>
          <button class="linkish in-only" type="button" data-act="forgot">${t("forgot")}</button>
        </form>
        ${st.live ? "" : `<p class="note">${t("demoBanner")}</p>`}
      </div>`;
    FL.markFields(root);
    const form = root.querySelector("form");
    root.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => {
      root.querySelectorAll("[data-tab]").forEach(x => x.classList.toggle("on", x === b));
      const up = b.dataset.tab === "up"; form.dataset.mode = up ? "up" : "in";
      form.querySelectorAll(".up-only").forEach(x => x.hidden = !up); form.querySelectorAll(".in-only").forEach(x => x.hidden = up);
      form.querySelector("[type=submit]").textContent = up ? t("signUp") : t("signIn");
      form.pw.autocomplete = up ? "new-password" : "current-password";
    });
    if (mode === "up") root.querySelector("[data-tab=up]").click();
    const gb = root.querySelector("[data-act=google]");
    if (gb) gb.onclick = async () => { try { await st.signInGoogle(); } catch (e) { loginView(st.live ? errText(e) : t("googleDemo")); } };
    root.querySelector("[data-act=forgot]").onclick = () => forgotView(form.email.value);
    const rs = root.querySelector("[data-act=resend]");
    if (rs) rs.onclick = async () => { rs.disabled = true; try { await st.resendConfirm(form.email.value); loginView("", t("resent")); } catch (er) { loginView(errText(er)); } };
    form.onsubmit = async e => {
      e.preventDefault();
      const sub = form.querySelector("[type=submit]"); sub.disabled = true;
      const email = form.email.value.trim(), up = form.dataset.mode === "up";
      try {
        if (up) { const r = await st.signUp(email, form.pw.value, form.name.value.trim()); if (r && r.confirm) return checkMailView(email); }
        else await st.signIn(email, form.pw.value);
        afterLogin();
      } catch (er) { loginView(errText(er), "", up ? "up" : "in"); const f2 = root.querySelector("form"); if (f2) { f2.email.value = email; if (up) f2.name.value = form.name.value; } }
    };
  }

  // After sign-up: the account only works once the link in the email is clicked
  function checkMailView(email, note) {
    root.innerHTML = `<div class="auth card">
      <h2><span aria-hidden="true">📧</span> <span>${t("checkMail")}</span></h2>
      <p>${t("checkMailTxt")}</p><p class="mail-addr"><strong>${esc(email)}</strong></p>
      <p class="muted">${t("spamTip")}</p>
      ${note ? `<p class="ok-msg" role="status">${esc(note)}</p>` : ""}
      <div class="row-actions"><button class="btn ghost" type="button" data-act="resend2">${t("resend")}</button><button class="btn" type="button" data-act="tologin">${t("signIn")}</button></div>
    </div>`;
    root.querySelector("[data-act=tologin]").onclick = () => loginView();
    const b = root.querySelector("[data-act=resend2]");
    b.onclick = async () => { b.disabled = true; try { await st.resendConfirm(email); checkMailView(email, t("resent")); } catch (er) { checkMailView(email, errText(er)); } };
  }

  function forgotView(email, info, err) {
    root.innerHTML = `<div class="auth card">
      <h2>${t("forgotTitle")}</h2><p>${t("forgotHelp")}</p>
      <form class="auth-form" data-mode="forgot">
        <label>${t("email")}<input name="email" type="email" required autocomplete="email" value="${esc(email || "")}"></label>
        ${info ? `<p class="ok-msg" role="status">${esc(info)}</p>` : ""}${err ? `<p class="err" role="alert">${esc(err)}</p>` : ""}
        <button class="btn wide" type="submit">${t("sendLink")}</button>
        <button class="linkish" type="button" data-act="tologin"><span aria-hidden="true">←</span> <span>${t("back")}</span></button>
      </form></div>`;
    FL.markFields(root);
    const f = root.querySelector("form");
    root.querySelector("[data-act=tologin]").onclick = () => loginView();
    f.onsubmit = async e => { e.preventDefault(); f.querySelector("[type=submit]").disabled = true;
      try { await st.resetPassword(f.email.value.trim()); forgotView(f.email.value, t("linkSent")); } catch (er) { forgotView(f.email.value, "", errText(er)); } };
  }

  // Opened from the "reset password" email: the visitor is signed in for this one step
  function newPasswordView(err) {
    root.innerHTML = `<div class="auth card">
      <h2>${t("forgotTitle")}</h2>
      <form class="auth-form" data-mode="newpw">
        <label>${t("newPw")}<input name="pw" type="password" required minlength="8" autocomplete="new-password"></label>
        <label>${t("newPw2")}<input name="pw2" type="password" required minlength="8" autocomplete="new-password"></label>
        <p class="hint">${fr ? "8 caractères minimum." : "At least 8 characters."}</p>
        ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ""}
        <button class="btn wide" type="submit">${t("save")}</button>
      </form></div>`;
    FL.markFields(root);
    const f = root.querySelector("form");
    f.onsubmit = async e => { e.preventDefault();
      if (f.pw.value !== f.pw2.value) return newPasswordView(t("errMatch"));
      f.querySelector("[type=submit]").disabled = true;
      try { await st.updatePassword(f.pw.value); history.replaceState(null, "", location.pathname); render(t("pwChanged")); } catch (er) { newPasswordView(errText(er)); } };
  }
  function afterLogin() {
    const next = new URLSearchParams(location.search).get("next");
    if (next && /^[\w\-.]+\.html(#[\w-]*)?$/.test(next)) location.href = next; else render();
  }

  async function exportData(u) {
    const [profile, drones, certs, trips, favs, spots, flights] = await Promise.all([st.getProfile(), st.listDrones(), st.listCerts(), st.listTrips(), st.listFavs(), st.listSpots(), st.listFlights().catch(() => [])]);
    const mySpots = spots.filter(x => x.user_id === u.id), comments = [];
    for (const x of spots.slice(0, 500)) { try { (await st.listComments(x.id)).filter(c => c.user_id === u.id).forEach(c => comments.push({ ...c, spot_title: x.title })); } catch (e) {} }
    const pilot = await st.myPilot().catch(() => null);
    const community = pilot ? { pilot_profile: pilot, posts: await st.listPosts({ user_id: u.id, limit: 1000 }).catch(() => []), stamps: await st.listStamps(u.id).catch(() => []), following: await st.listFollowing().catch(() => []) } : null;
    const data = { exported_at: new Date().toISOString(), site: "CanIDrone", account: { email: u.email, name: u.name }, profile, drones, certificates: certs, trips, flights, saved_spots: favs, my_spots: mySpots, my_comments: comments, community };
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.download = "canidrone-mes-donnees.json"; document.body.appendChild(a); a.click(); a.remove();
  }

  const planName = pro => pro.preview ? t("proPreviewOn") : t("proPlan_" + (pro.founder ? "founder" : pro.plan || "year"));
  const fmtDate = d => d ? new Date(d).toLocaleDateString(FL.lang === "pt" && document.documentElement.lang === "pt-BR" ? "pt-BR" : FL.lang) : "";
  function subSection(pro) {
    if (!FL.premium.on) return "";
    if (pro.active) return `<section class="card sub-card on"><h2>${t("mySub")}</h2>
      <p class="sub-plan"><span class="pro-chip"><span aria-hidden="true">★</span> ${pro.preview ? t("proPreviewOn") : t("proActive")}</span>${pro.preview ? "" : ` <strong>${esc(planName(pro))}</strong>`}</p>
      ${pro.preview ? `<p class="muted">${t("proPreviewTxt")}</p><button class="btn ghost sm" type="button" data-pro-preview="off">${t("proPreviewOff")}</button>`
        : pro.until ? `<p class="muted"><span>${t("proUntil")}</span> ${fmtDate(pro.until)}</p>` : ""}</section>`;
    return `<section class="card sub-card"><h2>${t("mySub")}</h2><p>${t("proPitch")}</p>
      <div class="row-actions"><a class="btn" href="${FL.langRoot}premium.html"><span aria-hidden="true">★</span> <span>${t("proGet")}</span></a>${FL.premium.canPreview() ? `<button class="btn ghost" type="button" data-pro-preview>${t("proPreview")}</button>` : ""}</div></section>`;
  }
  function logbookSection(pro, flights, drones) {
    if (!FL.premium.on) return "";
    if (!pro.active) return `<section class="card"><h2>${t("logbook")}</h2>${FL.premium.lock(t("logbook"), t("lbLockTxt"))}</section>`;
    const mins = flights.reduce((n, f) => n + (+f.minutes || 0), 0), countries = new Set(flights.map(f => f.country_iso2).filter(Boolean)).size;
    const hm = mins >= 60 ? `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, "0")}` : `${mins} min`;
    const cname = iso => { const c = FL.countryIndex.find(x => x.iso2 === iso); return c ? L(c.name) : iso || ""; };
    const today = new Date().toISOString().slice(0, 10);
    return `<section class="card" id="logbook"><h2>${t("logbook")}</h2><p class="muted">${t("lbIntro")}</p>
      <div class="lb-stats"><div><strong>${flights.length}</strong><span>${t("lbFlights")}</span></div><div><strong>${hm}</strong><span>${t("lbHours")}</span></div><div><strong>${countries}</strong><span>${t("lbCountries")}</span></div></div>
      <ul class="items">${flights.map(f => { const d = drones.find(x => x.id === f.drone_id); return `<li><span><strong>${fmtDate(f.flown_on)} · ${esc(f.place || cname(f.country_iso2))}</strong><small>${esc([f.place ? cname(f.country_iso2) : "", d ? d.name : "", f.minutes ? f.minutes + " min" : "", f.notes || ""].filter(Boolean).join(" · "))}</small></span><button class="x" type="button" data-del-flight="${f.id}" aria-label="${t("delete")}">×</button></li>`; }).join("") || `<li class="muted">${t("lbEmpty")}</li>`}</ul>
      <form class="inline" data-form="flight">
        <label>${t("lbDate")}<input name="date" type="date" required value="${today}" max="${today}"></label>
        <label>${t("lbCountry")}<select name="country">${ctyOpts("")}</select></label>
        <label>${t("lbPlace")}<input name="place" maxlength="80"></label>
        <label>${t("drone")}<select name="drone"><option value="">—</option>${drones.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select></label>
        <label>${t("lbMinutes")}<input name="minutes" type="number" min="1" max="600" inputmode="numeric"></label>
        <label>${t("lbNotes")}<input name="notes" maxlength="300"></label>
        <button class="btn" type="submit">${t("lbAdd")}</button>
      </form>
      ${flights.length ? `<p><button class="btn ghost sm" type="button" data-act="lbexport">⤓ ${t("lbExport")}</button></p>` : ""}</section>`;
  }
  function exportFlights(flights, drones) {
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [["date", "country", "place", "drone", "minutes", "notes"], ...flights.map(f => [f.flown_on, f.country_iso2 || "", f.place || "", (drones.find(d => d.id === f.drone_id) || {}).name || "", f.minutes || "", f.notes || ""])];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map(r => r.map(q).join(";")).join("\n")], { type: "text/csv" }));
    a.download = "canidrone-carnet-de-vol.csv"; document.body.appendChild(a); a.click(); a.remove();
  }

  let jumped = false;
  // at = section that was just changed: the message is shown there and the page stays on it
  async function render(info, at) {
    await st.ready; const u = st.user();
    if (!u) return loginView("", params.get("confirmed") ? t("confirmedOk") : "", params.get("signup") ? "up" : "in");
    if (st.recovery || params.get("reset")) return newPasswordView();
    if (!info && params.get("confirmed")) info = t("confirmedOk");
    if (!info && params.get("email")) info = u.newEmail ? t("emailSentNew") : t("emailChanged");
    if (params.get("confirmed") || params.get("email")) history.replaceState(null, "", location.pathname);
    const [p, drones, certs, trips, favIds, spots, pro, flights, pilot, admin, ban] = await Promise.all([st.getProfile(), st.listDrones(), st.listCerts(), st.listTrips(), st.listFavs(), st.listSpots(), FL.premium.get(), st.listFlights().catch(() => []), st.myPilot().catch(() => null), st.isAdmin().catch(() => false), st.myBan ? st.myBan().catch(() => null) : null]);
    const favSpots = spots.filter(s => favIds.includes(s.id));
    const soon = certs.filter(c => { const d = daysTo(c.expires); return d !== null && d <= 60; });
    const brands = [...new Set(FL.drones.map(d => d.brand))];
    root.innerHTML = `
      ${st.live ? "" : `<p class="banner">${t("demoBanner")}</p>`}
      ${info && !at ? `<p class="banner ok" role="status">${esc(info)}</p>` : ""}
      ${soon.length ? `<p class="banner warn">⚠ ${soon.map(c => `${esc(certLabel(c.type))} – ${daysTo(c.expires) < 0 ? t("expired") : t("expSoon")} (${c.expires})`).join(" · ")}</p>` : ""}
      <div class="acc-head"><h1>${esc(p.display_name || u.name)}${pro.active ? ` <span class="pro-chip" title="Premium"><span aria-hidden="true">★</span> Premium</span>` : ""}</h1><button class="btn ghost" type="button" data-act="out">${t("signOut")}</button></div>
      ${admin ? `<p class="banner"><a href="${FL.langRoot}admin.html">🛠 ${fr ? "Admin : comptes, contenu, signalements, statistiques" : "Admin: accounts, content, reports, statistics"} →</a></p>` : ""}
      ${ban ? `<p class="banner warn" role="status">⛔ ${fr ? "Ton compte ne peut plus publier (posts, spots, commentaires, profil pilote). Tu gardes l'accès à tes drones, certificats et voyages. Si tu penses que c'est une erreur, écris à canidrone@gmail.com." : "Your account can no longer publish (posts, spots, comments, pilot profile). You keep access to your drones, certificates and trips. If you think it is a mistake, write to canidrone@gmail.com."}</p>` : ""}
      ${subSection(pro)}
      <section class="card"><h2>${t("profile")}</h2>
        <form class="inline" data-form="profile">
          <label>${t("name")}<input name="display_name" value="${esc(p.display_name || u.name)}" maxlength="60"></label>
          <label>${t("residence")}<select name="residence">${ctyOpts(p.residence)}</select></label>
          <button class="btn" type="submit">${t("save")}</button>
        </form></section>
      <section class="card"><h2>${t("myDrones")}</h2>
        <ul class="items">${drones.map(d => `<li><span><strong>${esc(d.name)}</strong><small>${d.weight_g} g · ${d.camera === false ? (fr ? "sans caméra" : "no camera") : (fr ? "caméra" : "camera")}</small></span><a class="btn ghost sm" href="${FL.langRoot}index.html?d=${d.id}#check">${t("checklist")}</a><button class="x" type="button" data-del-drone="${d.id}" aria-label="${t("delete")}">×</button></li>`).join("") || `<li class="muted">${t("none")}</li>`}</ul>
        <form class="inline" data-form="drone">
          <label>${t("pickModel")}<select name="model" required><option value="">${t("pickModel")}</option>${brands.map(b => `<optgroup label="${esc(b)}">${FL.drones.filter(d => d.brand === b).map(d => `<option value="${d.id}">${esc(d.brand + " " + d.model)}</option>`).join("")}</optgroup>`).join("")}<option value="manual">${t("manual")}</option></select></label>
          <div class="manual" hidden>
            <label>${t("droneName")}<input name="name" maxlength="60" data-req></label>
            <label>${fr ? "Poids (g)" : "Weight (g)"}<input name="w" type="number" min="1" max="25000" data-req></label>
            <label>${t("camera")}<select name="cam" required><option value="1">${t("yes")}</option><option value="0">${t("no")}</option></select></label>
          </div>
          <button class="btn" type="submit">${t("addDrone")}</button>
        </form>
        <p class="note">${fr ? "Poids constructeur. Les filtres et accessoires s'ajoutent : pèse ton drone en cas de doute." : "Manufacturer weights. Filters and accessories add weight: weigh your drone if in doubt."}</p></section>
      <section class="card"><h2>${t("certs")}</h2>
        <ul class="items">${certs.map(c => { const d = daysTo(c.expires); return `<li><span><strong>${esc(certLabel(c.type))}</strong><small>${esc(c.number || "")}${c.expires ? ` · ${t("expires")} ${c.expires}` : ""}${d !== null && d <= 60 ? ` · <b class="${d < 0 ? "bad" : "warn"}">${d < 0 ? t("expired") : t("expSoon")}</b>` : ""}</small></span><button class="x" type="button" data-del-cert="${c.id}" aria-label="${t("delete")}">×</button></li>`; }).join("") || `<li class="muted">${t("none")}</li>`}</ul>
        <form class="inline" data-form="cert">
          <label>${t("certType")}<select name="type" required>${CERTS.map(c => `<option value="${c}">${esc(certLabel(c))}</option>`).join("")}</select></label>
          <label>${t("number")}<input name="number" maxlength="60"></label>
          <label>${t("expires")}<input name="expires" type="date"></label>
          <button class="btn" type="submit">${t("addCert")}</button>
        </form></section>
      <section class="card"><h2>${t("trips")}</h2>
        <ul class="items">${trips.map(tp => { const c = FL.countryIndex.find(x => x.iso2 === tp.country_iso2); const d = drones.find(x => x.id === tp.drone_id); return `<li><span><strong>${esc(c ? L(c.name) : tp.country_iso2)}</strong><small>${tp.start_date || ""}${tp.end_date ? " → " + tp.end_date : ""}${d ? " · " + esc(d.name) : ""}</small></span><a class="btn ghost sm" href="${FL.langRoot}index.html?c=${tp.country_iso2}${d ? "&d=" + d.id : ""}#check">${t("checklist")}</a><button class="x" type="button" data-del-trip="${tp.id}" aria-label="${t("delete")}">×</button></li>`; }).join("") || `<li class="muted">${t("none")}</li>`}</ul>
        <form class="inline" data-form="trip">
          <label>${t("where")}<select name="country" required>${ctyOpts("")}</select></label>
          <label>${t("from")}<input name="start" type="date"></label><label>${t("to")}<input name="end" type="date"></label>
          <label>${t("drone")}<select name="drone"><option value="">—</option>${drones.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select></label>
          <button class="btn" type="submit">${t("addTrip")}</button>
        </form></section>
      ${logbookSection(pro, flights, drones)}
      <section class="card"><h2>${t("favs")}</h2>
        <ul class="items">${favSpots.map(s => `<li><span><strong>${esc(s.title)}</strong><small>${esc(s.place_name || "")}</small></span><a class="btn ghost sm" href="${FL.langRoot}spots.html#spot-${s.id}">→</a></li>`).join("") || `<li class="muted">${t("none")}</li>`}</ul></section>
      <section class="card" id="pilot"><h2><span aria-hidden="true">🪪</span> ${fr ? "Mon profil pilote public" : "My public pilot profile"}</h2>
        <p class="muted">${fr ? "Ce que les autres pilotes voient sur tes posts : ton nom, tes drones et ton passeport drone (un tampon par pays où tu as volé)." : "What other pilots see on your posts: your name, your drones and your drone passport (a stamp for each country you flew in)."}</p>
        ${pilot ? `<p><a class="btn ghost sm" href="${FL.social.profileUrl(pilot.handle)}">${fr ? "Voir mon profil public" : "See my public profile"} →</a></p>` : ""}
        ${FL.social.pilotForm(pilot, u, drones.length ? `<fieldset class="sc-show"><legend>${fr ? "Drones à afficher sur mon profil" : "Drones to show on my profile"}</legend>${drones.map(d => `<label class="chk"><input type="checkbox" name="showdrone" value="${esc(d.name)}"${!pilot || (pilot.drones || []).includes(d.name) ? " checked" : ""}> <span translate="no">${esc(d.name)}</span></label>`).join("")}</fieldset>` : "")}</section>
      <section class="card"><h2>${t("security")}</h2>
        <p><span>${t("email")}</span> : <strong>${esc(u.email)}</strong></p>
        ${u.newEmail ? `<p class="note"><span>${t("emailPending")}</span> <strong>${esc(u.newEmail)}</strong></p>` : ""}
        <form class="inline" data-form="email">
          <label>${t("newEmail")}<input name="email" type="email" required autocomplete="email"></label>
          <button class="btn ghost" type="submit">${t("changeEmail")}</button>
        </form>
        ${(u.providers || []).includes("google") && !(u.providers || []).includes("email") ? `<p class="note">${t("googleUser")}</p>` : ""}
        <form class="inline" data-form="password">
          <label>${t("newPw")}<input name="pw" type="password" required minlength="8" autocomplete="new-password"></label>
          <label>${t("newPw2")}<input name="pw2" type="password" required minlength="8" autocomplete="new-password"></label>
          <button class="btn ghost" type="submit">${(u.providers || []).includes("google") && !(u.providers || []).includes("email") ? t("setPw") : t("changePw")}</button>
        </form>
        <p class="sec-msg" role="status" hidden></p></section>
      <section class="card"><h2>${fr ? "Mes données" : "My data"}</h2>
        <p class="muted">${fr ? "Télécharge tout ce que ton compte contient (profil, drones, certificats, voyages, spots, commentaires) dans un fichier." : "Download everything your account holds (profile, drones, certificates, trips, spots, comments) as one file."}</p>
        <button class="btn ghost" type="button" data-act="export">⤓ ${fr ? "Télécharger mes données" : "Download my data"}</button></section>
      <div class="del-zone"><button class="btn danger" type="button" data-act="delete">${t("deleteAccount")}</button></div>`;

    FL.markFields(root);
    const pf = root.querySelector("[data-pilot-form]");
    FL.social.bindPilotForm(pf, true);
    pf.addEventListener("pilot:saved", () => render(t("saved"), "pilot"));
    if (location.hash === "#pilot" && !jumped) { jumped = true; setTimeout(() => { const x = root.querySelector("#pilot"); if (x) x.scrollIntoView(); }, 50); }
    const df = root.querySelector("[data-form=drone]");
    if (at) {
      const sec = at === "pilot" ? root.querySelector("#pilot") : (root.querySelector(`[data-form=${at}]`) || root).closest("section");
      if (sec) { if (info) sec.querySelector("h2").insertAdjacentHTML("afterend", `<p class="ok-msg" role="status">✓ ${esc(info)}</p>`); const r = sec.getBoundingClientRect(); if (r.top < 60 || r.top > innerHeight * 0.7) sec.scrollIntoView({ block: "start" }); }
    }
    df.model.onchange = () => { const man = df.model.value === "manual"; df.querySelector(".manual").hidden = !man; df.name.required = man; df.w.required = man; };
  }

  root.addEventListener("submit", async e => {
    const f = e.target; const k = f.dataset.form; if (!k) return; e.preventDefault();
    if (k === "email" || k === "password") {
      const msg = root.querySelector(".sec-msg"), show = (txt, bad) => { msg.hidden = false; msg.textContent = txt; msg.className = "sec-msg " + (bad ? "err" : "ok-msg"); };
      try {
        if (k === "email") { const r = await st.updateEmail(f.email.value.trim()); if (r && r.pending) { f.reset(); return show(t("emailSentNew")); } return render(t("emailChanged")); }
        if (f.pw.value !== f.pw2.value) return show(t("errMatch"), true);
        await st.updatePassword(f.pw.value); f.reset(); return show(t("pwChanged"));
      } catch (er) { return show(errText(er), true); }
    }
    // errors are shown next to the button instead of leaving the click without effect
    const btn = f.querySelector("[type=submit]"), old = f.querySelector(".err"); if (old) old.remove(); btn.disabled = true;
    try {
      if (k === "profile") await st.saveProfile({ display_name: f.display_name.value, residence: f.residence.value || null });
      if (k === "drone") {
        if (f.model.value === "manual") await st.addDrone({ name: f.name.value, model_id: null, weight_g: +f.w.value, cls: null, camera: f.cam.value === "1" });
        else { const m = FL.drones.find(d => d.id === f.model.value); await st.addDrone({ name: m.brand + " " + m.model, model_id: m.id, weight_g: m.w, cls: m.cls, camera: true }); }
      }
      if (k === "cert") await st.addCert({ type: f.type.value, number: f.number.value, expires: f.expires.value });
      if (k === "trip") await st.addTrip({ country_iso2: f.country.value, start_date: f.start.value, end_date: f.end.value, drone_id: f.drone.value });
      if (k === "flight") await st.addFlight({ flown_on: f.date.value, country_iso2: f.country.value || null, place: f.place.value.trim(), drone_id: f.drone.value || null, minutes: f.minutes.value ? +f.minutes.value : null, notes: f.notes.value.trim() });
    } catch (er) { btn.disabled = false; btn.insertAdjacentHTML("beforebegin", `<p class="err" role="alert">${esc(errText(er))}</p>`); return; }
    render(t("saved"), k);
  });
  root.addEventListener("click", async e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act === "out") { await st.signOut(); loginView(); }
    if (b.dataset.act === "export") { b.disabled = true; try { await exportData(st.user()); } finally { b.disabled = false; } }
    const zone = root.querySelector(".del-zone");
    if (b.dataset.act === "delete") {
      zone.innerHTML = `<div class="del-confirm" role="alertdialog" aria-labelledby="del-t">
        <p id="del-t"><strong>${fr ? "Supprimer ton compte ?" : "Delete your account?"}</strong></p>
        <p>${fr ? "Ton compte, tes drones, certificats, voyages, spots, posts, photos et commentaires seront supprimés définitivement. C'est irréversible." : "Your account, drones, certificates, trips, spots, posts, photos and comments will be permanently deleted. This cannot be undone."}</p>
        <div class="row-actions"><button class="btn ghost" type="button" data-act="cancel-delete">${fr ? "Annuler" : "Cancel"}</button><button class="btn danger" type="button" data-act="confirm-delete">${fr ? "Oui, tout supprimer" : "Yes, delete everything"}</button></div></div>`;
      zone.querySelector("[data-act=cancel-delete]").focus();
    }
    if (b.dataset.act === "cancel-delete") { zone.innerHTML = `<button class="btn danger" type="button" data-act="delete">${t("deleteAccount")}</button>`; }
    if (b.dataset.act === "confirm-delete") { b.disabled = true; await st.deleteAccount(); loginView(); }
    if (b.dataset.delDrone) { b.disabled = true; try { await st.delDrone(b.dataset.delDrone); } catch (er) { errText(er); } render("", "drone"); }
    if (b.dataset.delCert) { b.disabled = true; try { await st.delCert(b.dataset.delCert); } catch (er) { errText(er); } render("", "cert"); }
    if (b.dataset.delTrip) { b.disabled = true; try { await st.delTrip(b.dataset.delTrip); } catch (er) { errText(er); } render("", "trip"); }
    if (b.dataset.delFlight) { b.disabled = true; try { await st.delFlight(b.dataset.delFlight); } catch (er) { errText(er); } render("", "flight"); }
    if (b.dataset.act === "lbexport") { const [fl, dr] = await Promise.all([st.listFlights(), st.listDrones()]); exportFlights(fl, dr); }
  });
  render();
})();
