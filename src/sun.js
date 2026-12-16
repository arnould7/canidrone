/* Sun times for photo planning (sunrise, sunset, golden hour, blue hour), computed in the browser.
   Standard astronomical formulas (same approach as the SunCalc library); accurate to about a minute. */
(function () {
  const rad = Math.PI / 180, dayMs = 864e5, J1970 = 2440588, J2000 = 2451545, e = rad * 23.4397, J0 = 0.0009;
  const toJ = d => d.valueOf() / dayMs - 0.5 + J1970, fromJ = j => new Date((j + 0.5 - J1970) * dayMs), toDays = d => toJ(d) - J2000;
  const decl = (l, b) => Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  const meanAnom = d => rad * (357.5291 + 0.98560028 * d);
  const eclLng = M => M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + Math.PI;
  const julCycle = (d, lw) => Math.round(d - J0 - lw / (2 * Math.PI));
  const approxTransit = (Ht, lw, n) => J0 + (Ht + lw) / (2 * Math.PI) + n;
  const solarTransitJ = (ds, M, L) => J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const hourAngle = (h, phi, d) => Math.acos((Math.sin(h) - Math.sin(phi) * Math.sin(d)) / (Math.cos(phi) * Math.cos(d)));
  // Returns Date objects (or null at the poles when the sun never reaches that height)
  function times(date, lat, lng) {
    const lw = rad * -lng, phi = rad * lat, d = toDays(date), n = julCycle(d, lw), ds = approxTransit(0, lw, n);
    const M = meanAnom(ds), L = eclLng(M), dec = decl(L, 0), Jnoon = solarTransitJ(ds, M, L);
    const at = h => { const w = hourAngle(h * rad, phi, dec); if (isNaN(w)) return [null, null];
      const Jset = solarTransitJ(approxTransit(w, lw, n), M, L), Jrise = Jnoon - (Jset - Jnoon); return [fromJ(Jrise), fromJ(Jset)]; };
    const [sunrise, sunset] = at(-0.833), [g1end, g2start] = at(6), [b1end, b2start] = at(-4), [dawn, dusk] = at(-6);
    return { noon: fromJ(Jnoon), sunrise, sunset, morningGolden: [b1end, g1end], eveningGolden: [g2start, b2start], morningBlue: [dawn, b1end], eveningBlue: [b2start, dusk] };
  }
  const FL = window.FL = window.FL || {};
  FL.sun = times;
  // Small block of photo light times, in the visitor's language (Premium)
  // offsetSec: the place's UTC offset (from the weather service), so times are local to the place, not to the visitor
  FL.sunBlock = function (lat, lng, date, offsetSec) {
    const t = FL.t, s = times(date || new Date(), lat, lng), off = typeof offsetSec === "number";
    const f = d => d ? (off ? new Date(d.getTime() + offsetSec * 1000) : d).toLocaleTimeString(document.documentElement.lang || FL.lang, { hour: "2-digit", minute: "2-digit", ...(off ? { timeZone: "UTC" } : {}) }) : "—";
    const r = a => a[0] && a[1] ? `${f(a[0])} – ${f(a[1])}` : "—";
    return `<ul class="sun-list">
      <li><span aria-hidden="true">🌅</span><span>${t("snRise")}</span><strong>${f(s.sunrise)}</strong></li>
      <li><span aria-hidden="true">✨</span><span>${t("snGoldAm")}</span><strong>${r(s.morningGolden)}</strong></li>
      <li><span aria-hidden="true">✨</span><span>${t("snGoldPm")}</span><strong>${r(s.eveningGolden)}</strong></li>
      <li><span aria-hidden="true">🌇</span><span>${t("snSet")}</span><strong>${f(s.sunset)}</strong></li>
      <li><span aria-hidden="true">🔵</span><span>${t("snBlue")}</span><strong>${r(s.eveningBlue)}</strong></li></ul>
      <p class="note">${t("snNote")}</p>`;
  };
})();
