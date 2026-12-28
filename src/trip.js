/* Several countries on one trip: the flight plan on the globe, and one checklist where shared steps are written once. */
(function () {
  const root = document.querySelector("[data-trip]"); if (!root || !window.FL || !FL.check) return;
  const { esc } = FL, fr = FL.lang === "fr", T = (en, f) => (fr ? f : en), idx = FL.byIso;
  const out = document.getElementById("trip-out"), TOK = { easy: "go", paperwork: "step", restricted: "ban", unclear: "unk" };
  let list = (new URLSearchParams(location.search).get("c") || "").split(",").filter((i, n, a) => idx[i] && a.indexOf(i) === n), G = null, pick = null, me = { mine: [], own: {}, residence: "" };

  root.innerHTML = `<form class="checker-form" onsubmit="return false"><label class="sc-wide">${T("Add the countries of your trip", "Ajoute les pays du voyage")}<select name="pick"><option value="">${T("Choose a country…", "Choisir un pays…")}</option>${FL.countryOptions()}</select></label></form>
    <ol class="trip-chips" aria-live="polite"></ol>
    <form class="checker-form" onsubmit="return false"></form>`;
  const [f1, f] = root.querySelectorAll("form"), chips = root.querySelector(".trip-chips");
  function fields() {
    pick = FL.droneForm(f, me.mine, me.residence);
  }
  function draw() {
    chips.hidden = !list.length;
    const d = FL.droneOf(pick.value(), me.mine);
    // the European sign-up and test are done once, in the first European country of the trip (or at home): the next ones reuse them
    const once = {}, sets = d ? list.map(iso => { const c = FL.countryFor(iso), items = FL.check(c, d, f.res.value, me.own); return { iso, c, a: FL.answer(c, items), items: items.map(i => i.once ? (once[i.title] = once[i.title] || i) : i) }; }) : [];
    const no = sets.filter(x => x.a.k === "no" || x.a.k === "best"), rest = sets.filter(x => !no.includes(x)), say = i => { const x = sets.find(z => z.iso === i); return x ? `<small><i class="sw sw-${FL.answerField(x.a, x.c).slice(2)}" aria-hidden="true"></i><span>${esc(FL.answerText(x.a))}</span></small>` : ""; };
    chips.innerHTML = list.map((i, n) => `<li>${FL.WP}${FL.shape(i)}<strong><a href="${FL.langRoot}countries/${idx[i].slug}.html">${esc(FL.cname(i))}</a>${say(i)}</strong>${list.length > 1 ? `<button type="button" class="x" data-mv="${n}" data-by="-1"${n ? "" : " disabled"} aria-label="${T("Move up", "Monter")} ${esc(FL.cname(i))}">${FL.icon("chevron-up")}</button><button type="button" class="x" data-mv="${n}" data-by="1"${n < list.length - 1 ? "" : " disabled"} aria-label="${T("Move down", "Descendre")} ${esc(FL.cname(i))}">${FL.icon("chevron-down")}</button>` : ""}<button type="button" class="x" data-rm="${i}" aria-label="${T("Remove", "Retirer")} ${esc(FL.cname(i))}">${FL.icon("x")}</button></li>`).join("");
    const u = new URL(location.href); if (list.length) u.searchParams.set("c", list.join(",")); else u.searchParams.delete("c"); history.replaceState(null, "", u);
    if (G) { G.draw(); G.route(list); }
    if (!list.length) { out.innerHTML = `<p class="trip-none">${T("No country yet: add the first one above, or tap it on the globe.", "Aucun pays pour l'instant : ajoute le premier ci-dessus, ou touche-le sur le globe.")}</p>`; return; }
    if (!d) return FL.stages(out, [], { d });
    // a country where the drone must stay at home decides for the whole trip: said first, before any checklist
    const warn = no.length ? `<div class="gd-stop trip-no">${FL.icon("ban")}<div><h2>${T("Travel without your drone, or change the route", "Voyage sans ton drone, ou change d'itinéraire")}</h2><p>${T("A drone that you carry through these countries can be a problem even if you only fly elsewhere:", "Un drone que tu emportes dans ces pays peut poser problème même si tu ne voles qu'ailleurs :")}</p>
      <ul>${no.map(x => `<li><a href="${FL.langRoot}countries/${idx[x.iso].slug}.html" translate="no">${esc(FL.cname(x.iso))}</a>: <span>${esc(FL.answerText(x.a))}</span></li>`).join("")}</ul></div></div>` : "";
    out.innerHTML = warn + (rest.length ? `<div class="trip-list"></div>` : ""); if (!rest.length) return;
    FL.stages(out.querySelector(".trip-list"), rest, { d, chosen: pick.chosen(), total: list.length, left: no.map(x => x.iso), key: "cid_trip", also: list.map(i => "cid_guide_" + i), trip: true });
  }
  const add = i => { if (i && idx[i]) { if (list.includes(i)) list = list.filter(x => x !== i); else list.push(i); draw(); } };
  f1.pick.onchange = () => { const v = f1.pick.value; f1.pick.value = ""; if (!list.includes(v)) add(v); };
  chips.onclick = e => {
    const mv = e.target.closest("[data-mv]"); if (mv) { const n = +mv.dataset.mv, to = n + +mv.dataset.by; list.splice(to, 0, list.splice(n, 1)[0]); draw(); const l = chips.children[to], b = l.querySelector(`[data-by="${mv.dataset.by}"]:not([disabled])`) || l.querySelector("[data-mv]:not([disabled])"); if (b) b.focus(); return; }
    const b = e.target.closest("[data-rm]"); if (!b) return; add(b.dataset.rm); (chips.querySelector("[data-rm]") || f1.pick).focus(); };
  f.onchange = e => { pick.changed(e); draw(); };
  fields(); draw();
  if (FL.store.maybeUser()) FL.me().then(m => { me = m; fields(); draw(); });
  FL.json(`data/detail-${FL.lk}.json`).then(x => { window.FLYLEGAL.detail = x; if (list.length) draw(); }).catch(() => {});
  FL.globe(document.getElementById("trip-globe"), {
    label: T("Globe with the countries of your trip", "Globe avec les pays de ton voyage"), fill: i => idx[i] ? TOK[idx[i].verdict] : "unk", dim: i => list.length && !list.includes(i), name: FL.cname,
    pick: i => { G.select(null); add(i); }, at: [10, 30], place: (w, h) => ({ x: w * (innerWidth <= 900 ? .5 : .56), y: h / 2, r: Math.min(w * .5, h / 2) - 14 })
  }).then(g => { G = g; if (list.length) G.route(list, true); }).catch(() => {});
})();
