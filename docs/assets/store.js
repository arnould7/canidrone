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
  const ADMINS = ["canidrone@gmail.com"]; // demo mode only; on the real site the admins table decides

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
    ["posts", "reactions", "follows", "stamps", "preports"].forEach(k => { if (!db[k]) db[k] = []; });
    if (!db.pilots) db.pilots = {};
    ["bans", "settings", "premium"].forEach(k => { if (!db[k]) db[k] = {}; });
    ["rreports", "alog"].forEach(k => { if (!db[k]) db[k] = []; });
    const persist = () => { try { localStorage.setItem(K, JSON.stringify(db)); } catch (e) { alert("Demo storage is full – remove some photos."); } };
    const id = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    const me = () => db.session && db.users[db.session] ? { id: db.users[db.session].id, email: db.session, name: db.users[db.session].name } : null;
    const need = () => { const u = me(); if (!u) throw new Error("login"); return u; };
    const pub = () => { const u = need(); if (db.bans[u.id]) throw new Error("banned"); return u; }; // signed in and allowed to publish
    const adm = () => { const u = me(); if (!u || !ADMINS.includes(u.email)) throw new Error("admin"); return u; };
    const alog = (action, target, detail) => { db.alog.push({ id: db.alog.length + 1, admin_email: me().email, action, target: String(target || ""), detail: detail ? String(detail).slice(0, 500) : null, created_at: new Date().toISOString() }); };
    const uidMail = uid => (Object.entries(db.users).find(([, v]) => v.id === uid) || [""])[0];
    const proOn = uid => { const r = db.premium[uid]; return !!r && r.status !== "expired" && (!r.current_period_end || new Date(r.current_period_end) > new Date()); };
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
      async signUp(email, pw, name) { email = email.toLowerCase(); if (db.users[email]) throw new Error("exists"); const now = new Date().toISOString(); db.users[email] = { id: id(), pw, name: name || email.split("@")[0], created_at: now, last_in: now }; db.session = email; persist(); emit(me()); },
      async signIn(email, pw) { email = email.toLowerCase(); const u = db.users[email]; if (!u || u.pw !== pw) throw new Error("login"); u.last_in = new Date().toISOString(); db.session = email; persist(); emit(me()); },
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
      async getPremium() { const u = me(); return u && db.premium[u.id] ? db.premium[u.id] : null; },
      async listFavs() { const u = me(); return u ? db.favs.filter(f => f.user_id === u.id).map(f => f.spot_id) : []; },
      async toggleFav(sid) { const u = need(); const i = db.favs.findIndex(f => f.user_id === u.id && f.spot_id === sid); if (i >= 0) db.favs.splice(i, 1); else db.favs.push({ user_id: u.id, spot_id: sid }); persist(); return i < 0; },
      async listSpots() { return db.spots.filter(s => !s.hidden).map(enrich); },
      async getSpot(sid) { const s = db.spots.find(x => x.id === sid); return s ? enrich(s) : null; },
      async createSpot(s, files) {
        const u = pub(); checkText(s.title, s.description, s.access);
        const sp = { ...s, title: clean(s.title), description: clean(s.description), id: id(), user_id: u.id, author_name: u.name, hidden: false, created_at: new Date().toISOString() };
        db.spots.push(sp); persist(); if (files && files.length) await this.addPhotos(sp.id, files); return sp.id;
      },
      async addPhotos(sid, files) { const u = pub(); for (const f of [...files].slice(0, 6)) { const b = await resize(f, 900, 0.7); db.photos.push({ id: id(), spot_id: sid, user_id: u.id, url: await blobToDataURL(b) }); } persist(); },
      async like(sid) { const u = need(); const i = db.likes.findIndex(l => l.user_id === u.id && l.spot_id === sid); if (i >= 0) db.likes.splice(i, 1); else db.likes.push({ user_id: u.id, spot_id: sid }); persist(); return i < 0; },
      async hasLiked(sid) { const u = me(); return !!(u && db.likes.some(l => l.user_id === u.id && l.spot_id === sid)); },
      async listComments(sid) { return db.comments.filter(c => c.spot_id === sid && !c.hidden); },
      async comment(sid, body) { const u = pub(); checkText(body); db.comments.push({ id: id(), spot_id: sid, user_id: u.id, author_name: u.name, body: clean(body).slice(0, 500), created_at: new Date().toISOString() }); persist(); },
      async report(sid, reason) {
        const u = need(); if (!db.reports.some(r => r.spot_id === sid && r.user_id === u.id)) db.reports.push({ spot_id: sid, user_id: u.id, reason });
        if (db.reports.filter(r => r.spot_id === sid && !r.cleared).length >= 5) { const s = db.spots.find(x => x.id === sid); if (s) s.hidden = true; }
        persist();
      },
      // ----- community -----
      async myPilot() { const u = me(); return u ? db.pilots[u.id] || null : null; },
      async savePilot(p) {
        const u = pub(); const h = String(p.handle || "").toLowerCase();
        if (!/^[a-z0-9_]{3,20}$/.test(h)) throw new Error("handle");
        if (Object.values(db.pilots).some(x => x.handle === h && x.user_id !== u.id)) throw new Error("taken");
        checkText(p.display_name, p.bio);
        db.pilots[u.id] = { ...(db.pilots[u.id] || { created_at: new Date().toISOString() }), user_id: u.id, handle: h, display_name: clean(p.display_name).slice(0, 40) || h,
          bio: clean(p.bio).slice(0, 300), home: p.home || null, drones: (p.drones || []).slice(0, 10) };
        persist(); return db.pilots[u.id];
      },
      async getPilot(handle) {
        const p = Object.values(db.pilots).find(x => x.handle === String(handle || "").toLowerCase()); if (!p) return null;
        let pv = false; try { pv = localStorage.getItem("cid_premium_preview") === "1"; } catch (e) {} const u = me();
        return { ...p, is_premium: (pv && !!u && u.id === p.user_id) || proOn(p.user_id) };
      },
      async pilotStats(uid) {
        const mine = db.posts.filter(x => x.user_id === uid && !x.hidden);
        return { posts: mine.filter(x => x.kind === "flight" || x.kind === "exp").length, countries: db.stamps.filter(x => x.user_id === uid).length,
          followers: db.follows.filter(f => f.followee === uid).length, following: db.follows.filter(f => f.follower === uid).length,
          likes: db.reactions.filter(r => mine.some(x => x.id === r.post_id)).length };
      },
      async listPosts(q = {}) {
        let r = db.posts.filter(x => !x.hidden && db.pilots[x.user_id]);
        if (q.kind) r = r.filter(x => [].concat(q.kind).includes(x.kind));
        if (q.country) r = r.filter(x => x.country === q.country);
        if (q.user_id) r = r.filter(x => x.user_id === q.user_id);
        if (q.users) r = r.filter(x => q.users.includes(x.user_id));
        if (q.parent_id) r = r.filter(x => x.parent_id === q.parent_id);
        if (q.id) r = r.filter(x => x.id === q.id);
        r = r.slice().sort((a, b) => q.asc ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at));
        if (q.before) r = r.filter(x => x.created_at < q.before);
        const meU = me(); let pv = false; try { pv = localStorage.getItem("cid_premium_preview") === "1"; } catch (e) {}
        return r.slice(0, q.limit || 30).map(x => ({ ...x, handle: db.pilots[x.user_id].handle, display_name: db.pilots[x.user_id].display_name, is_premium: (pv && !!meU && meU.id === x.user_id) || proOn(x.user_id),
          like_count: db.reactions.filter(l => l.post_id === x.id).length, reply_count: db.posts.filter(c => c.parent_id === x.id && !c.hidden).length, photo_url: x.photo || null }));
      },
      async createPost(p, file) {
        const u = pub(); if (!db.pilots[u.id]) throw new Error("pilot");
        checkText(p.title, p.body, p.place, p.drone);
        if (db.posts.filter(x => x.user_id === u.id && Date.now() - new Date(x.created_at) < 3600e3).length >= 20) throw new Error("rate");
        const row = { id: id(), user_id: u.id, kind: p.kind, parent_id: p.parent_id || null, country: p.country || null, title: clean(p.title).slice(0, 120), body: clean(p.body).slice(0, 3000),
          drone: clean(p.drone).slice(0, 60), trip_month: p.trip_month || null, customs: p.customs || null, media_url: p.media_url || null, place: clean(p.place).slice(0, 80),
          spot_id: p.spot_id || null, hidden: false, created_at: new Date().toISOString() };
        if (row.parent_id) { const par = db.posts.find(x => x.id === row.parent_id); if (!par) throw new Error("parent"); row.country = par.country; }
        if (file) row.photo = await blobToDataURL(await resize(file, 1000, 0.72));
        db.posts.push(row);
        if ((row.kind === "flight" || row.kind === "exp") && row.country) {
          const d = row.trip_month || row.created_at.slice(0, 10), s0 = db.stamps.find(x => x.user_id === u.id && x.country === row.country);
          if (!s0) db.stamps.push({ user_id: u.id, country: row.country, first_on: d }); else if (d < s0.first_on) s0.first_on = d;
        }
        persist(); return row.id;
      },
      async deletePost(pid) { const u = need(); const x0 = db.posts.find(x => x.id === pid); if (!x0 || x0.user_id !== u.id) return;
        const gone = new Set([pid]); db.posts.forEach(x => { if (gone.has(x.parent_id)) gone.add(x.id); });
        db.posts = db.posts.filter(x => !gone.has(x.id)); db.reactions = db.reactions.filter(r => !gone.has(r.post_id)); persist(); },
      async react(pid) { const u = need(); const i = db.reactions.findIndex(r => r.post_id === pid && r.user_id === u.id); if (i >= 0) db.reactions.splice(i, 1); else db.reactions.push({ post_id: pid, user_id: u.id }); persist(); return i < 0; },
      async myReactions(ids) { const u = me(); return new Set(u ? db.reactions.filter(r => r.user_id === u.id && ids.includes(r.post_id)).map(r => r.post_id) : []); },
      async follow(uid) { const u = need(); if (uid === u.id) return false; const i = db.follows.findIndex(f => f.follower === u.id && f.followee === uid); if (i >= 0) db.follows.splice(i, 1); else db.follows.push({ follower: u.id, followee: uid }); persist(); return i < 0; },
      async listFollowing() { const u = me(); return u ? db.follows.filter(f => f.follower === u.id).map(f => f.followee) : []; },
      async reportPost(pid, reason) {
        const u = need(); if (!db.preports.some(r => r.post_id === pid && r.user_id === u.id)) db.preports.push({ post_id: pid, user_id: u.id, reason });
        if (db.preports.filter(r => r.post_id === pid && !r.cleared).length >= 5) { const x = db.posts.find(y => y.id === pid); if (x) x.hidden = true; }
        persist();
      },
      async listStamps(uid) { return db.stamps.filter(x => x.user_id === uid).sort((a, b) => a.first_on.localeCompare(b.first_on)); },
      // ----- moderation (demo: the admin is whoever signs in with the admin address in this browser) -----
      async isAdmin() { const u = me(); return !!u && ADMINS.includes(u.email); },
      async modQueue() {
        if (!(await this.isAdmin())) throw new Error("admin");
        const open = r => !r.cleared, name = uid => db.pilots[uid] || { handle: "?", display_name: (Object.entries(db.users).find(([, v]) => v.id === uid) || [""])[0] };
        const pIds = new Set(db.preports.filter(open).map(r => r.post_id)); db.posts.forEach(x => x.hidden && pIds.add(x.id));
        const sIds = new Set(db.reports.filter(open).map(r => r.spot_id)); db.spots.forEach(x => x.hidden && sIds.add(x.id));
        return {
          posts: db.posts.filter(x => pIds.has(x.id)).map(x => ({ ...x, handle: name(x.user_id).handle, display_name: name(x.user_id).display_name, photo_url: x.photo || null, reports: db.preports.filter(r => r.post_id === x.id && open(r)) })),
          spots: db.spots.filter(x => sIds.has(x.id)).map(x => ({ ...enrich(x), reports: db.reports.filter(r => r.spot_id === x.id && open(r)) }))
        };
      },
      async modRestore(kind, tid) {
        adm(); alog("restore_" + kind, tid);
        if (kind === "post") { const x = db.posts.find(y => y.id === tid); if (x) x.hidden = false; db.preports.forEach(r => { if (r.post_id === tid) r.cleared = true; }); }
        else if (kind === "comment") { const x = db.comments.find(y => y.id === tid); if (x) x.hidden = false; }
        else { const x = db.spots.find(y => y.id === tid); if (x) x.hidden = false; db.reports.forEach(r => { if (r.spot_id === tid) r.cleared = true; }); }
        persist();
      },
      async modDelete(kind, tid) {
        adm();
        if (kind === "post") { const x0 = db.posts.find(x => x.id === tid); alog("delete_post", tid, x0 && (x0.title || x0.body)); const gone = new Set([tid]); db.posts.forEach(x => { if (gone.has(x.parent_id)) gone.add(x.id); }); db.posts = db.posts.filter(x => !gone.has(x.id)); db.preports = db.preports.filter(r => !gone.has(r.post_id)); db.reactions = db.reactions.filter(r => !gone.has(r.post_id)); }
        else if (kind === "comment") { const x0 = db.comments.find(x => x.id === tid); alog("delete_comment", tid, x0 && x0.body); db.comments = db.comments.filter(x => x.id !== tid); }
        else { const x0 = db.spots.find(x => x.id === tid); alog("delete_spot", tid, x0 && x0.title); db.spots = db.spots.filter(x => x.id !== tid); db.photos = db.photos.filter(p => p.spot_id !== tid); db.reports = db.reports.filter(r => r.spot_id !== tid); db.comments = db.comments.filter(c => c.spot_id !== tid); }
        persist();
      },
      // ----- admin console (demo: the data of this browser only) -----
      async admStats() {
        adm(); const users = Object.entries(db.users), day = d => (d || "").slice(0, 10), today = new Date();
        const signups = [...Array(30)].map((_, i) => { const d = new Date(today - (29 - i) * 864e5).toISOString().slice(0, 10); return { day: d, n: users.filter(([, v]) => day(v.created_at) === d).length }; });
        const posts = {}; db.posts.forEach(x => posts[x.kind] = (posts[x.kind] || 0) + 1);
        const premium = {}; Object.values(db.premium).forEach(r => { if (r.status !== "expired" && (!r.current_period_end || new Date(r.current_period_end) > today)) premium[r.plan] = (premium[r.plan] || 0) + 1; });
        return { users: users.length, confirmed: users.length, active7: users.filter(([, v]) => v.last_in && today - new Date(v.last_in) < 7 * 864e5).length, signups,
          pilots: Object.keys(db.pilots).length, posts, posts_hidden: db.posts.filter(x => x.hidden).length, spots: db.spots.length, spots_hidden: db.spots.filter(x => x.hidden).length,
          photos: db.photos.length + db.posts.filter(x => x.photo).length, comments: db.comments.length,
          reports_open: new Set(db.preports.filter(r => !r.cleared).map(r => r.post_id)).size + new Set(db.reports.filter(r => !r.cleared).map(r => r.spot_id)).size,
          rule_reports_new: db.rreports.filter(r => r.status === "new").length, premium, trialing: Object.values(db.premium).filter(r => r.status === "trialing").length,
          founders: Object.values(db.premium).filter(r => r.founder).length, bans: Object.keys(db.bans).length };
      },
      async admUsers(q = "", off = 0) {
        adm(); q = String(q || "").toLowerCase();
        return Object.entries(db.users).map(([email, v]) => { const p = db.pilots[v.id], pr = db.premium[v.id], b = db.bans[v.id];
          return { id: v.id, email, created_at: v.created_at || null, last_sign_in_at: v.last_in || null, confirmed: true, provider: "email", handle: p ? p.handle : null, display_name: p ? p.display_name : v.name,
            posts: db.posts.filter(x => x.user_id === v.id).length, spots: db.spots.filter(x => x.user_id === v.id).length, premium_plan: pr ? pr.plan : null, premium_status: pr ? pr.status : null,
            premium_until: pr ? pr.current_period_end : null, banned: !!b, ban_reason: b ? b.reason : null, is_admin: ADMINS.includes(email) }; })
          .filter(r => !q || r.email.includes(q) || (r.handle || "").includes(q) || (r.display_name || "").toLowerCase().includes(q) || r.id === q)
          .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || "")).slice(off, off + 50);
      },
      async admBan(uid, why) { adm(); if (ADMINS.includes(uidMail(uid))) throw new Error("self"); alog("ban", uid, [uidMail(uid), why].filter(Boolean).join(" – ")); db.bans[uid] = { reason: String(why || "").slice(0, 300), created_at: new Date().toISOString() }; persist(); },
      async admUnban(uid) { adm(); alog("unban", uid, uidMail(uid)); delete db.bans[uid]; persist(); },
      async admDeleteUser(uid) {
        adm(); const email = uidMail(uid); if (!email || ADMINS.includes(email)) throw new Error("self"); alog("delete_user", uid, email);
        ["drones", "certs", "trips", "favs", "likes", "comments", "reports", "flights", "posts", "reactions", "stamps", "preports"].forEach(k => db[k] = (db[k] || []).filter(x => x.user_id !== uid));
        db.follows = db.follows.filter(f => f.follower !== uid && f.followee !== uid); delete db.pilots[uid]; delete db.bans[uid]; delete db.premium[uid];
        db.posts = db.posts.filter(x => !x.parent_id || db.posts.some(y => y.id === x.parent_id));
        const mine = db.spots.filter(s => s.user_id === uid).map(s => s.id);
        db.spots = db.spots.filter(s => s.user_id !== uid); db.photos = db.photos.filter(p => p.user_id !== uid && !mine.includes(p.spot_id));
        delete db.profiles[uid]; delete db.users[email]; persist();
      },
      async admSetPremium(uid, until) { adm(); alog("premium_on", uid, uidMail(uid) + " · " + (until ? until.slice(0, 10) : "no end")); db.premium[uid] = { ...(db.premium[uid] || {}), user_id: uid, plan: "gift", status: "active", current_period_end: until || null, founder: !!(db.premium[uid] && db.premium[uid].founder), updated_at: new Date().toISOString() }; persist(); },
      async admRemovePremium(uid) { adm(); alog("premium_off", uid, uidMail(uid)); if (db.premium[uid]) Object.assign(db.premium[uid], { status: "expired", current_period_end: new Date().toISOString(), updated_at: new Date().toISOString() }); persist(); },
      async admPremiumList() { adm(); return Object.entries(db.premium).map(([uid, r]) => ({ ...r, user_id: uid, email: uidMail(uid), handle: db.pilots[uid] ? db.pilots[uid].handle : null })).sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || "")); },
      async admContent(q = {}) {
        adm(); const who = uid => db.pilots[uid] ? { handle: db.pilots[uid].handle, display_name: db.pilots[uid].display_name } : { handle: null, display_name: (db.users[uidMail(uid)] || {}).name || uidMail(uid) || "?" };
        let rows = q.type === "spot" ? db.spots.slice() : q.type === "comment" ? db.comments.slice() : db.posts.slice();
        if (q.status === "hidden") rows = rows.filter(x => x.hidden); else if (q.status === "visible") rows = rows.filter(x => !x.hidden);
        if (q.country) rows = rows.filter(x => (x.country || x.country_iso2) === q.country);
        if (q.user_id) rows = rows.filter(x => x.user_id === q.user_id);
        rows.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
        if (q.before) rows = rows.filter(x => String(x.created_at || "") < q.before);
        return rows.slice(0, 50).map(x => ({ ...x, ...who(x.user_id), email: uidMail(x.user_id), photo_url: x.photo || null,
          photo_urls: q.type === "spot" ? db.photos.filter(p => p.spot_id === x.id).map(p => p.url) : undefined,
          spot_title: q.type === "comment" ? (db.spots.find(s => s.id === x.spot_id) || {}).title : undefined,
          reports: q.type === "spot" ? db.reports.filter(r => r.spot_id === x.id && !r.cleared).length : q.type === "comment" ? 0 : db.preports.filter(r => r.post_id === x.id && !r.cleared).length }));
      },
      async admHide(kind, tid) { adm(); alog("hide_" + kind, tid); const x = (kind === "post" ? db.posts : kind === "spot" ? db.spots : db.comments).find(y => y.id === tid); if (x) x.hidden = true; persist(); },
      async admRuleReports(status = "new") { adm(); return db.rreports.filter(r => r.status === status).slice().reverse(); },
      async admSetRuleReport(rid, status) { adm(); const r = db.rreports.find(x => x.id === rid); alog("rule_report_" + status, rid, r && [r.iso, r.message.slice(0, 150)].filter(Boolean).join(" – ")); if (r) r.status = status; persist(); },
      async admSetBanner(v) {
        adm(); if ((v.link && !/^https:\/\//.test(v.link)) || String(v.fr || "").length > 300 || String(v.en || "").length > 300) throw new Error("banner");
        alog("banner", String(!!v.active), (v.fr || "").slice(0, 200));
        db.settings.banner = { active: !!v.active, level: v.level === "warn" ? "warn" : "info", fr: v.fr || "", en: v.en || "", link: v.link || "", v: Date.now() }; persist();
      },
      async admLog() { adm(); return db.alog.slice().reverse().slice(0, 200); },
      // ----- public -----
      async getBanner() { return db.settings.banner || null; },
      async myBan() { const u = me(); return u && db.bans[u.id] ? db.bans[u.id] : null; },
      async sendRuleReport(r) {
        const recent = db.rreports.filter(x => Date.now() - new Date(x.created_at) < 3600e3).length; if (recent >= 5) throw new Error("rate");
        const u = me();
        db.rreports.push({ id: id(), user_id: u ? u.id : null, iso: r.iso || null, page: String(r.page || "").slice(0, 300), message: String(r.message || "").slice(0, 2000), source_url: r.source_url || null,
          email: r.email || null, status: "new", created_at: new Date().toISOString() }); persist();
      },
      async addStamp(country, first_on) { const u = pub(); if (!db.stamps.some(x => x.user_id === u.id && x.country === country)) db.stamps.push({ user_id: u.id, country, first_on: first_on || new Date().toISOString().slice(0, 10) }); persist(); },
      async delStamp(country) { const u = need(); db.stamps = db.stamps.filter(x => !(x.user_id === u.id && x.country === country)); persist(); },
      async deleteAccount() {
        const u = need();
        ["drones", "certs", "trips", "favs", "likes", "comments", "reports", "flights", "posts", "reactions", "stamps", "preports"].forEach(k => db[k] = (db[k] || []).filter(x => x.user_id !== u.id));
        db.follows = db.follows.filter(f => f.follower !== u.id && f.followee !== u.id); delete db.pilots[u.id];
        db.posts = db.posts.filter(x => !x.parent_id || db.posts.some(y => y.id === x.parent_id));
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
    // A blocked account gets a clear message instead of a technical refusal
    const banned = async () => { if (!current) return false; const r = await sb.from("bans").select("user_id").eq("user_id", current.id).maybeSingle(); return !!(r.data); };
    const okPub = async res => { if (res.error) { if (/row-level/i.test(res.error.message || "") && await banned()) throw new Error("banned"); throw res.error; } return res.data; };
    const rpc = async (fn, args) => { const r = await sb.rpc(fn, args); if (r.error) fail(r.error); return r.data; };
    const removeFiles = async paths => { paths = paths.filter(Boolean); for (let i = 0; i < paths.length; i += 900) await sb.storage.from("spot-photos").remove(paths.slice(i, i + 900)); };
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
        const row = await okPub(await sb.from("spots").insert({ ...s, title: clean(s.title), description: clean(s.description), user_id: u.id, author_name: u.name }).select("id").single());
        if (files && files.length) await api.addPhotos(row.id, files); return row.id;
      },
      async addPhotos(sid, files) {
        const u = need();
        for (const f of [...files].slice(0, 6)) {
          const b = await resize(f, 1600, 0.82); const path = `${u.id}/${sid}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
          await okPub(await sb.storage.from("spot-photos").upload(path, b, { contentType: "image/jpeg" }));
          await okPub(await sb.from("spot_photos").insert({ spot_id: sid, user_id: u.id, path }));
        }
      },
      async like(sid) { const u = need(); const has = ok(await sb.from("likes").select("spot_id").eq("spot_id", sid).eq("user_id", u.id)).length;
        if (has) ok(await sb.from("likes").delete().eq("spot_id", sid).eq("user_id", u.id)); else ok(await sb.from("likes").insert({ spot_id: sid, user_id: u.id })); return !has; },
      async hasLiked(sid) { if (!current) return false; return ok(await sb.from("likes").select("spot_id").eq("spot_id", sid).eq("user_id", current.id)).length > 0; },
      async listComments(sid) { return ok(await sb.from("comments").select("*").eq("spot_id", sid).eq("hidden", false).order("created_at")); },
      async comment(sid, body) { const u = need(); checkText(body); await okPub(await sb.from("comments").insert({ spot_id: sid, user_id: u.id, author_name: u.name, body: clean(body).slice(0, 500) })); },
      async report(sid, reason) { const u = need(); ok(await sb.from("reports").upsert({ spot_id: sid, user_id: u.id, reason }, { onConflict: "spot_id,user_id" })); },
      // ----- community -----
      async myPilot() { if (!current) return null; return ok(await sb.from("pilots").select("*").eq("user_id", current.id).maybeSingle()); },
      async savePilot(p) {
        const u = need(); const h = String(p.handle || "").toLowerCase();
        if (!/^[a-z0-9_]{3,20}$/.test(h)) throw new Error("handle");
        checkText(p.display_name, p.bio);
        const row = { handle: h, display_name: clean(p.display_name).slice(0, 40) || h, bio: clean(p.bio).slice(0, 300), home: p.home || null, drones: (p.drones || []).slice(0, 10) };
        // insert the first time, update after: an upsert would also rewrite user_id, which the database refuses
        const had = ok(await sb.from("pilots").select("user_id").eq("user_id", u.id).maybeSingle());
        const r = await (had ? sb.from("pilots").update(row).eq("user_id", u.id) : sb.from("pilots").insert({ user_id: u.id, ...row })).select("*").single();
        if (r.error) { if (r.error.code === "23505") throw new Error("taken"); if (/row-level/i.test(r.error.message) && await banned()) throw new Error("banned"); fail(r.error); }
        return r.data;
      },
      async getPilot(handle) { return ok(await sb.from("pilots").select("*").eq("handle", String(handle || "").toLowerCase()).maybeSingle()); },
      async pilotStats(uid) { return ok(await sb.from("pilot_stats").select("*").eq("user_id", uid).maybeSingle()) || {}; },
      async listPosts(q = {}) {
        let r = sb.from("post_list").select("*");
        if (q.kind) r = Array.isArray(q.kind) ? r.in("kind", q.kind) : r.eq("kind", q.kind);
        if (q.country) r = r.eq("country", q.country);
        if (q.user_id) r = r.eq("user_id", q.user_id);
        if (q.users) r = r.in("user_id", q.users.length ? q.users : ["00000000-0000-0000-0000-000000000000"]);
        if (q.parent_id) r = r.eq("parent_id", q.parent_id);
        if (q.id) r = r.eq("id", q.id);
        if (q.before) r = r.lt("created_at", q.before);
        return ok(await r.order("created_at", { ascending: !!q.asc }).limit(q.limit || 30)).map(x => ({ ...x, photo_url: x.photo_path ? pub(x.photo_path) : null }));
      },
      async createPost(p, file) {
        const u = need(); checkText(p.title, p.body, p.place, p.drone);
        let photo_path = null;
        if (file) { const b = await resize(file, 1600, 0.82); photo_path = `${u.id}/posts/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`; ok(await sb.storage.from("spot-photos").upload(photo_path, b, { contentType: "image/jpeg" })); }
        const r = await sb.from("posts").insert({ kind: p.kind, parent_id: p.parent_id || null, country: p.parent_id ? null : p.country || null, title: clean(p.title).slice(0, 120), body: clean(p.body).slice(0, 3000),
          drone: clean(p.drone).slice(0, 60), trip_month: p.trip_month || null, customs: p.customs || null, media_url: p.media_url || null, place: clean(p.place).slice(0, 80), spot_id: p.spot_id || null, photo_path, user_id: u.id }).select("id").single();
        if (r.error) { if (photo_path) await sb.storage.from("spot-photos").remove([photo_path]); if (/\bbanned\b/.test(r.error.message)) throw new Error("banned"); if (/\brate\b/.test(r.error.message)) throw new Error("rate"); if (/row-level/i.test(r.error.message)) throw new Error((await banned()) ? "banned" : "pilot"); fail(r.error); }
        return r.data.id;
      },
      async deletePost(pid) { const x = ok(await sb.from("posts").select("photo_path").eq("id", pid).maybeSingle()); ok(await sb.from("posts").delete().eq("id", pid)); if (x && x.photo_path) await sb.storage.from("spot-photos").remove([x.photo_path]); },
      async react(pid) { const u = need(); const has = ok(await sb.from("reactions").select("post_id").eq("post_id", pid).eq("user_id", u.id)).length;
        if (has) ok(await sb.from("reactions").delete().eq("post_id", pid).eq("user_id", u.id)); else ok(await sb.from("reactions").insert({ post_id: pid, user_id: u.id })); return !has; },
      async myReactions(ids) { if (!current || !ids.length) return new Set(); return new Set(ok(await sb.from("reactions").select("post_id").eq("user_id", current.id).in("post_id", ids)).map(r => r.post_id)); },
      async follow(uid) { const u = need(); if (uid === u.id) return false; const has = ok(await sb.from("follows").select("followee").eq("follower", u.id).eq("followee", uid)).length;
        if (has) ok(await sb.from("follows").delete().eq("follower", u.id).eq("followee", uid)); else ok(await sb.from("follows").insert({ follower: u.id, followee: uid })); return !has; },
      async listFollowing() { if (!current) return []; return ok(await sb.from("follows").select("followee").eq("follower", current.id)).map(r => r.followee); },
      async reportPost(pid, reason) { const u = need(); const r = await sb.from("post_reports").insert({ post_id: pid, user_id: u.id, reason }); if (r.error && r.error.code !== "23505") fail(r.error); },
      async listStamps(uid) { return ok(await sb.from("stamps").select("*").eq("user_id", uid).order("first_on")); },
      // ----- moderation: the database checks that the signed-in account is an admin -----
      async isAdmin() { if (!current) return false; const r = await sb.rpc("am_i_admin"); return !r.error && r.data === true; },
      async modQueue() {
        const prs = ok(await sb.from("post_reports").select("post_id, reason, created_at").eq("cleared", false).limit(1000));
        const hidden = ok(await sb.from("posts").select("id").eq("hidden", true).limit(500)).map(x => x.id);
        const pIds = [...new Set(prs.map(r => r.post_id).concat(hidden))];
        const posts = pIds.length ? ok(await sb.from("posts").select("*").in("id", pIds)) : [];
        const pil = posts.length ? ok(await sb.from("pilots").select("user_id, handle, display_name").in("user_id", [...new Set(posts.map(x => x.user_id))])) : [];
        const srs = ok(await sb.from("reports").select("spot_id, reason, created_at").eq("cleared", false).limit(1000));
        const hs = ok(await sb.from("spots").select("id").eq("hidden", true).limit(500)).map(x => x.id);
        const sIds = [...new Set(srs.map(r => r.spot_id).concat(hs))];
        const spots = sIds.length ? ok(await sb.from("spots").select("*").in("id", sIds)) : [];
        return {
          posts: posts.map(x => { const a = pil.find(y => y.user_id === x.user_id) || {}; return { ...x, handle: a.handle || "?", display_name: a.display_name || "?", photo_url: x.photo_path ? pub(x.photo_path) : null, reports: prs.filter(r => r.post_id === x.id) }; }),
          spots: spots.map(x => ({ ...x, photo_urls: [], reports: srs.filter(r => r.spot_id === x.id) }))
        };
      },
      async modRestore(kind, tid) { await rpc("mod_restore", { kind, target: tid }); },
      async modDelete(kind, tid) {
        // photo files first (the database cannot remove files from storage)
        const paths = kind === "post" ? ok(await sb.from("posts").select("photo_path").eq("id", tid)).map(x => x.photo_path)
          : kind === "spot" ? ok(await sb.from("spot_photos").select("path").eq("spot_id", tid)).map(x => x.path) : [];
        await rpc("mod_delete", { kind, target: tid }); await removeFiles(paths);
      },
      // ----- admin console: every call is refused by the database to anyone but the admin -----
      async admStats() { return rpc("admin_stats"); },
      async admUsers(q = "", off = 0) { return rpc("admin_users", { q: q || "", lim: 50, off }); },
      async admBan(uid, why) { await rpc("admin_ban", { target: uid, why: why || "" }); },
      async admUnban(uid) { await rpc("admin_unban", { target: uid }); },
      async admDeleteUser(uid) {
        const paths = ok(await sb.from("spot_photos").select("path").eq("user_id", uid)).map(r => r.path)
          .concat(ok(await sb.from("posts").select("photo_path").eq("user_id", uid).not("photo_path", "is", null)).map(r => r.photo_path));
        await rpc("admin_delete_user", { target: uid }); await removeFiles(paths);
      },
      async admSetPremium(uid, until) { await rpc("admin_set_premium", { target: uid, until: until || null }); },
      async admRemovePremium(uid) { await rpc("admin_remove_premium", { target: uid }); },
      async admPremiumList() { return rpc("admin_premium_list"); },
      async admContent(q = {}) {
        const table = q.type === "spot" ? "spots" : q.type === "comment" ? "comments" : "posts";
        let r = sb.from(table).select("*");
        if (q.status === "hidden") r = r.eq("hidden", true); else if (q.status === "visible") r = r.eq("hidden", false);
        if (q.country && table !== "comments") r = r.eq(table === "spots" ? "country_iso2" : "country", q.country);
        if (q.user_id) r = r.eq("user_id", q.user_id);
        if (q.before) r = r.lt("created_at", q.before);
        const rows = ok(await r.order("created_at", { ascending: false }).limit(50)); if (!rows.length) return [];
        const uids = [...new Set(rows.map(x => x.user_id))], ids = rows.map(x => x.id);
        const pil = ok(await sb.from("pilots").select("user_id, handle, display_name").in("user_id", uids));
        let photos = [], reps = [], spots = [];
        if (table === "spots") { photos = ok(await sb.from("spot_photos").select("spot_id, path").in("spot_id", ids)); reps = ok(await sb.from("reports").select("spot_id").eq("cleared", false).in("spot_id", ids)); }
        if (table === "posts") reps = ok(await sb.from("post_reports").select("post_id").eq("cleared", false).in("post_id", ids));
        if (table === "comments") spots = ok(await sb.from("spots").select("id, title").in("id", [...new Set(rows.map(x => x.spot_id))]));
        return rows.map(x => { const a = pil.find(y => y.user_id === x.user_id) || {};
          return { ...x, handle: a.handle || null, display_name: a.display_name || x.author_name || "?", photo_url: x.photo_path ? pub(x.photo_path) : null,
            photo_urls: table === "spots" ? photos.filter(p => p.spot_id === x.id).map(p => pub(p.path)) : undefined,
            spot_title: table === "comments" ? (spots.find(s => s.id === x.spot_id) || {}).title : undefined,
            reports: reps.filter(p => (p.post_id || p.spot_id) === x.id).length }; });
      },
      async admHide(kind, tid) { await rpc("admin_hide", { kind, target: tid }); },
      async admRuleReports(status = "new") { return ok(await sb.from("rule_reports").select("*").eq("status", status).order("created_at", { ascending: false }).limit(200)); },
      async admSetRuleReport(rid, status) { await rpc("admin_rule_report", { target: rid, new_status: status }); },
      async admSetBanner(v) { await rpc("admin_set_banner", { v }); },
      async admLog() { return ok(await sb.from("admin_log").select("*").order("id", { ascending: false }).limit(200)); },
      // ----- public -----
      async getBanner() { const r = await sb.from("site_settings").select("value").eq("key", "banner").maybeSingle(); return r.data ? r.data.value : null; },
      async myBan() { if (!current) return null; return ok(await sb.from("bans").select("reason, created_at").eq("user_id", current.id).maybeSingle()); },
      async sendRuleReport(x) {
        const r = await sb.from("rule_reports").insert({ iso: x.iso || null, page: String(x.page || "").slice(0, 300), message: String(x.message || "").slice(0, 2000), source_url: x.source_url || null, email: x.email || null });
        if (r.error) { if (/\brate\b/.test(r.error.message)) throw new Error("rate"); fail(r.error); }
      },
      async addStamp(country, first_on) { const u = need(); const r = await sb.from("stamps").insert({ user_id: u.id, country, first_on: first_on || undefined }); if (r.error && r.error.code !== "23505") fail(r.error); },
      async delStamp(country) { const u = need(); ok(await sb.from("stamps").delete().eq("user_id", u.id).eq("country", country)); },
      async deleteAccount() {
        const u = need();
        // Photo files first (the database cannot remove files from storage), then the account and every row linked to it
        const paths = ok(await sb.from("spot_photos").select("path").eq("user_id", u.id)).map(r => r.path)
          .concat(ok(await sb.from("posts").select("photo_path").eq("user_id", u.id).not("photo_path", "is", null)).map(r => r.photo_path));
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
  const FREE = ["guide", "sheet", "batteries", "planner"]; // tools open to everyone while there is no subscription
  FL.premium = {
    on: cfg.premium !== false, // false = no subscription on the site (config.js)
    free: k => cfg.premium === false && FREE.includes(k),
    canPreview: () => !FL.store.live,
    async get() {
      if (!FL.premium.on) return { active: false };
      await FL.store.ready;
      if (!FL.store.live) { let on = false; try { on = localStorage.getItem(PK) === "1"; } catch (e) {} if (on) return { active: true, preview: true, plan: "preview", until: null }; }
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
  if (!FL.premium.on) document.documentElement.classList.add("no-pro"); // hides the buttons of the Premium tools (style.css)
  document.addEventListener("click", e => { const b = e.target.closest("[data-pro-preview]"); if (!b) return; FL.premium.setPreview(b.dataset.proPreview !== "off"); location.reload(); });
})();
