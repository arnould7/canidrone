/* "Can I fly here?" (Premium): at one exact place, the rules for the visitor's drone, the nearest airport,
   the weather right now and the light for photos. Country found from the map shapes; airports from OurAirports. */
(function () {
  const root = document.getElementById("here-app"); if (!root || !window.FL || !FL.check) return;
  const { t, L, esc } = FL;
  let myDrones = [], own = {}, resIso = "", droneVal = "", pro = { active: false }, map, marker, point = null, shapes = null, airports = null;
  const flag = iso => /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(...[...iso].map(c => 127397 + c.charCodeAt(0))) : "";
  const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  const fmt = (x, dg = 0) => x.toLocaleString(document.documentElement.lang || FL.lang, { maximumFractionDigits: dg });
  function droneOf(v) {
    if (v && v.startsWith("u:")) { const d = myDrones.find(x => x.id === v.slice(2)); if (d) return { name: d.name, w: d.weight_g, cls: d.cls, cam: d.camera !== false }; }
    const m = FL.drones.find(x => "m:" + x.id === v) || FL.drones.find(x => x.id === "dji-mini-4-pro") || FL.drones[0];
    return { name: `${m.brand} ${m.model}`, w: m.w, cls: m.cls, cam: true };
  }
  async function loadShapes() {
    if (shapes) return shapes;
    if (!(window.d3 && d3.geoContains)) await new Promise((ok, ko) => { const s = document.createElement("script"); s.src = FL.root + "assets/vendor/d3-geo.min.js"; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
    const GJ = await (await fetch(FL.root + "assets/globe.json")).json();
    return (shapes = GJ.countries.map(c => c.g ? { iso: c.i, f: { type: "Feature", geometry: c.g } } : { iso: c.i, p: c.p }));
  }
  async function countryAt(lat, lng) {
    const S = await loadShapes(), hit = S.find(x => x.f && d3.geoContains(x.f, [lng, lat]));
    if (hit) return hit.iso;
    let best = null, bd = 60; S.forEach(x => { if (x.p) { const d = km(lat, lng, x.p[1], x.p[0]); if (d < bd) { bd = d; best = x.iso; } } }); return best;
  }
  async function nearestAirports(lat, lng) {
    if (!airports) airports = await (await fetch(FL.root + "assets/airports.json")).json();
    return airports.map(a => ({ a, d: km(lat, lng, a[0], a[1]) })).filter(x => x.d < 40).sort((x, y) => x.d - y.d).slice(0, 3);
  }
  async function weather(lat, lng) {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&current=wind_speed_10m,wind_gusts_10m,precipitation&hourly=wind_speed_120m&forecast_hours=1&timezone=auto&wind_speed_unit=kmh`);
    if (!r.ok) throw new Error("wx"); return r.json();
  }
  async function show() {
    const out = root.querySelector(".hr-out");
    if (!point) { out.innerHTML = `<p class="muted">${t("hrPick")}</p>`; return; }
    if (!pro.active) { out.innerHTML = FL.premium.lock(t("hrLockT"), t("hrLockTxt")); return; }
    out.innerHTML = `<p class="muted">…</p>`;
    const [lat, lng] = point, d = droneOf(droneVal);
    const [iso, aps] = await Promise.all([countryAt(lat, lng).catch(() => null), nearestAirports(lat, lng).catch(() => [])]);
    const c = iso && FL.countryFor(iso), ci = iso && FL.countryIndex.find(x => x.iso2 === iso);
    let rules = `<p class="muted">${t("hrNoCountry")}</p>`;
    if (c && ci) {
      const items = FL.check(c, d, resIso, own) || [], stop = items.some(x => x.state === "stop"), todos = items.filter(x => x.state === "todo");
      const st = stop || ci.verdict === "restricted" ? "stop" : todos.length === 0 ? "ready" : ci.verdict === "easy" ? "few" : "steps";
      rules = `<div class="hr-country st-${st}"><span class="pl-flag" aria-hidden="true">${flag(iso)}</span><div><strong>${esc(L(ci.name))}</strong>
        <small>${st === "stop" ? t("pStop") : todos.length === 0 ? t("pReady") : todos.length === 1 ? t("pTodo1") : t("pTodoN").replace("{n}", todos.length)}</small></div></div>
        ${todos.length && st !== "stop" ? `<ul class="hr-todos">${todos.slice(0, 4).map(x => `<li>${esc(x.title)}</li>`).join("")}</ul>` : ""}
        <p class="row-actions">${ci.slug ? `<a class="btn ghost sm" href="${FL.langRoot}countries/${ci.slug}.html">${t("countryRules")} ${esc(L(ci.name))} →</a>` : ""}${c.map ? `<a class="btn ghost sm" href="${esc(c.map.url)}" target="_blank" rel="noopener">${t("officialMap")} ↗</a>` : ""}</p>`;
    }
    const n = aps[0], lvl = !n || n.d >= 10 ? "far" : n.d < 5 ? "near" : "mid";
    const ap = `<div class="hr-ap hr-${lvl}"><p><strong>${lvl === "far" ? t("hrApFar").replace("{n}", "10") : lvl === "near" ? t("hrApNear") : t("hrApMid")}</strong></p>
      ${aps.length ? `<ul>${aps.map(x => `<li><span>✈️ ${esc(x.a[2])}${x.a[3] ? " (" + esc(x.a[3]) + ")" : ""}</span><b>${fmt(x.d, 1)} km</b></li>`).join("")}</ul>` : ""}
      <p class="note">${t("hrApNote")}</p></div>`;
    out.innerHTML = `<section class="hr-sec"><h3>${t("hrCountry")}</h3>${rules}</section>
      <section class="hr-sec"><h3>${t("hrAirport")}</h3>${ap}</section>
      <section class="hr-sec"><h3>${t("hrWeather")}</h3><div class="hr-wx"><p class="muted">…</p></div></section>
      <section class="hr-sec"><h3><span aria-hidden="true">☀️</span> <span>${t("hrLight")}</span></h3>
        <div class="checker-form"><label>${t("lbDate")}<input type="date" name="sundate" value="${new Date().toISOString().slice(0, 10)}"></label></div><div class="hr-sun"></div></section>`;
    let off; const sunEl = out.querySelector(".hr-sun"), dateIn = out.querySelector("[name=sundate]");
    const drawSun = () => { const dt = dateIn.value ? new Date(dateIn.value + "T12:00:00Z") : new Date(); sunEl.innerHTML = FL.sunBlock(lat, lng, dt, off); };
    dateIn.onchange = drawSun; drawSun();
    weather(lat, lng).then(j => {
      off = j.utc_offset_seconds; drawSun();
      const w = Math.round(j.current.wind_speed_10m), g = Math.round(j.current.wind_gusts_10m), p = j.current.precipitation, w120 = Math.round((j.hourly && j.hourly.wind_speed_120m && j.hourly.wind_speed_120m[0]) || w);
      const v = g >= 38 || w120 >= 45 || p >= 1 ? "bad" : g >= 28 || w120 >= 36 || p > 0 ? "limit" : "good";
      out.querySelector(".hr-wx").innerHTML = `<p class="wx-now wx-${v}"><i></i><strong>${t("wx" + v[0].toUpperCase() + v.slice(1))}</strong></p>
        <ul class="sun-list"><li><span aria-hidden="true">🌬️</span><span>${t("wxAlt").replace(/\d+/, "120")}</span><strong>${w120} km/h</strong></li><li><span aria-hidden="true">↯</span><span>${t("wxGust")}</span><strong>${g} km/h</strong></li><li><span aria-hidden="true">💧</span><span>${t("wxRain")}</span><strong>${fmt(p, 1)} mm</strong></li></ul>`;
    }).catch(() => { out.querySelector(".hr-wx").innerHTML = `<p class="muted">${FL.lang === "fr" ? "Indisponible pour le moment." : "Not available right now."}</p>`; });
  }
  function setPoint(lat, lng, zoom) {
    point = [lat, lng];
    if (marker) marker.setLatLng(point); else marker = window.L.marker(point).addTo(map);
    if (zoom) map.setView(point, 13);
    show();
  }
  (async function init() {
    const st = FL.store; await st.ready;
    if (st.user()) { let certs = [], prof = null; try { [certs, myDrones, prof] = await Promise.all([st.listCerts(), st.listDrones(), st.getProfile().catch(() => null)]); } catch (e) {} own = FL.ownCerts(certs); resIso = (prof && prof.residence) || ""; }
    if (!resIso) resIso = document.documentElement.lang === "pt-BR" ? "BR" : { fr: "FR", es: "ES", de: "DE", it: "IT", pt: "PT" }[FL.lang] || "GB";
    pro = await FL.premium.get();
    let saved = ""; try { saved = localStorage.getItem("cid_map_drone") || ""; } catch (e) {}
    droneVal = (saved && (saved.startsWith("m:") ? FL.drones.some(m => "m:" + m.id === saved) : myDrones.some(d => "u:" + d.id === saved))) ? saved : myDrones.length ? "u:" + myDrones[0].id : "m:dji-mini-4-pro";
    root.innerHTML = `<form class="checker-form" onsubmit="return false"><label>${t("plDrone")}<select name="drone">${myDrones.length ? `<optgroup label="${esc(t("myDrones"))}">${myDrones.map(d => `<option value="u:${esc(d.id)}">${esc(d.name)}</option>`).join("")}</optgroup>` : ""}
        <optgroup label="${esc(t("models"))}">${FL.drones.map(m => `<option value="m:${esc(m.id)}">${esc(m.brand + " " + m.model)}</option>`).join("")}</optgroup></select></label></form>
      <p class="row-actions"><button class="btn" type="button" data-loc>📍 <span>${t("hrUseLoc")}</span></button></p><p class="muted small">${t("hrOrTap")}</p>
      <div id="heremap" class="here-map"></div><p class="hr-err err" hidden></p><div class="hr-out" aria-live="polite"></div>`;
    const f = root.querySelector("form"); f.drone.value = droneVal;
    f.drone.onchange = () => { droneVal = f.drone.value; try { localStorage.setItem("cid_map_drone", droneVal); } catch (e) {} show(); };
    map = window.L.map("heremap", { worldCopyJump: true }).setView([46.5, 6], 4);
    window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
    map.on("click", e => setPoint(e.latlng.lat, ((e.latlng.lng + 540) % 360) - 180));
    root.querySelector("[data-loc]").onclick = () => {
      const err = root.querySelector(".hr-err"); err.hidden = true;
      if (!navigator.geolocation) { err.hidden = false; err.textContent = t("hrLocErr"); return; }
      navigator.geolocation.getCurrentPosition(p => setPoint(p.coords.latitude, p.coords.longitude, true), () => { err.hidden = false; err.textContent = t("hrLocErr"); }, { enableHighAccuracy: true, timeout: 10000 });
    };
    const q = new URLSearchParams(location.search), la = parseFloat(q.get("lat")), lo = parseFloat(q.get("lng"));
    if (!isNaN(la) && !isNaN(lo)) setPoint(la, lo, true); else show();
  })();
})();
