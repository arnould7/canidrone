/* Holiday planner (Premium): every country ranked for the visitor's drone, papers and country of residence.
   Visitors without Premium see the totals and the first few destinations. */
(function () {
  const root = document.getElementById("planner-app"); if (!root || !window.FL || !FL.check) return;
  const { t, L, esc } = FL;
  const REG = { eu: "AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA XK",
    me: "AE BH IL IQ IR JO KW LB OM PS QA SA SY TR YE",
    as: "AF AM AZ BD BN BT CN GE HK ID IN IO JP KG KH KP KR KZ LA LK MM MN MO MV MY NP PH PK SG TH TJ TL TM TW UZ VN CC CX",
    af: "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW",
    na: "AG AI AW BB BL BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PM PR SV SX TC TT US VC VG VI UM",
    sa: "AR BO BR CL CO EC FK GF GY PE PY SR UY VE GS BV",
    oc: "AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV VU WF WS HM AQ TF" };
  const region = {}; Object.entries(REG).forEach(([k, v]) => v.split(" ").forEach(i => region[i] = k));
  const flag = iso => /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(...[...iso].map(c => 127397 + c.charCodeAt(0))) : "";
  const ORDER = ["ready", "few", "steps", "stop"], LEG = { ready: "pLegReady", few: "pLegFew", steps: "pLegSteps", stop: "pLegStop" };
  const FREE_SHOWN = 3, MAX = 12;
  let myDrones = [], own = {}, resIso = "", user = null, pro = { active: false }, reg = "all", showStop = false, droneVal = "";

  function droneOf(v) {
    if (v && v.startsWith("u:")) { const d = myDrones.find(x => x.id === v.slice(2)); if (d) return { name: d.name, w: d.weight_g, cls: d.cls, cam: d.camera !== false }; }
    const m = FL.drones.find(x => "m:" + x.id === v) || FL.drones.find(x => x.id === "dji-mini-4-pro") || FL.drones[0];
    return { name: `${m.brand} ${m.model}`, w: m.w, cls: m.cls, cam: true };
  }
  function rank() {
    const d = droneOf(droneVal), out = [];
    FL.countryIndex.forEach(ci => {
      if (reg !== "all" && region[ci.iso2] !== reg) return;
      let items = []; try { items = FL.check(FL.countryFor(ci.iso2), d, resIso, own) || []; } catch (e) { return; }
      const stop = items.some(x => x.state === "stop"), todos = items.filter(x => x.state === "todo");
      const st = stop || ci.verdict === "restricted" ? "stop" : todos.length === 0 ? "ready" : ci.verdict === "easy" ? "few" : "steps";
      out.push({ ci, st, todos });
    });
    out.sort((a, b) => ORDER.indexOf(a.st) - ORDER.indexOf(b.st) || a.todos.length - b.todos.length || L(a.ci.name).localeCompare(L(b.ci.name), FL.lang));
    return out;
  }
  const row = r => `<li class="pl-row st-${r.st}"><span class="pl-flag" aria-hidden="true">${flag(r.ci.iso2)}</span>
      <span class="pl-main"><strong>${esc(L(r.ci.name))}</strong><small>${r.st === "stop" ? t("pStop") : r.todos.length === 0 ? t("pReady") : r.todos.length === 1 ? t("pTodo1") : t("pTodoN").replace("{n}", r.todos.length)}</small>
      ${r.todos.length && r.st !== "stop" ? `<small class="pl-todo">${r.todos.slice(0, 2).map(x => esc(x.title)).join(" · ")}</small>` : ""}</span>
      ${r.ci.slug ? `<a class="btn ghost sm" href="${FL.langRoot}countries/${r.ci.slug}.html">${t("plSee")} →</a>` : ""}</li>`;

  function draw() {
    const list = rank(), counts = {}; ORDER.forEach(k => counts[k] = list.filter(r => r.st === k).length);
    const visible = list.filter(r => showStop || r.st !== "stop");
    let body;
    if (pro.active) {
      // the first group is open, 12 countries at a time: the full list of the world is never thrown at the visitor
      const keys = ORDER.filter(k => (showStop || k !== "stop") && counts[k]);
      body = keys.map((k, i) => { const rows = visible.filter(r => r.st === k);
        return `<details class="pl-det"${i ? "" : " open"}><summary><i class="dot st-${k}"></i>${t(LEG[k])} <span class="muted">(${counts[k]})</span></summary>
        <ul class="pl-list">${rows.slice(0, MAX).map(row).join("")}</ul>${rows.length > MAX ? `<p class="pl-all"><button class="btn ghost sm" type="button" data-all="${k}">${FL.lang === "fr" ? "Voir tous les pays" : "See all countries"} (${rows.length})</button></p>` : ""}</details>`; }).join("");
    } else {
      const first = visible.slice(0, FREE_SHOWN);
      body = `<ul class="pl-list">${first.map(row).join("")}</ul><div class="pl-more"><ul class="pl-list pl-blur" aria-hidden="true">${visible.slice(FREE_SHOWN, FREE_SHOWN + 4).map(row).join("")}</ul>
        ${FL.premium.lock(t("plLockT"), t("plLockTxt"))}</div>`;
    }
    out.innerHTML = `<div class="pl-sum">${ORDER.filter(k => k !== "stop" || showStop).map(k => `<div class="st-${k}"><strong>${counts[k]}</strong><span>${t(LEG[k])}</span></div>`).join("")}</div>${body}`;
  }

  let out;
  (async function init() {
    const st = FL.store; await st.ready; user = st.user();
    if (user) {
      let certs = [], prof = null;
      try { [certs, myDrones, prof] = await Promise.all([st.listCerts(), st.listDrones(), st.getProfile().catch(() => null)]); } catch (e) {}
      own = FL.ownCerts(certs); resIso = (prof && prof.residence) || "";
    }
    if (!resIso) resIso = document.documentElement.lang === "pt-BR" ? "BR" : { fr: "FR", es: "ES", de: "DE", it: "IT", pt: "PT" }[FL.lang] || "GB";
    if (!user || !resIso) { try { const r = localStorage.getItem("cid_res"); if (r && FL.countryIndex.some(c => c.iso2 === r)) resIso = r; } catch (e) {} }
    pro = FL.premium.free("planner") ? { active: true } : await FL.premium.get();
    let saved = ""; try { saved = localStorage.getItem("cid_map_drone") || ""; } catch (e) {}
    droneVal = (saved && (saved.startsWith("m:") ? FL.drones.some(m => "m:" + m.id === saved) : myDrones.some(d => "u:" + d.id === saved))) ? saved : myDrones.length ? "u:" + myDrones[0].id : "m:dji-mini-4-pro";
    const sorted = FL.countryIndex.slice().sort((a, b) => L(a.name).localeCompare(L(b.name), FL.lang));
    root.innerHTML = `<form class="checker-form pl-form" onsubmit="return false">
        <label>${t("plDrone")}<select name="drone">${myDrones.length ? `<optgroup label="${esc(t("myDrones"))}">${myDrones.map(d => `<option value="u:${esc(d.id)}">${esc(d.name)}</option>`).join("")}</optgroup>` : ""}
          <optgroup label="${esc(t("models"))}">${FL.drones.map(m => `<option value="m:${esc(m.id)}">${esc(m.brand + " " + m.model)}</option>`).join("")}</optgroup></select></label>
        <label>${t("residence")}<select name="res">${sorted.map(c => `<option value="${c.iso2}">${esc(L(c.name))}</option>`).join("")}</select></label>
      </form>
      <div class="pl-regions" role="group" aria-label="${esc(t("plRegion"))}">${["all", "eu", "me", "as", "af", "na", "sa", "oc"].map(k => `<button type="button" class="chip${k === reg ? " on" : ""}" data-reg="${k}" aria-pressed="${k === reg}">${t("rg_" + k)}</button>`).join("")}</div>
      <p class="muted pl-hint">${user && Object.keys(own).length ? t("plCerts") : t("plNoCerts")}</p>
      <label class="pl-stop"><input type="checkbox" name="stop"> ${t("plShowStop")}</label>
      <div class="pl-out" aria-live="polite"></div>`;
    out = root.querySelector(".pl-out");
    const f = root.querySelector("form"); f.drone.value = droneVal; f.res.value = resIso;
    f.addEventListener("change", () => { droneVal = f.drone.value; resIso = f.res.value; try { localStorage.setItem("cid_map_drone", droneVal); localStorage.setItem("cid_res", resIso); } catch (e) {} draw(); });
    root.querySelector("[name=stop]").addEventListener("change", e => { showStop = e.target.checked; draw(); });
    root.querySelector(".pl-regions").addEventListener("click", e => { const b = e.target.closest("[data-reg]"); if (!b) return; reg = b.dataset.reg;
      root.querySelectorAll("[data-reg]").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }); draw(); });
    out.addEventListener("click", e => { const b = e.target.closest("[data-all]"); if (!b) return;
      const ul = b.closest("details").querySelector("ul"); ul.innerHTML = rank().filter(r => r.st === b.dataset.all).map(row).join(""); b.parentElement.remove(); });
    draw();
  })();
})();
