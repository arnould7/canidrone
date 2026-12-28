/* Where to go: every country ranked for the visitor's drone, papers and country of residence, and the globe coloured for them. */
(function () {
  const root = document.getElementById("planner-app"); if (!root || !window.FL || !FL.check) return;
  const { t, L, esc } = FL, fr = FL.lang === "fr", T = (en, f) => (fr ? f : en), out = document.getElementById("planner-out");
  const REG = { eu: "AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA XK",
    me: "AE BH IL IQ IR JO KW LB OM PS QA SA SY TR YE",
    as: "AF AM AZ BD BN BT CN GE HK ID IN IO JP KG KH KP KR KZ LA LK MM MN MO MV MY NP PH PK SG TH TJ TL TM TW UZ VN CC CX",
    af: "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW",
    na: "AG AI AW BB BL BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PM PR SV SX TC TT US VC VG VI UM",
    sa: "AR BO BR CL CO EC FK GF GY PE PY SR UY VE GS BV",
    oc: "AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV VU WF WS HM AQ TF" };
  const region = {}; Object.entries(REG).forEach(([k, v]) => v.split(" ").forEach(i => region[i] = k));
  // same words and colours as on the home map; "ready" is the one extra group: nothing at all to do with this drone and these papers
  const ORDER = ["ready", "few", "steps", "ask", "stop"], LEG = { ready: "pLegReady", few: "pLegFew", steps: "pLegSteps", ask: "pLegAsk", stop: "pLegStop" }, TOK = { ready: "ready", few: "go", steps: "step", ask: "unk", stop: "ban" }, MAX = 12;
  let me = { mine: [], own: {}, residence: "" }, reg = new URLSearchParams(location.search).get("r"), showStop = false, G = null, state = {}, open = new Set(["ready"]), whole = new Set(), pick = null; if (!REG[reg]) reg = "all";

  root.innerHTML = `<form class="checker-form pl-form" onsubmit="return false"></form><p class="hint"></p>`;
  const f = root.querySelector("form"), hint = root.querySelector(".hint");
  out.innerHTML = `<div class="pl-tools"><div class="chips" role="group" aria-label="${esc(t("plRegion"))}">${["all", "eu", "me", "as", "af", "na", "sa", "oc"].map(k => `<button type="button" class="chip" data-reg="${k}" aria-pressed="${k === reg}">${t("rg_" + k)}</button>`).join("")}</div>
    <label class="pl-stop"><input type="checkbox" name="stop"><span>${t("plShowStop")}</span></label></div><div class="pl-res"></div>`;
  const res = out.querySelector(".pl-res");
  function fields() {
    pick = FL.droneForm(f, me.mine, me.residence); hint.textContent = Object.keys(me.own).length ? t("plCerts") : t("plNoCerts");
  }
  function rank(d) {
    const rows = []; state = {};
    FL.countryIndex.forEach(ci => {
      let items; const c = FL.countryFor(ci.iso2); try { items = FL.check(c, d, f.res.value, me.own); } catch (e) { return; }
      const a = FL.answer(c, items), needs = FL.needs(items), st = ["no", "best", "perm", "drone"].includes(a.k) ? "stop" : a.k === "ask" ? "ask" : a.n === 0 ? "ready" : ci.verdict === "easy" ? "few" : "steps";
      state[ci.iso2] = st; if (reg === "all" || region[ci.iso2] === reg) rows.push({ ci, st, a, needs });
    });
    return rows.sort((a, b) => ORDER.indexOf(a.st) - ORDER.indexOf(b.st) || a.needs.length - b.needs.length || FL.cname(a.ci.iso2).localeCompare(FL.cname(b.ci.iso2), FL.lang));
  }
  const row = r => `<li class="pl-row st-${r.st}"><a href="${FL.langRoot}countries/${r.ci.slug}.html">${FL.shape(r.ci.iso2)}<span><strong translate="no">${esc(FL.cname(r.ci.iso2))}</strong>${r.st === "ready" ? "" : `<small>${r.st === "stop" || r.a.k === "ask" ? FL.answerText(r.a) : r.needs.length === 1 ? t("pTodo1") : t("pTodoN").replace("{n}", r.needs.length)}</small>`}${r.needs.length && r.st !== "stop" ? `<small>${r.needs.slice(0, 2).map(x => `<span>${esc(x.title)}</span>`).join(" · ")}</small>` : ""}</span></a></li>`;
  function draw() {
    const d = FL.droneOf(pick.value(), me.mine); if (!d) { state = {}; res.innerHTML = `<p class="trip-none">${T("Choose the weight of your drone: the ranking depends on it.", "Choisis le poids de ton drone : le classement en dépend.")}</p>`; G && G.draw(); return; }
    const rows = rank(d), n = {}; ORDER.forEach(k => n[k] = rows.filter(r => r.st === k).length); const keys = ORDER.filter(k => n[k]);
    if (!keys.some(k => open.has(k))) open.add(keys[0]);
    res.innerHTML = `<div class="share" aria-hidden="true">${keys.map(k => `<i class="st-${k}" style="flex-grow:${n[k]}"></i>`).join("")}</div>
      <div class="pl-sum">${ORDER.map(k => `<a href="#g-${k}" data-go="${k}"><i class="sw st-${k}" aria-hidden="true"></i><strong>${n[k]}</strong><span>${t(LEG[k])}</span></a>`).join("")}</div>` +
      keys.filter(k => showStop || k !== "stop").map(k => { const l = rows.filter(r => r.st === k), all = whole.has(k) || l.length <= MAX + 3;
        return `<details class="pl-det" id="g-${k}" data-k="${k}"${open.has(k) ? " open" : ""}><summary><i class="sw st-${k}" aria-hidden="true"></i><span>${t(LEG[k])}</span> <span class="muted">${n[k]}</span>${FL.icon("chevron-down")}</summary>
          <ul class="pl-list">${(all ? l : l.slice(0, MAX)).map(row).join("")}</ul>${all ? "" : `<p class="pl-all"><button class="btn" type="button" data-all="${k}"><span>${T("See all countries", "Voir tous les pays")}</span> <span translate="no">(${l.length})</span></button></p>`}</details>`; }).join("");
    G && G.draw();
  }
  out.addEventListener("toggle", e => { const k = e.target.dataset && e.target.dataset.k; if (k) e.target.open ? open.add(k) : open.delete(k); }, true);
  out.addEventListener("click", e => {
    const r = e.target.closest("[data-reg]"), a = e.target.closest("[data-all]"), g = e.target.closest("[data-go]");
    if (r) { reg = r.dataset.reg; const u = new URL(location.href); if (reg === "all") u.searchParams.delete("r"); else u.searchParams.set("r", reg); history.replaceState(null, "", u); out.querySelectorAll("[data-reg]").forEach(x => x.setAttribute("aria-pressed", String(x === r))); draw(); }
    if (a) { const k = a.dataset.all; whole.add(k); draw(); const li = res.querySelectorAll(`#g-${k} .pl-row a`)[MAX]; li && li.focus({ preventScroll: true }); }
    if (g) { e.preventDefault(); const k = g.dataset.go; if (k === "stop" && !showStop) { showStop = true; out.querySelector("[name=stop]").checked = true; } open.add(k); draw(); const d = document.getElementById("g-" + k); d && d.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }
  });
  out.querySelector("[name=stop]").onchange = e => { showStop = e.target.checked; draw(); };
  f.onchange = e => { pick.changed(e); draw(); };
  fields(); draw();
  if (FL.store.maybeUser()) FL.me().then(m => { me = m; fields(); draw(); });
  FL.globe(document.getElementById("planner-globe"), {
    label: T("Globe coloured for your drone. The same countries are listed below.", "Globe coloré pour ton drone. Les mêmes pays sont dans la liste plus bas."), fill: i => TOK[state[i]] || "unk", dim: i => reg !== "all" && region[i] !== reg,
    name: FL.cname, pick: i => { if (i) location.href = `${FL.langRoot}countries/${FL.byIso[i].slug}.html`; }, place: (w, h) => ({ x: w * (innerWidth <= 900 ? .5 : .56), y: h / 2, r: Math.min(w * .5, h / 2) - 14 }), at: { fr: [6, 40], pt: FL.lk === "br" ? [-48, -8] : [-6, 38] }[FL.lang] || [10, 36]
  }).then(g => { G = g; }).catch(() => {});
})();
