/* Data layer. Two interchangeable back-ends with the same API:
   - Supabase (when config.js is filled): real accounts, database, photo storage.
   - Demo (otherwise): everything kept in this browser's localStorage. */
window.FL = window.FL || {};
(function () {
  const cfg = window.FLYLEGAL_CONFIG || {};
  const live = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  const listeners = [];
  const emit = u => listeners.forEach(f => { try { f(u); } catch (e) { console.error(e); } });
  const BAD = /\b(fuck|shit|cunt|nigg|fdp|connard|salope|pute|encul)\w*/i;

  // ---------- image helpers ----------
  function resize(file, max, q) {
    return new Promise((ok, ko) => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(b => b ? ok(b) : ko(new Error("image")), "image/jpeg", q);
      };
      img.onerror = () => ko(new Error("image")); img.src = url;
    });
  }
  const blobToDataURL = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
  const clean = s => String(s || "").trim().slice(0, 2000);
  function checkText(...vals) { if (vals.some(v => BAD.test(v || ""))) throw new Error("moderation"); }

  // ---------- DEMO back-end ----------
  function demo() {
    const K = "fl_demo_v1";
    let db;
    try { db = JSON.parse(localStorage.getItem(K)); } catch (e) { db = null; }
    if (!db) db = { users: {}, session: null, drones: [], certs: [], trips: [], favs: [], spots: [], photos: [], likes: [], comments: [], reports: [], profiles: {} };
    if (!db.flights) db.flights = [];
    const persist = () => { try { localStorage.setItem(K, JSON.stringify(db)); } catch (e) { alert("Demo storage is full – remove some photos."); } };
    const id = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    const me = () => db.session && db.users[db.session] ? { id: db.users[db.session].id, email: db.session, name: db.users[db.session].name } : null;
    const need = () => { const u = me(); if (!u) throw new Error("login"); return u; };
    // Example spots for the demo mode (no real accounts yet). Legal status stays "check" unless drones are clearly banned there.
    [["Étretat cliffs", 49.7105, 0.2045, "coast", "FR", "Normandy, France", "check", 5], ["Lagos – Ponta da Piedade", 37.0809, -8.6693, "coast", "PT", "Algarve, Portugal", "check", 4],
     ["Lake Bled viewpoint", 46.3626, 14.0938, "lake", "SI", "Bled, Slovenia", "check", 5], ["Dolomites – Seceda", 46.6000, 11.7240, "mountain", "IT", "South Tyrol, Italy", "check", 4],
     ["Mont-Saint-Michel bay", 48.6361, -1.5115, "heritage", "FR", "Normandy, France", "check", 5], ["Dune du Pilat", 44.5893, -1.2131, "beach", "FR", "Gironde, France", "check", 4],
     ["Gorges du Verdon", 43.7480, 6.3270, "mountain", "FR", "Provence, France", "check", 5], ["Paris – Eiffel Tower", 48.8584, 2.2945, "city", "FR", "Paris, France", "restricted", 3],
     ["Navagio beach", 37.8597, 20.6247, "beach", "GR", "Zakynthos, Greece", "check", 5], ["Lago di Braies", 46.6945, 12.0855, "lake", "IT", "South Tyrol, Italy", "check", 5],
     ["Cinque Terre – Manarola", 44.1070, 9.7290, "coast", "IT", "Liguria, Italy", "check", 4], ["Benagil cave coast", 37.0874, -8.4258, "coast", "PT", "Algarve, Portugal", "check", 4],
     ["Ronda bridge", 36.7413, -5.1667, "heritage", "ES", "Andalusia, Spain", "check", 4], ["Plitvice lakes", 44.8654, 15.5820, "lake", "HR", "Lika, Croatia", "check", 4],
     ["Lauterbrunnen valley", 46.5935, 7.9091, "mountain", "CH", "Bernese Oberland, Switzerland", "check", 5], ["Reynisfjara beach", 63.4044, -19.0447, "beach", "IS", "South Iceland", "check", 4],
     ["Lofoten – Reine", 67.9325, 13.0890, "coast", "NO", "Lofoten, Norway", "check", 5], ["Cappadocia valleys", 38.6431, 34.8289, "desert", "TR", "Nevşehir, Türkiye", "check", 4],
     ["Yosemite valley", 37.7456, -119.5936, "forest", "US", "California, USA", "restricted", 3], ["Kelingking beach", -8.7505, 115.4740, "beach", "ID", "Nusa Penida, Indonesia", "check", 4],
     ["Merzouga dunes", 31.0990, -4.0127, "desert", "MA", "Drâa-Tafilalet, Morocco", "restricted", 4], ["Black Forest – Titisee", 47.9000, 8.1500, "forest", "DE", "Baden-Württemberg, Germany", "check", 3]]
      .forEach(([title, lat, lng, type, iso, place, legal, rating], i) => {
        if (db.spots.some(s => s.id === "sample" + i)) return;
        db.spots.push({ id: "sample" + i, sample: true, user_id: "demo", author_name: "CanIDrone", title, lat, lng, type, country_iso2: iso, place_name: place,
          legal, rating, description: "", access: "", best_time: "", video_url: "", hidden: false, created_at: "2026-12-15" });
      });
    persist();
    const enrich = s => ({ ...s, like_count: db.likes.filter(l => l.spot_id === s.id).length, photo_urls: db.photos.filter(p => p.spot_id === s.id).map(p => p.url) });
    return {
      mode: "demo",
      user: () => me(),
      async signUp(email, pw, name) { email = email.toLowerCase(); if (db.users[email]) throw new Error("exists"); db.users[email] = { id: id(), pw, name: name || email.split("@")[0] }; db.session = email; persist(); emit(me()); },
      async signIn(email, pw) { email = email.toLowerCase(); const u = db.users[email]; if (!u || u.pw !== pw) throw new Error("login"); db.session = email; persist(); emit(me()); },
      async signInGoogle() { throw new Error("google-demo"); },
      async signOut() { db.session = null; persist(); emit(null); },
      async resetPassword() { throw new Error("demo"); },
      async resendConfirm() { throw new Error("demo"); },
      async updatePassword(pw) { const u = need(); db.users[db.session].pw = pw; persist(); },
      async updateEmail(email) { need(); email = email.toLowerCase(); if (db.users[email]) throw new Error("exists"); db.users[email] = db.users[db.session]; delete db.users[db.session]; db.session = email; persist(); emit(me()); return { pending: false }; },
      async getProfile() { const u = need(); return db.profiles[u.id] || { display_name: u.name, residence: "" }; },
      async saveProfile(p) { const u = need(); db.profiles[u.id] = { ...(db.profiles[u.id] || {}), ...p }; persist(); },
      async listDrones() { const u = me(); return u ? db.drones.filter(d => d.user_id === u.id) : []; },
      async addDrone(d) { const u = need(); db.drones.push({ ...d, id: id(), user_id: u.id }); persist(); },
      async delDrone(did) { db.drones = db.drones.filter(d => d.id !== did); persist(); },
      async listCerts() { const u = me(); return u ? db.certs.filter(d => d.user_id === u.id) : []; },
      async addCert(c) { const u = need(); db.certs.push({ ...c, id: id(), user_id: u.id }); persist(); },
      async delCert(cid) { db.certs = db.certs.filter(d => d.id !== cid); persist(); },
      async listTrips() { const u = me(); return u ? db.trips.filter(d => d.user_id === u.id) : []; },
      async addTrip(t) { const u = need(); db.trips.push({ ...t, id: id(), user_id: u.id }); persist(); },
      async delTrip(tid) { db.trips = db.trips.filter(d => d.id !== tid); persist(); },
      async listFlights() { const u = me(); return u ? db.flights.filter(f => f.user_id === u.id).sort((a, b) => (b.flown_on || "").localeCompare(a.flown_on || "")) : []; },
      async addFlight(f) { const u = need(); db.flights.push({ ...f, id: id(), user_id: u.id }); persist(); },
      async delFlight(fid) { db.flights = db.flights.filter(f => f.id !== fid); persist(); },
      async getPremium() { return null; },
      async listFavs() { const u = me(); return u ? db.favs.filter(f => f.user_id === u.id).map(f => f.spot_id) : []; },
      async toggleFav(sid) { const u = need(); const i = db.favs.findIndex(f => f.user_id === u.id && f.spot_id === sid); if (i >= 0) db.favs.splice(i, 1); else db.favs.push({ user_id: u.id, spot_id: sid }); persist(); return i < 0; },
      async listSpots() { return db.spots.filter(s => !s.hidden).map(enrich); },
      async getSpot(sid) { const s = db.spots.find(x => x.id === sid); return s ? enrich(s) : null; },
      async createSpot(s, files) {
        const u = need(); checkText(s.title, s.description, s.access);
        const sp = { ...s, title: clean(s.title), description: clean(s.description), id: id(), user_id: u.id, author_name: u.name, hidden: false, created_at: new Date().toISOString() };
        db.spots.push(sp); persist(); if (files && files.length) await this.addPhotos(sp.id, files); return sp.id;
      },
      async addPhotos(sid, files) { const u = need(); for (const f of [...files].slice(0, 6)) { const b = await resize(f, 900, 0.7); db.photos.push({ id: id(), spot_id: sid, user_id: u.id, url: await blobToDataURL(b) }); } persist(); },
      async like(sid) { const u = need(); const i = db.likes.findIndex(l => l.user_id === u.id && l.spot_id === sid); if (i >= 0) db.likes.splice(i, 1); else db.likes.push({ user_id: u.id, spot_id: sid }); persist(); return i < 0; },
      async hasLiked(sid) { const u = me(); return !!(u && db.likes.some(l => l.user_id === u.id && l.spot_id === sid)); },
      async listComments(sid) { return db.comments.filter(c => c.spot_id === sid && !c.hidden); },
      async comment(sid, body) { const u = need(); checkText(body); db.comments.push({ id: id(), spot_id: sid, user_id: u.id, author_name: u.name, body: clean(body).slice(0, 500), created_at: new Date().toISOString() }); persist(); },
      async report(sid, reason) {
        const u = need(); if (!db.reports.some(r => r.spot_id === sid && r.user_id === u.id)) db.reports.push({ spot_id: sid, user_id: u.id, reason });
        if (db.reports.filter(r => r.spot_id === sid).length >= 3) { const s = db.spots.find(x => x.id === sid); if (s) s.hidden = true; }
        persist();
      },
      async deleteAccount() {
        const u = need();
        ["drones", "certs", "trips", "favs", "likes", "comments", "reports", "flights"].forEach(k => db[k] = (db[k] || []).filter(x => x.user_id !== u.id));
        const mine = db.spots.filter(s => s.user_id === u.id).map(s => s.id);
        db.spots = db.spots.filter(s => s.user_id !== u.id); db.photos = db.photos.filter(p => p.user_id !== u.id && !mine.includes(p.spot_id));
        delete db.profiles[u.id]; delete db.users[db.session]; db.session = null; persist(); emit(null);
      }
    };
  }

  // ---------- SUPABASE back-end ----------
  function supa() {
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { detectSessionInUrl: true, persistSession: true } });
    let current = null; const state = { recovery: false };
    const toUser = s => s && s.user ? { id: s.user.id, email: s.user.email, newEmail: s.user.new_email || "", name: (s.user.user_metadata && (s.user.user_metadata.full_name || s.user.user_metadata.name)) || s.user.email.split("@")[0],
      providers: (s.user.app_metadata && s.user.app_metadata.providers) || [] } : null;
    // Links in emails (confirm account, reset password, confirm new email) come back to the account page of the visitor's language
    const back = q => new URL(FL.langRoot + "account.html" + (q || ""), location.href).href;
    sb.auth.onAuthStateChange((e, s) => { current = toUser(s); if (e === "PASSWORD_RECOVERY") state.recovery = true; emit(current); });
    const need = () => { if (!current) throw new Error("login"); return current; };
    const ok = ({ data, error }) => { if (error) throw error; return data; };
    // Turns Supabase errors into short codes the pages translate
    const code = er => { const c = (er && (er.code || er.error_code)) || "", m = (er && er.message) || "";
      if (c === "email_not_confirmed" || /not confirmed/i.test(m)) return "unconfirmed";
      if (c === "invalid_credentials" || /invalid login/i.test(m)) return "login";
      if (c === "user_already_exists" || c === "email_exists" || /already registered/i.test(m)) return "exists";
      if (c === "weak_password" || /password should/i.test(m)) return "weak";
      if (c === "same_password") return "same";
      if (/rate limit|too many/i.test(m) || c.startsWith("over_")) return "rate";
      if (c === "email_address_invalid" || c === "email_address_not_authorized" || /invalid.*email|email.*invalid/i.test(m)) return "bademail";
      return m || "error"; };
    const fail = er => { throw new Error(code(er)); };
    const pub = p => sb.storage.from("spot-photos").getPublicUrl(p).data.publicUrl;
    const api = {
      mode: "supabase",
      ready: sb.auth.getSession().then(({ data }) => { current = toUser(data.session); emit(current); }),
      user: () => current,
      get recovery() { return state.recovery; },
      // Returns { confirm: true } when the visitor must click the link in the email before signing in
      async signUp(email, password, name) {
        const r = await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: back("?confirmed=1") } });
        if (r.error) fail(r.error);
        // An existing address comes back with no identity (Supabase hides it on purpose): say so instead of waiting for an email that never comes
        if (r.data.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0) throw new Error("exists");
        return { confirm: !r.data.session };
      },
      async signIn(email, password) { const r = await sb.auth.signInWithPassword({ email, password }); if (r.error) fail(r.error); },
      async signInGoogle() { const r = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } }); if (r.error) fail(r.error); },
      async signOut() { await sb.auth.signOut(); },
      async resetPassword(email) { const r = await sb.auth.resetPasswordForEmail(email, { redirectTo: back("?reset=1") }); if (r.error) fail(r.error); },
      async resendConfirm(email) { const r = await sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: back("?confirmed=1") } }); if (r.error) fail(r.error); },
      async updatePassword(password) { need(); const r = await sb.auth.updateUser({ password }); if (r.error) fail(r.error); state.recovery = false; },
      // The change only happens after the visitor clicks the link sent to the new address
      async updateEmail(email) { need(); const r = await sb.auth.updateUser({ email }, { emailRedirectTo: back("?email=1") }); if (r.error) fail(r.error); return { pending: true }; },
      async getProfile() { const u = need(); const d = ok(await sb.from("profiles").select("*").eq("id", u.id).maybeSingle()); return d || { display_name: u.name, residence: "" }; },
      async saveProfile(p) { const u = need(); ok(await sb.from("profiles").upsert({ id: u.id, ...p })); },
      async listDrones() { if (!current) return []; return ok(await sb.from("drones").select("*").eq("user_id", current.id).order("created_at")); },
      async addDrone(d) { const u = need(); ok(await sb.from("drones").insert({ ...d, user_id: u.id })); },
      async delDrone(id) { ok(await sb.from("drones").delete().eq("id", id)); },
      async listCerts() { if (!current) return []; return ok(await sb.from("certs").select("*").eq("user_id", current.id).order("expires")); },
      async addCert(c) { const u = need(); ok(await sb.from("certs").insert({ ...c, expires: c.expires || null, user_id: u.id })); },
      async delCert(id) { ok(await sb.from("certs").delete().eq("id", id)); },
      async listTrips() { if (!current) return []; return ok(await sb.from("trips").select("*").eq("user_id", current.id).order("start_date")); },
      async addTrip(t) { const u = need(); ok(await sb.from("trips").insert({ ...t, start_date: t.start_date || null, end_date: t.end_date || null, drone_id: t.drone_id || null, user_id: u.id })); },
      async delTrip(id) { ok(await sb.from("trips").delete().eq("id", id)); },
      async listFlights() { if (!current) return []; return ok(await sb.from("flights").select("*").eq("user_id", current.id).order("flown_on", { ascending: false })); },
      async addFlight(f) { const u = need(); ok(await sb.from("flights").insert({ ...f, drone_id: f.drone_id || null, minutes: f.minutes || null, user_id: u.id })); },
      async delFlight(id) { ok(await sb.from("flights").delete().eq("id", id)); },
      async getPremium() { if (!current) return null; return ok(await sb.from("premium").select("*").eq("user_id", current.id).maybeSingle()); },
      async listFavs() { if (!current) return []; return ok(await sb.from("favorites").select("spot_id").eq("user_id", current.id)).map(r => r.spot_id); },
      async toggleFav(sid) { const u = need(); const has = ok(await sb.from("favorites").select("spot_id").eq("spot_id", sid).eq("user_id", u.id)).length;
        if (has) ok(await sb.from("favorites").delete().eq("spot_id", sid).eq("user_id", u.id)); else ok(await sb.from("favorites").insert({ spot_id: sid, user_id: u.id })); return !has; },
      async listSpots() { return ok(await sb.from("spot_list").select("*").limit(2000)).map(s => ({ ...s, photo_urls: (s.photo_paths || []).map(pub) })); },
      async getSpot(id) { const s = ok(await sb.from("spot_list").select("*").eq("id", id).maybeSingle()); return s ? { ...s, photo_urls: (s.photo_paths || []).map(pub) } : null; },
      async createSpot(s, files) {
        const u = need(); checkText(s.title, s.description, s.access);
        const row = ok(await sb.from("spots").insert({ ...s, title: clean(s.title), description: clean(s.description), user_id: u.id, author_name: u.name }).select("id").single());
        if (files && files.length) await api.addPhotos(row.id, files); return row.id;
      },
      async addPhotos(sid, files) {
        const u = need();
        for (const f of [...files].slice(0, 6)) {
          const b = await resize(f, 1600, 0.82); const path = `${u.id}/${sid}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
          ok(await sb.storage.from("spot-photos").upload(path, b, { contentType: "image/jpeg" }));
          ok(await sb.from("spot_photos").insert({ spot_id: sid, user_id: u.id, path }));
        }
      },
      async like(sid) { const u = need(); const has = ok(await sb.from("likes").select("spot_id").eq("spot_id", sid).eq("user_id", u.id)).length;
        if (has) ok(await sb.from("likes").delete().eq("spot_id", sid).eq("user_id", u.id)); else ok(await sb.from("likes").insert({ spot_id: sid, user_id: u.id })); return !has; },
      async hasLiked(sid) { if (!current) return false; return ok(await sb.from("likes").select("spot_id").eq("spot_id", sid).eq("user_id", current.id)).length > 0; },
      async listComments(sid) { return ok(await sb.from("comments").select("*").eq("spot_id", sid).eq("hidden", false).order("created_at")); },
      async comment(sid, body) { const u = need(); checkText(body); ok(await sb.from("comments").insert({ spot_id: sid, user_id: u.id, author_name: u.name, body: clean(body).slice(0, 500) })); },
      async report(sid, reason) { const u = need(); await sb.from("reports").upsert({ spot_id: sid, user_id: u.id, reason }, { onConflict: "spot_id,user_id" }); },
      async deleteAccount() {
        const u = need();
        // Photo files first (the database cannot remove files from storage), then the account and every row linked to it
        const paths = ok(await sb.from("spot_photos").select("path").eq("user_id", u.id)).map(r => r.path);
        for (let i = 0; i < paths.length; i += 900) await sb.storage.from("spot-photos").remove(paths.slice(i, i + 900));
        ok(await sb.rpc("delete_my_account")); await sb.auth.signOut();
      }
    };
    return api;
  }

  FL.store = live && window.supabase ? supa() : demo();
  if (!FL.store.ready) FL.store.ready = Promise.resolve();
  FL.store.onChange = f => listeners.push(f);
  FL.store.live = live && !!window.supabase;

  // ---------- Premium status ----------
  // Real status comes from the "premium" table (written by the payment webhook). In demo mode (no database yet)
  // anyone can switch on a preview to try the Premium tools; it is stored in this browser only.
  const PK = "cid_premium_preview";
  FL.premium = {
    canPreview: () => !FL.store.live,
    async get() {
      await FL.store.ready;
      if (!FL.store.live) { let on = false; try { on = localStorage.getItem(PK) === "1"; } catch (e) {} return { active: on, preview: on, plan: on ? "preview" : null, until: null }; }
      if (!FL.store.user()) return { active: false };
      try {
        const r = await FL.store.getPremium(); if (!r) return { active: false };
        const until = r.current_period_end ? new Date(r.current_period_end) : null;
        return { active: r.status !== "expired" && (!until || until > new Date()), plan: r.plan, status: r.status, until: r.current_period_end, founder: r.founder };
      } catch (e) { return { active: false }; }
    },
    setPreview(on) { try { if (on) localStorage.setItem(PK, "1"); else localStorage.removeItem(PK); } catch (e) {} },
    // Card shown in place of a Premium tool for visitors without Premium
    lock(title, text) {
      const t = FL.t || (k => k), esc = FL.esc || (s => s);
      return `<div class="pro-lock"><p class="pro-badge"><span aria-hidden="true">★</span> Premium</p><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ""}
        <div class="row-actions"><a class="btn" href="${FL.langRoot || ""}premium.html">${t("proUnlock")}</a>${FL.premium.canPreview() ? `<button class="btn ghost" type="button" data-pro-preview>${t("proPreview")}</button>` : ""}</div></div>`;
    }
  };
  document.addEventListener("click", e => { const b = e.target.closest("[data-pro-preview]"); if (!b) return; FL.premium.setPreview(b.dataset.proPreview !== "off"); location.reload(); });
})();
