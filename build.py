#!/usr/bin/env python3
"""Builds the CanIDrone static site (English at the root, French under /fr/) into docs/.

Usage: python3 build.py      (GitHub Pages serves the docs/ folder of the main branch)
Inputs: data/countries.json (verified rules), data/drones.json, data/world.json (map, made by tools/make_world.js)
"""
import html
import os
import sys
import json
import re
import shutil
import unicodedata
from pathlib import Path

ROOT = Path(__file__).parent
OUT = ROOT / "docs"
DATA = json.loads((ROOT / "data" / "countries.json").read_text(encoding="utf-8"))
DRONES = json.loads((ROOT / "data" / "drones.json").read_text(encoding="utf-8"))["models"]
WORLD = json.loads((ROOT / "data" / "world.json").read_text(encoding="utf-8"))
SITE, EU, VERIFIED = DATA["site"], DATA["eu_common"], DATA["countries"]
EUA = DATA["eu_authorities"]
TRAVEL = json.loads((ROOT / "data" / "travel.json").read_text(encoding="utf-8"))
import hashlib
BUILD = hashlib.sha1(b"".join(f.read_bytes() for f in sorted([*(ROOT / "src").glob("*"), *(ROOT / "data").glob("*.json")]) if f.is_file())).hexdigest()[:8]
CUSTOMS = TRAVEL["customs"]
PREMIUM_ON = not re.search(r"^\s*premium:\s*false", (ROOT / "src" / "config.js").read_text(encoding="utf-8"), re.M)  # False = no subscription: no Premium page or menu link, the holiday planner is free
POPULAR = ["dji-mini-4-pro", "dji-mini-5-pro", "dji-mini-3", "dji-mini-4k", "dji-neo", "dji-flip", "dji-air-3s", "dji-avata-2", "dji-mavic-4-pro", "dji-mavic-3-pro"]
GLOSS = DATA.get("glossary", [])
EU_MEMBERS = set(DATA["eu_members"])
CHECKED = SITE["checked"]
YEAR = CHECKED[:4]
LANGS = ("en", "fr", "es", "de", "it", "pt", "br")
NEW_LANGS = ("es", "de", "it", "pt", "br")
HTML_LANG = {"pt": "pt-PT", "br": "pt-BR"}  # folder -> language code
e = html.escape


def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


# ---------- country index (every country on the map) ----------
by_iso = {c["iso2"]: c for c in VERIFIED}
INDEX = []
for w in WORLD["countries"]:
    iso = w["iso2"]
    if iso in by_iso:
        c = by_iso[iso]
        INDEX.append({"iso2": iso, "slug": c["slug"], "tier": "verified", "verdict": c["verdict"], "name": c["name"], "summary": c["summary"]})
    else:
        name = {"en": w["en"], "fr": w["fr"]}
        INDEX.append({"iso2": iso, "slug": slugify(w["en"]), "tier": "eu" if iso in EU_MEMBERS else "basic", "verdict": None, "name": name, "summary": None})
INDEX.sort(key=lambda c: c["name"]["en"])
BBOX = json.loads((ROOT / "data" / "country_bbox.json").read_text(encoding="utf-8"))
NAMES_I18N = json.loads((ROOT / "data" / "names_i18n.json").read_text(encoding="utf-8"))
PREPS_I18N = json.loads((ROOT / "data" / "preps_i18n.json").read_text(encoding="utf-8"))
sys.path.insert(0, str(ROOT / "tools"))
from i18n_tr import Translator  # noqa: E402
COLLECT = os.environ.get("I18N_COLLECT") == "1"
I18N_DIR = ROOT / "i18n"
TR = {}
for _l in NEW_LANGS:
    _f = I18N_DIR / f"{_l}.json"
    _table = json.loads(_f.read_text(encoding="utf-8")) if _f.exists() else {}
    _table.setdefault("{C}", "{C}")
    TR[_l] = Translator(_table, {c["iso2"]: c["name"]["en"] for c in INDEX}, {i: v[_l] for i, v in NAMES_I18N.items()}, collect=set() if COLLECT else None,
                        drones=[f'{d["brand"]} {d["model"]}' for d in DRONES], preps=PREPS_I18N.get(_l, {}))
for c in INDEX:
    if c["iso2"] in BBOX:
        c["bb"] = BBOX[c["iso2"]]
    if c["iso2"] in CUSTOMS:
        c["cust"] = CUSTOMS[c["iso2"]]["lvl"]

TX = {
    "en": {"map": "Rules map", "spots": "Spots", "community": "Community", "premium": "Premium", "account": "Account", "about": "About", "privacy": "Privacy", "terms": "Terms", "legal": "Legal notice", "contact": "Contact", "skip": "Skip to content",
           "foot": f"Rules last checked on {CHECKED} against official sources. Drone rules change: always confirm with the national authority before you fly. CanIDrone is an independent guide, not a government website, and not legal advice.",
           "other": "FR"},
    "fr": {"map": "Carte des règles", "spots": "Spots", "community": "Communauté", "premium": "Premium", "account": "Compte", "about": "À propos", "privacy": "Confidentialité", "terms": "Conditions", "legal": "Mentions légales", "contact": "Contact", "skip": "Aller au contenu",
           "foot": f"Règles vérifiées le {CHECKED} sur les sources officielles. Les règles changent : confirme toujours auprès de l'autorité nationale avant de voler. CanIDrone est un guide indépendant, pas un site gouvernemental, et ne donne pas de conseil juridique.",
           "other": "EN"},
}
VERDICT_COLOR = {"easy": "var(--m-easy)", "paperwork": "var(--m-paperwork)", "restricted": "var(--m-restricted)"}
VERDICT_TXT = {"easy": {"en": "Allowed – everything can be done online before you go", "fr": "Autorisé – tout se fait en ligne avant de partir"},
               "paperwork": {"en": "Allowed – with extra steps (insurance, filming permit or local approval)", "fr": "Autorisé – avec démarches en plus (assurance, permis de filmer ou autorisation sur place)"},
               "restricted": {"en": "Restricted or banned for tourists", "fr": "Restreint ou interdit aux touristes"}}


def L(o, lang):
    return o.get(lang) or o.get("en", "") if isinstance(o, dict) else (o or "")


def link(o):
    return f'<a href="{e(o["url"])}" target="_blank" rel="noopener">{e(o.get("name") or o.get("title"))}</a>'


def page(lang, rel, title, desc, body, scripts=(), active="", head=""):
    """rel = path of the page inside the language root, e.g. 'countries/spain.html'."""
    depth = rel.count("/")
    langroot = "../" * depth
    root = langroot + ("" if lang == "en" else "../")
    P = lambda l: "" if l == "en" else l + "/"  # noqa: E731
    canon = SITE["base_url"] + P(lang) + rel.replace("index.html", "")
    alts = "".join(f'<link rel="alternate" hreflang="{HTML_LANG.get(l, l)}" href="{e(SITE["base_url"] + P(l) + rel.replace("index.html", ""))}">' for l in LANGS) + \
        f'<link rel="alternate" hreflang="x-default" href="{e(SITE["base_url"] + rel.replace("index.html", ""))}">'
    switch = ('<select class="lang" aria-label="Language" onchange="location.href=this.value">' +
              "".join(f'<option value="{root}{P(l)}{rel}"{" selected" if l == lang else ""}>{l.upper()}</option>' for l in LANGS) + "</select>")
    t = TX[lang]
    short = {"map": "Règles" if lang == "fr" else "Rules", "community": "👥", "premium": "★", "account": "👤"}
    label = lambda k: ('<span class="nav-star" aria-hidden="true">★</span> ' if k == "premium" else "") + t[k]  # noqa: E731
    nav = "".join(f'<a href="{langroot}{h}" aria-label="{t[k]}"{" class=on" if active == k else ""}{" data-nav-account" if k == "account" else ""}>'
                  + (f'<span class="nav-l">{label(k)}</span><span class="nav-s{" nav-star" if k == "premium" else ""}" aria-hidden="true">{short[k]}</span>' if k in short else t[k]) + '</a>'
                  for k, h in (("map", "index.html"), ("spots", "spots.html"), ("community", "feed.html"), ("premium", "premium.html"), ("account", "account.html")) if k != "premium" or PREMIUM_ON)
    tags = ['<script src="{r}assets/config.js?v={BUILD}"></script>',
            '<script>if(window.FLYLEGAL_CONFIG&&FLYLEGAL_CONFIG.supabaseUrl)document.write(\'<script src="{r}assets/vendor/supabase.js"><\\/script>\')</script>',
            *([f'<script src="{{r}}assets/lang/{lang}.js?v={BUILD}"></script>'] if lang in NEW_LANGS else []),
            '<script src="{r}assets/i18n.js?v={BUILD}"></script>', '<script src="{r}assets/data.js?v={BUILD}"></script>',
            '<script src="{r}assets/store.js?v={BUILD}"></script>', '<script src="{r}assets/checker.js?v={BUILD}"></script>']
    tags += [f'<script src="{{r}}assets/{s}?v={BUILD}"></script>' for s in scripts]
    tags.append('<script src="{r}assets/app.js?v={BUILD}"></script>')
    extra_css = '<link rel="stylesheet" href="{r}assets/vendor/leaflet.css">'.format(r=root) if "vendor/leaflet.js" in scripts else ""
    return f"""<!DOCTYPE html>
<html lang="{HTML_LANG.get(lang, lang)}" data-root="{root}" data-langroot="{langroot}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="claude:search" content="CanIDrone, a travel guide to drone rules worldwide with an interactive world map, a pre-flight checklist per country and drone, user accounts to save drones, certificates and trips, and a community map of drone spots with photos and videos. Light, clean pages with coloured checklist cards.">
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{e(canon)}">
{alts}
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="CanIDrone"><meta property="og:url" content="{e(canon)}">
<meta property="og:image" content="{SITE["base_url"]}assets/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{root}assets/icon.svg" type="image/svg+xml"><link rel="icon" href="{root}assets/icon-192.png" sizes="192x192">
<link rel="apple-touch-icon" href="{root}assets/apple-touch-icon.png"><link rel="manifest" href="{root}manifest.webmanifest">
<meta name="theme-color" content="#0b6e4f" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0f1726" media="(prefers-color-scheme: dark)">
<link rel="stylesheet" href="{root}assets/style.css?v={BUILD}">{extra_css}{head}
</head>
<body>
<a class="skip" href="#main">{t["skip"]}</a>
<header class="top"><div class="wrap">
  <a class="logo" href="{langroot}index.html" translate="no">CanI<span translate="no">Drone</span></a>
  <nav>{nav}{switch}</nav>
</div></header>
<main class="wrap" id="main">
{body}
</main>
<footer><div class="wrap"><p>{e(t["foot"])}</p>
<p><a href="{langroot}about.html">{t["about"]}</a> · <a href="{langroot}contact.html">{t["contact"]}</a> · <a href="{langroot}legal.html">{t["legal"]}</a> · <a href="{langroot}privacy.html">{t["privacy"]}</a> · <a href="{langroot}terms.html">{t["terms"]}</a></p></div></footer>
{chr(10).join(x.format(r=root, BUILD=BUILD) for x in tags)}
</body>
</html>
"""


def ins_rows(c, lang):
    bands = [(200, "< 250 g"), (500, "250 – 899 g"), (1000, "900 g – 3,9 kg" if lang == "fr" else "900 g – 3.9 kg"), (5000, "4 – 25 kg")]
    R = {"req": ("Required", "Obligatoire"), "rec": ("Recommended", "Recommandée"), "a2": ("Required in A2 only", "Obligatoire en A2 seulement"),
         "film": ("Required if filming", "Obligatoire si tu filmes"), "chk": ("Check", "À vérifier")}
    i = 1 if lang == "fr" else 0
    rows = []
    r = c["insurance"]
    for w, label in bands:
        k = {"all": "req", "a2_only": "a2", "aerial_work": "film", "check": "chk"}.get(r["rule"])
        if r["rule"] == "min_weight":
            k = "req" if w >= r["min_weight"] else "rec"
        k = k or "rec"
        cls = {"req": "b-req", "rec": "b-rec"}.get(k, "b-dep")
        rows.append(f'<tr><td>{label}</td><td><span class="badge {cls}">{R[k][i]}</span></td></tr>')
    return "".join(rows)


STEP_LABEL = {
    "register": ("Sign up as a drone operator", "S'inscrire comme exploitant de drone"),
    "a1a3": ("Basic online drone test (A1/A3)", "Petit examen drone en ligne (A1/A3)"),
    "flyer": ("Free online drone test (Flyer ID)", "Test drone gratuit en ligne (Flyer ID)"),
    "operator": ("UK drone number (Operator ID)", "Numéro de drone britannique (Operator ID)"),
    "trust": ("Free safety test (TRUST)", "Test de sécurité gratuit (TRUST)"),
    "exam": ("Online drone exam (Small Basic Exam)", "Examen drone en ligne (Small Basic Exam)"),
    "nbtc": ("Radio registration (NBTC)", "Enregistrement radio (NBTC)"),
    "caat": ("Civil aviation registration (CAAT)", "Enregistrement aviation civile (CAAT)"),
}


def step_card(k, sp, lang, eu_resident_note=False):
    i = 1 if lang == "fr" else 0
    tags = []
    if sp.get("cost"):
        free = L(sp["cost"], lang).lower() in ("free", "gratuit")
        tags.append(f'<b class="tag{" tag-free" if free else ""}">💶 {e(L(sp["cost"], lang))}</b>')
    for key, icon in (("time", "⏱"), ("valid", "📅")):
        if sp.get(key):
            tags.append(f'<b class="tag">{icon} {e(L(sp[key], lang))}</b>')
    if sp.get("ease"):
        tags.append(f'<b class="tag tag-free">👍 {e(L(sp["ease"], lang))}</b>')
    who = ""
    if eu_resident_note:
        who = ('<p class="step-who">Seulement si tu habites dans ce pays (ou si tu vis hors d\'Europe et y voles en premier). Sinon, fais-le dans ton propre pays.</p>' if lang == "fr"
               else '<p class="step-who">Only if you live in this country (or live outside Europe and fly here first). Otherwise, do it in your own country.</p>')
    note = f'<p class="step-note">{e(L(sp["note"], lang))}</p>' if sp.get("note") else ""
    if sp.get("src") == "guide":
        note += ('<p class="step-src">Prix relevé sur un guide spécialisé : à confirmer sur le site officiel.</p>' if lang == "fr"
                 else '<p class="step-src">Price taken from a specialised guide: confirm it on the official site.</p>')
    go = "Aller sur le site officiel" if lang == "fr" else "Go to the official site"
    title = L(sp["label"], lang) if sp.get("label") else STEP_LABEL[k][i]
    return (f'<div class="step-card"><h3>{e(title)}</h3>{who}<div class="tags">{"".join(tags)}</div>{note}'
            f'<a class="btn sm go" href="{e(sp["url"])}" target="_blank" rel="noopener">{go} – {e(sp["name"])} ↗</a></div>')


def steps_block(c, lang):
    st = c.get("steps")
    if not st:
        return ""
    fr = lang == "fr"
    eu = c["regime"] == "eu"
    cards = "".join(step_card(k, v, lang, eu) for k, v in st.items() if k in STEP_LABEL or v.get("label"))
    if not cards:
        return ""
    head = "Les démarches, étape par étape" if fr else "What to do, step by step"
    sub = ("Prix, durée et lien direct vers le site officiel pour chaque démarche." if fr
           else "Price, time and a direct link to the official site for each step.")
    return f'<h2>{head}</h2><p class="muted">{sub}</p><div class="steps">{cards}</div>'


def guide_block(ci, lang):
    """Step-by-step guide. This static version (for search engines and browsers without JavaScript) lists the steps
    with their conditions; guide.js then replaces it with the version for the visitor's drone and country of residence."""
    fr = lang == "fr"
    iso = ci["iso2"]
    c = by_iso.get(iso)
    T = lambda en, frs: frs if fr else en  # noqa: E731
    li = lambda title, body="", cls="info": f'<li class="gd-step st-{cls}"><span class="gd-dot" aria-hidden="true"></span><div class="gd-body"><strong>{title}</strong>{f"<p>{body}</p>" if body else ""}</div></li>'  # noqa: E731
    ph = lambda ico, title, inner, when="": f'<li class="gd-phase"><div class="gd-ph-head"><span class="gd-ico" aria-hidden="true">{ico}</span><div><h3>{title}</h3>{f"<p class=gd-when>{when}</p>" if when else ""}</div></div><ol class="gd-steps">{inner}</ol></li>' if inner else ""  # noqa: E731
    def cond(x):
        if x.get("min_weight"):
            return T(f"If your drone weighs {x['min_weight']} g or more", f"Si ton drone pèse {x['min_weight']} g ou plus")
        if x.get("max_weight"):
            return T(f"If your drone weighs under {x['max_weight'] + 1} g", f"Si ton drone pèse moins de {x['max_weight'] + 1} g")
        if x.get("camera"):
            return T("If your drone has a camera", "Si ton drone a une caméra")
        return ""
    before = ""
    if c and c["regime"] == "gen":
        for x in c.get("todo", []):
            k = cond(x)
            sp = (c.get("steps") or {}).get(x.get("step") or "")
            before += li(e(L(x["title"], lang)), (f"<em>{k}</em></p><p>" if k else "") + e(L(x["body"], lang)) +
                         (f'</p><p><a href="{e(sp["url"])}" target="_blank" rel="noopener">{e(sp["name"])} ↗</a>' if sp else ""), {"stop": "stop", "ok": "ok", "info": "info", "warn": "warn"}.get(x.get("state"), "todo"))
    elif c and c.get("steps"):
        eu = c["regime"] == "eu"
        before += "".join(f'<li class="gd-step st-todo"><span class="gd-dot" aria-hidden="true"></span><div class="gd-body">{step_card(k, v, lang, eu)}</div></li>'
                          for k, v in c["steps"].items() if k in STEP_LABEL or v.get("label"))
    elif c:
        before += li(e(L(c["summary"], lang)))
    if c and c["insurance"]["rule"] in ("all", "min_weight"):
        before += li(T("Liability insurance that covers drones", "Assurance responsabilité civile qui couvre les drones"), e(L(c["insurance"]["text"], lang)), "todo")
    before += "".join(li(T("Local rule", "Règle locale"), e(L(x["text"], lang)), "warn") for x in (c.get("extras", []) if c else []) if x.get("early"))
    cust = CUSTOMS.get(iso)
    pack = (li(T("Keep your certificates and numbers on your phone, plus a paper copy", "Garde tes certificats et numéros sur ton téléphone, plus une copie papier"),
               T("Police or customs may ask for them.", "La police ou la douane peuvent les demander.")) +
            li(T("Print the customs and police sheet in the local language", "Imprime la fiche douane et police dans la langue du pays")))
    air = li(T("All batteries in the cabin, never in the hold", "Toutes les batteries en cabine, jamais en soute"),
             T("Cover the terminals of each spare battery. Under 100 Wh (most leisure drones): no airline approval needed.", "Protège les contacts de chaque batterie de rechange. Moins de 100 Wh (la plupart des drones de loisir) : pas d'accord de la compagnie."))
    arr = li(e(fr and cust["fr"] or cust["en"]) if cust else T("Customs: no special drone rule found", "Douane : pas de règle drone spéciale relevée"),
             "" if cust else T("The drone goes through like normal luggage. Keep your papers at hand.", "Le drone passe comme un bagage normal. Garde tes papiers à portée de main."), {"ban": "stop", "permit": "warn"}.get(cust["lvl"], "warn") if cust else "ok")
    site = ((li(T("Check the official zone map on the day of the flight", "Regarde la carte officielle des zones le jour du vol"), link(c["map"])) if c and c.get("map") else "") +
            "".join(li(T("Local rule", "Règle locale"), e(L(x["text"], lang)), "warn") for x in (c.get("extras", []) if c else []) if not x.get("early")))
    fly = li(T("The basic rules almost everywhere", "Les règles de base presque partout"),
             T("Keep the drone in sight, never over crowds, far from airports, military sites and people who did not agree. Respect the country's maximum height (often 120 m).",
               "Garde le drone en vue, jamais au-dessus d'une foule, loin des aéroports, des sites militaires et des gens qui ne sont pas d'accord. Respecte la hauteur maximale du pays (souvent 120 m)."))
    after = li(T("Tell the next pilots how it went", "Raconte aux prochains pilotes comment ça s'est passé"),
               T("Your experience is what others look for before leaving.", "Ton expérience, c'est ce que les autres cherchent avant de partir."))
    return (f'<section class="guide" id="guide" data-guide data-country="{iso}"><h2>{T("Your checklist, step by step", "Ta checklist, étape par étape")}</h2>'
            f'<ol class="gd-phases">{ph("🗓", T("Before you leave", "Avant de partir"), before)}{ph("🧳", T("Packing", "En faisant ta valise"), pack)}{ph("✈️", T("At the airport", "À l&#39;aéroport"), air)}'
            f'{ph("🛂", T("On arrival", "À l&#39;arrivée"), arr)}{ph("📍", T("On site, before each flight", "Sur place, avant chaque vol"), site)}{ph("🚁", T("In flight", "En vol"), fly)}{ph("💬", T("After the trip", "Après le voyage"), after)}</ol></section>')


def check_card(ci, lang, drone=""):
    """One single card: the drone and the country of residence at the top, then the steps to tick."""
    return (f'<div class="card one" id="check"><div data-checker data-country="{ci["iso2"]}"{f" data-drone={drone}" if drone else ""}></div>{guide_block(ci, lang)}</div>')


def community_block(ci, lang):
    fr = lang == "fr"
    name = L(ci["name"], lang)
    return (f'<section class="card community" id="community" data-social data-country="{ci["iso2"]}"><h2>{"Communauté" if fr else "Community"} · {e(name)}</h2>'
            f'<p class="muted">{"Retours d&#39;expérience, questions et vols des pilotes qui y sont allés." if fr else "Experiences, questions and flights from pilots who have been there."}</p></section>')


DJI = {"name": "DJI FlySafe GEO zone map", "url": "https://fly-safe.dji.com/nfz/nfz-query"}


def dji_block(lang):
    fr = lang == "fr"
    return (f'<h2>{"Carte des zones (non officielle)" if fr else "Zone map (unofficial)"}</h2>'
            f'<p>{"Nous n’avons pas encore la carte officielle de ce pays. En attendant, la carte DJI FlySafe montre les zones connues (aéroports, sites sensibles). Elle est indicative et ne remplace pas les données officielles." if fr else "We don’t have this country’s official map yet. Meanwhile, the DJI FlySafe map shows known zones (airports, sensitive sites). It is indicative only and does not replace official data."}</p>'
            f'<p><a class="btn sm go" href="{DJI["url"]}" target="_blank" rel="noopener">{"Ouvrir la carte DJI FlySafe (non officielle)" if fr else "Open the DJI FlySafe map (unofficial)"} ↗</a></p>')



# ---------- French "en / au / aux / à" before a country name ----------
FR_A = {"Chypre", "Cuba", "Madagascar", "Singapour", "Monaco", "Malte", "Maurice", "Taïwan", "Hong Kong", "Macao", "Bahreïn", "Porto Rico", "Mayotte", "Gibraltar",
        "Jersey", "Guernesey", "Guam", "Aruba", "Curaçao", "Nauru", "Kiribati", "Sainte-Lucie", "Saint-Marin", "Sao Tomé-et-Principe", "Saint-Martin", "Saint-Barthélemy", "Anguilla", "Montserrat", "Niue", "Tokelau", "Pitcairn"}
FR_ALA = {"Grenade": "à la Grenade", "Dominique": "à la Dominique", "Barbade": "à la Barbade", "La Réunion": "à La Réunion", "Réunion": "à La Réunion", "Martinique": "en Martinique",
          "Fidji": "aux Fidji", "Tonga": "aux Tonga", "Samoa": "aux Samoa", "El Salvador": "au Salvador", "Saint-Siège (Vatican)": "au Vatican", "Åland": "aux Îles Åland",
          "Île de Man": "sur l'Île de Man", "Île Norfolk": "sur l'Île Norfolk", "Océan Indien Britannique": "dans le Territoire britannique de l'océan Indien"}
FR_A |= {"Djibouti", "Niué", "Wallis-et-Futuna", "Antigua-et-Barbuda", "São Tomé-et-Principe", "Trinité-et-Tobago"}
FR_MASC_E = {"Mexique", "Cambodge", "Mozambique", "Zimbabwe", "Belize", "Suriname", "Groenland", "Royaume"}


def fr_in(name):
    n = name.strip()
    if n in FR_ALA:
        return FR_ALA[n]
    if n in FR_A or n.startswith(("Saint-", "Sainte-")):
        return "à " + n
    if n.startswith(("Îles", "Iles", "États", "Émirats", "Pays-Bas")) or n.endswith(("s", "x")) and n not in ("Laos", "Belarus", "Bélarus", "Honduras", "Salvador", "Pays de Galles", "Vanuatu"):
        return "aux " + n
    if n[0] in "AEIOUÉÈÊÎÏÔÖÛÜaeiouéèê" or n.startswith("H") and n in ("Haïti", "Hongrie"):
        return "en " + n
    first = re.split(r"[ -]", n)[0]
    if (n.endswith("e") and n not in FR_MASC_E) or (first != n and first.endswith("e") and first not in FR_MASC_E):
        return "en " + n
    return "au " + n


# ---------- batch 2: customs, plane, temporary restrictions, weather, contacts, FAQ ----------
CUST_TITLE = {"ban": {"fr": "Douane : n'emporte pas ton drone", "en": "Customs: don't bring your drone"},
              "permit": {"fr": "Douane : autorisation à obtenir avant d'arriver", "en": "Customs: get an authorisation before you arrive"},
              "check": {"fr": "Restrictions locales à connaître", "en": "Local restrictions to know"}}


def customs_block(iso, lang):
    x = CUSTOMS.get(iso)
    if not x:
        return ""
    src = " · ".join(link(s) for s in x["src"])
    return (f'<div class="alert alert-{x["lvl"]}" role="note"><strong>{"⛔" if x["lvl"] == "ban" else "⚠️"} {e(L(CUST_TITLE[x["lvl"]], lang))}</strong>'
            f'<p>{e(x.get(lang, x["en"]))}</p><p class="alert-src"><span>{"Source officielle" if lang == "fr" else "Official source"}</span> : {src}</p></div>')


def plane_block(lang):
    fr = lang == "fr"
    rows = ([("Jusqu'à 100 Wh", "En cabine. Pas besoin d'accord de la compagnie.", "Presque tous les drones de loisir (DJI Mini, Air, Mavic, Avata, Neo…)"),
             ("De 100 à 160 Wh", "En cabine, avec l'accord de la compagnie. 2 batteries de rechange maximum.", "Certains drones pros"),
             ("Plus de 160 Wh", "Interdit dans les bagages des passagers (fret spécial uniquement).", "Gros drones professionnels")] if fr else
            [("Up to 100 Wh", "In the cabin. No airline approval needed.", "Almost all hobby drones (DJI Mini, Air, Mavic, Avata, Neo…)"),
             ("100 to 160 Wh", "In the cabin, with the airline's approval. Max 2 spare batteries.", "Some professional drones"),
             ("Over 160 Wh", "Not allowed in passenger baggage (special cargo only).", "Large professional drones")])
    head = ("Batterie (Wh écrits dessus)", "Ce qui est permis", "Exemples") if fr else ("Battery (Wh printed on it)", "What is allowed", "Examples")
    tips = (["Les batteries vont <strong>toujours en cabine</strong>, jamais en soute. Le drone peut aller en soute si tu retires ses batteries.",
             "Protège les bornes de chaque batterie (sac à batteries ignifugé, boîte ou scotch) pour éviter un court-circuit.",
             "Chaque compagnie peut être plus stricte : regarde sa page « bagages / batteries » avant de partir."] if fr else
            ["Batteries always go <strong>in the cabin</strong>, never in the hold. The drone itself may go in the hold if you take its batteries out.",
             "Protect each battery's terminals (fire-safe battery bag, case or tape) to avoid a short circuit.",
             "Each airline may be stricter: check its 'baggage / batteries' page before you go."])
    return (f'<h2 id="plane">{"En avion avec ton drone" if fr else "Flying there with your drone"}</h2>'
            f'<table class="t-plane"><tr>{"".join(f"<th>{h}</th>" for h in head)}</tr>' +
            "".join(f"<tr><td><strong>{a}</strong></td><td>{b}</td><td>{c}</td></tr>" for a, b, c in rows) + "</table>"
            f'<ul>{"".join(f"<li>{t}</li>" for t in tips)}</ul>'
            f'<p class="note">{"Règles de l’IATA (association des compagnies aériennes) pour les passagers" if fr else "IATA (airline association) rules for passengers"} : {link(TRAVEL["battery_src"][0])}</p>')


def temp_block(iso, lang):
    fr = lang == "fr"
    x = TRAVEL["temp"].get(iso)
    base = ("La carte des zones ne montre pas tout : des interdictions temporaires s'ajoutent lors d'événements (concerts, sport, visites officielles), d'incendies ou d'opérations de secours. Elles sont publiées dans les NOTAM (avis aux pilotes). Vérifie la veille et le jour du vol, et respecte toujours les panneaux et consignes sur place."
            if fr else "The zones map doesn't show everything: temporary bans are added for events (concerts, sport, official visits), fires or rescue operations. They are published in NOTAMs (notices to pilots). Check the day before and on the day, and always follow signs and instructions on site.")
    extra = f'<p>{e(x.get(lang, x["en"]))}</p><p><a class="btn sm go" href="{e(x["link"]["url"])}" target="_blank" rel="noopener">{"Aller sur le site officiel" if fr else "Go to the official site"} – {e(x["link"]["name"])} ↗</a></p>' if x else ""
    return f'<h2 id="temp">{"Restrictions temporaires" if fr else "Temporary restrictions"}</h2><p>{base}</p>{extra}'


def weather_block(iso, lang):
    cities = TRAVEL["cities"].get(iso)
    if not cities:
        return ""
    fr = lang == "fr"
    return (f'<h2 id="weather">{"Météo de vol" if fr else "Flying weather"}</h2>'
            f'<div class="card wx-card" data-wx=\'{e(json.dumps(cities, ensure_ascii=False))}\'><p class="muted">…</p></div>')


def contacts_block(ci, lang):
    fr = lang == "fr"
    iso = ci["iso2"]
    rows = []
    em = TRAVEL["emergency"].get(iso)
    if em:
        rows.append((("Urgences" if fr else "Emergency"), " · ".join(f'<a href="tel:{n}">{n}</a>' for n in em)))
    c = by_iso.get(iso)
    if c:
        rows.append((("Aviation civile" if fr else "Civil aviation authority"), f'{e(c["authority"])} – {link(c["register_portal"])}'))
    elif ci["tier"] == "eu":
        rows.append((("Aviation civile" if fr else "Civil aviation authority"), link(EUA)))
    adv = []
    if fr:
        adv.append(link({"name": "France Diplomatie – Conseils aux voyageurs (choisir le pays)", "url": "https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs"}))
    slug = TRAVEL["fcdo"].get(iso)
    if slug:
        adv.append(link({"name": ("GOV.UK – Travel advice (en anglais)" if fr else "GOV.UK – Foreign travel advice"), "url": f"https://www.gov.uk/foreign-travel-advice/{slug}"}))
    if adv:
        rows.append((("Conseils aux voyageurs" if fr else "Travel advice"), "<br>".join(adv)))
    rows.append((("Drone saisi ou problème" if fr else "Drone seized or in trouble"),
                 "Contacte l'ambassade ou le consulat de ton pays sur place." if fr else "Contact your country's embassy or consulate there."))
    return (f'<h2 id="contacts">{"Contacts utiles" if fr else "Useful contacts"}</h2><table>' +
            "".join(f"<tr><th>{a}</th><td>{b}</td></tr>" for a, b in rows) + "</table>")


def faq_items(ci, lang, drone=None):
    """Questions and answers built from the checked data (also given to Google as FAQPage)."""
    fr = lang == "fr"
    name = L(ci["name"], lang)
    iso = ci["iso2"]
    c = by_iso.get(iso)
    cust = CUSTOMS.get(iso)
    q = []
    dn = f'{drone["brand"]} {drone["model"]}' if drone else (("mon drone" if fr else "my drone"))
    if c:
        ans = " · ".join(x for x in [L(VERDICT_TXT[c["verdict"]], lang), L(c["summary"], lang), weight_note(c, drone, lang) if drone else ""] if x)
    elif cust and cust["lvl"] == "ban":
        ans = cust.get(lang, cust["en"])
    else:
        ans = ("Nous n'avons pas encore vérifié les règles de ce pays sur les sources officielles. Renseigne-toi auprès de l'aviation civile du pays et de son ambassade avant de partir." if fr
               else "We have not verified this country's rules against official sources yet. Check with its civil aviation authority and embassy before you go.")
    q.append(((f"Peut-on faire voler un {dn} {fr_in(name)} ?" if drone else f"Peut-on voler en drone {fr_in(name)} quand on est touriste ?") if fr else
              (f"Can I fly a {dn} in {name}?" if drone else f"Can tourists fly a drone in {name}?"), ans))
    if c:
        reg = (c.get("steps") or {}).get("register")
        sfoc = (c.get("steps") or {}).get("sfoc")
        if sfoc:  # Canada: visitors cannot register a drone, they need the foreign pilot permission
            q.append(("Faut-il s'enregistrer, et combien ça coûte ?" if fr else "Do I need to register, and how much does it cost?",
                      " · ".join(x for x in [("Non : un visiteur demande à la place l'autorisation pour pilote étranger" if fr else "No: a visitor asks for the foreign pilot permission instead"),
                                             L(sfoc["name"], lang), L(sfoc.get("cost"), lang), L(sfoc.get("time"), lang), L(sfoc.get("valid"), lang)] if x)))
        elif reg:
            bits = [L(reg.get("cost"), lang), L(reg.get("time"), lang), L(reg.get("valid"), lang)]
            eu_once = (("Les résidents européens le font dans leur pays de résidence, une seule fois pour toute l'Europe." if fr else
                        "European residents do it once in their home country, valid in all of Europe.") if c["regime"] == "eu" else "")
            q.append(("Faut-il s'enregistrer, et combien ça coûte ?" if fr else "Do I need to register, and how much does it cost?",
                      " · ".join(x for x in [("Oui" if fr else "Yes"), L(reg["name"], lang)] + bits + [eu_once] if x)))
        q.append(("L'assurance est-elle obligatoire ?" if fr else "Is insurance mandatory?", L(c["insurance"]["text"], lang)))
        q.append(("Où voir les zones interdites ?" if fr else "Where can I see the no-fly zones?",
                  " · ".join([("Sur la carte officielle, à regarder le jour du vol" if fr else "On the official map, to check on the day of the flight"),
                              L(c["map"]["name"], lang), c["map"]["url"]])))
    q.append(("Puis-je prendre mon drone dans l'avion ?" if fr else "Can I take my drone on the plane?",
              "Oui. Les batteries vont en cabine, jamais en soute, bornes protégées. Jusqu'à 100 Wh (presque tous les drones de loisir) : pas besoin d'accord ; de 100 à 160 Wh : accord de la compagnie et 2 batteries de rechange maximum ; au-delà : interdit." if fr else
              "Yes. Batteries go in the cabin, never in the hold, with terminals protected. Up to 100 Wh (almost all hobby drones): no approval needed; 100 to 160 Wh: airline approval and max 2 spares; above that: not allowed."))
    if cust:
        q.append(("Que risque-t-on à la douane ?" if fr else "What happens at customs?", cust.get(lang, cust["en"])))
    return q


def faq_html(items, lang):
    fr = lang == "fr"
    blocks = "".join(f"<details><summary>{e(a)}</summary><p>{e(b)}</p></details>" for a, b in items)
    ld = json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": a, "acceptedAnswer": {"@type": "Answer", "text": b}} for a, b in items]}, ensure_ascii=False)
    return f'<h2 id="faq">{"Questions fréquentes" if fr else "Frequently asked questions"}</h2><div class="faq">{blocks}</div>', f'<script type="application/ld+json">{ld}</script>'


def weight_note(c, d, lang):
    fr = lang == "fr"
    w = d["w"]
    if c["regime"] == "eu":
        if w < 250:
            return (f"Avec {w:g} g, pas d'examen ; inscription comme exploitant obligatoire car il a une caméra." if fr else
                    f"At {w:g} g, no exam; operator sign-up is required because it has a camera.")
        return (f"Avec {w:g} g, il faut l'inscription comme exploitant et le petit examen en ligne A1/A3." if fr else
                f"At {w:g} g, you need the operator sign-up and the short A1/A3 online test.")
    if c["regime"] == "uk":
        return ("Il faut le Flyer ID (test gratuit) et l'Operator ID." if fr else "You need the Flyer ID (free test) and the Operator ID.") if w >= 100 else ""
    if c["regime"] == "ca":
        return ((f"Avec {w:g} g, il faut l'examen en ligne et, pour un visiteur, l'autorisation pour pilote étranger." if fr else
                 f"At {w:g} g, you need the online exam and, as a visitor, the foreign pilot permission.") if w >= 250 else
                (f"Avec {w:g} g, ni examen ni autorisation." if fr else f"At {w:g} g, no exam or permission needed."))
    if c["regime"] == "us":
        return ((f"Avec {w:g} g, enregistrement obligatoire." if fr else f"At {w:g} g, registration is required.") if w >= 250 else
                (f"Avec {w:g} g, pas d'enregistrement." if fr else f"At {w:g} g, no registration needed."))
    return ""


def report_btn(ci, lang, rel):
    fr = lang == "fr"
    name = L(ci["name"], lang)
    return (f'<p><a class="btn ghost sm" data-rule-report="{e(ci["iso2"])}" data-page="{e(("" if lang == "en" else lang + "/") + rel)}" href="{e(mailto(("[CanIDrone] Erreur / info – " if fr else "[CanIDrone] Error / info – ") + name, (("Page : " if fr else "Page: ") + SITE["base_url"] + ("fr/" if fr else "") + rel + "\n" + ("Ce qui est faux ou manque :\nSource officielle (si tu l'as) :\n" if fr else "What is wrong or missing:\nOfficial source (if you have it):\n"))))}">'
            f'⚑ {"Signaler une erreur ou proposer une info" if fr else "Report an error or suggest info"}</a></p>')


def drone_links(ci, lang):
    if ci["tier"] != "verified":
        return ""
    fr = lang == "fr"
    ds = [d for d in DRONES if d["id"] in POPULAR]
    return (f'<h2 id="by-drone">{"Par drone" if fr else "By drone"}</h2><div class="grid">' +
            "".join(f'<a class="country-link" href="{ci["slug"]}/{d["id"]}.html">{e(d["brand"] + " " + d["model"])}</a>' for d in ds) + "</div>")


def travel_sections(ci, lang):
    return plane_block(lang) + temp_block(ci["iso2"], lang) + weather_block(ci["iso2"], lang) + contacts_block(ci, lang)


def trip_link(ci, lang):
    fr = lang == "fr"
    return (f'<p class="trip-cta">🧳 {"Plusieurs pays dans le même voyage ?" if fr else "Several countries on the same trip?"} '
            f'<a href="../trip.html?c={ci["iso2"]}">{"Faire une seule checklist" if fr else "Make one checklist"} →</a></p>')


def more_block(html, lang, what=True):
    """The long read of a page (rules in detail, plane, weather, questions, sources), closed at first so the checklist stands out."""
    fr = lang == "fr"
    sub = ("Règles en détail, assurance, avion, météo, contacts, questions et sources" if fr else "Rules in detail, insurance, plane, weather, contacts, questions and sources")
    return (f'<details class="all-countries more-info" id="more"><summary><span>{"En savoir plus" if fr else "Learn more"}</span></summary>'
            + (f'<p class="muted more-sub">{sub}</p>' if what else "") + html + "</details>")


def country_page(ci, lang):
    fr = lang == "fr"
    name = L(ci["name"], lang)
    iso = ci["iso2"]
    rel = f"countries/{ci['slug']}.html"
    title = (f"Drone {fr_in(name)} : règles pour touristes ({YEAR}) | CanIDrone" if fr else f"Drone rules in {name} for travellers ({YEAR}) | CanIDrone")
    desc = (f"Peut-on voler en drone {fr_in(name)} ? Enregistrement, certificat, assurance, douane, batteries en avion et zones interdites pour les visiteurs." if fr
            else f"Can you fly your drone in {name}? Registration, pilot certificate, insurance, customs, batteries on the plane and no-fly zones for visitors.")
    gloss = (f'<h2>{"Les mots expliqués" if fr else "Words explained"}</h2><dl class="gloss">' +
             "".join(f"<dt>{e(L(g['term'], lang))}</dt><dd>{e(L(g['def'], lang))}</dd>" for g in GLOSS) + "</dl>")
    crumbs = f'<p class="crumbs"><a href="../index.html">{TX[lang]["map"]}</a> › {e(name)}</p>'
    checker = check_card(ci, lang) + trip_link(ci, lang)
    eu_block = (f'<h2>{"Les règles européennes de base" if fr else "The basic European rules"}</h2><p>{e(L(EU["summary"], lang))}</p><ul>' +
                "".join(f"<li>{e(L(r, lang))}</li>" for r in EU["rules"]) + "</ul>")
    faq, ld = faq_html(faq_items(ci, lang), lang)
    cust = CUSTOMS.get(iso)
    extra_src = (cust["src"] if cust else []) + [TRAVEL["battery_src"][0]]
    h1 = f'<h1>{"Voler en drone" if fr else "Flying a drone in"} {"– " if fr else ""}{e(name)}</h1>'
    if ci["tier"] == "verified":
        c = by_iso[iso]
        v = c["verdict"]
        extras = "".join(f"<li>{e(L(x['text'], lang))}</li>" for x in c.get("extras", []))
        srcs = c["sources"] + (EU["sources"] if c["regime"] == "eu" else []) + extra_src
        body = f"""{crumbs}
<section class="hero">{h1}
<p><span class="verdict"><i style="background:{VERDICT_COLOR[v]}"></i>{e(L(VERDICT_TXT[v], lang))}</span></p>
<p style="margin-top:10px">{e(L(c["summary"], lang))}</p></section>
{customs_block(iso, lang)}
{checker}
{community_block(ci, lang)}
""" + more_block(f"""<h2>{"L'essentiel" if fr else "At a glance"}</h2>
<table><tr><th>{"Qui fait les règles" if fr else "Who makes the rules"}</th><td>{e(c["authority"])}</td></tr>
<tr><th>{"Où s'inscrire" if fr else "Where to sign up"}</th><td>{link(c["register_portal"])}</td></tr>
<tr><th>{"Carte des zones interdites" if fr else "Map of forbidden zones"}</th><td>{link(c["map"])}</td></tr>
<tr><th>{"Assurance" if fr else "Insurance"}</th><td>{e(L(c["insurance"]["text"], lang))}</td></tr></table>
<h2>{"Faut-il une assurance ? (selon le poids du drone)" if fr else "Do I need insurance? (by drone weight)"}</h2>
<table><tr><th>{"Poids du drone" if fr else "Drone weight"}</th><th>{"Assurance RC" if fr else "Liability insurance"}</th></tr>{ins_rows(c, lang)}</table>
<h2>{"Ce qui est spécial dans ce pays" if fr else "What's special in this country"}</h2><ul>{extras}</ul>
{travel_sections(ci, lang)}
{drone_links(ci, lang)}
{eu_block if c["regime"] == "eu" else ""}
{faq}
{gloss}
<h2>{"Sources officielles" if fr else "Official sources"}</h2><ul class="sources">{"".join(f"<li>{link(s)}</li>" for s in srcs)}</ul>""", lang) + f"""
<p class="note">{"Vérifié le" if fr else "Checked on"} {CHECKED}.</p>
{report_btn(ci, lang, rel)}"""
    elif ci["tier"] == "eu":
        body = f"""{crumbs}
<section class="hero">{h1}
<p><span class="verdict"><i style="background:var(--m-eu)"></i>{"Règles UE – détails nationaux pas encore vérifiés" if fr else "EU rules apply – national details not verified yet"}</span></p></section>
{customs_block(iso, lang)}
{checker}
{community_block(ci, lang)}
""" + more_block(f"""<h2>{"Où faire les démarches" if fr else "Where to do the paperwork"}</h2>
<p>{"L'inscription comme exploitant et l'examen A1/A3 se font dans ton pays de résidence. Si tu habites ici, retrouve le site officiel de ce pays dans la liste de l'EASA (l'agence européenne de la sécurité aérienne)." if fr else "The operator sign-up and the A1/A3 test are done in the country where you live. If you live here, find this country's official site in the EASA list (the European aviation safety agency)."}</p>
<p><a class="btn sm go" href="{EUA["url"]}" target="_blank" rel="noopener">{"Aller sur le site officiel" if fr else "Go to the official site"} – {e(EUA["name"])} ↗</a></p>
{eu_block}
<p class="note">{"Les règles nationales (assurance, zones, âge minimum) n'ont pas encore été vérifiées pour ce pays. Consulte l'autorité nationale de l'aviation civile avant de voler." if fr else "National rules (insurance, zones, minimum age) have not been verified for this country yet. Check with the national civil aviation authority before flying."}</p>
{travel_sections(ci, lang)}
{faq}
{gloss}
<h2>{"Sources" if fr else "Sources"}</h2><ul class="sources">{"".join(f"<li>{link(s)}</li>" for s in EU["sources"] + extra_src)}</ul>""", lang) + f"""
{report_btn(ci, lang, rel)}"""
    else:
        if cust and cust["lvl"] == "ban":
            verdict = f'<span class="verdict"><i style="background:var(--m-restricted)"></i>{e(L(VERDICT_TXT["restricted"], lang))}</span>'
            intro = ("Les conseils officiels aux voyageurs déconseillent clairement d'emporter un drone dans ce pays (voir ci-dessus). Les autres règles (enregistrement, zones) n'ont pas encore été vérifiées." if fr
                     else "Official travel advice clearly warns against bringing a drone into this country (see above). Other rules (registration, zones) have not been verified yet.")
        else:
            verdict = f'<span class="verdict"><i style="background:var(--m-none)"></i>{"Règles pas encore vérifiées" if fr else "Rules not verified yet"}</span>'
            intro = ("Nous n'avons pas encore vérifié les règles de ce pays sur les sources officielles. Avant de partir, contacte l'aviation civile du pays et son ambassade : certains pays interdisent même l'importation de drones." if fr
                     else "We have not verified this country's rules against official sources yet. Before you travel, contact the country's civil aviation authority and its embassy: some countries ban importing drones altogether.")
        body = f"""{crumbs}
<section class="hero">{h1}
<p>{verdict}</p></section>
{customs_block(iso, lang)}
<p>{intro}</p>
{checker}
{community_block(ci, lang)}
""" + more_block(f"""{dji_block(lang)}
{travel_sections(ci, lang)}
{faq}
{gloss}
<h2>{"Sources" if fr else "Sources"}</h2><ul class="sources">{"".join(f"<li>{link(s)}</li>" for s in extra_src)}</ul>""", lang) + f"""
{report_btn(ci, lang, rel)}"""
    return page(lang, rel, title, desc, body, head=ld, scripts=("guide.js", "social.js"))


def drone_page(ci, d, lang):
    """SEO page: one popular drone in one verified country, with the checklist preselected."""
    fr = lang == "fr"
    c = by_iso[ci["iso2"]]
    name = L(ci["name"], lang)
    dn = f'{d["brand"]} {d["model"]}'
    rel = f"countries/{ci['slug']}/{d['id']}.html"
    title = (f"{dn} {fr_in(name)} : peut-on voler ? ({YEAR}) | CanIDrone" if fr else f"{dn} in {name}: can you fly it? ({YEAR}) | CanIDrone")
    desc = (f"Ce qu'il faut faire pour voler avec un {dn} ({d['w']:g} g) {fr_in(name)} : inscription, examen, assurance, zones et batteries en avion." if fr else
            f"What you need to fly a {dn} ({d['w']:g} g) in {name}: sign-up, test, insurance, zones and batteries on the plane.")
    faq, ld = faq_html(faq_items(ci, lang, d), lang)
    v = c["verdict"]
    others = "".join(f'<a class="country-link" href="{x["id"]}.html">{e(x["brand"] + " " + x["model"])}</a>' for x in DRONES if x["id"] in POPULAR and x["id"] != d["id"])
    body = f"""<p class="crumbs"><a href="../../index.html">{TX[lang]["map"]}</a> › <a href="../{ci['slug']}.html">{e(name)}</a> › {e(dn)}</p>
<section class="hero"><h1>{e(dn)} {e(fr_in(name)) if fr else "in " + e(name)}</h1>
<p><span class="verdict"><i style="background:{VERDICT_COLOR[v]}"></i>{e(L(VERDICT_TXT[v], lang))}</span></p>
<p style="margin-top:10px"><span>{e(weight_note(c, d, lang))}</span> <span>{e(L(c["summary"], lang))}</span></p></section>
{customs_block(ci["iso2"], lang)}
{check_card(ci, lang, d['id'])}
<p><a class="btn" href="../{ci['slug']}.html">{"Toutes les règles drone –" if fr else "All drone rules –"} {e(name)} →</a></p>
""" + more_block(f"""{faq}
<h2>{"Autres drones" if fr else "Other drones"}</h2><div class="grid">{others}</div>""", lang, False) + f"""
<p class="note">{"Vérifié le" if fr else "Checked on"} {CHECKED}.</p>"""
    return page(lang, rel, title, desc, body, head=ld, scripts=("guide.js",))


def trip_page(lang):
    fr = lang == "fr"
    body = f"""<section class="hero"><h1>{"Checklist pour plusieurs pays" if fr else "Checklist for several countries"}</h1>
<p>{"Ajoute tous les pays de ton voyage : on regroupe ce qui se fait une seule fois (par exemple l'inscription européenne) et on te montre ce qui est propre à chaque pays." if fr else "Add every country on your trip: we group what you only do once (for example the European sign-up) and show what is specific to each country."}</p></section>
<div class="card" id="trip" data-trip></div>"""
    return page(lang, "trip.html", ("Checklist drone multi-pays | CanIDrone" if fr else "Multi-country drone checklist | CanIDrone"),
                ("Une seule checklist drone pour un voyage dans plusieurs pays : démarches communes et règles de chaque pays." if fr else
                 "One drone checklist for a trip through several countries: shared paperwork and each country's rules."), body, active="map")


def index_page(lang):
    fr = lang == "fr"
    ver = [c for c in INDEX if c["tier"] == "verified"]
    links = "".join(f'<a class="country-link" href="countries/{c["slug"]}.html"><i style="background:{VERDICT_COLOR[c["verdict"]]}"></i>{e(L(c["name"], lang))}</a>'
                    for c in sorted(ver, key=lambda c: L(c["name"], lang)))
    body = f"""
<section class="hero">
  <h1>{"Puis-je voler avec mon drone là-bas ?" if fr else "Can I fly my drone there?"}</h1>
  <p class="tagline">{"Vérifie avant de partir : les règles drone de chaque pays, expliquées simplement." if fr else "Check before you go: every country's drone rules, explained simply."}</p>
  <p>{"Survole la carte pour l'essentiel, clique pour les règles complètes, puis obtiens la checklist exacte pour ton drone." if fr else "Hover the map for the essentials, click for the full rules, then get the exact checklist for your drone."}</p>
</section>
<div class="map-wrap" id="worldmap"></div>
<h2 id="check-title">{"Ta checklist" if fr else "Your checklist"}</h2>
<div class="card" id="check" data-checker data-default="ES"></div>
<p class="trip-cta">🧳 {"Plusieurs pays dans le même voyage ?" if fr else "Several countries on the same trip?"} <a href="trip.html">{"Faire une seule checklist" if fr else "Make one checklist"} →</a></p>
{premium_links(lang)}<details class="all-countries" id="countries"><summary>{"Voir tous les pays" if fr else "See all countries"} ({len(ver)})</summary>
<div class="grid">{links}</div>
<p class="note">{"Chaque fiche est revérifiée régulièrement à partir des sources officielles." if fr else "Each country page is re-checked regularly against official sources."}</p></details>"""
    return page(lang, "index.html", "CanIDrone – " + ("Règles drone dans le monde pour les voyageurs" if fr else "Drone rules worldwide for travellers"),
                "Carte interactive des règles drone par pays, checklist par drone et carte des spots." if fr else
                "Interactive map of drone rules by country, a checklist for your drone, and a community map of drone spots.",
                body, scripts=("worldmap.js",), active="map")


def spots_page(lang):
    fr = lang == "fr"
    body = f"""<section class="hero"><h1>{"Spots drone" if fr else "Drone spots"}</h1>
<p>{"Les plus beaux lieux partagés par les pilotes : photos, vidéos, accès et statut légal." if fr else "The best places shared by pilots: photos, videos, access and legal status."}</p></section>
<div id="spots-app"></div>"""
    return page(lang, "spots.html", ("Carte des spots drone | CanIDrone" if fr else "Drone spots map | CanIDrone"),
                "Carte communautaire des spots drone avec photos et vidéos." if fr else "Community map of drone spots with photos and videos.",
                body, scripts=("vendor/leaflet.js", "sun.js", "spots.js"), active="spots")


def feed_page(lang):
    fr = lang == "fr"
    body = f"""<section class="hero"><h1>{"Le fil des vols" if fr else "The flight feed"}</h1>
<p>{"Les vols et les retours des pilotes du monde entier. Suis ceux que tu aimes, poste les tiens et remplis ton passeport drone." if fr else "Flights and experiences from pilots around the world. Follow the ones you like, post yours and fill your drone passport."}</p></section>
<div id="feed" data-feed></div>"""
    return page(lang, "feed.html", ("Communauté drone : le fil des vols | CanIDrone" if fr else "Drone community: the flight feed | CanIDrone"),
                "Les vols, photos et retours d'expérience des pilotes de drone en voyage, pays par pays." if fr else "Flights, photos and experiences of drone pilots on the road, country by country.",
                body, scripts=("social.js",), active="community")


def pilot_page(lang):
    fr = lang == "fr"
    body = '<div id="pilot" data-pilot></div>'
    return page(lang, "pilot.html", ("Profil pilote | CanIDrone" if fr else "Pilot profile | CanIDrone"),
                "Profil public d'un pilote de drone : ses vols, ses drones et son passeport drone." if fr else "Public profile of a drone pilot: flights, drones and drone passport.",
                body, scripts=("social.js",), active="community", head='<meta name="robots" content="noindex">')


def moderation_page(lang):
    # old address of the moderation page: it now lives in the admin page
    fr = lang == "fr"
    return page(lang, "moderation.html", "Modération | CanIDrone" if fr else "Moderation | CanIDrone", "Espace de modération de CanIDrone." if fr else "CanIDrone moderation area.",
                f'<section class="card"><p><a class="btn" href="admin.html#reports">{"Aller à la page admin" if fr else "Go to the admin page"} →</a></p></section>',
                head='<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=admin.html#reports">')


GITHUB_REPO = "arnould7/canidrone"


def admin_page(lang):
    fr = lang == "fr"
    return page(lang, "admin.html", "Admin | CanIDrone", "Espace d'administration de CanIDrone." if fr else "CanIDrone admin area.",
                f'<div id="admin" class="adm" data-admin data-repo="{GITHUB_REPO}" translate="no"></div>',
                scripts=("social.js", "admin.js"), head='<meta name="robots" content="noindex">')


def account_page(lang):
    return page(lang, "account.html", ("Mon compte | CanIDrone" if lang == "fr" else "My account | CanIDrone"),
                ("Ton compte CanIDrone : tes drones, certificats, voyages et spots enregistrés, avec une carte adaptée à ta situation." if lang == "fr" else
                 "Your CanIDrone account: your drones, certificates, trips and saved spots, with a map that adapts to your situation."),
                '<div id="account-app"></div>', scripts=("social.js", "account.js"), active="account")


# ---------- Premium (offer page) ----------
# False = free launch: the page presents Premium as "coming soon" and sells nothing.
# Before switching to True: connect Stripe and move the site off GitHub Pages (its terms exclude online shops).
PREMIUM_OPEN = False
def premium_links(lang):
    """Home page links to the holiday planner (free) and to "Can I fly here?" (only with the subscription: the spots map already tells it)."""
    fr = lang == "fr"
    planner = f"""<p class="trip-cta">🏖️ {"Pas encore de destination ?" if fr else "No destination yet?"} <a href="planner.html">{"Où partir avec ton drone" if fr else "Where to go with your drone"} →</a></p>
"""
    here = f"""<p class="trip-cta"><span aria-hidden="true">📍</span> <a href="here.html">{"Puis-je voler ici ?" if fr else "Can I fly here?"}</a></p>
"""
    return planner + (here if PREMIUM_ON else "")


PREMIUM_FEATURES = [
    ("🔔", "Rule-change alerts", "Alertes de changement de règles",
     "We tell you as soon as a rule changes in a country of your trips or favourites.", "On te prévient dès qu'une règle change dans un pays de tes voyages ou de tes favoris."),
    ("⏳", "Trip countdown", "Compte à rebours voyage",
     "The steps to start in time, before you leave: Japan in 30 days, register your drone now, it takes two weeks.", "Les démarches à lancer à temps avant de partir : Japon dans 30 jours, enregistre ton drone maintenant, il faut deux semaines."),
    ("📅", "Expiry reminders", "Rappels d'expiration",
     "An email before your certificate, operator number or insurance expires.", "Un e-mail avant que ton certificat, ton numéro d'exploitant ou ton assurance expire."),
    ("🛂", "Customs & police sheet", "Fiche douane et police",
     "A sheet in the local language: your drone, its weight, your papers and the rule that allows you to fly.", "Une fiche dans la langue du pays : ton drone, son poids, tes papiers et la règle qui t'autorise à voler."),
    ("📄", "Offline trip file", "Dossier de voyage hors ligne",
     "The checklist of your whole trip in one PDF, readable without internet.", "La checklist de tout ton voyage en un seul PDF, lisible sans internet."),
    ("🔋", "Batteries on the plane", "Batteries en avion",
     "The drone and battery rules of 50 airlines, and the check for your own batteries.", "Les règles drone et batteries de 50 compagnies aériennes, et le calcul pour tes batteries."),
    ("🌬️", "Drone weather on spots", "Météo drone sur les spots",
     "Wind at altitude, gusts and GPS conditions on every spot.", "Vent en altitude, rafales et conditions GPS sur chaque spot."),
    ("📍", "Can I fly here?", "Puis-je voler ici ?",
     "At the exact place where you are: rules for your drone, nearest airport, weather and light.", "À l'endroit exact où tu es : les règles pour ton drone, l'aéroport le plus proche, la météo et la lumière."),
    ("✨", "Golden hour & photo planning", "Heure dorée et planning photo",
     "Sunrise, sunset, golden hour and blue hour for every spot and every day of your trip.", "Lever, coucher, heure dorée et heure bleue pour chaque spot et chaque jour de ton voyage."),
    ("🧭", "Screen-by-screen guides", "Guides écran par écran",
     "The step-by-step guide is free for every country. Premium adds, for countries with real paperwork, every screen of the official form and what to type in each field.",
     "Le guide pas à pas est gratuit pour tous les pays. Le Premium ajoute, pour les pays à vraies démarches, chaque écran du formulaire officiel et quoi mettre dans chaque champ."),
    ("🏖️", "Holiday planner", "Planificateur de vacances",
     "Where can you go with your drone without any paperwork? Ranked for your drone and your papers.", "Où partir avec ton drone sans aucune démarche ? Classé selon ton drone et tes papiers."),
    ("📒", "Flight logbook", "Carnet de vol",
     "Your flights, countries and flight hours in one place, ready to export.", "Tes vols, tes pays et tes heures de vol au même endroit, prêts à exporter."),
    ("🏅", "Premium pilot badge", "Badge Pilote Premium",
     "A Premium badge on your public pilot profile and on your posts in the community.", "Un badge Premium sur ton profil pilote public et sur tes posts dans la communauté."),
]
PREMIUM_COMPARE = [  # (en, fr, free?)
    ("Drone rules of every country", "Règles drone de tous les pays", True), ("Checklist for your drone", "Checklist pour ton drone", True),
    ("My situation map", "Carte « Ma situation »", True), ("Multi-country trip checklist", "Checklist voyage multi-pays", True),
    ("Spots map, likes and comments", "Carte des spots, j'aime et commentaires", True),
    ("Step-by-step guide for every country", "Guide pas à pas pour chaque pays", True),
    ("Community: experiences, questions, flight feed and drone passport", "Communauté : retours d'expérience, questions, fil des vols et passeport drone", True),
    ("Rule-change alerts and trip countdown", "Alertes de règles et compte à rebours voyage", False), ("Expiry reminders", "Rappels d'expiration", False),
    ("Customs & police sheet, offline trip file", "Fiche douane et police, dossier hors ligne", False), ("Batteries on the plane", "Batteries en avion", False),
    ("Can I fly here? (airports, weather, light)", "Puis-je voler ici ? (aéroports, météo, lumière)", False), ("Drone weather and golden hour", "Météo drone et heure dorée", False), ("Screen-by-screen guides for official forms", "Guides écran par écran des formulaires officiels", False), ("Holiday planner", "Planificateur de vacances", False),
    ("Flight logbook", "Carnet de vol", False), ("Premium pilot badge", "Badge Pilote Premium", False),
]


def premium_page(lang):
    fr = lang == "fr"
    eur = (lambda v: v.replace(".", ",") + " €") if fr else (lambda v: "€" + v)
    T = lambda en, frs: frs if fr else en  # noqa: E731
    feats = "".join(f'<li><span class="pf-ic" aria-hidden="true">{ic}</span><div><h3>{e(T(en, frn))}</h3><p>{e(T(den, dfr))}</p></div></li>'
                    for ic, en, frn, den, dfr in PREMIUM_FEATURES)
    rows = "".join(f'<tr><th scope="row">{e(T(en, frn))}</th><td>{"<span class=yes aria-label=Yes>✓</span>" if free else "<span class=no aria-label=No>–</span>"}</td><td><span class="yes" aria-label="Yes">✓</span></td></tr>'
                   for en, frn, free in PREMIUM_COMPARE)
    faq = [(T("Do the rules stay free?", "Les règles restent gratuites ?"),
            T("Yes. The rules of every country, the checklist for your drone, the maps and the spots stay free for everyone. Premium adds tools on top.",
              "Oui. Les règles de tous les pays, la checklist pour ton drone, les cartes et les spots restent gratuits pour tout le monde. Le Premium ajoute des outils en plus.")),
           (T("How does the free trial work?", "Comment marche l'essai gratuit ?"),
            T("The yearly plan starts with 7 free days. If you cancel before the end, you pay nothing. Otherwise the year starts automatically.",
              "L'abonnement annuel commence par 7 jours gratuits. Si tu annules avant la fin, tu ne paies rien. Sinon, l'année démarre automatiquement.")),
           (T("Does the Trip Pass renew?", "Le Pass Voyage se renouvelle ?"),
            T("Never. You pay once and get Premium for 30 days. At the end, nothing is charged.",
              "Jamais. Tu paies une fois et tu as le Premium pendant 30 jours. À la fin, rien n'est prélevé.")),
           (T("How do I cancel?", "Comment j'annule ?"),
            T("In two clicks from your account. You keep Premium until the end of the period already paid.",
              "En deux clics depuis ton compte. Tu gardes le Premium jusqu'à la fin de la période déjà payée.")),
           (T("What is the founder price?", "C'est quoi le prix fondateur ?"),
            T("The first 100 members pay €9.99 a year for as long as they stay subscribed. After that, the yearly plan goes up to €14.99.",
              "Les 100 premiers membres paient 9,99 € par an tant qu'ils restent abonnés. Ensuite, l'abonnement annuel passe à 14,99 €.")),
           (T("Is payment secure?", "Le paiement est sécurisé ?"),
            T("Payment goes through Stripe, used by millions of businesses. CanIDrone never sees your card number.",
              "Le paiement passe par Stripe, utilisé par des millions d'entreprises. CanIDrone ne voit jamais ton numéro de carte.")),
]
    faq_html = "".join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in faq)
    buy = lambda plan, cls, txt: (f'<button class="btn {cls}" type="button" data-plan="{plan}">{txt}</button>' if PREMIUM_OPEN else  # noqa: E731
                                  f'<p class="plan-soon">{T("Coming soon", "Bientôt disponible")}</p>')
    notice = "" if PREMIUM_OPEN else ('<p class="pay-soon">' + T("Premium opens soon. Until then, the rules, the checklists, the spots and the community are open and free.",
                                                                 "Le Premium ouvre bientôt. En attendant, les règles, les checklists, les spots et la communauté sont ouverts et gratuits.") + "</p>")
    final = (f"""<p>{T("7 days free, then €9.99 a year at the founder price.", "7 jours gratuits, puis 9,99 € par an au prix fondateur.")}</p>
{buy("year", "", T("Try 7 days free", "Essayer 7 jours gratuits"))}""" if PREMIUM_OPEN else
             f"""<p>{T("Start with the free checklist for your drone.", "Commence par la checklist gratuite pour ton drone.")}</p>
<a class="btn" href="index.html">{T("Make my checklist", "Faire ma checklist")}</a>""")
    body = f"""<section class="hero premium-hero">
  <p class="pr-kicker"><span aria-hidden="true">★</span> CanIDrone Premium</p>
  <h1>{T("Fly abroad without the stress", "Voyage avec ton drone sans stress")}</h1>
  <p class="tagline">{T("Alerts, trip file and flying tools, so you never get caught out by a rule again.", "Alertes, dossier de voyage et outils de vol, pour ne plus jamais te faire surprendre par une règle.")}</p>
  <p class="pr-founder"><span aria-hidden="true">🚀</span> {T("Founder price: €9.99 a year for life, for the first 100 members", "Prix fondateur : 9,99 € par an à vie pour les 100 premiers membres")}</p>
</section>
{notice}
<div class="plans">
  <article class="plan">
    <h2>{T("Trip Pass", "Pass Voyage")}</h2>
    <p class="plan-for">{T("Perfect for one trip", "Idéal pour un voyage")}</p>
    <p class="price"><strong>{eur("4.99")}</strong> <span>{T("once", "une fois")}</span></p>
    <ul class="plan-pts"><li>{T("All of Premium for 30 days", "Tout le Premium pendant 30 jours")}</li><li>{T("One payment, never renewed", "Un seul paiement, jamais renouvelé")}</li></ul>
    {buy("pass", "ghost wide", T("Get the Trip Pass", "Prendre le Pass Voyage"))}
  </article>
  <article class="plan best">
    <p class="plan-tag">{T("Best value", "Meilleure offre")}</p>
    <h2>{T("Yearly", "Annuel")}</h2>
    <p class="plan-for">{T("For pilots who travel", "Pour les pilotes qui voyagent")}</p>
    <p class="price"><s>{eur("14.99")}</s> <strong>{eur("9.99")}</strong> <span>{T("a year", "par an")}</span></p>
    <p class="plan-small">{T("That's €0.83 a month. Founder price kept for life.", "Soit 0,83 € par mois. Prix fondateur garanti à vie.")}</p>
    <ul class="plan-pts"><li>{T("All of Premium, all year", "Tout le Premium toute l'année")}</li><li>{T("7 days free, cancel in two clicks", "7 jours gratuits, annulable en deux clics")}</li></ul>
    {buy("year", "wide", T("Try 7 days free", "Essayer 7 jours gratuits"))}
  </article>
</div>
<h2 class="pr-h2">{T("Everything in Premium", "Tout ce qu'il y a dans le Premium")}</h2>
<ul class="pr-feats">{feats}</ul>
<h2 class="pr-h2">{T("Free or Premium", "Gratuit ou Premium")}</h2>
<div class="card table-wrap"><table class="compare"><thead><tr><th scope="col"></th><th scope="col">{T("Free", "Gratuit")}</th><th scope="col">Premium</th></tr></thead><tbody>{rows}</tbody></table></div>
<section class="card referral"><h2><span aria-hidden="true">🤝</span> {T("Invite a friend", "Invite un ami")}</h2>
<p>{T("For each friend who subscribes with your link, you both get one month free.", "Pour chaque ami qui s'abonne avec ton lien, vous gagnez tous les deux un mois gratuit.")}</p></section>
<h2 class="pr-h2">{T("Questions", "Questions")}</h2>
<div class="faq">{faq_html}</div>
<section class="pr-final"><h2>{T("Ready for your next trip?", "Prêt pour ton prochain voyage ?")}</h2>
{final}</section>"""
    return page(lang, "premium.html", T("CanIDrone Premium – alerts and tools for flying abroad", "CanIDrone Premium – alertes et outils pour voler à l'étranger"),
                T("Rule-change alerts, trip countdown, customs sheet in the local language, offline trip file and more. Trip Pass €4.99 or €9.99 a year.",
                  "Alertes de règles, compte à rebours voyage, fiche douane traduite, dossier hors ligne et plus. Pass Voyage 4,99 € ou 9,99 € par an."),
                body, scripts=("premium.js",), active="premium")


def planner_page(lang):
    fr = lang == "fr"
    body = f"""<section class="hero">{'<p class="pr-kicker"><span aria-hidden="true">★</span> Premium</p>' if PREMIUM_ON else ""}
<h1>{"Où partir avec ton drone ?" if fr else "Where can you go with your drone?"}</h1>
<p>{"Tous les pays du monde classés pour ton drone et tes papiers : ceux où tu n'as rien à faire, ceux où quelques démarches en ligne suffisent, et ceux à éviter." if fr else "Every country in the world ranked for your drone and your papers: where you have nothing to do, where a few online steps are enough, and where to avoid."}</p></section>
<div class="card" id="planner-app"></div>"""
    return page(lang, "planner.html", ("Où partir avec mon drone ? Planificateur de vacances | CanIDrone" if fr else "Where can I go with my drone? Holiday planner | CanIDrone"),
                ("Trouve les pays où tu peux voler avec ton drone sans démarche, classés selon ton drone et tes certificats." if fr else
                 "Find the countries where you can fly your drone with no paperwork, ranked for your drone and your certificates."),
                body, scripts=("planner.js",), active="premium" if PREMIUM_ON else "map")


def here_page(lang):
    fr = lang == "fr"
    body = f"""<section class="hero"><p class="pr-kicker"><span aria-hidden="true">★</span> Premium</p>
<h1>{"Puis-je voler ici ?" if fr else "Can I fly here?"}</h1>
<p>{"Sur place ou en préparant ton voyage : les règles du pays pour ton drone, l'aéroport le plus proche, la météo du moment et la lumière pour tes photos, à l'endroit exact choisi." if fr else "On the spot or while planning your trip: the country's rules for your drone, the nearest airport, the weather right now and the light for your photos, at the exact place you choose."}</p></section>
<div class="card" id="here-app"></div>
<p class="note">{"Données des aéroports : OurAirports (domaine public). Météo : Open-Meteo." if fr else "Airport data: OurAirports (public domain). Weather: Open-Meteo."}</p>"""
    return page(lang, "here.html", ("Puis-je voler ici ? Règles, aéroports, météo et lumière | CanIDrone" if fr else "Can I fly here? Rules, airports, weather and light | CanIDrone"),
                ("Vérifie à l'endroit exact où tu es : règles pour ton drone, aéroport le plus proche, météo et heure dorée." if fr else
                 "Check at the exact place where you are: rules for your drone, nearest airport, weather and golden hour."),
                body, scripts=("vendor/leaflet.js", "sun.js", "here.js"), active="premium")


DESCS = {
    "about.html": ("Who makes CanIDrone, where the drone rules come from and how they are checked.", "Qui fait CanIDrone, d'où viennent les règles drone et comment elles sont vérifiées."),
    "privacy.html": ("What CanIDrone collects, why, and how to download or delete your data.", "Ce que CanIDrone collecte, pourquoi, et comment télécharger ou supprimer tes données."),
    "terms.html": ("Terms of use of CanIDrone: information only, your responsibility as a pilot, rules for shared spots.", "Conditions d'utilisation de CanIDrone : information uniquement, ta responsabilité de pilote, règles des spots partagés."),
    "legal.html": ("Legal notice of CanIDrone: publisher, hosting and credits.", "Mentions légales de CanIDrone : éditeur, hébergement et crédits."),
}


def text_page(lang, rel, title, paras):
    d = DESCS.get(rel, (title, title))
    return page(lang, rel, title + " | CanIDrone", d[1] if lang == "fr" else d[0], f'<section class="hero"><h1>{e(title)}</h1></section><div class="card">' +
                "".join(f"<p>{p}</p>" for p in paras) + "</div>")


ABOUT = {
    "en": ["CanIDrone helps travelling drone pilots understand the rules of each country before they pack their drone.",
           "Every rule links to its official source: the EU Aviation Safety Agency (EASA) and national aviation authorities. Pages show the date they were last checked, and an automated assistant re-checks them regularly.",
           "CanIDrone is an independent guide. It is not a government website and does not give legal advice. Rules change and local restrictions apply: always confirm with the authority of the country you visit.",
           "Some links may be affiliate links: if you buy through them, CanIDrone may earn a small commission at no extra cost to you."],
    "fr": ["CanIDrone aide les pilotes de drone qui voyagent à comprendre les règles de chaque pays avant de partir.",
           "Chaque règle renvoie à sa source officielle : l'Agence européenne de la sécurité aérienne (AESA) et les autorités nationales. Les pages indiquent leur date de vérification, et un assistant automatique les revérifie régulièrement.",
           "CanIDrone est un guide indépendant. Ce n'est pas un site gouvernemental et il ne donne pas de conseil juridique. Les règles changent et des restrictions locales s'appliquent : confirme toujours auprès de l'autorité du pays visité.",
           "Certains liens peuvent être affiliés : si tu achètes via ces liens, CanIDrone peut toucher une petite commission, sans surcoût pour toi."]}
PRIVACY = {
    "en": ["<strong>What we collect.</strong> If you create an account: your email, name, the drones, certificates, trips and saved spots you enter, and what you publish: spots, photos, comments, and in the community your pilot profile, posts, questions, answers, likes, follows and drone passport stamps.",
           "<strong>Why.</strong> Only to provide the service: personalised checklists, reminders, and the community spot map. No sale of data, no advertising profile.",
           "<strong>Where.</strong> Data is stored with our database provider (Supabase). What you publish is public: your spots and photos on the spot map, and in the community your pilot name, profile, posts and drone passport.",
           "<strong>Error reports.</strong> If you report an error on a page: your message, the link you give and your email if you leave it, kept while we handle the message. To limit spam, we keep an encoded fingerprint (hash) of your connection, not your IP address itself.",
           "<strong>Your rights (GDPR).</strong> You can see and edit your data in your account, download all of it as one file (\"Download my data\"), and delete your account and all your data at any time with the button at the bottom of the account page. For any request: canidrone@gmail.com.",
           "<strong>Cookies.</strong> Only what is needed to keep you signed in and remember your choices. If ads or cookie-based statistics are added, a banner will ask for your consent first. The maps load tiles from OpenStreetMap, Esri and OpenTopoMap, official drone zones from the authorities' map services, and weather from Open-Meteo."],
    "fr": ["<strong>Ce que nous collectons.</strong> Si tu crées un compte : ton e-mail, ton nom, les drones, certificats, voyages et spots enregistrés que tu saisis, et ce que tu publies : spots, photos, commentaires, et dans la communauté ton profil pilote, tes posts, questions, réponses, j'aime, abonnements et tampons du passeport drone.",
           "<strong>Pourquoi.</strong> Uniquement pour fournir le service : checklists personnalisées, rappels et carte communautaire des spots. Aucune revente de données, aucun profil publicitaire.",
           "<strong>Où.</strong> Les données sont stockées chez notre hébergeur de base de données (Supabase). Ce que tu publies est public : tes spots et photos sur la carte des spots, et dans la communauté ton nom de pilote, ton profil, tes posts et ton passeport drone.",
           "<strong>Signalements d'erreur.</strong> Si tu signales une erreur sur une page : ton message, le lien que tu donnes et ton e-mail si tu le laisses, conservés le temps de traiter le message. Pour limiter le spam, nous gardons une empreinte codée (hash) de ta connexion, pas ton adresse IP elle-même.",
           "<strong>Tes droits (RGPD).</strong> Tu peux consulter et modifier tes données dans ton compte, toutes les télécharger dans un fichier (« Télécharger mes données »), et supprimer ton compte et toutes tes données à tout moment avec le bouton en bas de la page compte. Pour toute demande : canidrone@gmail.com.",
           "<strong>Cookies.</strong> Seulement ce qui est nécessaire pour rester connecté et retenir tes choix. Si de la publicité ou des statistiques avec cookies sont ajoutées, une bannière te demandera d'abord ton accord. Les cartes chargent les fonds d'OpenStreetMap, Esri et OpenTopoMap, les zones drone officielles des services de cartes des autorités, et la météo d'Open-Meteo."]}
TERMS = {
    "en": ["CanIDrone provides information, not legal advice. You remain responsible for every flight and for checking the official rules and zone maps.",
           "A spot shared on CanIDrone is not a flight permission. Do not publish spots in prohibited areas, photos showing identifiable people without consent, or illegal flights.",
           "Content that breaks these rules is hidden automatically after several reports and may be removed. Accounts that break them may be blocked from publishing or closed.",
           "By publishing photos you confirm you own them and allow CanIDrone to display them on the site.",
           "In the community, share only what you lived yourself and flights that respected the local rules. No personal details about other people, no insults, no advertising."],
    "fr": ["CanIDrone fournit des informations, pas des conseils juridiques. Tu restes responsable de chaque vol et de la vérification des règles et cartes officielles.",
           "Un spot partagé sur CanIDrone n'est pas une autorisation de vol. Ne publie pas de spots en zone interdite, de photos montrant des personnes identifiables sans leur accord, ni de vols illégaux.",
           "Les contenus qui enfreignent ces règles sont masqués automatiquement après plusieurs signalements et peuvent être supprimés. Les comptes qui les enfreignent peuvent être bloqués pour la publication ou fermés.",
           "En publiant des photos, tu confirmes en être l'auteur et autorises CanIDrone à les afficher sur le site.",
           "Dans la communauté, partage seulement ce que tu as vécu toi-même et des vols qui respectaient les règles locales. Pas d'infos personnelles sur d'autres gens, pas d'insultes, pas de publicité."]}


CONTACT_EMAIL = "canidrone@gmail.com"
LEGAL = {
    "fr": ["<strong>Éditeur du site.</strong> Arnould Mesnard, entrepreneur individuel (EI), 28 allée des Épines, 78160 Marly-le-Roi, France. SIREN 989 211 487. "
           f'Contact : <a href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a>.',
           "<strong>Directeur de la publication.</strong> Arnould Mesnard.",
           "<strong>Hébergement du site.</strong> GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.",
           "<strong>Données des comptes.</strong> Supabase, Inc. (base de données et authentification), supabase.com.",
           "<strong>Informations.</strong> CanIDrone est un guide indépendant, sans lien avec les autorités de l'aviation civile. Les informations sont données à titre indicatif et ne constituent pas un conseil juridique.",
           "<strong>Cartes et données.</strong> Fonds de carte © contributeurs OpenStreetMap (ODbL), imagerie © Esri, relief © OpenTopoMap (CC-BY-SA), frontières Natural Earth, villes GeoNames (CC BY 4.0), météo Open-Meteo (CC BY 4.0), zones drone © DGAC/IGN, © OFAC/swisstopo, © dipul/DFS."],
    "en": ["<strong>Publisher.</strong> Arnould Mesnard, sole trader (EI), 28 allée des Épines, 78160 Marly-le-Roi, France. SIREN 989 211 487. "
           f'Contact: <a href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a>.',
           "<strong>Publication director.</strong> Arnould Mesnard.",
           "<strong>Hosting.</strong> GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, United States.",
           "<strong>Account data.</strong> Supabase, Inc. (database and authentication), supabase.com.",
           "<strong>Information.</strong> CanIDrone is an independent guide, not affiliated with any civil aviation authority. Information is indicative and is not legal advice.",
           "<strong>Maps and data.</strong> Base maps © OpenStreetMap contributors (ODbL), imagery © Esri, relief © OpenTopoMap (CC-BY-SA), borders Natural Earth, cities GeoNames (CC BY 4.0), weather Open-Meteo (CC BY 4.0), drone zones © DGAC/IGN, © FOCA/swisstopo, © dipul/DFS."]}


def mailto(subject, body=""):
    from urllib.parse import quote
    return f"mailto:{CONTACT_EMAIL}?subject={quote(subject)}" + (f"&body={quote(body)}" if body else "")


def contact_page(lang):
    fr = lang == "fr"
    body = f"""<section class="hero"><h1>{"Contact" if fr else "Contact"}</h1>
<p>{"Une question, une idée, ou une info fausse sur le site ? Écris-nous, on répond vite." if fr else "A question, an idea, or something wrong on the site? Write to us, we answer quickly."}</p></section>
<div class="card contact-cards">
  <a class="btn" href="{e(mailto("[CanIDrone] Question" if not fr else "[CanIDrone] Question"))}">✉ {"Écrire un message" if fr else "Write a message"}</a>
  <a class="btn ghost" href="{e(mailto("[CanIDrone] Erreur sur le site" if fr else "[CanIDrone] Error on the site", ("Page concernée :\nCe qui est faux :\nSource officielle (si tu l'as) :\n" if fr else "Page:\nWhat is wrong:\nOfficial source (if you have it):\n")))}">⚑ {"Signaler une erreur" if fr else "Report an error"}</a>
  <a class="btn ghost" href="{e(mailto("[CanIDrone] Partenariat" if fr else "[CanIDrone] Partnership"))}">🤝 {"Partenariat" if fr else "Partnership"}</a>
  <p class="muted">{CONTACT_EMAIL}</p>
</div>"""
    return page(lang, "contact.html", ("Contact | CanIDrone"), ("Une question, une erreur à signaler ou un partenariat ? Écris à l'équipe CanIDrone." if lang == "fr" else
                "A question, an error to report or a partnership? Write to the CanIDrone team."), body)


def not_found_page():
    from urllib.parse import urlparse
    base = urlparse(SITE["base_url"]).path  # absolute path: works whatever folder the 404 is shown for
    body = f"""<section class="hero"><h1>Oups, cette page n'existe pas</h1>
<p>This page doesn't exist. Le lien est peut-être cassé ou la page a changé de nom.</p></section>
<div class="card"><p><a class="btn" href="{base}fr/index.html">Carte des règles (FR)</a> <a class="btn ghost" href="{base}index.html">Rules map (EN)</a> <a class="btn ghost" href="{base}fr/spots.html">Spots</a></p></div>"""
    html = page("fr", "404.html", "Page introuvable | CanIDrone", "Page introuvable", body, head='<meta name="robots" content="noindex">')
    html = re.sub(r'<link rel="alternate" hreflang="[^"]+" href="[^"]+">', "", html)
    return html.replace('data-root="../"', f'data-root="{base}"').replace('data-langroot=""', f'data-langroot="{base}fr/"').replace('href="../assets', f'href="{base}assets').replace('src="../assets', f'src="{base}assets').replace('href="../manifest', f'href="{base}manifest').replace('href="index.html"', f'href="{base}fr/index.html"').replace('href="spots.html"', f'href="{base}fr/spots.html"').replace('href="premium.html"', f'href="{base}fr/premium.html"').replace('href="account.html"', f'href="{base}fr/account.html"').replace('href="about.html"', f'href="{base}fr/about.html"').replace('href="contact.html"', f'href="{base}fr/contact.html"').replace('href="legal.html"', f'href="{base}fr/legal.html"').replace('href="privacy.html"', f'href="{base}fr/privacy.html"').replace('href="terms.html"', f'href="{base}fr/terms.html"').replace('href="../404.html"', f'href="{base}404.html"')


for _l in NEW_LANGS:  # rendered in English, translated afterwards
    for _d in (TX, ABOUT, PRIVACY, TERMS, LEGAL):
        _d[_l] = _d["en"]


def loc(html_text, lang):
    """Pages in es/de/it/pt are rendered in English, then translated sentence by sentence."""
    return TR[lang].tr_html(html_text) if lang in NEW_LANGS else html_text


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / "assets" / "vendor").mkdir(parents=True)
    for f in ("style.css", "i18n.js", "config.js", "store.js", "checker.js", "worldmap.js", "spots.js", "account.js", "app.js", "premium.js", "planner.js", "here.js", "sun.js", "guide.js", "social.js", "admin.js"):
        shutil.copy(ROOT / "src" / f, OUT / "assets" / f)
    # the agent's journal, shown in the admin page (the repository is public anyway)
    shutil.copy(ROOT / "agent" / "journal.json", OUT / "assets" / "agent_journal.json")
    for f in (ROOT / "vendor").iterdir():
        shutil.copy(f, OUT / "assets" / "vendor" / f.name)
    shutil.copy(ROOT / "data" / "world.json", OUT / "assets" / "world.json")
    shutil.copy(ROOT / "data" / "globe.json", OUT / "assets" / "globe.json")
    shutil.copy(ROOT / "data" / "customs_sheet.json", OUT / "assets" / "customs_sheet.json")
    shutil.copy(ROOT / "data" / "airports.json", OUT / "assets" / "airports.json")
    shutil.copy(ROOT / "data" / "airlines.json", OUT / "assets" / "airlines.json")
    # Premium screen-by-screen guides; steps that use the same official site share one guide (US territories, UK overseas territories)
    gd = json.loads((ROOT / "data" / "guide_detail.json").read_text(encoding="utf-8"))
    by_url = {}
    for cc in (VERIFIED.values() if isinstance(VERIFIED, dict) else VERIFIED):
        for k, sp in (cc.get("steps") or {}).items():
            if f'{cc["iso2"]}:{k}' in gd:
                by_url[sp["url"]] = f'{cc["iso2"]}:{k}'
    gd["_alias"] = {f'{cc["iso2"]}:{k}': by_url[sp["url"]] for cc in (VERIFIED.values() if isinstance(VERIFIED, dict) else VERIFIED)
                    for k, sp in (cc.get("steps") or {}).items() if f'{cc["iso2"]}:{k}' not in gd and sp["url"] in by_url}
    (OUT / "assets" / "guide_detail.json").write_text(json.dumps(gd, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    shutil.copy(ROOT / "data" / "countries-50m.json", OUT / "assets" / "countries-50m.json")
    shutil.copy(ROOT / "data" / "cities.txt", OUT / "assets" / "cities.txt")
    (OUT / "assets" / "data.js").write_text("window.FLYLEGAL = " + json.dumps(
        {"countries": VERIFIED, "index": INDEX, "drones": DRONES, "eu": sorted(EU_MEMBERS), "euAuthorities": EUA, "customs": CUSTOMS, "batterySrc": TRAVEL["battery_src"][0], "names": NAMES_I18N}, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    urls = []
    (OUT / "assets" / "lang").mkdir()
    for lang in LANGS:
        base = OUT / ("" if lang == "en" else lang)
        (base / "countries").mkdir(parents=True, exist_ok=True)
        pre = "" if lang == "en" else lang + "/"
        for rel, content in (("index.html", index_page(lang)), ("spots.html", spots_page(lang)), ("account.html", account_page(lang)),
                             ("about.html", text_page(lang, "about.html", "À propos de CanIDrone" if lang == "fr" else "About CanIDrone", ABOUT[lang])),
                             ("privacy.html", text_page(lang, "privacy.html", "Confidentialité" if lang == "fr" else "Privacy", PRIVACY[lang])),
                             ("terms.html", text_page(lang, "terms.html", "Conditions d'utilisation" if lang == "fr" else "Terms of use", TERMS[lang])),
                             ("legal.html", text_page(lang, "legal.html", "Mentions légales" if lang == "fr" else "Legal notice", LEGAL[lang])),
                             ("contact.html", contact_page(lang)), ("trip.html", trip_page(lang)), ("planner.html", planner_page(lang)), *((("premium.html", premium_page(lang)), ("here.html", here_page(lang))) if PREMIUM_ON else ()),
                             ("feed.html", feed_page(lang)), ("pilot.html", pilot_page(lang)), ("moderation.html", moderation_page(lang)), ("admin.html", admin_page(lang))):
            (base / rel).write_text(loc(content, lang), encoding="utf-8")
            if rel not in ("account.html", "pilot.html", "moderation.html", "admin.html"):
                urls.append(pre + rel.replace("index.html", ""))
        for ci in INDEX:
            (base / "countries" / f"{ci['slug']}.html").write_text(loc(country_page(ci, lang), lang), encoding="utf-8")
            urls.append(f"{pre}countries/{ci['slug']}.html")
            if ci["tier"] == "verified":
                (base / "countries" / ci["slug"]).mkdir(exist_ok=True)
                for d in DRONES:
                    if d["id"] in POPULAR:
                        (base / "countries" / ci["slug"] / f"{d['id']}.html").write_text(loc(drone_page(ci, d, lang), lang), encoding="utf-8")
                        urls.append(f"{pre}countries/{ci['slug']}/{d['id']}.html")
    for l in NEW_LANGS:
        dyn = json.loads((I18N_DIR / "dynamic.json").read_text(encoding="utf-8")) if (I18N_DIR / "dynamic.json").exists() else []
        dyn = set(dyn) | {TR[l]._tpl(c["summary"]["en"], []) for c in (VERIFIED.values() if isinstance(VERIFIED, dict) else VERIFIED) if c.get("summary")}  # map cards show the summaries
        pack = {k: v for k, v in TR[l].table.items() if k in dyn or k == "{C}"}
        (OUT / "assets" / "lang" / f"{l}.js").write_text("window.FL_TR = " + json.dumps(pack, ensure_ascii=False, separators=(",", ":")) + ";\nwindow.FL_PREP = " +
                                                      json.dumps(PREPS_I18N.get(l, {}), ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    if COLLECT:
        miss = sorted(set().union(*(TR[l].collect for l in NEW_LANGS)))
        (I18N_DIR / "static_missing.json").write_text(json.dumps(miss, ensure_ascii=False, indent=0), encoding="utf-8")
        print("static templates missing:", len(miss))
    (OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
                                     "".join(f"  <url><loc>{SITE['base_url']}{u}</loc><lastmod>{CHECKED}</lastmod></url>\n" for u in urls) + "</urlset>\n", encoding="utf-8")
    (OUT / "404.html").write_text(not_found_page(), encoding="utf-8")
    from urllib.parse import urlparse
    base = urlparse(SITE["base_url"]).path
    (OUT / "manifest.webmanifest").write_text(json.dumps({
        "name": "CanIDrone – drone rules worldwide", "short_name": "CanIDrone", "start_url": base + "fr/index.html", "scope": base,
        "display": "standalone", "background_color": "#f6f8fb", "theme_color": "#0b6e4f", "lang": "fr",
        "description": "Règles drone de chaque pays, checklist et spots.",
        "icons": [{"src": base + "assets/icon-192.png", "sizes": "192x192", "type": "image/png"}, {"src": base + "assets/icon-512.png", "sizes": "512x512", "type": "image/png"},
                  {"src": base + "assets/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, ensure_ascii=False), encoding="utf-8")
    for f in (ROOT / "brand").iterdir():
        shutil.copy(f, OUT / "assets" / f.name)
    shutil.copy(ROOT / "src" / "sw.js", OUT / "sw.js")
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE['base_url']}sitemap.xml\n", encoding="utf-8")
    (OUT / ".nojekyll").write_text("", encoding="utf-8")
    host = urlparse(SITE["base_url"]).hostname
    if not host.endswith(".github.io"):
        (OUT / "CNAME").write_text(host + "\n", encoding="utf-8")  # custom domain for GitHub Pages
    print(f"Built {len(INDEX)} countries × {len(LANGS)} languages ({sum(c['tier'] == 'verified' for c in INDEX)} verified) into {OUT}")


if __name__ == "__main__":
    main()
