/* Community spot map: search, near me, filters, top list, spot sheet, add spot. */
(function () {
  const host = document.getElementById("spots-app"); if (!host || !window.L) return;
  const { t, L: tr, esc } = FL; const st = FL.store;
  const T = (en, fr) => (FL.lang === "fr" ? fr : en);
  const norm = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const CNAME = {}; FL.countryIndex.forEach(c => CNAME[c.iso2] = c);
  let nearAt = null, meDot = null, CITIES = null, citiesP = null;
  const TYPES = ["beach", "coast", "mountain", "city", "lake", "forest", "desert", "heritage", "other"];
  const LEGAL = { allowed: "#0b6e4f", check: "#c27c00", restricted: "#b42318" };
  let spots = [], favs = [], markers = {}, current = null, pane = "list", shown = null, placing = false, tempPin = null;

  host.innerHTML = `
    <div class="spots-bar">
      <form class="sb-search" role="search" autocomplete="off">
        <div class="sb-field"><input type="search" name="q" placeholder="${t("searchPlace")}" aria-label="${t("searchPlace")}" aria-autocomplete="list" aria-controls="sb-sugg" enterkeyhint="search"><ul class="sb-sugg" id="sb-sugg" role="listbox" hidden></ul></div>
        <button class="btn" type="submit" aria-label="${T("Search", "Chercher")}">🔍</button>
      </form>
      <button class="btn ghost" type="button" data-act="near">◎ ${t("nearMe")}</button>
      <button class="btn ghost" type="button" data-act="filters" aria-expanded="false">${t("filters")}</button>
      <button class="btn" type="button" data-act="add">+ ${t("addSpot")}</button>
    </div>
    <div class="spots-filters" hidden>
      <label>${T("Type of place", "Type de lieu")}<select name="type"><option value="">${t("allTypes")}</option>${TYPES.map(x => `<option value="${x}">${t("t_" + x)}</option>`).join("")}</select></label>
      <label>${T("Can I fly there?", "Peut-on voler ?")}<select name="legal"><option value="">${t("anyStatus")}</option>${Object.keys(LEGAL).map(x => `<option value="${x}">${t("l_" + x)}</option>`).join("")}</select></label>
      <label>${T("Rating", "Note")}<select name="rating"><option value="0">${T("Any rating", "Toutes les notes")}</option><option value="3">★★★ ${T("and more", "et plus")}</option><option value="4">★★★★ ${T("and more", "et plus")}</option><option value="5">★★★★★</option></select></label>
      <button class="btn ghost sm" type="button" data-act="resetfilters">${T("Reset", "Réinitialiser")}</button>
    </div>
    <div class="place-hint" hidden>${t("placePin")} <button class="btn ghost" type="button" data-act="cancelplace">${t("cancel")}</button></div>
    <div class="spots-main"><div id="spotmap"></div><aside class="spots-side" aria-live="polite"></aside></div>
    <p class="map-legend"><span class="lg lg-no"></span>${T("Forbidden", "Interdit")} <span class="lg lg-lim"></span>${T("Height limited", "Hauteur limitée")} · ${T("Official zones for France, Switzerland and Germany (layers button, top right). Tap anywhere on the map to see if you can fly there and the weather.", "Zones officielles pour la France, la Suisse et l'Allemagne (bouton des calques en haut à droite). Touche n'importe où sur la carte pour savoir si on peut y voler et voir la météo.")}</p>
    <p class="note">${t("zoneWarn")}</p>`;
  const side = host.querySelector(".spots-side"), filt = host.querySelector(".spots-filters"), hint = host.querySelector(".place-hint");

  const map = L.map("spotmap", { worldCopyJump: true, zoomControl: true }).setView([46.5, 6], 5);
  // ----- background maps (like Google Maps: plan, satellite, relief) -----
  const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  const plan = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: OSM });
  const sat = L.layerGroup([
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, maxNativeZoom: 18, attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics" }),
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, maxNativeZoom: 18 })
  ]);
  const relief = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: OSM + ', <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' });
  plan.addTo(map);
  // ----- official drone zones published by the authorities (free public map services) -----
  const zFR = L.tileLayer("https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=TRANSPORTS.DRONES.RESTRICTIONS&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}",
    { opacity: 0.6, maxNativeZoom: 15, maxZoom: 19, bounds: [[41.2, -5.5], [51.2, 9.8]], zIndex: 5, attribution: "Zones drone &copy; DGAC / IGN" });
  const zCH = L.tileLayer("https://wmts.geo.admin.ch/1.0.0/ch.bazl.einschraenkungen-drohnen/default/current/3857/{z}/{x}/{y}.png",
    { opacity: 0.6, maxZoom: 19, maxNativeZoom: 18, bounds: [[45.7, 5.9], [47.9, 10.6]], zIndex: 6, attribution: "Zones drone &copy; OFAC / swisstopo" });
  const zDE = L.tileLayer.wms("https://uas-betrieb.de/geoservices/dipul/wms", { layers: "dipul:flughaefen,dipul:flugplaetze,dipul:kontrollzonen,dipul:flugbeschraenkungsgebiete,dipul:naturschutzgebiete",
    format: "image/png", transparent: true, version: "1.3.0", opacity: 0.6, bounds: [[47.2, 5.8], [55.1, 15.1]], zIndex: 7, attribution: "Zones drone &copy; dipul / DFS" });
  const zones = L.layerGroup([zFR, zCH, zDE]).addTo(map);
  const layersCtl = L.control.layers(
    { [T("Map", "Plan")]: plan, [T("Satellite", "Satellite")]: sat, [T("Relief", "Relief")]: relief },
    { [T("Official drone zones (France, Switzerland, Germany)", "Zones drone officielles (France, Suisse, Allemagne)")]: zones },
    { position: "topright", collapsed: true }).addTo(map);
  // Backup background: if the map tiles can't load (blocked network, offline), draw the countries from a file of the site itself.
  let tileOk = false, tileErr = 0, backup = false;
  function useBackup() {
    if (backup) return; backup = true;
    [plan, sat, relief, zones].forEach(l => map.removeLayer(l)); layersCtl.remove();
    map.getContainer().classList.add("offline-map");
    host.querySelector(".map-legend").hidden = true;
    map.createPane("base"); map.getPane("base").style.zIndex = 150;
    const go = () => fetch(FL.root + "assets/countries-50m.json").then(r => r.json()).then(topo => {
      L.geoJSON(topojson.feature(topo, topo.objects.countries), { pane: "base", interactive: false, renderer: L.canvas({ pane: "base" }),
        style: { color: "#ffffff", weight: 1, fillColor: "#e6e9ef", fillOpacity: 1 } }).addTo(map);
    });
    if (window.topojson) go();
    else { const sc = document.createElement("script"); sc.src = FL.root + "assets/vendor/topojson-client.min.js"; sc.onload = go; document.head.appendChild(sc); }
    map.attributionControl.addAttribution("Natural Earth");
  }
  plan.on("tileload", () => { tileOk = true; });
  plan.on("tileerror", () => { if (++tileErr >= 3 && !tileOk) useBackup(); });
  setTimeout(() => { if (!tileOk && map.hasLayer(plan)) useBackup(); }, 5000);

  // ----- tap anywhere on the map: drone zone at that point, flying weather, Google Maps link -----
  let ptMarker = null;
  const nearestCity = (lat, lng) => {
    if (!CITIES || !CITIES.length) return null;
    let best = null, bd = 1e9; const cl = Math.cos(lat * Math.PI / 180);
    for (const c of CITIES) { const dx = (c.ln - lng) * cl, dy = c.la - lat, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = c; } }
    return best;
  };
  const inBox = (b, lat, lng) => lat >= b[0][0] && lat <= b[1][0] && lng >= b[0][1] && lng <= b[1][1];
  async function zoneFR(lat, lng) {
    const d = 0.0002, url = `https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=application/json&TYPENAMES=TRANSPORTS.DRONES.RESTRICTIONS:carte_restriction_drones_lf&PROPERTYNAME=limite,remarque&BBOX=${(lng - d).toFixed(5)},${(lat - d).toFixed(5)},${(lng + d).toFixed(5)},${(lat + d).toFixed(5)},CRS:84`;
    const r = await fetch(url); if (!r.ok) throw new Error("wfs");
    const fs = ((await r.json()).features || []).map(f => { const l = (f.properties && f.properties.limite) || ""; const m = l.match(/(\d+)\s*m/); return { l, rem: (f.properties && f.properties.remarque) || "", h: /interdit/i.test(l) ? 0 : m ? +m[1] : 0 }; });
    if (!fs.length) return `<p class="zone z-ok">🟢 <strong>${T("No restricted zone known here", "Pas de zone restreinte connue ici")}</strong><br><small>${T("Basic rules apply: 120 m max, keep the drone in sight, away from people.", "Les règles de base s'appliquent : 120 m max, drone toujours en vue, loin des gens.")}</small></p>`;
    fs.sort((a, b) => a.h - b.h); const w = fs[0];
    return `<p class="zone ${w.h === 0 ? "z-no" : "z-lim"}">${w.h === 0 ? "🔴" : "🟠"} <strong>${w.h === 0 ? T("Flying forbidden here", "Vol interdit ici") : T(`Max height ${w.h} m here`, `Hauteur max ${w.h} m ici`)}</strong>${w.rem ? `<br><small>${esc(w.rem)}</small>` : ""}</p>`;
  }
  async function weather(lat, lng) {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&current=temperature_2m,precipitation,wind_speed_10m,wind_gusts_10m,weather_code&daily=sunset&timezone=auto&forecast_days=1&wind_speed_unit=kmh`);
    if (!r.ok) throw new Error("wx"); const j = await r.json(), c = j.current;
    const rain = c.precipitation > 0.2 || c.weather_code >= 51, fog = c.weather_code === 45 || c.weather_code === 48;
    const v = rain || fog || c.wind_gusts_10m >= 38 ? ["🔴", rain ? T("Not great: rain", "Pas idéal : pluie") : fog ? T("Not great: fog", "Pas idéal : brouillard") : T("Too windy for most drones", "Trop de vent pour la plupart des drones")]
      : c.wind_gusts_10m >= 28 ? ["🟠", T("Careful, gusts", "Prudence, rafales")] : ["🟢", T("Good weather to fly", "Bonne météo pour voler")];
    const sunset = j.daily && j.daily.sunset && j.daily.sunset[0] ? j.daily.sunset[0].slice(11, 16) : "";
    return `<p class="wx">${v[0]} <strong>${v[1]}</strong><br><small>${Math.round(c.temperature_2m)}°C · ${T("wind", "vent")} ${Math.round(c.wind_speed_10m)} km/h · ${T("gusts", "rafales")} ${Math.round(c.wind_gusts_10m)} km/h${sunset ? ` · ${T("sunset", "coucher du soleil")} ${sunset}` : ""}</small><br><small class="muted">${T("Right now, indicative", "En ce moment, indicatif")} · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></small></p>`;
  }
  // Premium: hour-by-hour drone weather (wind at 120 m, gusts, rain) + solar activity for GPS
  let proState = null; const proGet = async () => proState || (proState = await FL.premium.get());
  async function proWeather(lat, lng) {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&hourly=wind_speed_120m,wind_gusts_10m,precipitation_probability&forecast_hours=12&timezone=auto&wind_speed_unit=kmh`);
    if (!r.ok) throw new Error("wx"); const j = await r.json(), h = j.hourly;
    let kp = null;
    try { const k = await (await fetch("https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json")).json();
      const now = Date.now(), rows = k.slice(1).filter(x => new Date(x[0].replace(" ", "T") + "Z").getTime() <= now); kp = rows.length ? +rows[rows.length - 1][1] : null; } catch (e) {}
    const cells = h.time.map((tm, i) => {
      const w = Math.round(h.wind_speed_120m[i]), g = Math.round(h.wind_gusts_10m[i]), p = h.precipitation_probability[i] ?? 0;
      const v = g >= 38 || w >= 45 || p >= 60 ? "bad" : g >= 28 || w >= 36 || p >= 30 ? "limit" : "good";
      return `<li class="wx-h wx-${v}"><b>${tm.slice(11, 13)}h</b><i title="${t("wx" + v[0].toUpperCase() + v.slice(1))}"></i><span>${w}<small>km/h</small></span><span class="g">${g}</span><span class="r">${p}%</span></li>`;
    }).join("");
    return `<p class="wx-legend"><span><span class="u">km/h</span> <span>${t("wxAlt")}</span></span><span><span aria-hidden="true">↯</span> <span>${t("wxGust")}</span></span><span><span aria-hidden="true">💧</span> <span>${t("wxRain")}</span></span></p>
      <ul class="wx-hours">${cells}</ul>
      <p class="wx-keys"><span class="wx-good"><i></i>${t("wxGood")}</span> <span class="wx-limit"><i></i>${t("wxLimit")}</span> <span class="wx-bad"><i></i>${t("wxBad")}</span></p>
      ${kp !== null ? `<p class="small"><strong><span>${t("wxKp")}</span> : ${kp.toLocaleString(FL.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong> – <span>${kp >= 5 ? t("wxKpBad") : t("wxKpOk")}</span></p>` : ""}
      <p class="note">${t("wxNote")}</p>
      ${FL.sunBlock ? `<h4 class="sun-h"><span aria-hidden="true">☀️</span> <span>${t("hrLight")}</span></h4>${FL.sunBlock(lat, lng, new Date(), j.utc_offset_seconds)}` : ""}`;
  }
  const gmaps = (lat, lng) => `<a class="btn ghost sm" href="https://www.google.com/maps/search/?api=1&query=${lat.toFixed(5)},${lng.toFixed(5)}" target="_blank" rel="noopener">${T("Open in Google Maps", "Ouvrir dans Google Maps")} ↗</a>
    <a class="btn ghost sm" href="https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(5)},${lng.toFixed(5)}" target="_blank" rel="noopener">${T("Directions", "Itinéraire")} ↗</a>`;
  async function pointView(ll) {
    current = null; nearAt = null; pane = "point";
    if (location.hash) history.replaceState(null, "", location.pathname);
    if (ptMarker) ptMarker.remove();
    ptMarker = L.circleMarker(ll, { radius: 7, color: "#111827", weight: 3, fillColor: "#fff", fillOpacity: 1, bubblingMouseEvents: false }).addTo(map);
    await loadCities();
    const city = nearestCity(ll.lat, ll.lng), cc = city ? city.cc : null, c = cc ? FL.countryFor(cc) : null;
    side.innerHTML = `<button class="back" type="button" data-act="list">← ${t("topSpots")}</button>
      <h2>${T("This place", "Cet endroit")}</h2>
      <p class="muted">${city ? `${T("Near", "Près de")} ${esc(FL.lang === "fr" && city.fr ? city.fr : city.n)}${c && c.name ? ` (${esc(tr(c.name))})` : ""} · ` : ""}${ll.lat.toFixed(4)}, ${ll.lng.toFixed(4)}</p>
      <h3>${T("Can I fly here?", "Peut-on voler ici ?")}</h3><div class="pt-zone"><p class="muted">${T("Checking…", "Vérification…")}</p></div>
      <h3>${T("Weather for flying", "Météo pour voler")}</h3><div class="pt-wx"><p class="muted">${T("Loading…", "Chargement…")}</p></div>
      <div class="row-actions">${gmaps(ll.lat, ll.lng)}<button class="btn sm" type="button" data-act="addhere">+ ${t("addSpot")}</button></div>
      ${c && c.slug ? `<div class="rules-box"><a class="pro-btn" href="${FL.langRoot}here.html?lat=${ll.lat}&lng=${ll.lng}"><span aria-hidden="true">📍</span> <span>${t("hrLockT")}</span> <span class="pro-star" aria-hidden="true">★</span></a><a href="${FL.langRoot}countries/${c.slug}.html">${t("countryRules")} ${esc(tr(c.name))} →</a>${c.map ? `<a href="${esc(c.map.url)}" target="_blank" rel="noopener">${t("officialMap")} ↗</a>` : ""}</div>` : ""}
      <p class="note">${T("Indicative only: always check the official map and temporary restrictions before flying.", "Indicatif : vérifie toujours la carte officielle et les restrictions temporaires avant de voler.")}</p>`;
    side.dataset.lat = ll.lat; side.dataset.lng = ll.lng; FL.reveal(side);
    const zEl = side.querySelector(".pt-zone"), wEl = side.querySelector(".pt-wx");
    const offline = `<p class="muted">${T("Not available right now (no connection to the official service).", "Indisponible pour le moment (pas de connexion au service officiel).")}</p>`;
    if (cc === "FR" || (!cc && inBox([[41.2, -5.5], [51.2, 9.8]], ll.lat, ll.lng))) zoneFR(ll.lat, ll.lng).then(h => { zEl.innerHTML = h; }).catch(() => { zEl.innerHTML = offline; });
    else if (cc === "CH" || cc === "DE") zEl.innerHTML = `<p class="muted">${T("The official zones of this country are shown on the map (coloured areas). Tap the official map for details.", "Les zones officielles de ce pays sont affichées sur la carte (zones colorées). Ouvre la carte officielle pour le détail.")}</p>`;
    else zEl.innerHTML = `<p class="muted">${T("We don't show this country's zones yet. Check its official map before flying.", "Nous n'affichons pas encore les zones de ce pays. Vérifie sa carte officielle avant de voler.")}</p>`;
    weather(ll.lat, ll.lng).then(h => { wEl.innerHTML = h; }).catch(() => { wEl.innerHTML = offline; });
  }

  const stars = n => "★".repeat(n || 0) + "☆".repeat(5 - (n || 0));
  const passes = s => {
    const ty = filt.querySelector("[name=type]").value, lg = filt.querySelector("[name=legal]").value, rt = +filt.querySelector("[name=rating]").value;
    return (!ty || s.type === ty) && (!lg || s.legal === lg) && (!rt || (s.rating || 0) >= rt);
  };
  function drawMarkers() {
    Object.values(markers).forEach(m => m.remove()); markers = {};
    spots.filter(passes).forEach(s => {
      const m = L.circleMarker([s.lat, s.lng], { radius: 8, color: "#fff", weight: 2, fillColor: LEGAL[s.legal] || LEGAL.check, fillOpacity: 1, bubblingMouseEvents: false }).addTo(map);
      m.bindTooltip(esc(s.title)); m.on("click", () => openSpot(s.id)); markers[s.id] = m;
    });
  }
  const activeFilters = () => ["type", "legal"].filter(n => filt.querySelector(`[name=${n}]`).value).length + (+filt.querySelector("[name=rating]").value ? 1 : 0);
  const km = m => { const k = m / 1000; return k < 10 ? k.toFixed(1).replace(".", FL.lang === "fr" ? "," : ".") + " km" : Math.round(k) + " km"; };
  const item = (s, extra) => `
      <li><button type="button" data-open="${s.id}">
        ${s.photo_urls && s.photo_urls[0] ? `<img src="${esc(s.photo_urls[0])}" alt="" loading="lazy">` : `<span class="ph" style="background:${LEGAL[s.legal]}"></span>`}
        <span><strong>${esc(s.title)}</strong><small>${esc(s.place_name || "")}${extra ? " · <b>" + extra + "</b>" : ""}</small><small>${stars(s.rating)} · ♥ ${s.like_count || 0}${s.sample ? " · " + t("sample") : ""}</small></span>
      </button></li>`;
  function listView() {
    current = null; shown = null; pane = "list"; if (ptMarker) { ptMarker.remove(); ptMarker = null; } history.replaceState(null, "", location.pathname);
    const nf = activeFilters();
    const fb = host.querySelector("[data-act=filters]");
    fb.textContent = t("filters") + (nf ? ` · ${nf}` : ""); fb.classList.toggle("ghost", !nf);
    const ok = spots.filter(passes);
    const reset = nf ? `<button class="btn ghost sm" type="button" data-act="resetfilters">${T("Reset filters", "Réinitialiser les filtres")}</button>` : "";
    if (nearAt) {
      const near = ok.map(s => ({ s, d: map.distance(nearAt, [s.lat, s.lng]) })).sort((a, b) => a.d - b.d).slice(0, 20);
      side.innerHTML = `<div class="side-head"><h2>${T("Closest spots", "Spots les plus proches")}</h2><button class="back" type="button" data-act="clearnear">✕ ${T("Close", "Fermer")}</button></div>` +
        (nf ? `<p class="muted">${T("With your filters", "Avec tes filtres")} (${nf}) ${reset}</p>` : "") +
        (near.length ? `<ol class="spot-list">${near.map(x => item(x.s, T(`${km(x.d)} away`, `à ${km(x.d)}`))).join("")}</ol>` : `<p class="muted">${T("No spot matches.", "Aucun spot ne correspond.")}</p>`);
      return;
    }
    const b = map.getBounds();
    const vis = ok.filter(s => b.contains([s.lat, s.lng])).sort((a, b2) => (b2.like_count || 0) - (a.like_count || 0) || (b2.rating || 0) - (a.rating || 0)).slice(0, 30);
    const count = `<p class="muted count">${vis.length} spot${vis.length > 1 ? "s" : ""} ${T("in this area", "dans cette zone")}${nf ? T(" with your filters", " avec tes filtres") : ""} · ${ok.length} ${T("in total", "au total")} ${reset}</p>`;
    side.innerHTML = `<h2>${t("topSpots")}</h2>` + count + (vis.length ? `<ol class="spot-list">${vis.map(s => item(s)).join("")}</ol>` :
      `<p class="muted">${nf ? T("No spot matches your filters in this area. Zoom out or change the filters.", "Aucun spot ne correspond à tes filtres dans cette zone. Dézoome ou change les filtres.") : t("noSpots")}</p>`);
  }
  function ytId(u) { const m = String(u || "").match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/); return m ? m[1] : null; }

  async function openSpot(id) {
    const s = await st.getSpot(id); if (!s) return listView();
    current = s; pane = "spot"; if (ptMarker) { ptMarker.remove(); ptMarker = null; }
    history.replaceState(null, "", "#spot-" + id);
    map.panTo([s.lat, s.lng]);
    const [liked, comments] = await Promise.all([st.hasLiked(id), st.listComments(id)]);
    const fav = favs.includes(id);
    const c = s.country_iso2 ? FL.countryFor(s.country_iso2) : null;
    const yt = ytId(s.video_url);
    side.innerHTML = `
      <button class="back" type="button" data-act="list">← ${t("topSpots")}</button>
      ${s.photo_urls && s.photo_urls.length ? `<div class="gallery">${s.photo_urls.map(u => `<img src="${esc(u)}" alt="${esc(s.title)}" loading="lazy">`).join("")}</div>` : ""}
      <h2>${esc(s.title)}</h2>
      <p class="muted">${esc(s.place_name || "")}${s.author_name ? ` · ${t("by")} ${esc(s.author_name)}` : ""}${s.sample ? ` · ${t("sample")}` : ""}</p>
      <p><span class="pill" style="background:${LEGAL[s.legal]}">${t("l_" + s.legal)}</span> <span class="pill ghost">${t("t_" + (s.type || "other"))}</span> <span class="stars" title="${t("rating")}">${stars(s.rating)}</span></p>
      <div class="row-actions">
        <button class="btn ${liked ? "" : "ghost"}" type="button" data-act="like">♥ ${liked ? t("liked") : t("like")} · ${s.like_count || 0}</button>
        <button class="btn ${fav ? "" : "ghost"}" type="button" data-act="fav">${fav ? "★ " + t("faved") : "☆ " + t("fav")}</button>
        ${st.user() && st.user().id === s.user_id ? `<label class="btn ghost file">${t("addPhotos")}<input type="file" accept="image/*" multiple data-act="photos" hidden></label>` : ""}
      </div>
      ${s.description ? `<p>${esc(s.description)}</p>` : ""}
      ${s.access ? `<p><strong>${t("access")} :</strong> ${esc(s.access)}</p>` : ""}
      ${s.best_time ? `<p><strong>${t("bestTime")} :</strong> ${esc(s.best_time)}</p>` : ""}
      ${yt ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="Video" allowfullscreen loading="lazy"></iframe></div>` : s.video_url ? `<p><a class="btn ghost" href="${esc(s.video_url)}" target="_blank" rel="noopener">▶ Video</a></p>` : ""}
      <div class="row-actions">${gmaps(s.lat, s.lng)}<button class="btn ghost sm" type="button" data-act="share">↗ ${T("Share", "Partager")}</button></div>
      <div class="share-box" hidden></div>
      <h3>${T("Weather for flying", "Météo pour voler")}</h3><div class="pt-wx"><p class="muted">${T("Loading…", "Chargement…")}</p></div>
      ${FL.premium.on ? `<h3><span class="pro-star" aria-hidden="true">★</span> ${t("wxPro")}</h3><div class="pro-wx"><p class="muted">${T("Loading…", "Chargement…")}</p></div>` : ""}
      ${c && c.slug ? `<div class="rules-box"><a class="pro-btn" href="${FL.langRoot}here.html?lat=${s.lat}&lng=${s.lng}"><span aria-hidden="true">📍</span> <span>${t("hrLockT")}</span> <span class="pro-star" aria-hidden="true">★</span></a><a href="${FL.langRoot}countries/${c.slug}.html">${t("countryRules")} ${esc(tr(c.name))} →</a>${c.map ? `<a href="${esc(c.map.url)}" target="_blank" rel="noopener">${t("officialMap")} ↗</a>` : ""}</div>` : ""}
      <h3>${t("comments")} (${comments.length})</h3>
      <ul class="comments">${comments.map(k => `<li><strong>${esc(k.author_name)}</strong> ${esc(k.body)}</li>`).join("")}</ul>
      <form class="comment-form"><input name="body" maxlength="500" placeholder="${t("addComment")}" required><button class="btn" type="submit">${t("send")}</button></form>
      <details class="report"><summary>⚑ ${t("report")}</summary>
        ${["illegal", "inappropriate", "spam", "wrong"].map(r => `<button class="btn ghost" type="button" data-report="${r}">${{ illegal: FL.lang === "fr" ? "Zone interdite" : "Forbidden zone", inappropriate: FL.lang === "fr" ? "Contenu inapproprié" : "Inappropriate", spam: "Spam", wrong: FL.lang === "fr" ? "Mauvaise info" : "Wrong info" }[r]}</button>`).join("")}
      </details>`;
    if (shown !== id) { shown = id; FL.reveal(side); }
    const wEl = side.querySelector(".pt-wx");
    if (wEl) weather(s.lat, s.lng).then(h => { if (current && current.id === id) wEl.innerHTML = h; })
      .catch(() => { wEl.innerHTML = `<p class="muted">${T("Not available right now.", "Indisponible pour le moment.")}</p>`; });
    const pEl = side.querySelector(".pro-wx");
    if (pEl) proGet().then(pro => {
      if (!pro.active) { pEl.innerHTML = FL.premium.lock(t("wxPro"), t("wxLockTxt")); return; }
      return proWeather(s.lat, s.lng).then(h => { if (current && current.id === id) pEl.innerHTML = h; });
    }).catch(() => { pEl.innerHTML = `<p class="muted">${T("Not available right now.", "Indisponible pour le moment.")}</p>`; });
  }
  const loginFirst = () => { if (!st.user()) { location.href = FL.langRoot + "account.html?next=" + encodeURIComponent(location.pathname.split("/").pop() + location.hash); return true; } return false; };

  side.addEventListener("click", async e => {
    const o = e.target.closest("[data-open]"); if (o) return openSpot(o.dataset.open);
    const a = e.target.closest("[data-act]"); const rep = e.target.closest("[data-report]");
    if (rep && current) { if (loginFirst()) return; try { await st.report(current.id, rep.dataset.report); } catch (err) { return alertMsg(err); } rep.closest("details").innerHTML = `<p class="muted">${t("reported")}</p>`; return; }
    if (a && a.dataset.act === "clearnear") { nearAt = null; if (meDot) { meDot.remove(); meDot = null; } return listView(); }
    if (a && a.dataset.act === "resetfilters") return resetFilters();
    if (a && a.dataset.act === "share" && current) {
      const url = location.origin + location.pathname + "#spot-" + current.id, title = current.title + " – CanIDrone";
      const text = T(`Drone spot: ${current.title} (${current.place_name || ""})`, `Spot drone : ${current.title} (${current.place_name || ""})`);
      if (navigator.share) { navigator.share({ title, text, url }).catch(() => {}); return; }
      const box = side.querySelector(".share-box"); if (!box.hidden) { box.hidden = true; return; } box.hidden = false;
      box.innerHTML = `<a class="btn ghost sm" href="https://wa.me/?text=${encodeURIComponent(text + " " + url)}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn ghost sm" href="mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text + "\n" + url)}">E-mail</a>
        <button class="btn ghost sm" type="button" data-act="copylink">${T("Copy link", "Copier le lien")}</button>`;
      box.dataset.url = url; return;
    }
    if (a && a.dataset.act === "copylink") {
      const box = side.querySelector(".share-box");
      try { await navigator.clipboard.writeText(box.dataset.url); a.textContent = T("Link copied ✓", "Lien copié ✓"); } catch (er) { prompt("", box.dataset.url); }
      return;
    }
    if (a && a.dataset.act === "addhere") { if (loginFirst()) return; placing = true; host.classList.add("placing"); if (ptMarker) { ptMarker.remove(); ptMarker = null; } map.fire("click", { latlng: L.latLng(+side.dataset.lat, +side.dataset.lng) }); return; }
    if (!a || !current && a.dataset.act !== "list") return;
    if (a.dataset.act === "list") { if (ptMarker) { ptMarker.remove(); ptMarker = null; } return listView(); }
    if (loginFirst()) return;
    try {
      if (a.dataset.act === "like") { await st.like(current.id); await reload(); openSpot(current.id); }
      if (a.dataset.act === "fav") { await st.toggleFav(current.id); favs = await st.listFavs(); openSpot(current.id); }
    } catch (err) { alertMsg(err); }
  });
  side.addEventListener("change", async e => {
    if (e.target.dataset.act === "photos" && current) { if (loginFirst()) return; try { await st.addPhotos(current.id, e.target.files); await reload(); openSpot(current.id); } catch (err) { alertMsg(err); } }
  });
  side.addEventListener("submit", async e => {
    e.preventDefault(); if (!current || loginFirst()) return;
    try { await st.comment(current.id, e.target.body.value); openSpot(current.id); } catch (err) { alertMsg(err); }
  });
  function alertMsg(err, before) {
    const m = err.message === "moderation" ? T("This text is not allowed.", "Ce texte n'est pas accepté.")
      : err.message === "banned" ? T("Your account can no longer publish. If you think it is a mistake, write to canidrone@gmail.com.", "Ton compte ne peut plus publier. Si tu penses que c'est une erreur, écris à canidrone@gmail.com.")
      : T("Something went wrong, try again.", "Un problème est survenu, réessaie.");
    console.warn("spots:", err.message); side.querySelectorAll(":scope > .err").forEach(x => x.remove());
    if (before) before.insertAdjacentHTML("beforebegin", `<p class="err" role="alert">${esc(m)}</p>`); else { side.insertAdjacentHTML("afterbegin", `<p class="err" role="alert">${esc(m)}</p>`); side.firstElementChild.scrollIntoView({ block: "nearest" }); }
  }

  // ----- search: built-in list of cities, countries and spots (works offline), then OpenStreetMap as a last resort -----
  const form = host.querySelector(".sb-search"), qIn = form.q, sugg = form.querySelector(".sb-sugg");
  let results = [], active = -1;
  function loadCities() {
    if (CITIES || citiesP) return citiesP || Promise.resolve();
    citiesP = fetch(FL.root + "assets/cities.txt").then(r => r.text()).then(txt => {
      CITIES = txt.split("\n").map((l, i) => { const [n, cc, la, ln, fr] = l.split("|"); return { n, cc, la: +la, ln: +ln, fr: fr || "", k: norm(n), kf: fr ? norm(fr) : "", r: i }; });
      map.attributionControl.addAttribution('<a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a>');
    }).catch(() => { CITIES = []; });
    return citiesP;
  }
  function find(q) {
    const k = norm(q); if (k.length < 2) return [];
    const starts = x => { const n = norm(x); return n.startsWith(k) || n.includes(" " + k); };
    const countries = FL.countryIndex.filter(c => c.bb && (norm(c.name.fr).startsWith(k) || norm(c.name.en).startsWith(k))).slice(0, 2)
      .map(c => ({ kind: "country", icon: "🌍", label: tr(c.name), sub: T("Country", "Pays"), c }));
    const sp = x => ({ kind: "spot", icon: "📍", label: x.title, sub: x.place_name || "", x });
    const spotsTitle = spots.filter(x => starts(x.title)).slice(0, 3).map(sp);
    const spotsPlace = spots.filter(x => !starts(x.title) && norm(x.place_name).includes(k)).slice(0, 2).map(sp);
    let cities = [];
    if (CITIES) {
      const exact = [], pre = [], inside = [];
      for (const c of CITIES) {
        const keys = c.kf ? [c.k, c.kf] : [c.k];
        if (keys.some(x => x === k)) exact.push(c);
        else if (keys.some(x => x.startsWith(k))) { if (pre.length < 8) pre.push(c); }
        else if (inside.length < 4 && k.length >= 4 && keys.some(x => x.includes(" " + k))) inside.push(c);
        if (exact.length >= 4 && pre.length >= 8) break;
      }
      cities = [...exact, ...pre, ...inside].map(c => ({ kind: "city", icon: "🏙️", label: FL.lang === "fr" && c.fr ? c.fr : c.n, sub: CNAME[c.cc] ? tr(CNAME[c.cc].name) : c.cc, c }));
    }
    return [...countries, ...spotsTitle, ...cities.slice(0, 8 - countries.length - spotsTitle.length - Math.min(spotsPlace.length, 1)), ...spotsPlace].slice(0, 8);
  }
  function showSugg() {
    results = find(qIn.value); active = results.length ? 0 : -1;
    if (!results.length) { sugg.hidden = true; return; }
    sugg.innerHTML = results.map((r, i) => `<li role="option" data-i="${i}" class="${i === active ? "on" : ""}"><span class="ic">${r.icon}</span><span><strong>${esc(r.label)}</strong><small>${esc(r.sub)}</small></span></li>`).join("");
    sugg.hidden = false;
  }
  function go(r) {
    sugg.hidden = true; nearAt = null; qIn.value = r.label; qIn.blur();
    if (r.kind === "spot") { map.setView([r.x.lat, r.x.lng], 12); openSpot(r.x.id); return; }
    if (r.kind === "country") { const [w, s2, e, n] = r.c.bb; map.fitBounds([[s2, w], [n, e]], { padding: [10, 10] }); return; }
    map.setView([r.c.la, r.c.ln], r.c.r < 400 ? 11 : 12);
  }
  let deb;
  qIn.addEventListener("focus", () => { loadCities(); });
  qIn.addEventListener("input", () => { clearTimeout(deb); deb = setTimeout(() => loadCities().then(showSugg), 80); });
  qIn.addEventListener("keydown", e => {
    if (sugg.hidden || !results.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); active = (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
      sugg.querySelectorAll("li").forEach((li, i) => li.classList.toggle("on", i === active));
    } else if (e.key === "Escape") sugg.hidden = true;
  });
  qIn.addEventListener("blur", () => setTimeout(() => { sugg.hidden = true; }, 150));
  sugg.addEventListener("mousedown", e => { const li = e.target.closest("li"); if (li) { e.preventDefault(); go(results[+li.dataset.i]); } });
  form.addEventListener("submit", async e => {
    e.preventDefault(); const q = qIn.value.trim(); if (!q) return;
    await loadCities(); results = find(q);
    if (results.length) return go(results[Math.max(active, 0)]);
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=${FL.lang}&q=${encodeURIComponent(q)}`).then(r => r.json());
      if (r[0]) { nearAt = null; const bb = r[0].boundingbox.map(Number); map.fitBounds([[bb[0], bb[2]], [bb[1], bb[3]]], { maxZoom: 13 }); return; }
    } catch (err) { /* offline or blocked */ }
    current = null; pane = "msg";
    side.innerHTML = `<button class="back" type="button" data-act="list">← ${t("topSpots")}</button><p class="err">${T(`No result for “${esc(q)}”.`, `Aucun résultat pour « ${esc(q)} ».`)}</p><p class="muted">${T("Try a nearby town, a region or a country.", "Essaie une ville proche, une région ou un pays.")}</p>`;
  });

  // ----- near me -----
  map.on("locationfound", e => {
    nearAt = e.latlng;
    if (meDot) meDot.remove();
    meDot = L.circleMarker(e.latlng, { radius: 8, color: "#fff", weight: 3, fillColor: "#2b7de9", fillOpacity: 1, bubblingMouseEvents: false }).addTo(map).bindTooltip(T("You are here", "Tu es ici"));
    const close = spots.filter(passes).map(x => ({ x, d: map.distance(e.latlng, [x.lat, x.lng]) })).sort((a, b) => a.d - b.d)[0];
    if (close && close.d < 300000) map.fitBounds(L.latLngBounds([e.latlng, [close.x.lat, close.x.lng]]), { padding: [40, 40], maxZoom: 11 });
    else map.setView(e.latlng, 9);
    listView();
  });
  map.on("locationerror", e => {
    const denied = e.code === 1; current = null; pane = "msg";
    side.innerHTML = `<button class="back" type="button" data-act="list">← ${t("topSpots")}</button><h2>${t("nearMe")}</h2>
      <p class="err">${denied ? T("Your position is blocked.", "Ta position est bloquée.") : T("We couldn't find your position.", "Impossible de trouver ta position.")}</p>
      <p class="muted">${denied ? T("Allow location for this site in your browser (the icon next to the address bar), then try again. Or type your town in the search bar.", "Autorise la localisation pour ce site dans ton navigateur (l'icône à côté de l'adresse), puis réessaie. Ou tape ta ville dans la barre de recherche.") : T("Check that location is turned on, or type your town in the search bar.", "Vérifie que la localisation est activée, ou tape ta ville dans la barre de recherche.")}</p>`;
    qIn.focus();
  });
  function locate() {
    if (!navigator.geolocation) return map.fire("locationerror", { code: 2 });
    current = null; pane = "msg";
    side.innerHTML = `<h2>${t("nearMe")}</h2><p class="muted">${T("Finding your position…", "Recherche de ta position…")}</p>`;
    map.locate({ setView: false, timeout: 10000, maximumAge: 60000, enableHighAccuracy: false });
  }

  // ----- filters -----
  function resetFilters() { filt.querySelectorAll("select").forEach(x => x.selectedIndex = 0); drawMarkers(); listView(); }
  host.querySelector(".spots-bar").addEventListener("click", e => {
    const a = e.target.closest("[data-act]"); if (!a) return;
    if (a.dataset.act === "filters") { filt.hidden = !filt.hidden; a.setAttribute("aria-expanded", String(!filt.hidden)); if (!filt.hidden) filt.querySelector("select").focus(); }
    if (a.dataset.act === "near") locate();
    if (a.dataset.act === "add") { if (loginFirst()) return; if (placing) return stopPlacing(); placing = true; hint.hidden = false; host.classList.add("placing"); }
  });
  filt.addEventListener("click", e => { if (e.target.closest("[data-act=resetfilters]")) resetFilters(); });
  hint.addEventListener("click", e => { if (e.target.closest("[data-act=cancelplace]")) stopPlacing(); });
  function stopPlacing() { placing = false; hint.hidden = true; host.classList.remove("placing"); if (tempPin) { tempPin.remove(); tempPin = null; } }
  filt.addEventListener("change", () => { drawMarkers(); listView(); });
  map.on("moveend", () => { if (pane === "list") listView(); }); // moving the map only refreshes the list, it never closes an open sheet

  // ----- add spot -----
  const dlg = document.createElement("dialog"); dlg.className = "spot-dialog"; document.body.appendChild(dlg);
  map.on("click", e => { if (!placing) pointView(e.latlng); });
  map.on("click", async e => {
    if (!placing) return;
    if (tempPin) tempPin.remove();
    tempPin = L.marker(e.latlng, { draggable: true, icon: L.divIcon({ className: "pin", html: "📍", iconSize: [28, 28], iconAnchor: [14, 28] }) }).addTo(map);
    let place = "", iso = "";
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&accept-language=${FL.lang}&lat=${e.latlng.lat}&lon=${e.latlng.lng}`).then(r => r.json());
      place = r.display_name ? r.display_name.split(",").slice(0, 3).join(",") : ""; iso = r.address && r.address.country_code ? r.address.country_code.toUpperCase() : "";
    } catch (err) {}
    const ctys = FL.countryIndex.slice().sort((a, b) => tr(a.name).localeCompare(tr(b.name), FL.lang));
    dlg.innerHTML = `<form method="dialog" class="spot-form">
      <h2>${t("addSpot")}</h2>
      <label>${t("title")}<input name="title" required maxlength="80"></label>
      <div class="two"><label>${t("type")}<select name="type" required>${TYPES.map(x => `<option value="${x}">${t("t_" + x)}</option>`).join("")}</select></label>
      <label>${t("legal")}<select name="legal" required>${Object.keys(LEGAL).map(x => `<option value="${x}" ${x === "check" ? "selected" : ""}>${t("l_" + x)}</option>`).join("")}</select></label></div>
      <div class="two"><label>${t("rating")}<select name="rating" required>${[5, 4, 3, 2, 1].map(n => `<option value="${n}">${stars(n)}</option>`).join("")}</select></label>
      <label>Pays / Country<select name="country"><option value="">—</option>${ctys.map(c => `<option value="${c.iso2}" ${c.iso2 === iso ? "selected" : ""}>${esc(tr(c.name))}</option>`).join("")}</select></label></div>
      <label>${FL.lang === "fr" ? "Lieu" : "Place"}<input name="place" value="${esc(place)}" maxlength="120"></label>
      <label>${t("description")}<textarea name="description" rows="3" maxlength="1000"></textarea></label>
      <div class="two"><label>${t("access")}<input name="access" maxlength="200"></label><label>${t("bestTime")}<input name="best_time" maxlength="80"></label></div>
      <label>${t("video")}<input name="video_url" type="url" placeholder="https://youtube.com/…"></label>
      <label>${t("photos")}<input name="photos" type="file" accept="image/*" multiple required></label>
      <p class="note">${t("zoneWarn")}</p>
      <div class="dlg-actions"><button class="btn ghost" value="cancel" type="submit" formnovalidate>${t("cancel")}</button><button class="btn" value="ok" type="submit">${t("publish")}</button></div>
    </form>`;
    FL.markFields(dlg);
    dlg.showModal();
  });
  // the form stays open (with what was typed) until the spot is really saved
  dlg.addEventListener("submit", async e => {
    if (!e.submitter || e.submitter.value !== "ok") return; e.preventDefault(); if (!tempPin) return dlg.close();
    const f = e.target, ll = tempPin.getLatLng(), btn = e.submitter; btn.disabled = true; dlg.querySelectorAll(".err").forEach(x => x.remove());
    try {
      const id = await st.createSpot({ title: f.elements.title.value, type: f.type.value, legal: f.legal.value, rating: +f.rating.value, country_iso2: f.country.value || null,
        place_name: f.place.value, description: f.description.value, access: f.access.value, best_time: f.best_time.value, video_url: f.video_url.value, lat: ll.lat, lng: ll.lng }, f.photos.files);
      dlg.close(); await reload(); openSpot(id);
    } catch (err) { btn.disabled = false; alertMsg(err, btn.closest(".dlg-actions")); }
  });
  dlg.addEventListener("close", stopPlacing);

  async function reload() { spots = await st.listSpots(); drawMarkers(); }
  (async () => {
    await st.ready; favs = await st.listFavs(); await reload();
    const m = location.hash.match(/^#spot-(.+)/);
    if (m) openSpot(m[1]); else listView();
    setTimeout(() => map.invalidateSize(), 200);
  })();
})();
