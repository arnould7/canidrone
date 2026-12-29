#!/usr/bin/env python3
"""Builds the CanIDrone static site (English at the root, French under /fr/) into docs/.

Usage: python3 build.py      (GitHub Pages serves the docs/ folder of the main branch)
Inputs: data/countries.json (verified rules), data/drones.json, data/world.json (map, made by tools/make_world.js)
"""
import html
import os
import sys
import json
import math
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
ASK_FIRST = re.compile(r"^(Ask|Registration|Filming permit)")


def start_days(sp):
    """How many days before the trip a step must be started: what its "time" says, plus a week of margin. 0 = minutes, online."""
    s = (sp["time"]["en"] if isinstance(sp.get("time"), dict) else str(sp.get("time") or "")).lower()
    m = re.search(r"(\d+)", s)
    n, few = int(m.group(1)) if m else 1, bool(re.search(r"several|few", s))
    if "month" in s:
        return n * 30 + 7
    if "week" in s:
        return (21 if few else n * 7) + 7
    if "working day" in s:
        return math.ceil(n * 1.4) + 7
    if "day" in s:
        return (7 if few else n) + 7
    return 0


# Words of the rules that speak about bringing the drone in: such a country never gets the green "nothing at customs" line
IMPORTS = re.compile(r"\bimport|customs|seiz|confiscat|bringing (a|your|in a) ?drone|before entry|on arrival", re.I)
for _c in DATA["countries"]:
    for _s in (_c.get("steps") or {}).values():
        if start_days(_s):
            _s["lead"] = start_days(_s)
    for _x in _c.get("todo", []):
        _t, _st = _x["title"]["en"], _x.get("state") or "todo"
        if _st == "todo" or _st == "warn" and ASK_FIRST.search(_t):
            _sp = (_c.get("steps") or {}).get(_x.get("step") or "")
            _x.setdefault("lead", _sp.get("lead", 0) if _sp else 7 if re.search(r"each flight|^Notify|^Declare|European rules|^Read |^Check |^Fill in|police station", _t) else 28)  # 28: a letter to an authority
    _all = [_c["summary"]["en"]] + [f'{x["title"]["en"]} {x["body"]["en"]}' for x in _c.get("todo", [])] + [x["text"]["en"] for x in _c.get("extras", [])]
    if _c["verdict"] in ("restricted", "unclear") or any(IMPORTS.search(x) for x in _all):
        _c["imports"] = "ask" if _c["verdict"] == "unclear" and not any(IMPORTS.search(x) for x in _all) else "rule"
PREMIUM_ON = not re.search(r"^\s*premium:\s*false", (ROOT / "src" / "config.js").read_text(encoding="utf-8"), re.M)  # False = no subscription: no Premium page or menu link, the holiday planner is free
ALERTS_ON = bool(re.search(r"^\s*alerts:\s*true", (ROOT / "src" / "config.js").read_text(encoding="utf-8"), re.M))  # False = no email alert anywhere: no button, nothing in the account, nothing in the privacy page
GLOSS = DATA.get("glossary", [])
EU_MEMBERS = set(DATA["eu_members"])
_cfg = lambda k: re.search(rf'^\s*{k}:\s*"?([\w-]*)', (ROOT / "src" / "config.js").read_text(encoding="utf-8"), re.M).group(1)  # noqa: E731
ADSENSE = _cfg("adsenseId")  # AdSense publisher number (public): proves to Google that the site is ours (meta tag + ads.txt)
ADS_ON = _cfg("ads") == "true"
if not re.fullmatch(r"pub-\d{16}", ADSENSE) or ADS_ON and not re.fullmatch(r"\d{10}", _cfg("adSlot")):
    sys.exit("src/config.js: adsenseId must look like pub-1234567890123456 and, with ads on, adSlot needs its 10 digits")
GSC_FILE = "google22a15457240a5521.html"  # Google Search Console: proves the site is ours; must stay online for good
INDEXNOW = "0b7c84a6e20c905469e14df20e4d16bf"  # public key: proves to Bing and the others that .github/workflows/indexnow.yml speaks for the site
TEXT_DATE = "2026-12-28"  # last time the texts of all the pages changed (sitemap): change it with them
CHECKED = SITE["checked"]  # default; a country can carry its own "checked" date
YEAR = CHECKED[:4]
LANGS = ("en", "fr", "es", "de", "it", "pt", "br")
NEW_LANGS = ("es", "de", "it", "pt", "br")
HTML_LANG = {"pt": "pt-PT", "br": "pt-BR"}  # folder -> language code
e = html.escape


def ic(name):
    """An icon of data/icons.svg (Lucide). %R% = path to the site root, %B% = build number, both filled in by page()."""
    return f'<svg class="ic" aria-hidden="true"><use href="%R%assets/icons.svg?v=%B%#{name}"></use></svg>'


WP = '<svg class="wp" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 20.5 1.5 1.5H22.5Z"></path></svg>'  # waypoint of a flight plan: it points to the next step (down; to the right in .legs on a wide screen)
MARK = '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="mk-g" d="M10.8 53.2A30 30 0 0 1 53.2 10.8Z"></path><path class="mk-r" d="M53.2 10.8A30 30 0 0 1 10.8 53.2Z"></path><path class="mk-h" d="M47.6 16.4 57.9 26.7M40 24l17.4 17.4M32 32l18.6 18.6M24 40l14.6 14.6M16.4 47.6l6 6"></path><circle class="mk-o" cx="32" cy="32" r="28.5"></circle><path class="mk-o" d="M11.9 52.1 52.1 11.9"></path></svg>'


def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


# ---------- country index (every country on the map) ----------
by_iso = {c["iso2"]: c for c in VERIFIED}
LASTMOD = {f'{c["slug"]}.html': c.get("checked", CHECKED) for c in VERIFIED}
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
from i18n_tr import GLUE, Translator  # noqa: E402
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

# Screen-by-screen guides of the official forms; steps that use the same official site share one guide (US territories, UK overseas territories)
GUIDE = json.loads((ROOT / "data" / "guide_detail.json").read_text(encoding="utf-8"))
_by_url = {sp["url"]: f'{c["iso2"]}:{k}' for c in VERIFIED for k, sp in (c.get("steps") or {}).items() if f'{c["iso2"]}:{k}' in GUIDE}
GUIDE_ALIAS = {f'{c["iso2"]}:{k}': _by_url[sp["url"]] for c in VERIFIED for k, sp in (c.get("steps") or {}).items() if f'{c["iso2"]}:{k}' not in GUIDE and sp["url"] in _by_url}

TX = {
    "en": {"map": "Rules map", "go": "Where to go", "trip": "My trip", "premium": "Premium", "account": "Account", "about": "About", "privacy": "Privacy", "terms": "Terms", "legal": "Legal notice", "contact": "Contact", "skip": "Skip to content",
           "foot": f"Each country page shows its sources and the date of its last check. Drone rules change: always confirm with the national authority before you fly. CanIDrone is an independent guide, not a government website, and not legal advice.",
           "other": "FR"},
    "fr": {"map": "Carte des règles", "go": "Où partir", "trip": "Mon voyage", "premium": "Premium", "account": "Compte", "about": "À propos", "privacy": "Confidentialité", "terms": "Conditions", "legal": "Mentions légales", "contact": "Contact", "skip": "Aller au contenu",
           "foot": f"Chaque page pays indique ses sources et la date de sa dernière vérification. Les règles changent : confirme toujours auprès de l'autorité nationale avant de voler. CanIDrone est un guide indépendant, pas un site gouvernemental, et ne donne pas de conseil juridique.",
           "other": "EN"},
}
LANG_NAMES = {"en": "English", "fr": "Français", "es": "Español", "de": "Deutsch", "it": "Italiano", "pt": "Português", "br": "Português (Brasil)"}
KEY = {"easy": ({"en": "Allowed, all online", "fr": "Autorisé, tout en ligne"}, {"en": "Do everything online before you go", "fr": "Tout se fait en ligne avant de partir"}),
       "paperwork": ({"en": "Allowed, extra steps", "fr": "Autorisé, avec démarches"}, {"en": "Insurance, filming permit or local approval", "fr": "Assurance, permis de filmer ou accord sur place"}),
       "restricted": ({"en": "Restricted or banned", "fr": "Restreint ou interdit"}, {"en": "Tourists face limits or a ban", "fr": "Limité ou interdit pour les touristes"}),
       "unclear": ({"en": "Rules unclear", "fr": "Règles pas claires"}, {"en": "Ask for written permission first", "fr": "Demande d'abord un accord écrit"})}
VERDICT_TXT = {"easy": {"en": "Allowed, all online", "fr": "Autorisé, tout en ligne"},
               "paperwork": {"en": "Allowed, extra steps", "fr": "Autorisé, avec démarches"},
               "restricted": {"en": "Restricted or banned", "fr": "Restreint ou interdit"},
               "unclear": {"en": "Rules unclear", "fr": "Règles pas claires"}}
# countries.json "unconfirmed": true = no rule published by the civil aviation authority was checked for this country
UNCONFIRMED_TXT = {"en": "Not confirmed by the civil aviation authority. This page relies on travel advice or other indirect sources, not on the authority's own rules. Get its written answer before you pack your drone.",
                   "fr": "Non confirmé par l'aviation civile du pays. Cette page s'appuie sur des conseils aux voyageurs ou d'autres sources indirectes, pas sur les règles de l'aviation civile elle-même. Demande-lui une réponse écrite avant d'emporter ton drone."}


def L(o, lang):
    return o.get(lang) or o.get("en", "") if isinstance(o, dict) else (o or "")


def glue(*sentences):
    """Whole sentences in one string (search description, questions and answers). They are translated one by one, see i18n_tr.py."""
    return (GLUE + " " + GLUE).join(s for s in sentences if s)


def label(name, value):
    """"Cost:" + "€5" -> "Cost: €5." """
    return f"{name}{GLUE} {GLUE}{value}" + ("" if value.endswith((".", "!", "?")) else f"{GLUE}.{GLUE}") if value else ""


def link(o):
    return f'<a href="{e(o["url"])}" target="_blank" rel="noopener">{e(o.get("name") or o.get("title"))}</a>'


def page(lang, rel, title, desc, body, scripts=(), active="", head="", data="", ld=(), share="og.png"):
    """rel = path of the page inside the language root, e.g. 'countries/spain.html'.
    data: "" = names and drones only; "rules" = the rules of every country (planner, trip); a country page carries its own rules.
    ld: what the page is, for search engines (schema.org); share: the picture shown when the link is shared."""
    depth = rel.count("/")
    langroot = "../" * depth
    root = langroot + ("" if lang == "en" else "../")
    P = lambda l: "" if l == "en" else l + "/"  # noqa: E731
    canon = SITE["base_url"] + P(lang) + rel.replace("index.html", "")
    alts = "".join(f'<link rel="alternate" hreflang="{HTML_LANG.get(l, l)}" href="{e(SITE["base_url"] + P(l) + rel.replace("index.html", ""))}">' for l in LANGS) + \
        f'<link rel="alternate" hreflang="x-default" href="{e(SITE["base_url"] + rel.replace("index.html", ""))}">'
    switch = (f'<div class="langs" translate="no">{ic("languages")}<select class="lang" aria-label="Language" onchange="location.href=this.value+location.search+location.hash">' +
              "".join(f'<option value="{root}{P(l)}{rel}"{" selected" if l == lang else ""}>{LANG_NAMES[l]}</option>' for l in LANGS) + "</select></div>")
    t = TX[lang]
    short = {"map": "Règles" if lang == "fr" else "Rules"}
    nav = "".join(f'<a href="{langroot}{h}"{" aria-current=page" if active == k else ""}{" data-nav-account" if k == "account" else ""}>{ic(i)}'
                  f'<span class="nav-l">{t[k]}</span><span class="nav-s">{short.get(k, t[k])}</span></a>'
                  for k, h, i in (("map", "index.html", "globe"), ("go", "planner.html", "palmtree"), ("trip", "trip.html", "route"), ("premium", "premium.html", "star"), ("account", "account.html", "user-round")) if k != "premium" or PREMIUM_ON)
    scripts = (*scripts, *(["ads.js"] if re.search(r'class="ad"|data-ad-choices', body) else []))
    js = ["config.js", "visit.js", *([f"lang/{lang}.js"] if lang in NEW_LANGS else []), "i18n.js", f"data/core-{lang}.js", *([f"data/rules-{lang}.js"] if data == "rules" else []), "ui.js", "store.js", *scripts, "app.js"]
    tags = "".join(f'<script defer src="{root}assets/{x}?v={BUILD}"></script>\n' for x in js)
    extra_css = f'<link rel="stylesheet" href="{root}assets/vendor/leaflet.css">' if "vendor/leaflet.js" in scripts else ""
    return f"""<!DOCTYPE html>
<html lang="{HTML_LANG.get(lang, lang)}" data-root="{root}" data-langroot="{langroot}" data-build="{BUILD}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<title>{e(title)}</title>
<meta name="google-adsense-account" content="ca-{ADSENSE}">
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{e(canon)}">
{alts}
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="CanIDrone"><meta property="og:url" content="{e(canon)}">
<meta property="og:image" content="{SITE["base_url"]}assets/{share}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{root}assets/icon.svg" type="image/svg+xml"><link rel="icon" href="{root}assets/icon-192.png" sizes="192x192">
<link rel="apple-touch-icon" href="{root}assets/apple-touch-icon.png"><link rel="manifest" href="{langroot}manifest.webmanifest">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#14101f" media="(prefers-color-scheme: dark)">
<link rel="preload" href="{root}assets/fonts/b612-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="{root}assets/fonts/b612-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{root}assets/style.css?v={BUILD}">{extra_css}{head}{ld_tag(ld, canon)}
{tags}</head>
<body>
<a class="skip" href="#main">{t["skip"]}</a>
<header class="top"><div class="wrap">
  <a class="logo" href="{langroot}index.html" translate="no">{MARK}<span translate="no">CanIDrone</span></a>
  <nav class="nav" aria-label="{"Menu principal" if lang == "fr" else "Main menu"}">{nav}</nav>{switch}
</div></header>
<main id="main">
{body.replace("%R%", root).replace("%B%", BUILD)}
</main>
<footer class="end"><div class="wrap"><nav aria-label="{"Guides" if lang == "fr" else "Guides"}"><a href="{langroot}drone-laws-by-country.html">{"Réglementation drone par pays" if lang == "fr" else "Drone laws by country"}</a><a href="{langroot}countries-where-drones-are-banned.html">{"Pays où les drones sont interdits" if lang == "fr" else "Countries where drones are banned"}</a><a href="{langroot}drone-on-a-plane.html">{"Prendre l’avion avec un drone" if lang == "fr" else "Taking a drone on a plane"}</a><a href="{langroot}drone-law-changes.html">{"Les règles qui viennent de changer" if lang == "fr" else "The rules that just changed"}</a><a href="{langroot}drone-laws-map.html">{"La carte pour ton site" if lang == "fr" else "The map for your site"}</a></nav><p>{e(t["foot"])}</p>
<nav aria-label="{"Pied de page" if lang == "fr" else "Footer"}"><a href="{langroot}about.html">{t["about"]}</a><a href="{langroot}contact.html">{t["contact"]}</a><a href="{langroot}legal.html">{t["legal"]}</a><a href="{langroot}privacy.html">{t["privacy"]}</a><a href="{langroot}terms.html">{t["terms"]}</a></nav></div></footer>
</body>
</html>
""".replace("%R%", root).replace("%B%", BUILD)


SITE_ID, ORG_ID = SITE["base_url"] + "#site", SITE["base_url"] + "#org"
ORG = {"@type": "Organization", "@id": ORG_ID, "name": "CanIDrone", "url": SITE["base_url"], "logo": SITE["base_url"] + "assets/icon-512.png"}
WEBSITE = {"@type": "WebSite", "@id": SITE_ID, "name": "CanIDrone", "alternateName": ["Can I Drone", "canidrone.com"], "url": SITE["base_url"], "publisher": {"@id": ORG_ID}}


def ld_tag(items, canon):
    if not items:
        return ""
    items = [{**x, "@id": canon, "url": canon, "isPartOf": {"@id": SITE_ID}, "publisher": {"@id": ORG_ID}} if x["@type"] in ("WebPage", "CollectionPage", "AboutPage") else x for x in items]
    return f'<script type="application/ld+json">{json.dumps({"@context": "https://schema.org", "@graph": [WEBSITE, ORG, *items]}, ensure_ascii=False).replace("</", "<" + chr(92) + "/")}</script>'


def crumbs_ld(lang, *steps):
    """steps: (name, path inside the language). Shown by Google in place of the address."""
    base = SITE["base_url"] + ("" if lang == "en" else lang + "/")
    return {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": base + p} for i, (n, p) in enumerate(steps)]}


def ad_block(lang, need=""):
    """One ad (src/ads.js), 2 at most per page and never near the answer, a box to tick or a button. Google imposes the wording above it.
    Not on: country pages without verified rules, account, contact, legal pages, 404 and offline. need: shown only once this selector exists."""
    word = "Publicités" if lang == "fr" else "Advertisements"
    return f'<div class="ad" data-ad{f" data-need={chr(34)}{need}{chr(34)} hidden" if need else ""}><p class="ad-l">{word}</p><div class="ad-box"></div></div>' if ADS_ON else ""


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


def step_facts(sp, lang):
    tags = []
    for key, icon in (("cost", "coins"), ("time", "clock"), ("valid", "calendar-check"), ("ease", "thumbs-up")):
        if sp.get(key):
            tags.append(f'<span class="tag">{ic(icon)}<span>{e(L(sp[key], lang))}</span></span>')
    return f'<div class="tags">{"".join(tags)}</div>' if tags else ""


def go_link(sp, lang, cls="btn sm go"):
    fr = lang == "fr"
    unofficial = sp.get("unofficial") or "unofficial" in (sp.get("name") or "").lower() if isinstance(sp.get("name"), str) else False
    word = ("Ouvrir" if fr else "Open") if unofficial else ("Aller sur le site officiel" if fr else "Go to the official site")
    return f'<a class="{cls}" href="{e(sp["url"])}" target="_blank" rel="noopener">{word} – {e(L(sp["name"], lang))}</a>'


def step_card(k, sp, lang, eu_resident_note=False):
    i = 1 if lang == "fr" else 0
    who = ""
    if eu_resident_note:
        who = ('<p class="step-who">Seulement si tu habites dans ce pays (ou si tu vis hors d\'Europe et y voles en premier). Sinon, fais-le dans ton propre pays.</p>' if lang == "fr"
               else '<p class="step-who">Only if you live in this country (or live outside Europe and fly here first). Otherwise, do it in your own country.</p>')
    note = f'<p class="step-note">{e(L(sp["note"], lang))}</p>' if sp.get("note") else ""
    if sp.get("src") == "guide":
        note += ('<p class="step-src">Prix relevé sur un guide spécialisé : à confirmer sur le site officiel.</p>' if lang == "fr"
                 else '<p class="step-src">Price taken from a specialised guide: confirm it on the official site.</p>')
    title = L(sp["label"], lang) if sp.get("label") else STEP_LABEL[k][i]
    return f'<strong>{e(title)}</strong>{who}{step_facts(sp, lang)}{note}<div class="gd-act">{go_link(sp, lang)}</div>'


NOGO_TITLE = {"en": "Customs can hold a drone without a permit", "fr": "La douane peut retenir un drone sans autorisation"}


def no_block(c, iso, lang):
    """When the answer is no: why, and what to do, instead of a checklist (guide.js writes the same block)."""
    fr = lang == "fr"
    T = lambda en, frs: frs if fr else en  # noqa: E731
    cust = CUSTOMS.get(iso)
    why = ([f"<strong>{e(L(NOGO_TITLE if cust['lvl'] == 'permit' else CUST_TITLE[cust['lvl']], lang))}</strong><p>{e(L(cust, lang))}</p>"] if cust else []) + [f"<strong>{e(L(x['title'], lang))}</strong><p>{e(L(x['body'], lang))}</p>" for x in c.get("todo", []) if x.get("state") == "stop" and not (cust and cust["lvl"] == "ban" and x["title"]["en"] == "Do not bring your drone")]
    if c["regime"] in ("ma", "ae"):
        why.append(f"<p>{e(L(c['extras'][0]['text'], lang))}</p>")
    return (f'<div class="nogo"><h2>{T("Why you should travel without it", "Pourquoi voyager sans lui")}</h2><ul class="nogo-why">{"".join("<li>" + ic("ban") + f"<div>{x}</div></li>" for x in why)}</ul>'
            f'<h3>{T("If the drone is already in your luggage", "Si le drone est déjà dans tes bagages")}</h3><p>{T("Declare it at customs yourself rather than hide it, ask for a receipt if they keep it, and do not take it out to fly.", "Déclare-le toi-même à la douane au lieu de le cacher, demande un reçu si elle le garde, et ne le sors pas pour voler.")}</p>'
            f'<p class="row-actions"><a class="btn" href="../planner.html">{T("See where you can fly it", "Voir où tu peux le faire voler")}</a></p></div>')


def guide_block(ci, lang):
    """Step-by-step checklist. This static version (for search engines and browsers without JavaScript) lists the steps
    with their conditions; guide.js then replaces it with the version for the visitor's drone and country of residence."""
    fr = lang == "fr"
    iso = ci["iso2"]
    c = by_iso.get(iso)
    T = lambda en, frs: frs if fr else en  # noqa: E731
    sign = {"info": "info", "ok": "check", "todo": "clipboard-list", "warn": "triangle-alert", "stop": "ban"}
    li = lambda title, body="", cls="info": f'<li class="gd-step st-{cls}"><span class="gd-i">{ic(sign[cls])}</span><div class="gd-body"><strong>{title}</strong>{f"<p>{body}</p>" if body else ""}</div></li>'  # noqa: E731
    ph = lambda title, inner: f'<li class="stage"><div class="stage-h">{WP}<h3>{title}</h3></div><ol class="gd-steps">{inner}</ol></li>' if inner else ""  # noqa: E731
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
                         (f'</p><p><a href="{e(sp["url"])}" target="_blank" rel="noopener">{e(sp["name"])}</a>' if sp else ""), {"stop": "stop", "ok": "ok", "info": "info", "warn": "warn"}.get(x.get("state"), "todo"))
    elif c and c.get("steps"):
        eu = c["regime"] == "eu"
        before += "".join(f'<li class="gd-step st-todo"><span class="gd-i">{ic("clipboard-list")}</span><div class="gd-body">{step_card(k, v, lang, eu)}</div></li>'
                          for k, v in c["steps"].items() if k in STEP_LABEL or v.get("label"))
    elif c:
        before += li(e(L(c["summary"], lang)))
    if c and c["insurance"]["rule"] in ("all", "min_weight"):
        before += li(T("Liability insurance that covers drones", "Assurance responsabilité civile qui couvre les drones"), e(L(c["insurance"]["text"], lang)), "todo")
    before += "".join(li(e(L(x["title"], lang)), e(L(x["text"], lang)), "todo" if x.get("need") else "warn") for x in (c.get("extras", []) if c else []) if x.get("early"))
    cust = CUSTOMS.get(iso)
    imports = c.get("imports") if c else "ask"
    pack = (li(T("Keep your certificates and numbers on your phone, plus a paper copy", "Garde tes certificats et numéros sur ton téléphone, plus une copie papier"),
               T("Police or customs may ask for them.", "La police ou la douane peuvent les demander.")) +
            li(T("Print the customs and police sheet in the local language", "Imprime la fiche douane et police dans la langue du pays")))
    air = li(T("All batteries in the cabin, never in the hold", "Toutes les batteries en cabine, jamais en soute"),
             T("Cover the terminals of each spare battery. Under 100 Wh (most leisure drones): no airline approval needed.", "Protège les contacts de chaque batterie de rechange. Moins de 100 Wh (la plupart des drones de loisir) : pas d'accord de la compagnie."))
    if cust and cust["lvl"] != "check":
        before = li(e(L(CUST_TITLE[cust["lvl"]], lang)), e(L(cust, lang)), "stop" if cust["lvl"] == "ban" else "warn") + before
    arr = li(*((T("Customs: show the written approval", "Douane : montre l'accord écrit"), T("This country has a rule on bringing a drone in: see “Before you leave”. Keep the approval on your phone and on paper.", "Ce pays a une règle sur l'entrée des drones : voir « Avant de partir ». Garde l'accord sur ton téléphone et sur papier."), "warn") if cust or imports == "rule" else
               (T("Customs: ask before you leave", "Douane : demande avant de partir"), T("We found no official rule on bringing a drone in. Ask the authority or the embassy, and carry the written answer.", "Nous n'avons trouvé aucune règle officielle sur l'entrée des drones. Demande à l'aviation civile ou à l'ambassade, et garde la réponse écrite sur toi."), "warn") if imports == "ask" else
               (T("Customs: no special drone rule found", "Douane : pas de règle drone spéciale relevée"), T("The drone goes through like normal luggage. Keep your papers at hand.", "Le drone passe comme un bagage normal. Garde tes papiers à portée de main."), "ok")))
    site = ((li(T("Check the official zone map on the day of the flight", "Regarde la carte officielle des zones le jour du vol") if "unofficial" not in str(c["map"].get("name", "")).lower() else T("Check the zone map on the day of the flight", "Regarde la carte des zones le jour du vol"), link(c["map"])) if c and c.get("map") else "") +
            (li(T("Rules specific to this country", "Règles propres à ce pays"), "</p><p>".join(e(L(x["text"], lang)) for x in c["extras"] if not x.get("early")), "warn") if c and any(not x.get("early") for x in c.get("extras", [])) else ""))
    top = height_of(c, lang)[0] if c else 0
    fly = li(T("The basic rules almost everywhere", "Les règles de base presque partout"),
             "<span>" + T("Keep the drone in sight, never over crowds, far from airports, military sites and people who did not agree.", "Garde le drone en vue, jamais au-dessus d'une foule, loin des aéroports, des sites militaires et des gens qui ne sont pas d'accord.") + "</span> <span>" +
             (T(f"Maximum height here: {top} m.", f"Hauteur maximale ici : {top} m.") if top else T("We could not confirm the maximum height here: 120 m is the usual limit elsewhere.", "Nous n'avons pas pu confirmer la hauteur maximale ici : 120 m est la limite habituelle ailleurs.")) + "</span>")
    after = li(T("Tell the next pilots how it went", "Raconte aux prochains pilotes comment ça s'est passé"),
               T("Your experience is what others look for before leaving.", "Ton expérience, c'est ce que les autres cherchent avant de partir."))
    if c and answer(c)[0] in ("no", "best"):
        return f'<section class="log" id="guide"><div class="wrap" data-guide data-country="{iso}">{no_block(c, iso, lang)}</div></section>'
    return (f'<section class="log" id="guide"><div class="wrap" data-guide data-country="{iso}"><div class="log-hd"><h2>{T("Your checklist, step by step", "Ta checklist, étape par étape")}</h2></div>'
            f'<ol class="stages">{ph(T("Before you leave", "Avant de partir"), before)}{ph(T("Packing", "En faisant ta valise"), pack)}{ph(T("At the airport", "À l&#39;aéroport"), air)}'
            f'{ph(T("On arrival", "À l&#39;arrivée"), arr)}{ph(T("On site, before each flight", "Sur place, avant chaque vol"), site)}{ph(T("In flight", "En vol"), fly)}{ph(T("After the trip", "Après le voyage"), after)}</ol></div></section>')


def community_block(ci, lang):
    fr = lang == "fr"
    return (f'<section class="community" id="community"><div class="wrap" data-social data-country="{ci["iso2"]}"><h2>{"Retours de pilotes" if fr else "From other pilots"}</h2>'
            f'<p class="sub">{"Ce que les pilotes ont vécu sur place : douane, police, démarches et conseils." if fr else "What pilots lived there: customs, police, paperwork and tips."}</p></div></section>')


# ---------- the answer at the top of a country page ----------
# Same rules as FL.answer in checker.js, for the drone and the country of residence shown first (tools/check_answers.py compares the two)
RES = {"en": "GB", "fr": "FR", "es": "ES", "de": "DE", "it": "IT", "pt": "PT", "br": "BR"}
HARD_BAN = re.compile(r"^(Do not bring|Not open to|Foreign operators|Tourists cannot|No flights over)")
BIG = {"go": ("Yes, you can fly.", "Oui, tu peux voler."), "one": ("Yes, after 1 step.", "Oui, après 1 étape."), "steps": ("Yes, after {n} steps.", "Oui, après {n} étapes."),
       "perm": ("Only with permission.", "Seulement avec une autorisation."), "drone": ("Not with this drone.", "Pas avec ce drone."), "best": ("Best to leave it at home.", "Mieux vaut le laisser à la maison."),
       "no": ("No. Leave it at home.", "Non. Laisse-le à la maison."), "ask": ("Ask before you pack it.", "Demande avant de l'emporter.")}
FIELD = {"go": "f-go", "one": "f-step", "steps": "f-step", "perm": "f-ban", "drone": "f-ban", "best": "f-ban", "no": "f-ban", "ask": "f-ask"}
START = {"none": ("No paperwork before you leave.", "Aucune démarche avant de partir."), "week": ("Start about a week before you leave.", "Commence environ une semaine avant de partir."),
         "weeks": ("Start at least {n} weeks before you leave.", "Commence au moins {n} semaines avant de partir."), "months": ("Start at least {n} months before you leave.", "Commence au moins {n} mois avant de partir.")}


def start_text(k, n, lead, lang):
    """The line under the answer: when to begin (same words as FL.startText in checker.js)."""
    if k in ("no", "best"):
        return ""
    key = "none" if not n and not lead and k == "go" else "week" if lead <= 7 else "weeks" if lead < 60 else "months"
    if key == "week" and k in ("go", "ask", "perm", "drone"):
        return ""
    return START[key][lang == "fr"].replace("{n}", str(math.ceil(lead / 30) if key == "months" else math.ceil(lead / 7)))


def answer(c, w=249, cam=True):
    """-> what to say, how many things to do before leaving, how many days ahead to start."""
    iso, r = c["iso2"], c["regime"]
    cust = CUSTOMS.get(iso)
    if r in ("ma", "ae") or (cust and cust["lvl"] == "ban"):
        return "no", 0, 0
    n = 1 if cust and cust["lvl"] == "permit" else 0
    lead = 28 if n else 0
    for x in c.get("extras", []):
        k = x.get("if") or {}
        if not x.get("early") or w < k.get("min_weight", 0) or k.get("camera") and not cam:
            continue
        lead = max(lead, x.get("lead", 1))  # 1: something to read before leaving, even when there is nothing to do
        n += bool(x.get("need"))
    stops, conds = [], False
    if r == "gen":
        for x in c.get("todo", []):
            if x.get("min_weight") and w < x["min_weight"] or x.get("max_weight") and w > x["max_weight"] or (x.get("camera") is True and not cam):
                continue
            t, st = x["title"]["en"], x.get("state") or "todo"
            if st == "stop":
                stops.append(t)
                conds = conds or bool(x.get("min_weight") or x.get("max_weight"))
            elif st == "todo" or st == "warn" and ASK_FIRST.search(t):
                n += 1
                lead = max(lead, x.get("lead", 0))
    else:
        sp = c.get("steps") or {}
        for k in {"us": ["trust"] + (["register"] if w >= 250 else []), "ca": ["exam", "sfoc"] if w >= 250 else [], "jp": ["register"] if w >= 100 else [], "th": ["nbtc"] + (["caat"] if cam or w >= 250 else [])}.get(r, []):
            lead = max(lead, (sp.get(k) or {}).get("lead", 0))
        n += {"eu": (1 if w >= 250 or cam else 0) + (1 if w >= 250 else 0), "uk": (1 if w >= 100 else 0) + (1 if w >= 250 or (w >= 100 and cam) else 0), "us": 1 + (1 if w >= 250 else 0),
              "ca": 2 if w >= 250 else 0, "jp": 1 if w >= 100 else 0, "th": 1 + (1 if cam or w >= 250 else 0), "au": 0}[r]
    ins = c["insurance"]
    if ins["rule"] == "all" or ins["rule"] == "aerial_work" and cam or ins["rule"] == "min_weight" and w >= ins["min_weight"]:
        n += 1
    if c["verdict"] == "restricted":
        return ("no" if any(HARD_BAN.search(t) for t in stops) else "best" if stops else "perm"), 0, lead
    if stops and conds:
        return "drone", 0, 0
    if c["verdict"] == "unclear":
        return "ask", 0, lead
    return ("go" if n == 0 else "one" if n == 1 else "steps"), n, lead


def field(c, k):
    """Colour of the answer: the same as on the map ("all online" is green even when there are steps)."""
    return "f-go" if k in ("one", "steps") and c["verdict"] == "easy" else FIELD[k]


# ---------- how high: read from the sentences of the country itself, never guessed ----------
HIGH = [re.compile(x) for x in (r"[Ss]tay below (\d+) m(?:,| and) (?:in sight|away)", r"[Mm]ax (\d+) m,", r"no higher than (\d+) m\b", r"^(\d+) m maximum, in daylight", r"(\d+) m high at most", r"strict limits apply: (\d+) m maximum",
                                r"higher than 150 ft \(about (\d+) m\)", r"below 400 ft \(about (\d+) m\)", r"open category, up to (\d+) m", r"below (\d+) m and within")]
NEAR = re.compile(r"Within (\d+) km of a runway, stay below (\d+) m")


def height_of(c, lang):
    """The maximum height and the sentence that gives it: (metres, sentence, (km, m) near a runway, its sentence)."""
    top, txt, near, ntxt = 0, "", None, ""
    if c["regime"] == "eu":
        top, txt = 120, L(EU["rules"][0], lang)
    for x in [x["text"] for x in c.get("extras", [])] + [x["body"] for x in c.get("todo", [])] + [c["summary"]]:
        if "Guides report" in x["en"] or "toy exception" in x["en"]:
            continue
        m = NEAR.search(x["en"])
        if m:
            near, ntxt = (int(m.group(1)), int(m.group(2))), L(x, lang)
            continue
        if not top:
            for r in HIGH:
                m = r.search(x["en"])
                if m:
                    top, txt = int(m.group(1)), L(x, lang)
                    break
    return top, txt, near, ntxt


def height_block(c, lang):
    fr = lang == "fr"
    if c["verdict"] in ("restricted", "unclear"):
        return ""
    top, txt, near, ntxt = height_of(c, lang)
    if not top:
        return ""
    full = max(top * 1.28, 60)
    pc = lambda v: f"{100 * v / full:.1f}%"  # noqa: E731
    floors = max(5, round(top / 15) * 5)
    side = f'<div class="alt-ok alt-near" style="height:{pc(near[1])}"><strong>{near[1]} m</strong></div>' if near else ""
    foot = f'<p class="alt-ft"><span>{"Piste" if fr else "Runway"}</span><span>{near[0]} km</span></p>' if near else ""
    return (f'<section class="high"><div class="wrap"><h2>{"Jusqu’à quelle hauteur voler" if fr else "How high you can fly"}</h2><p class="sub">{e(txt)}</p>{f"<p class=sub>{e(ntxt)}</p>" if ntxt else ""}'
            f'<div class="alt{" alt-2" if near else ""}">{side}<div class="alt-ok alt-top" style="height:{pc(top)}"><strong>{top} m</strong>{ic("drone")}</div><i class="tower" style="height:{pc(top)}"></i></div>{foot}'
            f'<p class="note">{f"La tour donne l’échelle : environ {floors} étages." if fr else f"The tower gives the scale: about {floors} storeys."}</p></div></section>')


DJI = {"name": "DJI FlySafe GEO zone map", "url": "https://fly-safe.dji.com/nfz/nfz-query"}
CHEV = ic("chevron-down")


def acc(id_, title, inner):
    """One long read, closed at first. A link to #id opens it (app.js)."""
    return f'<details class="acc" id="{id_}"><summary><span>{title}</span>{CHEV}</summary><div class="acc-in">{inner}</div></details>'


# ---------- French "en / au / aux / à" before a country name ----------
FR_A = {"Chypre", "Cuba", "Madagascar", "Singapour", "Monaco", "Malte", "Maurice", "Taïwan", "Hong Kong", "Macao", "Bahreïn", "Porto Rico", "Mayotte", "Gibraltar",
        "Jersey", "Guernesey", "Guam", "Aruba", "Curaçao", "Nauru", "Kiribati", "Sainte-Lucie", "Saint-Marin", "Sao Tomé-et-Principe", "Saint-Martin", "Saint-Barthélemy", "Anguilla", "Montserrat", "Niue", "Tokelau", "Pitcairn"}
FR_ALA = {"Grenade": "à la Grenade", "Dominique": "à la Dominique", "Barbade": "à la Barbade", "La Réunion": "à La Réunion", "Réunion": "à La Réunion", "Martinique": "en Martinique",
          "Fidji": "aux Fidji", "Tonga": "aux Tonga", "Timor-Leste": "au Timor-Leste", "Samoa": "aux Samoa", "El Salvador": "au Salvador", "Saint-Siège (Vatican)": "au Vatican", "Åland": "aux Îles Åland",
          "Île de Man": "sur l'Île de Man", "Île Norfolk": "sur l'Île Norfolk", "Océan Indien Britannique": "dans le Territoire britannique de l'océan Indien"}
FR_A |= {"Oman", "Djibouti", "Niué", "Wallis-et-Futuna", "Antigua-et-Barbuda", "São Tomé-et-Principe", "Trinité-et-Tobago"}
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



# ---------- customs, plane, temporary restrictions, contacts, questions ----------
CUST_TITLE = {"ban": {"fr": "Douane : n'emporte pas ton drone", "en": "Customs: don't bring your drone"},
              "permit": {"fr": "Douane : autorisation à obtenir avant d'arriver", "en": "Customs: get an authorisation before you arrive"},
              "check": {"fr": "Restrictions locales à connaître", "en": "Local restrictions to know"}}



def plane_block(lang):
    fr = lang == "fr"
    return acc("plane", "En avion avec ton drone" if fr else "Flying there with your drone", plane_rules(lang) +
               f'<p><a href="../drone-on-a-plane.html">{"Les règles de chaque compagnie aérienne" if fr else "The rules of each airline"}</a></p>')


def plane_rules(lang):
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
    return (f'<div class="t-scroll" tabindex="0" role="region" aria-label="{head[1]}"><table class="t bat"><tr>{"".join(f"<th>{h}</th>" for h in head)}</tr>' +
               "".join(f"<tr><td><strong>{a}</strong></td><td>{b}</td><td>{c}</td></tr>" for a, b, c in rows) + "</table></div>"
               f'<ul>{"".join(f"<li>{t}</li>" for t in tips)}</ul>'
               f'<p class="note">{"Règles de l’IATA (association des compagnies aériennes) pour les passagers" if fr else "IATA (airline association) rules for passengers"}{" :" if fr else ":"} {link(TRAVEL["battery_src"][0])}</p>')


def temp_block(iso, lang):
    fr = lang == "fr"
    x = TRAVEL["temp"].get(iso)
    base = ("La carte des zones ne montre pas tout : des interdictions temporaires s'ajoutent lors d'événements (concerts, sport, visites officielles), d'incendies ou d'opérations de secours. Elles sont publiées dans les NOTAM (avis aux pilotes). Vérifie la veille et le jour du vol, et respecte toujours les panneaux et consignes sur place."
            if fr else "The zones map doesn't show everything: temporary bans are added for events (concerts, sport, official visits), fires or rescue operations. They are published in NOTAMs (notices to pilots). Check the day before and on the day, and always follow signs and instructions on site.")
    extra = f'<p>{e(x.get(lang, x["en"]))}</p><p>{go_link(x["link"], lang)}</p>' if x else ""
    return acc("temp", "Restrictions temporaires" if fr else "Temporary restrictions", f"<p>{base}</p>{extra}")


def facts_block(ci, lang, rel):
    """Who makes the rules, the official links, the sources and the date of the last check: always visible."""
    fr = lang == "fr"
    T = lambda en, frs: frs if fr else en  # noqa: E731
    iso, c = ci["iso2"], by_iso.get(ci["iso2"])
    rows = []
    if c:
        rows += [(T("Checked on", "Vérifié le"), f'<time datetime="{c.get("checked", CHECKED)}">{c.get("checked", CHECKED)}</time>'),
                 (T("Who makes the rules", "Qui fait les règles"), e(c["authority"])),
                 *([] if answer(c)[0] in ("no", "best") else [(T("Where to sign up", "Où s'inscrire"), link(c["register_portal"]))]),
                 (T("Map of forbidden zones", "Carte des zones interdites"), link(c["map"])),
                 (T("Insurance", "Assurance"), e(L(c["insurance"]["text"], lang)))]
    else:
        rows += [(T("Civil aviation authority", "Aviation civile"), link(EUA) if ci["tier"] == "eu" else T("Not checked yet", "Pas encore vérifié")), (T("Zone map (unofficial)", "Carte des zones (non officielle)"), link(DJI))]
    em = TRAVEL["emergency"].get(iso)
    if em:
        rows.append((T("Emergency", "Urgences"), " · ".join(f'<a href="tel:{n}">{n}</a>' for n in em)))
    adv = [link({"name": "France Diplomatie – Conseils aux voyageurs (choisir le pays)", "url": "https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs"})] if fr else []
    slug = TRAVEL["fcdo"].get(iso)
    if slug:
        adv.append(link({"name": T("GOV.UK – Foreign travel advice", "GOV.UK – Travel advice (en anglais)"), "url": f"https://www.gov.uk/foreign-travel-advice/{slug}"}))
    if adv:
        rows.append((T("Travel advice", "Conseils aux voyageurs"), "<ul>" + "".join(f"<li>{a}</li>" for a in adv) + "</ul>"))
    rows.append((T("Drone seized or in trouble", "Drone saisi ou problème"), T("Contact your country's embassy or consulate there.", "Contacte l'ambassade ou le consulat de ton pays sur place.")))
    cust = CUSTOMS.get(iso)
    srcs = (c["sources"] if c else []) + (EU["sources"] if ci["tier"] == "eu" or c and c["regime"] == "eu" else []) + (cust["src"] if cust else []) + [TRAVEL["battery_src"][0]]
    rows.append(("Sources", '<ul class="sources">' + "".join(f"<li>{link(s)}</li>" for s in srcs) + "</ul>"))
    return (f'<div id="contacts"><h2>{T("Sources and contacts", "Sources et contacts")}</h2><dl class="dl">' + "".join(f"<div><dt>{a}</dt><dd>{b}</dd></div>" for a, b in rows) + f"</dl>{report_btn(ci, lang, rel)}</div>")


# English says "in the United States": only the English pages, the other languages are built from the bare name
THE = {"US", "GB", "NL", "PH", "AE", "BS", "DO", "CF", "MV", "SC", "KM", "SB", "MH", "CD", "CG", "CZ", "KY", "VI", "VG", "FK", "IM", "MP", "TC", "CK", "FO",
       "TF", "AX", "IO", "HM", "GS"}


def the(iso, name, lang):
    return "the " + name if lang == "en" and iso in THE and not name.lower().startswith("the ") else name


def unconfirmed(c, k, lang):
    """The "not confirmed" warning. After "leave it at home", without its last sentence (get an answer before you pack)."""
    if not (c and c.get("unconfirmed")):
        return ""
    return L({a: b.rsplit(". ", 1)[0] + "." for a, b in UNCONFIRMED_TXT.items()} if k in ("no", "best") else UNCONFIRMED_TXT, lang)


def faq_items(ci, lang):
    """Questions and whole answers, each one understandable alone: this is what search engines and AI assistants quote (FAQPage)."""
    fr = lang == "fr"
    iso = ci["iso2"]
    name = the(iso, L(ci["name"], lang), lang)
    there = fr_in(name) if fr else "in " + name
    c = by_iso.get(iso)
    cust = CUSTOMS.get(iso)
    q = []
    if c:
        k, n, lead = answer(c)
        whose = ("Cette réponse vaut pour un drone de 249 g avec caméra." if fr else "This answer is for a drone of 249 g with a camera.") if k in ("go", "one", "steps") else ""
        ans = glue(BIG[k][fr].replace("{n}", str(n)), start_text(k, n, lead, lang), whose, L(c["summary"], lang), unconfirmed(c, k, lang))
    elif cust and cust["lvl"] == "ban":
        ans = cust.get(lang, cust["en"])
    else:
        ans = ("Nous n'avons pas encore vérifié les règles de ce pays sur les sources officielles. Renseigne-toi auprès de l'aviation civile du pays et de son ambassade avant de partir." if fr
               else "We have not verified this country's rules against official sources yet. Check with its civil aviation authority and embassy before you go.")
    q.append((f"Peut-on voler en drone {there} quand on est touriste ?" if fr else f"Can tourists fly a drone in {name}?", ans))
    if cust:
        q.append((f"Que risque-t-on à la douane avec un drone {there} ?" if fr else f"What happens at customs with a drone in {name}?", cust.get(lang, cust["en"])))
    if c:
        reg = (c.get("steps") or {}).get("register")
        sfoc = (c.get("steps") or {}).get("sfoc")
        s = sfoc or reg  # Canada: visitors cannot register a drone, they need the foreign pilot permission
        if s:
            # the weight from which it applies, as in answer()
            if sfoc:
                head = "Non : à partir de 250 g, un visiteur demande à la place l'autorisation pour pilote étranger." if fr else "No: from 250 g, a visitor asks for the foreign pilot permission instead."
            elif c["regime"] == "us":
                head = glue("Oui, à partir de 250 g." if fr else "Yes, from 250 g.", "Moins de 250 g et vol de loisir : non." if fr else "Under 250 g and flying for fun: no.")
            elif c["regime"] == "jp":
                head = "Oui, à partir de 100 g." if fr else "Yes, from 100 g."
            elif c["regime"] == "eu":
                head = "Oui, si le drone pèse 250 g ou plus, ou s'il a une caméra." if fr else "Yes, if it weighs 250 g or more, or has a camera."
            else:
                head = "Oui." if fr else "Yes."
            q.append((f"Faut-il enregistrer son drone {there}, et combien ça coûte ?" if fr else f"Do I have to register my drone in {name}, and how much does it cost?", glue(
                head,
                label("Site officiel :" if fr else "Official site:", L(s["name"], lang)), label("Prix :" if fr else "Price:", L(s.get("cost"), lang)),
                label("Temps à prévoir :" if fr else "Time to allow:", L(s.get("time"), lang)), label("Durée :" if fr else "How long it lasts:", L(s.get("valid"), lang)),
                (("Les résidents européens le font dans leur pays de résidence, une seule fois pour toute l'Europe." if fr else
                  "European residents do it once in their home country, valid in all of Europe.") if c["regime"] == "eu" else ""))))
        top, txt, _, near = height_of(c, lang)
        if top and c["verdict"] not in ("restricted", "unclear"):
            q.append((f"À quelle hauteur peut-on voler en drone {there} ?" if fr else f"How high can I fly a drone in {name}?", glue(txt, near)))
        q.append((f"L'assurance drone est-elle obligatoire {there} ?" if fr else f"Is drone insurance mandatory in {name}?", L(c["insurance"]["text"], lang)))
        unofficial = "unofficial" in json.dumps(c["map"]).lower()
        q.append((f"Où trouver la carte des zones interdites aux drones {there} ?" if fr else f"Where is the map of no-fly zones for drones in {name}?", glue(
            (("Nous n'avons pas trouvé de carte officielle pour ce pays." if fr else "We found no official map for this country.") if unofficial else ("Sur la carte officielle, à regarder le jour du vol." if fr else "On the official map, to check on the day of the flight.")),
            label(("Carte non officielle, pour une idée :" if fr else "Unofficial map, for an idea only:") if unofficial else ("Carte :" if fr else "Map:"), L(c["map"]["name"], lang) + f"{GLUE} ({c['map']['url']}){GLUE}"))))
    # "can I take it on the plane": the battery rules answer it, after the verdict of the country when that is not a plain yes
    k = answer(c)[0] if c else "no" if cust and cust["lvl"] == "ban" else "ask"
    cells = ("Les batteries vont en cabine, jamais en soute, bornes protégées. Jusqu'à 100 Wh (presque tous les drones de loisir) : pas besoin d'accord ; de 100 à 160 Wh : accord de la compagnie et 2 batteries de rechange maximum ; au-delà : interdit." if fr else
             "Batteries go in the cabin, never in the hold, with terminals protected. Up to 100 Wh (almost all hobby drones): no approval needed; 100 to 160 Wh: airline approval and max 2 spares; above that: not allowed.")
    first = [BIG[k][fr], L(c["summary"], lang) if c else "", unconfirmed(c, k, lang)] if k in ("no", "best", "perm", "ask") else ["Oui." if fr else "Yes."]
    q.append((f"Puis-je prendre mon drone dans l'avion pour aller {there} ?" if fr else f"Can I take my drone on the plane to {name}?",
              glue(*first, "" if k == "no" else cells)))
    return q


def faq_ld(items):
    return {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": a, "acceptedAnswer": {"@type": "Answer", "text": b}} for a, b in items]}


def faq_html(items, lang):
    return acc("faq", "Questions fréquentes" if lang == "fr" else "Frequently asked questions", '<div class="faq">' + "".join(f"<div><h3>{e(a)}</h3><p>{e(b)}</p></div>" for a, b in items) + "</div>")


def near_countries(iso, n=12):
    """The neighbours on the map, the big ones first, then the closest."""
    def gap(a, b):
        dx = min((max(b[0] + s - a[2], a[0] - b[2] - s, 0) for s in (-360, 0, 360)))
        return math.hypot(dx * math.cos(math.radians((a[1] + a[3]) / 2)), max(b[1] - a[3], a[1] - b[3], 0))
    me = BBOX.get(iso)
    if not me:
        return []
    size = lambda b: (b[2] - b[0]) * (b[3] - b[1])  # noqa: E731
    others = [(gap(me, BBOX[c["iso2"]]), c) for c in VERIFIED if c["iso2"] != iso and c["iso2"] in BBOX]
    close = sorted((x for x in others if x[0] < 2), key=lambda x: -size(BBOX[x[1]["iso2"]]))
    return [c for _, c in (close + sorted((x for x in others if x[0] >= 2), key=lambda x: x[0]))[:n]]


def near_block(ci, lang):
    near = near_countries(ci["iso2"])
    if not near:
        return ""
    return (f'<nav class="near" aria-label="{"Pays proches" if lang == "fr" else "Nearby countries"}"><h2>{"Pays proches" if lang == "fr" else "Nearby countries"}</h2><ul class="names">' +
            "".join(f'<li><a href="{c["slug"]}.html"><i class="sw sw-{c["verdict"]}" aria-hidden="true"></i><span>{e(L(c["name"], lang))}</span></a></li>' for c in near) + "</ul></nav>")


def report_btn(ci, lang, rel):
    fr = lang == "fr"
    name = L(ci["name"], lang)
    return (f'<p><a class="btn ghost" data-rule-report="{e(ci["iso2"])}" data-page="{e(("" if lang == "en" else lang + "/") + rel)}" href="{e(mailto(("[CanIDrone] Erreur / info – " if fr else "[CanIDrone] Error / info – ") + name, (("Page : " if fr else "Page: ") + SITE["base_url"] + ("fr/" if fr else "") + rel + "\n" + ("Ce qui est faux ou manque :\nSource officielle (si tu l'as) :\n" if fr else "What is wrong or missing:\nOfficial source (if you have it):\n"))))}">'
            f'{ic("flag")}<span>{"Signaler une erreur ou proposer une info" if fr else "Report an error or suggest info"}</span></a></p>')


# ---------- data carried by a page ----------
def localise(o, lang):
    """{"en": …, "fr": …} -> only what this language needs, already translated: the page does not download the whole dictionary."""
    if isinstance(o, dict):
        if "en" in o and set(o) <= {"en", "fr"} and isinstance(o["en"], str):
            if lang == "en":
                return {"en": o["en"]}
            if lang == "fr":
                return {"en": o["en"], "fr": o.get("fr", o["en"])}
            tr = TR[lang].tr_plain(o["en"])
            return {"en": o["en"], **({"pt" if lang == "br" else lang: tr} if tr else {})}
        out = {k: localise(v, lang) for k, v in o.items()}
        if "lvl" in o and "en" in o:  # customs notes: {"lvl", "en", "fr", "src"}
            t = {"en": o["en"]} if lang == "en" else {"en": o["en"], "fr": o["fr"]} if lang == "fr" else {"en": o["en"], "pt" if lang == "br" else lang: TR[lang].tr_plain(o["en"]) or o["en"]}
            out = {k: v for k, v in out.items() if k not in ("en", "fr")} | t
        return out
    if isinstance(o, list):
        return [localise(v, lang) for v in o]
    return o


def dumps(o):
    return json.dumps(o, ensure_ascii=False, separators=(",", ":"))


# Letters of authorities and portals used in the summaries, said in words under the answer
ABBR = {"avia": ("the civil aviation authority", "l'aviation civile du pays"), "tele": ("the telecom regulator", "le régulateur des télécoms"), "site": ("the official website for drones", "le site officiel pour les drones"),
        "sky": ("the airspace control department", "le service qui contrôle l'espace aérien"), "army": ("the armed forces", "l'armée"), "test": ("a free online safety test", "un test de sécurité gratuit en ligne")}
ABBR_OF = {**dict.fromkeys("CAA CAAT AFAC CAASL ANAC IDAC SHGM CAAP DGAC DCA CAAS CAAM CAAI GCAA KCAA CAAN PCAA DINAC CAD RCAA GACA SCAA AAC TTCAA TCAA UCAA INAC CAAV ZCAA AACM MLIT FAA".split(), "avia"), "NBTC": "tele",
           **dict.fromkeys(("SIDOPI-GO", "SISANT", "SARPAS", "SIRPA", "DINACIA UTM", "DroneZone"), "site"), "DECEA": "sky", "MNDF": "army", "TRUST": "test"}


def abbr_line(summary, lang):
    out = []
    for a, kind in ABBR_OF.items():
        m = re.search(r"\b" + re.escape(a) + r"\b", summary)
        if m and not re.search(r"\([^()]*$", summary[:m.start()]) and not (a == "TRUST" and "TRUST test" in summary):
            out.append((m.start(), f'<span><b translate="no">{a}</b> = <span>{e(ABBR[kind][lang == "fr"])}</span></span>'))
    return f'</p><p class="abbr">{"".join(x for _, x in sorted(out))}' if out else ""


WORDS = {"Drone operator number": r"[Oo]perator number|operator registration", "A1/A3 certificate": r"A1/A3", "A2 certificate": r"\bA2\b", "Remote ID": r"Remote ID|electronic ID", "No-fly zone": r".", "Liability insurance": r"[Ll]iab|[Ii]nsur",
         "CTR, TMA, ATZ": r"\b(CTR|TMA|ATZ)\b", "DIPS 2.0": r"DIPS", "Giteki mark": r"giteki", "Open category": r"[Oo]pen category"}


def for_line(lang):
    """Whose answer this is: an example until the visitor chooses (checker.js writes the same line)."""
    fr = lang == "fr"
    return (f'<span>{"Exemple :" if fr else "Example:"}</span> <b translate="no">DJI Mini 4 Pro</b>, <span>{"en habitant ici :" if fr else "living in:"}</span> <b translate="no">{e(L(by_iso[RES[lang]]["name"], lang) if lang in ("en", "fr") else (NAMES_I18N.get(RES[lang]) or {}).get(lang) or L(by_iso[RES[lang]]["name"], "en"))}</b>. '
            f'<span><a href="#drone">{"Choisis le tien" if fr else "Choose yours"}</a></span>')


def country_data(ci, lang):
    iso, c = ci["iso2"], by_iso.get(ci["iso2"])
    keys = [f"{iso}:{k}" for k in ((c or {}).get("steps") or {})]
    gd = {k: GUIDE[k] if k in GUIDE else GUIDE[GUIDE_ALIAS[k]] for k in keys if k in GUIDE or k in GUIDE_ALIAS}
    d = localise({"c": {k: v for k, v in c.items() if k != "summary"} if c else None, "cust": CUSTOMS.get(iso), "detail": gd}, lang)
    if c:
        d["c"]["name"] = c["name"]
        top = height_of(c, lang)[0]
        if top:
            d["c"]["top"] = top
    return ('<script type="application/json" id="cdata">' + dumps({**d, "names": {**(NAMES_I18N.get(iso) or {}), "fr": L(ci["name"], "fr")}}).replace("</", "<\\/") + "</script>")


def share_pic(iso, fld):
    """The country drawn on the colour of its answer (tools/make_share.py). The colour is in the name: a picture that is out of date is never used."""
    f = f"{iso.lower()}-{fld[2:]}.png"
    return "og/" + f if (ROOT / "data" / "og" / f).exists() else "og.png"


def country_page(ci, lang):
    fr = lang == "fr"
    T = lambda en, frs: frs if fr else en  # noqa: E731
    name = L(ci["name"], lang)
    iso = ci["iso2"]
    rel = f"countries/{ci['slug']}.html"
    title = f"Drone {fr_in(name)} : réglementation pour les touristes" if fr else f"Drone laws in {the(iso, name, lang)} for tourists: can you fly there?"
    desc = (f"Peut-on voler en drone {fr_in(name)} ? Enregistrement, certificat, assurance, douane, batteries en avion et zones interdites pour les visiteurs." if fr
            else f"Can you fly your drone in {the(iso, name, lang)}? Registration, pilot certificate, insurance, customs, batteries on the plane and no-fly zones for visitors.")
    c = by_iso.get(iso)
    h1 = f'<h1>{"Faire voler un drone" if fr else "Flying a drone in"} {e(fr_in(name)) if fr else e(the(iso, name, lang))}</h1>'
    if c:
        k, n, lead = answer(c)
        big, fld, when = BIG[k][1 if fr else 0].replace("{n}", str(n)), field(c, k), start_text(k, n, lead, lang)
        desc = glue(f"{name} :" if fr else f"{name}:", big, L(c["summary"], lang))  # the country and the answer, cut to the length search engines show (see loc)
        why = e(L(c["summary"], lang)) + abbr_line(c["summary"]["en"], lang) + (f'</p><p class="unconf">{ic("triangle-alert")}<span>{e(L({k_: v_.rsplit(". ", 1)[0] + "." for k_, v_ in UNCONFIRMED_TXT.items()} if k in ("no", "best") else UNCONFIRMED_TXT, lang))}</span>' if c.get("unconfirmed") else "")
    else:
        big, fld, when = T("Ask before you pack it.", "Demande avant de l'emporter."), "f-ask", ""
        why = T("We have not verified this country's rules against official sources yet. Before you travel, contact the country's civil aviation authority and its embassy: some countries ban importing drones altogether.",
                "Nous n'avons pas encore vérifié les règles de ce pays sur les sources officielles. Avant de partir, contacte l'aviation civile du pays et son ambassade : certains pays interdisent même l'importation de drones.")
    items = faq_items(ci, lang)
    faq = faq_html(items, lang)
    seen = c.get("checked", CHECKED) if c else CHECKED
    srcs = [x["url"] for x in (c["sources"] if c else [])]
    ld = [{"@type": "WebPage", "name": title, "inLanguage": HTML_LANG.get(lang, lang), "dateModified": max(seen, TEXT_DATE), "lastReviewed": seen, "about": {"@type": "Country", "name": name, "identifier": iso}, **({"citation": srcs} if srcs else {})},
          crumbs_ld(lang, (TX[lang]["map"], ""), (name, rel)), faq_ld(items)]
    chk = (f'<p class="chk">{ic("calendar-check")}<span>{T("Checked on", "Vérifié le")} <time datetime="{seen}">{seen}</time></span><a href="#contacts">{T("See the sources", "Voir les sources")}</a><button type="button" class="send no-print" data-send hidden>{T("Share", "Partager")}</button></p>' + (f'<div class="alert no-print" data-alert="{iso}"><button type="button" class="btn ghost">{ic("mail")}{T("Email me if the rules change", "Préviens-moi si les règles changent")}</button></div>' if ALERTS_ON else "")) if c else ""
    said = json.dumps([c, CUSTOMS.get(iso), EU if c and c["regime"] == "eu" else ""], ensure_ascii=False) + (" operator number Remote ID A1/A3 A2 open category" if c and c["regime"] == "eu" else "")
    words = [g for g in GLOSS if re.search(WORDS[g["term"]["en"]], said)]
    gloss = acc("words", T("Words explained", "Les mots expliqués"), '<dl class="gloss">' + "".join(f"<dt>{e(L(g['term'], lang))}</dt><dd>{e(L(g['def'], lang))}</dd>" for g in words) + "</dl>") if words else ""
    ins = acc("insurance", T("Do I need insurance? (by drone weight)", "Faut-il une assurance ? (selon le poids du drone)"),
              f'<table class="t"><tr><th>{T("Drone weight", "Poids du drone")}</th><th>{T("Liability insurance", "Assurance RC")}</th></tr>{ins_rows(c, lang)}</table><p>{e(L(c["insurance"]["text"], lang))}</p>') if c and c["insurance"]["rule"] == "min_weight" else ""
    eu_block = acc("europe", T("The basic European rules", "Les règles européennes de base"), f'<p>{e(L(EU["summary"], lang))}</p><ul>' + "".join(f"<li>{e(L(r, lang))}</li>" for r in EU["rules"]) + "</ul>") \
        if ci["tier"] == "eu" or c and c["regime"] == "eu" else ""
    high = height_block(c, lang) if c else ""
    body = f"""{country_data(ci, lang)}
<section class="ans {fld}" data-answer><img class="ans-map" src="%R%assets/maps/{iso.lower()}.svg?v=%B%" alt="" width="1000" height="900" fetchpriority="high"><div class="wrap ans-in">
<p class="crumbs"><a href="../index.html">{ic("arrow-left")}<span>{TX[lang]["map"]}</span></a></p>
{h1}<p class="big" data-big>{big}</p><p class="when" data-when>{when}</p>
<p class="for-me" data-for>{for_line(lang)}</p><p class="why">{why}</p>{chk}
<div data-checker data-country="{iso}"></div></div></section>
{guide_block(ci, lang)}
{high}{ad_block(lang) if high else ""}
<div class="wrap"><div class="trip-cta"><p>{T("Several countries on the same trip?", "Plusieurs pays dans le même voyage ?")}</p><a class="btn ghost" href="../trip.html?c={iso}">{T("Make one checklist", "Faire une seule checklist")}</a></div>{near_block(ci, lang)}</div>
{community_block(ci, lang)}
<section class="facts" id="more"><div class="wrap"><div class="accs"><h2>{T("Learn more", "En savoir plus")}</h2>{ins}{plane_block(lang)}{temp_block(iso, lang)}{eu_block}{faq}{gloss}</div>{facts_block(ci, lang, rel)}</div></section>
{ad_block(lang) if c else ""}"""
    return page(lang, rel, title, desc, body, ld=ld, share=share_pic(iso, fld), scripts=("checker.js", "guide.js", "social.js", "alert.js"))


def trip_page(lang):
    fr = lang == "fr"
    body = f"""<section class="tool"><div class="wrap"><div class="tool-t"><h1>{"Checklist pour plusieurs pays" if fr else "Checklist for several countries"}</h1>
<p>{"Ajoute tous les pays de ton voyage : on regroupe ce qui se fait une seule fois (par exemple l'inscription européenne) et on te montre ce qui est propre à chaque pays." if fr else "Add every country on your trip: we group what you only do once (for example the European sign-up) and show what is specific to each country."}</p>
<div id="trip" data-trip></div></div><div class="globe-box" id="trip-globe"></div></div></section>
<section class="log"><div class="wrap" id="trip-out"></div></section>
{ad_block(lang, "#trip-out .stage")}"""
    return page(lang, "trip.html", ("Checklist drone multi-pays | CanIDrone" if fr else "Multi-country drone checklist | CanIDrone"),
                ("Une seule checklist drone pour un voyage dans plusieurs pays : démarches communes et règles de chaque pays." if fr else
                 "One drone checklist for a trip through several countries: shared paperwork and each country's rules."), body, scripts=("checker.js", "guide.js", "globe.js", "trip.js"), active="trip", data="rules")


SHEET = json.loads((ROOT / "data" / "customs_sheet.json").read_text(encoding="utf-8"))["strings"]


def index_page(lang):
    fr = lang == "fr"
    T = lambda en, frs: frs if fr else en  # noqa: E731
    ver = sorted((c for c in INDEX if c["tier"] == "verified"), key=lambda c: unicodedata.normalize("NFD", L(c["name"], lang) if lang in ("en", "fr") else NAMES_I18N[c["iso2"]][lang]).encode("ascii", "ignore").lower())
    n = {k: sum(c["verdict"] == k for c in ver) for k in KEY}
    key = "".join(f'<li><button type="button" data-key="{k}" aria-pressed="false"><i class="sw sw-{k}" aria-hidden="true"></i><strong>{L(a, lang)}</strong><small>{n[k]} {"pays" if fr else "countries"}</small><small>{L(b, lang)}</small></button></li>' for k, (a, b) in KEY.items())
    short = "".join(f'<li><i class="sw sw-{k}" aria-hidden="true"></i><span>{L(a, lang)}</span></li>' for k, (a, b) in KEY.items())
    chips = f'<button type="button" class="chip" data-chip="" aria-pressed="true">{T("All", "Tous")}</button>' + "".join(
        f'<button type="button" class="chip" data-chip="{k}" aria-pressed="false"><i class="sw sw-{k}" aria-hidden="true"></i>{L(a, lang)}</button>' for k, (a, b) in KEY.items())
    links = "".join(f'<li data-v="{c["verdict"]}"><a href="countries/{c["slug"]}.html"><i class="sw sw-{c["verdict"]}" aria-hidden="true"></i><span>{e(L(c["name"], lang))}</span></a></li>' for c in ver)
    legs = [(T("Before you leave", "Avant de partir"), T("What to sign up for, and whether your insurance covers drones.", "Où t'inscrire, et si ton assurance couvre les drones.")),
            (T("Packing", "En faisant ta valise"), T("The papers to take, with a customs sheet in the local language.", "Les papiers à prendre, avec une fiche douane dans la langue du pays.")),
            (T("At the airport", "À l'aéroport"), T("Batteries go in the cabin, never in the hold.", "Les batteries vont en cabine, jamais en soute.")),
            (T("On arrival", "À l'arrivée"), T("What customs may ask about your drone.", "Ce que la douane peut te demander sur ton drone.")),
            (T("Before each flight", "Avant chaque vol"), T("The map of forbidden zones and the local limits.", "La carte des zones interdites et les limites locales.")),
            (T("In flight", "En vol"), T("How high, how far, and who to stay away from.", "Quelle hauteur, quelle distance, et de qui rester loin."))]
    last = sorted((c for c in VERIFIED if not c.get("unconfirmed")), key=lambda c: (c.get("checked", CHECKED), c["verdict"] != "restricted"), reverse=True)[:5]
    rows = "".join(f'<tr><th scope="row"><a href="countries/{c["slug"]}.html">{e(L(c["name"], lang))}</a></th><td translate="no">{e(c["authority"])}</td><td><time datetime="{c.get("checked", CHECKED)}">{c.get("checked", CHECKED)}</time></td></tr>' for c in last)
    ja, eg = SHEET["ja"], T("DJI Mini 4 Pro, 249 g", "DJI Mini 4 Pro, 249 g")
    body = f"""<section class="home"><div class="wrap"><div class="lead">
<h1>{T("Can I fly my drone there?", "Puis-je voler avec mon drone là-bas ?")}</h1>
<p>{T("Choose your destination: you get the rules and the list of what to do for your drone.", "Choisis ta destination : tu as les règles et la liste de ce qu'il faut faire pour ton drone.")}</p>
<form class="find" id="home-search" role="search" autocomplete="off"><input type="search" name="q" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="ms-sugg" placeholder="{T("Country, city or island…", "Pays, ville ou île…")}" aria-label="{T("Where are you going?", "Où pars-tu ?")}" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"><button class="btn" type="submit"><span>{T("See the rules", "Voir les règles")}</span>{ic("search")}</button><ul class="sugg" id="ms-sugg" role="listbox" aria-label="{T("Countries", "Pays")}" hidden></ul></form>
<ul class="key-s">{short}</ul></div>
<div class="globe-box" id="worldmap"></div>
<div class="pick" id="pick" aria-live="polite"><p>{T("Or turn the globe and choose a country.", "Ou tourne le globe et choisis un pays.")}</p></div>
</div></section>
<section class="key" aria-label="{T("Map key", "Légende de la carte")}"><div class="wrap"><ul>{key}</ul><button type="button" class="btn ghost sm key-all" hidden>{T("Show all countries", "Montrer tous les pays")}</button></div></section>
<section class="band"><div class="wrap"><div class="hd"><h2>{T("Every country page follows your trip, from packing to landing", "Chaque page pays suit ton voyage, de la valise à l'atterrissage")}</h2><a class="btn" href="#home-search">{T("Choose your destination", "Choisis ta destination")}</a></div>
<ol class="legs">{"".join(f"<li>{WP}<h3>{a}</h3><p>{b}</p></li>" for a, b in legs)}</ol></div></section>
<section class="band hand"><div class="wrap"><div><h2>{T("A sheet customs can read", "Une fiche que la douane peut lire")}</h2><p>{T("Each country page prints a sheet in the local language: you are a tourist, this is your drone, here are the numbers of your papers.", "Chaque page pays imprime une fiche dans la langue du pays : tu es touriste, voici ton drone, voici les numéros de tes papiers.")}</p><a class="btn" href="#home-search">{T("Get the sheet for your destination", "Avoir la fiche de ta destination")}</a></div>
<div><p class="eg">{T("Example: Japan", "Exemple : le Japon")}</p><div class="papers" lang="ja" translate="no"><h3 translate="no">{e(ja["title"])}</h3><p translate="no">{e(ja["hello"])}</p><dl><div><dt translate="no">{e(ja["drone"])}</dt><dd translate="no">DJI Mini 4 Pro</dd></div><div><dt translate="no">{e(ja["weight"])}</dt><dd translate="no">249 g</dd></div></dl><p translate="no">{e(ja["rules"])}</p></div></div></div></section>
<section class="two"><div class="a"><h2>{T("No destination yet?", "Pas encore de destination ?")}</h2><p>{T("Choose your drone and see which countries ask for nothing, which need a few online steps, and which to avoid.", "Choisis ton drone et regarde quels pays ne demandent rien, lesquels demandent quelques démarches en ligne, et lesquels éviter.")}</p><a class="btn" href="planner.html">{T("See where I can go", "Voir où je peux aller")}</a></div>
<div class="b"><h2>{T("Several countries on the same trip?", "Plusieurs pays dans le même voyage ?")}</h2><p>{T("Put them in a single checklist.", "Mets-les dans une seule checklist.")}</p><a class="btn" href="trip.html">{T("Make one checklist", "Faire une seule checklist")}</a></div></section>
<section class="band"><div class="wrap"><h2>{T("Checked against the authorities' own pages", "Vérifié sur les pages des autorités elles-mêmes")}</h2><p class="sub">{T("Each country page lists its sources, and says when the country's civil aviation authority has not confirmed the rules.", "Chaque fiche liste ses sources, et signale quand l'aviation civile du pays ne confirme pas les règles.")} {T("The latest checks:", "Les dernières vérifications :")}</p>
<table class="last">{rows}</table></div></section>
{ad_block(lang)}<section class="band" id="countries" style="padding-top:0"><div class="wrap"><h2>{T("All countries and territories", "Tous les pays et territoires")} ({len(ver)})</h2><p class="sub"><a href="drone-laws-by-country.html">{T("Compare them in one table", "Les comparer dans un tableau")}</a> · <a href="drone-law-changes.html">{T("The rules that just changed", "Les règles qui viennent de changer")}</a></p><div class="chips" role="group" aria-label="{T("Filter the list", "Filtrer la liste")}">{chips}</div>
<ul class="names">{links}</ul></div></section>"""
    return page(lang, "index.html", "CanIDrone : réglementation drone par pays pour les voyageurs" if fr else "CanIDrone: can I fly my drone there? Drone laws by country",
                "Les règles drone de chaque pays et la liste de ce qu'il faut faire pour ton drone : démarches, assurance, douane et batteries en avion." if fr else
                "Every country's drone rules and the list of what to do for your drone: paperwork, insurance, customs and batteries on the plane.",
                body, ld=[{"@type": "WebPage", "name": "CanIDrone", "inLanguage": HTML_LANG.get(lang, lang), "dateModified": max(TEXT_DATE, *LASTMOD.values())}], scripts=("globe.js", "worldmap.js"), active="map", head='<link rel="preload" href="%R%assets/globe.json" as="fetch" crossorigin>')


def moderation_page(lang):
    # old address of the moderation page: it now lives in the admin page
    fr = lang == "fr"
    return page(lang, "moderation.html", "Modération | CanIDrone" if fr else "Moderation | CanIDrone", "Espace de modération de CanIDrone." if fr else "CanIDrone moderation area.",
                f'<section class="read wrap"><p><a class="btn" href="admin.html#reports">{"Aller à la page admin" if fr else "Go to the admin page"}</a></p></section>',
                head='<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=admin.html#reports">')


GITHUB_REPO = "arnould7/canidrone"


def admin_page(lang):
    return page(lang, "admin.html", "Admin | CanIDrone", "Espace d'administration de CanIDrone." if lang == "fr" else "CanIDrone admin area.",
                f'<div id="admin" class="app wrap adm" data-admin data-repo="{GITHUB_REPO}" translate="no"></div>',
                scripts=("checker.js", "social.js", "admin.js"), data="rules", head='<meta name="robots" content="noindex">')


def account_page(lang):
    return page(lang, "account.html", ("Mon compte | CanIDrone" if lang == "fr" else "My account | CanIDrone"),
                ("Ton compte CanIDrone : enregistre tes drones et tes certificats, les checklists en tiennent compte." if lang == "fr" else
                 "Your CanIDrone account: save your drones and certificates, the checklists take them into account."),
                '<div id="account-app" class="app wrap"></div>', scripts=("social.js", "account.js"), active="account", head='<meta name="robots" content="noindex">')


# ---------- Premium (offer page) ----------
# False = free launch: the page presents Premium as "coming soon" and sells nothing.
# Before switching to True: connect Stripe and move the site off GitHub Pages (its terms exclude online shops).
PREMIUM_OPEN = False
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
    body = f"""<section class="tool"><div class="wrap"><div class="tool-t">
<h1>{"Où partir avec ton drone ?" if fr else "Where can you go with your drone?"}</h1>
<p>{"Tous les pays du monde classés pour ton drone et tes papiers : ceux où tu n'as rien à faire, ceux où quelques démarches en ligne suffisent, et ceux à éviter." if fr else "Every country in the world ranked for your drone and your papers: where you have nothing to do, where a few online steps are enough, and where to avoid."}</p>
<div class="pl-form-slot" id="planner-app"></div></div><div class="globe-box" id="planner-globe"></div></div></section>
<div class="wrap pl-out" id="planner-out" aria-live="polite"><h2>{"Aucune démarche avant de partir" if fr else "No paperwork before you leave"}</h2><p class="sub">{"Pour un drone de moins de 250 g avec caméra :" if fr else "For a drone under 250 g with a camera:"}</p><ul class="names">{"".join(f'<li><a href="countries/{c["slug"]}.html"><i class="sw sw-go" aria-hidden="true"></i><span>{e(L(c["name"], lang))}</span></a></li>' for c in sorted_countries(lang) if answer(c)[0] == "go")}</ul></div>
{ad_block(lang, "#planner-out .pl-row")}"""
    return page(lang, "planner.html", ("Où partir avec mon drone ? Planificateur de vacances | CanIDrone" if fr else "Where can I go with my drone? Holiday planner | CanIDrone"),
                ("Trouve les pays où tu peux voler avec ton drone sans démarche, classés selon ton drone et tes certificats." if fr else
                 "Find the countries where you can fly your drone with no paperwork, ranked for your drone and your certificates."),
                body, scripts=("checker.js", "globe.js", "planner.js"), active="go", data="rules")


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



UI_TXT = (ROOT / "src" / "i18n.js").read_text(encoding="utf-8")


def ui_txt(key, lang):
    """A text of src/i18n.js, so that the page and the window say the same thing."""
    both = re.findall(rf'\b{key}: "((?:[^"\\]|\\.)*)"', UI_TXT)
    en_first = UI_TXT.index("en: {") < UI_TXT.index("fr: {")
    return both[(lang == "fr") == en_first]


def sorted_countries(lang):
    name = lambda c: L(c["name"], lang) if lang in ("en", "fr") else NAMES_I18N[c["iso2"]][lang]  # noqa: E731
    return sorted(VERIFIED, key=lambda c: unicodedata.normalize("NFD", name(c)).encode("ascii", "ignore").lower())


def list_page(lang, rel, title, desc, h1, intro, inner):
    ld = [{"@type": "CollectionPage", "name": title, "inLanguage": HTML_LANG.get(lang, lang), "dateModified": max(TEXT_DATE, *LASTMOD.values())}, crumbs_ld(lang, (TX[lang]["map"], ""), (h1, rel))]
    body = f'<section class="head"><div class="wrap"><h1>{e(h1)}</h1><p class="lede">{intro}</p></div></section><div class="wrap lists">{inner}</div>{ad_block(lang)}'
    return page(lang, rel, title, desc, body, ld=ld)


def groups():
    g = {}
    for c in VERIFIED:
        g.setdefault(answer(c)[0], []).append(c)
    return g


def laws_page(lang):
    """Every country in one table."""
    fr = lang == "fr"
    T = lambda en, frs: frs if fr else en  # noqa: E731
    n = {k: len(v) for k, v in groups().items()}
    go, few, avoid = n["go"], n["one"] + n["steps"], n["no"] + n["best"]
    rows = []
    for c in sorted_countries(lang):
        k, m, lead = answer(c)
        top = height_of(c, lang)[0] if c["verdict"] not in ("restricted", "unclear") else 0
        d = c.get("checked", CHECKED)
        rows.append(f'<tr><th scope="row"><a href="countries/{c["slug"]}.html"><i class="sw sw-{field(c, k)[2:]}" aria-hidden="true"></i><span>{e(L(c["name"], lang))}</span></a></th><td>{BIG[k][fr].replace("{n}", str(m))}</td><td>{start_text(k, m, lead, lang) or "–"}</td><td>{f"{top} m" if top else "–"}</td><td><time datetime="{d}">{d}</time></td></tr>')
    inner = (f'<ul class="sums"><li><strong>{go}</strong><span>{T("ask for no paperwork before you leave", "ne demandent aucune démarche avant de partir")}</span></li><li><strong>{few}</strong><span>{T("need one or a few steps", "demandent une ou quelques étapes")}</span></li>'
             f'<li><strong>{n["perm"]}</strong><span>{T("only with permission", "seulement avec une autorisation")}</span></li><li><strong>{n["ask"]}</strong><span>{T("unclear: ask before you pack it", "pas clair : demande avant de l’emporter")}</span></li><li><strong>{avoid}</strong><span>{T("leave the drone at home", "laisse le drone à la maison")}</span></li></ul>'
             f'<div class="t-scroll" tabindex="0" role="region" aria-label="{T("All countries", "Tous les pays")}"><table class="t laws"><thead><tr>' + "".join(f'<th scope="col">{x}</th>' for x in (T("Country", "Pays"), T("Can a visitor fly?", "Un visiteur peut-il voler ?"), T("When to start", "Quand commencer"), T("Maximum height", "Hauteur maximum"), T("Checked on", "Vérifié le"))) +
             f'</tr></thead><tbody>{"".join(rows)}</tbody></table></div><p class="note">{T("A dash in the height column: we could not confirm a figure, or flying is not possible without permission.", "Un tiret dans la colonne hauteur : nous n’avons pas pu confirmer de chiffre, ou voler n’est pas possible sans autorisation.")}</p>')
    return list_page(lang, "drone-laws-by-country.html", T(f"Drone laws by country: {len(VERIFIED)} countries compared for tourists", f"Réglementation drone par pays : {len(VERIFIED)} pays comparés"),
                     T(f"Where can a tourist fly a drone? {go} countries ask for no paperwork, {few} need one or a few steps, {avoid} should be avoided. The answer for each one, with its date and sources.",
                       f"Où un touriste peut-il voler en drone ? {go} pays ne demandent aucune démarche, {few} une ou quelques étapes, {avoid} sont à éviter. La réponse pour chacun, avec sa date et ses sources."),
                     T("Drone laws by country", "La réglementation drone par pays"),
                     T(f"The answer for a visitor whose drone weighs less than 250 g and has a camera (a DJI Mini, for example), in {len(VERIFIED)} countries and territories. Open a country to get the steps, the prices and the official sources for your own drone.",
                       f"La réponse pour un visiteur dont le drone pèse moins de 250 g et a une caméra (un DJI Mini, par exemple), dans {len(VERIFIED)} pays et territoires. Ouvre un pays pour avoir les étapes, les prix et les sources officielles pour ton propre drone."), inner)


def bans_page(lang):
    """Where to leave the drone at home, and why."""
    fr = lang == "fr"
    T = lambda en, frs: frs if fr else en  # noqa: E731
    g, order = groups(), [c["iso2"] for c in sorted_countries(lang)]
    unconf = T("Based on travel advice: the civil aviation authority has not confirmed it to us.", "D’après des conseils aux voyageurs : l’aviation civile ne nous l’a pas confirmé.")
    def part(k, title, sub):
        li = "".join(f'<li><h3><a href="countries/{c["slug"]}.html">{e(L(c["name"], lang))}</a></h3><p>{e(L(c["summary"], lang))}</p>{f"<p class=note>{unconf}</p>" if c.get("unconfirmed") else ""}</li>' for c in sorted(g[k], key=lambda c: order.index(c["iso2"])))
        return f'<section><h2>{title} ({len(g[k])})</h2><p class="sub">{sub}</p><ul class="bans">{li}</ul></section>'
    inner = (part("no", T("Leave it at home", "Laisse-le à la maison"), T("Flying is banned, suspended or closed to visitors, or the drone is seized at customs.", "Voler est interdit, suspendu ou fermé aux visiteurs, ou le drone est saisi à la douane.")) +
             part("best", T("Best to leave it at home", "Mieux vaut le laisser à la maison"), T("There is a legal way, but it is out of reach for most tourists.", "Une voie légale existe, mais elle est hors de portée de la plupart des touristes.")) +
             part("perm", T("Only with permission", "Seulement avec une autorisation"), T("You need a written permission first. Without it, treat it as a ban.", "Il te faut d’abord une autorisation écrite. Sans elle, considère que c’est interdit.")) +
             f'<p class="row-actions"><a class="btn" href="planner.html">{T("See where I can go", "Voir où je peux aller")}</a> <a class="btn ghost" href="drone-laws-by-country.html">{T("All countries in one table", "Tous les pays dans un tableau")}</a></p>')
    a, b, c_ = len(g["no"]), len(g["best"]), len(g["perm"])
    return list_page(lang, "countries-where-drones-are-banned.html", T("Countries where drones are banned for tourists: the full list", "Pays où les drones sont interdits aux touristes : la liste complète"),
                     T(f"{a} countries and territories where a tourist should leave the drone at home, {b} where it is the wiser choice and {c_} that ask for permission first. The reason for each one.",
                       f"{a} pays et territoires où un touriste doit laisser son drone à la maison, {b} où c’est plus sage et {c_} qui demandent d’abord une autorisation. La raison pour chacun."),
                     T("Countries where drones are banned", "Les pays où les drones sont interdits"),
                     T("Check this list before you pack: in some of these countries, customs keep the drone at the airport. Open a country to see its sources and the date of the check.",
                       "Regarde cette liste avant de faire ta valise : dans certains de ces pays, la douane garde le drone à l’aéroport. Ouvre un pays pour voir ses sources et la date de la vérification."), inner)


def flight_page(lang):
    """Taking a drone on a plane, with the rules of each airline (data/airlines.json)."""
    fr = lang == "fr"
    T = lambda en, frs: frs if fr else en  # noqa: E731
    air = json.loads((ROOT / "data" / "airlines.json").read_text(encoding="utf-8"))
    yn = {"y": "alYes", "n": "alNo", "nb": "alNoBat", "?": "alUnk"}
    t = lambda k: e(ui_txt(k, lang))  # noqa: E731
    def big(a):
        if a["ap"] == "n":
            return t("alNoBig")
        return " · ".join(x for x in (t("alMax").replace("{n}", str(a["s160"])) if a["s160"] else "", t("alApproval") if a["ap"] == "y" else "") if x) or t("alUnk")
    rows = "".join(f'<tr><th scope="row"><a href="{e(a["url"])}" target="_blank" rel="noopener" translate="no">{e(a["name"])}</a></th><td>{t(yn[a["cabin"]])}</td><td>{t(yn[a["hold"]])}</td><td>{t("alMax").replace("{n}", str(a["s100"])) if a["s100"] else t("alPersonal")}</td><td>{big(a)}</td><td>{"".join(f"<p>{t("fl_" + f)}</p>" for f in a["flags"]) or "–"}</td></tr>' for a in air["airlines"])
    heads = (T("Airline", "Compagnie"), t("alCabin"), t("alHold"), t("alSpare"), t("alBig"), T("Also", "En plus"))
    n = len(air["airlines"])
    inner = (f'<section class="plane">{plane_rules(lang)}</section><section><h2>{T(f"The rules of {n} airlines", f"Les règles de {n} compagnies")}</h2><p class="sub">{T("Read on their own pages. The link opens the official page of each airline: check it again before you fly.", "Lues sur leurs propres pages. Le lien ouvre la page officielle de chaque compagnie : revérifie avant de partir.")} {T("Checked on", "Vérifié le")} <time datetime="{air["checked"]}">{air["checked"]}</time></p>'
             f'<div class="t-scroll" tabindex="0" role="region" aria-label="{T("Airlines", "Compagnies aériennes")}"><table class="t laws air"><thead><tr>{"".join(f"<th scope=col>{h}</th>" for h in heads)}</tr></thead><tbody>{rows}</tbody></table></div></section>'
             f'<section><h2>{T("Airline by airline", "Compagnie par compagnie")}</h2><p class="sub">{T("One page for each airline that is clear about the cabin and the hold.", "Une page pour chaque compagnie qui est claire sur la cabine et la soute.")}</p><ul class="air-list">{"".join(f"<li><a href=airlines/{x['slug']}.html translate=no>{e(x['name'])}</a></li>" for x in AIR_PAGES)}</ul></section>'
             f'<section><h2>{T("The plane is only half of it", "L’avion n’est que la moitié du chemin")}</h2><p class="sub">{T("A drone accepted on board can still be seized at customs. Check the rules of the country too.", "Un drone accepté à bord peut quand même être saisi à la douane. Vérifie aussi les règles du pays.")}</p><p class="row-actions"><a class="btn" href="index.html">{T("Choose my destination", "Choisir ma destination")}</a> <a class="btn ghost" href="countries-where-drones-are-banned.html">{T("Countries where drones are banned", "Les pays où les drones sont interdits")}</a></p></section>')
    return list_page(lang, "drone-on-a-plane.html", T(f"Can you take a drone on a plane? Battery rules of {n} airlines", f"Drone en avion : les règles batteries de {n} compagnies"),
                     T(f"Yes: batteries in the cabin, never in the hold, with their terminals protected. The limits in watt-hours and the rules of {n} airlines, with their official pages.",
                       f"Oui : batteries en cabine, jamais en soute, bornes protégées. Les limites en wattheures et les règles de {n} compagnies aériennes, avec leurs pages officielles."),
                     T("Can you take a drone on a plane?", "Peut-on prendre l’avion avec un drone ?"),
                     T("Yes. Keep all the batteries with you in the cabin, never in the hold, with their terminals covered. Almost every leisure drone is under the 100 Wh limit and needs no approval.",
                       "Oui. Garde toutes les batteries avec toi en cabine, jamais en soute, bornes couvertes. Presque tous les drones de loisir sont sous la limite de 100 Wh et n’ont besoin d’aucun accord."), inner)


CHANGES = json.loads((ROOT / "data" / "changes.json").read_text(encoding="utf-8"))  # rules that changed lately, newest first; the text is the one of the country page
FEED_LINK = '<link rel="alternate" type="application/atom+xml" title="CanIDrone" href="changes.xml">'


def change_text(ch):
    o = BY_ISO_V[ch["iso"]]
    for k in ch["at"].split("/"):
        o = o[int(k)] if k.isdigit() else o[k]
    return o


BY_ISO_V = {c["iso2"]: c for c in VERIFIED}
TODAY = max(CHECKED, *(c.get("checked", CHECKED) for c in VERIFIED))


def changes_page(lang):
    """The rules that changed lately, with their date and source."""
    fr = lang == "fr"
    T = lambda en, frs: frs if fr else en  # noqa: E731
    def item(ch):
        c = BY_ISO_V[ch["iso"]]
        return (f'<li><p class="chg-d"><time datetime="{ch["date"]}">{ch["date"]}</time></p><div><h3><a href="countries/{c["slug"]}.html"><i class="sw sw-{field(c, answer(c)[0])[2:]}" aria-hidden="true"></i><span>{e(L(c["name"], lang))}</span></a></h3>'
                f'<p class="chg-t">{e(ch["fr"] if fr else ch["en"])}</p><p>{e(L(change_text(ch), lang))}</p>'
                f'<p class="note">{T("Source:", "Source :")} <span translate="no">{link(c["sources"][ch.get("src", 0)])}</span></p></div></li>')
    soon, done = [x for x in CHANGES if x["date"] > TODAY], [x for x in CHANGES if x["date"] <= TODAY]
    part = lambda t, xs: f'<section><h2>{t}</h2><ol class="chg">{"".join(item(x) for x in xs)}</ol></section>' if xs else ""  # noqa: E731
    inner = (part(T("Coming soon", "Bientôt"), soon) + part(T("Already in force", "Déjà en vigueur"), done) +
             f'<section><h2>{T("Get the next changes", "Recevoir les prochains changements")}</h2><p class="sub">{T("We look for new rules every week. This page has a feed for news readers, free to use on your own site with a link to this page.", "On cherche les nouvelles règles chaque semaine. Cette page a un flux pour les lecteurs d’actualités, libre d’utilisation sur ton site avec un lien vers cette page.")}</p>'
             f'<p class="row-actions"><a class="btn" href="index.html">{T("Choose my destination", "Choisir ma destination")}</a> <a class="btn ghost" href="changes.xml">{T("Open the feed", "Ouvrir le flux")}</a></p></section>')
    out = list_page(lang, "drone-law-changes.html", T(f"New drone laws {YEAR}: the rules that just changed, by country", f"Nouvelles lois drone {YEAR} : les règles qui viennent de changer"),
                    T("Drone rules that changed lately, country by country, with the date and the source: Türkiye, the United Arab Emirates, Thailand, Oman, Cambodia and more.",
                      "Les règles drone qui ont changé récemment, pays par pays, avec la date et la source : Turquie, Émirats arabes unis, Thaïlande, Oman, Cambodge et d’autres."),
                    T("Drone rules that just changed", "Les règles drone qui viennent de changer"),
                    T("A guide written before one of these dates may still give the old rule. Open a country to get the steps for your own drone.",
                      "Un guide écrit avant l’une de ces dates donne peut-être encore l’ancienne règle. Ouvre un pays pour avoir les étapes pour ton propre drone."), inner)
    return out.replace("</head>", FEED_LINK + "</head>", 1)


def changes_feed(lang):
    base = SITE["base_url"] + ("" if lang == "en" else lang + "/")
    tr = lambda en, frs: frs if lang == "fr" else en if lang == "en" else TR[lang].tr_plain(en) or en  # noqa: E731
    name = lambda c: L(c["name"], lang) if lang in ("en", "fr") else NAMES_I18N[c["iso2"]][lang]  # noqa: E731
    full = lambda d: d + "-01-01"[len(d) - 4:] if len(d) < 10 else d  # noqa: E731
    rows = "".join(f'<entry><title>{e(name(c))}{" : " if lang == "fr" else ": "}{e(tr(x["en"], x["fr"]))}</title><link href="{base}countries/{c["slug"]}.html"/><id>{SITE["base_url"]}countries/{c["slug"]}.html#{x["date"]}</id><category term="{x["iso"]}"/>'
                   f'<published>{full(x["date"])}T00:00:00Z</published><updated>{c.get("checked", CHECKED)}T00:00:00Z</updated><summary>{e(tr(change_text(x)["en"], change_text(x)["fr"]))}</summary></entry>\n'
                   for x in CHANGES for c in [BY_ISO_V[x["iso"]]])
    return (f'<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="{HTML_LANG.get(lang, lang)}">\n<title>CanIDrone – {e(tr("Drone rules that just changed", "Les règles drone qui viennent de changer"))}</title>\n'
            f'<link href="{base}drone-law-changes.html"/><link rel="self" href="{base}changes.xml"/><id>{base}drone-law-changes.html</id><updated>{TODAY}T00:00:00Z</updated><author><name>CanIDrone</name></author>\n{rows}</feed>\n')


# ---------- one page per airline: only those whose own page is clear about the cabin AND the hold ----------
AIR = json.loads((ROOT / "data" / "airlines.json").read_text(encoding="utf-8"))
AIR_TOKEN = "Qzxair"  # stands for the name while the page is translated (some names hold a country: Air China)
AIR_PAGES = [{**a, "slug": slugify(a["name"])} for a in AIR["airlines"] if a["cabin"] != "?" and a["hold"] != "?"]
AIR_SAY = {("y", "y"): ("Yes: in the cabin or in the hold.", "Oui : en cabine ou en soute."), ("y", "nb"): ("Yes: in the cabin, or in the hold without its battery.", "Oui : en cabine, ou en soute sans sa batterie."),
           ("y", "n"): ("Yes, but only in the cabin.", "Oui, mais seulement en cabine."), ("n", "y"): ("Yes, but only in the hold.", "Oui, mais seulement en soute."),
           ("n", "nb"): ("Yes, but only in the hold, without its battery.", "Oui, mais seulement en soute, sans sa batterie.")}


def airline_page(lang, a):
    fr = lang == "fr"
    T = lambda en, frs: frs if fr else en  # noqa: E731
    t = lambda k: e(ui_txt(k, lang))  # noqa: E731
    yn = {"y": "alYes", "n": "alNo", "nb": "alNoBat"}
    big = t("alNoBig") if a["ap"] == "n" else " · ".join(x for x in (t("alMax").replace("{n}", str(a["s160"])) if a["s160"] else "", t("alApproval") if a["ap"] == "y" else "") if x) or t("alUnk")
    say = AIR_SAY[(a["cabin"], a["hold"])][fr]
    rows = ((t("alCabin"), t(yn[a["cabin"]])), (t("alHold"), t(yn[a["hold"]])), (t("alSpare"), t("alMax").replace("{n}", str(a["s100"])) if a["s100"] else t("alPersonal")), (t("alBig"), big))
    notes = "".join(f"<li>{t('fl_' + f)}</li>" for f in a["flags"])
    wh = sorted((d["wh"], f'{d["brand"]} {d["model"]}') for d in DRONES if d.get("wh") and d["brand"] == "DJI" and not re.match("Inspire|Phantom|Matrice", d["model"]))
    small, top = wh[0], [x for x in wh if x[0] <= 100][-1]
    others = "".join(f'<li><a href="{x["slug"]}.html" translate="no">{e(x["name"])}</a></li>' for x in AIR_PAGES if x is not a)
    inner = (f'<section><h2>{T("What the airline says", "Ce que dit la compagnie")}</h2><table class="t air1"><tbody>{"".join(f"<tr><th scope=row>{h}</th><td>{v}</td></tr>" for h, v in rows)}</tbody></table>'
             + (f'<ul>{notes}</ul>' if notes else "") +
             f'<p class="note">{glue(T("Read on the airline’s own page.", "Lu sur la page de la compagnie."), T("Checked on", "Vérifié le"))} <time datetime="{AIR["checked"]}">{AIR["checked"]}</time></p><p class="row-actions"><a class="btn ghost" href="{e(a["url"])}" target="_blank" rel="noopener">{T("Open the official page", "Ouvrir la page officielle")}</a></p></section>'
             f'<section><h2>{T("Your drone’s batteries", "Les batteries de ton drone")}</h2><p class="sub">{T(f"The number of watt-hours (Wh) is printed on each battery. DJI leisure drones stay under 100 Wh: from {small[0]} Wh for the {small[1]} to {top[0]} Wh for the {top[1]}.", f"Le nombre de wattheures (Wh) est écrit sur chaque batterie. Les drones de loisir DJI restent sous 100 Wh : de {str(small[0]).replace(".", ",")} Wh pour le {small[1]} à {str(top[0]).replace(".", ",")} Wh pour le {top[1]}.")}</p>'
             f'<ul><li>{T("Spare batteries always travel in the cabin, never in the hold.", "Les batteries de rechange voyagent toujours en cabine, jamais en soute.")}</li><li>{T("Cover the terminals of each one: original box, battery bag or tape.", "Couvre les bornes de chacune : boîte d’origine, sac à batteries ou scotch.")}</li><li>{T("At security, take the drone and the batteries out if you are asked.", "Au contrôle, sors le drone et les batteries si on te le demande.")}</li></ul></section>'
             f'<section><h2>{T("Then there is customs", "Ensuite, il y a la douane")}</h2><p class="sub">{T("A drone accepted on board can still be seized when you land. Check the rules of the country before you pack.", "Un drone accepté à bord peut quand même être saisi à l’arrivée. Vérifie les règles du pays avant de faire ta valise.")}</p><p class="row-actions"><a class="btn" href="../index.html">{T("Choose my destination", "Choisir ma destination")}</a> <a class="btn ghost" href="../countries-where-drones-are-banned.html">{T("Countries where drones are banned", "Les pays où les drones sont interdits")}</a></p></section>'
             f'<section><h2>{T("Other airlines", "Autres compagnies")}</h2><ul class="air-list">{others}</ul><p><a href="../drone-on-a-plane.html">{T("Compare them in one table", "Les comparer dans un tableau")}</a></p></section>')
    n = AIR_TOKEN
    title, h1 = T(f"Can you take a drone on {n}? Cabin, hold and batteries", f"Drone avec {n} : cabine, soute et batteries"), T(f"Taking a drone on {n}", f"Prendre un drone avec {n}")
    rel = f'airlines/{a["slug"]}.html'
    desc = glue(say, T(f"The drone and battery rules of {n}, read on its official page.", f"Les règles drone et batteries de {n}, lues sur sa page officielle."))
    ld = [{"@type": "WebPage", "name": title, "inLanguage": HTML_LANG.get(lang, lang), "dateModified": max(TEXT_DATE, AIR["checked"])}, crumbs_ld(lang, (TX[lang]["map"], ""), (T("Can you take a drone on a plane?", "Peut-on prendre l’avion avec un drone ?"), "drone-on-a-plane.html"), (h1, rel))]
    body = f'<section class="head"><div class="wrap"><p class="crumb"><a href="../drone-on-a-plane.html">{T("Taking a drone on a plane", "Prendre l’avion avec un drone")}</a></p><h1>{h1}</h1><p class="air-say">{say}</p></div></section><div class="wrap lists">{inner}</div>{ad_block(lang)}'
    return page(lang, rel, title, desc, body, ld=ld)


# ---------- the flat map: a page of its own, a small version for other websites, pictures for the press ----------
FLAT = json.loads((ROOT / "data" / "world.json").read_text(encoding="utf-8"))
FLAT_CLS = {"easy": "go", "paperwork": "step", "restricted": "ban", "unclear": "unk"}


def flat_map(lang, up=""):
    """The world in one picture, every country is a link. The table of drone-laws-by-country.html says the same in words."""
    name = lambda c: L(c["name"], lang) if lang in ("en", "fr") else NAMES_I18N[c["iso2"]][lang]  # noqa: E731
    out = []
    for w in sorted(FLAT["countries"], key=lambda w: bool(w.get("dot"))):
        c = BY_ISO_V.get(w["iso2"])
        shape = f'<circle cx="{w["cx"]}" cy="{w["cy"]}" r="2.6"/>' if w.get("dot") else f'<path d="{w["d"]}"/>'
        out.append(f'<a class="m-{FLAT_CLS[c["verdict"]]}" href="{up}countries/{c["slug"]}.html" tabindex="-1"><title>{e(name(c))}</title>{shape}</a>' if c else f"<g>{shape}</g>")
    return f'<svg class="flatmap" viewBox="0 34 960 432" aria-hidden="true" translate="no"><defs><pattern id="hb" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="hb0" width="5" height="5"/><rect class="hb1" width="2.1" height="5"/></pattern></defs>{"".join(out)}</svg>'


def flat_key(lang):
    n = {k: sum(c["verdict"] == k for c in VERIFIED) for k in FLAT_CLS}
    return '<ul class="mapkey">' + "".join(f'<li><i class="sw sw-{k}" aria-hidden="true"></i><span>{KEY[k][0]["fr" if lang == "fr" else "en"]}</span> <b>{n[k]}</b></li>' for k in FLAT_CLS) + "</ul>"


def map_page(lang):
    fr = lang == "fr"
    T = lambda en, frs: frs if fr else en  # noqa: E731
    base = SITE["base_url"] + ("" if lang == "en" else lang + "/")
    g = {k: len(v) for k, v in groups().items()}
    pic = "fr" if fr else "en"
    word = {"en": "Drone laws map by", "fr": "Carte des lois drone par", "es": "Mapa de leyes de drones de", "de": "Karte der Drohnenregeln von", "it": "Mappa delle regole droni di", "pt": "Mapa das regras de drones de", "br": "Mapa das regras de drones do"}[lang]
    code = f'<iframe src="{base}embed.html" title="CanIDrone" loading="lazy" style="width:100%;height:620px;border:0"></iframe>\n<p>{word} <a href="{base}" rel="nofollow">CanIDrone</a></p>'
    li = lambda n, en, frs: f"<li><strong>{n}</strong><span>{T(en, frs)}</span></li>"  # noqa: E731
    inner = (f'<section class="mapbox">{flat_map(lang)}{flat_key(lang)}<p class="row-actions"><a class="btn" href="drone-laws-by-country.html">{T("All countries in one table", "Tous les pays dans un tableau")}</a></p></section>'
             f'<section id="embed"><h2>{T("Put this map on your site", "Mettre cette carte sur ton site")}</h2><p class="sub">{T("Free, for blogs, shops, clubs and schools. Copy this code into your page: the map follows our updates by itself.", "Gratuit, pour les blogs, boutiques, clubs et écoles. Copie ce code dans ta page : la carte suit nos mises à jour toute seule.")}</p>'
             f'<label class="code"><span>{T("Code to copy", "Code à copier")}</span><textarea readonly rows="5" translate="no" spellcheck="false" data-code>{e(code)}</textarea></label><p class="row-actions"><button class="btn" type="button" data-copy>{T("Copy the code", "Copier le code")}</button> <a class="btn ghost" href="embed.html">{T("See the small map", "Voir la petite carte")}</a></p><p role="status" class="ok-msg" data-copied hidden>{T("Copied.", "Copié.")}</p></section>'
             f'<section id="press"><h2>{T("For an article", "Pour un article")}</h2><p class="sub">{T("You may publish these pictures and figures if you name CanIDrone and link to canidrone.com. The figures are for a visitor with a camera drone under 250 g.", "Tu peux publier ces images et ces chiffres si tu cites CanIDrone avec un lien vers canidrone.com. Les chiffres valent pour un visiteur avec un drone à caméra de moins de 250 g.")}</p>'
             f'<ul class="sums">{li(len(VERIFIED), "countries and territories checked", "pays et territoires vérifiés")}{li(g["go"], "ask for no paperwork before you leave", "ne demandent aucune démarche avant de partir")}{li(g["one"] + g["steps"], "need one or a few steps", "demandent une ou quelques étapes")}{li(g["perm"], "only with permission", "seulement avec une autorisation")}{li(g["no"] + g["best"], "leave the drone at home", "laisse le drone à la maison")}</ul>'
             f'<p class="row-actions"><a class="btn ghost" href="%R%assets/press/drone-laws-world-map-{pic}.png" download>{T("Download the map (PNG)", "Télécharger la carte (PNG)")}</a> <a class="btn ghost" href="drone-law-changes.html">{T("The rules that just changed", "Les règles qui viennent de changer")}</a></p><p>{T("A question, another format, a figure to check:", "Une question, un autre format, un chiffre à vérifier :")} <a href="mailto:{CONTACT_EMAIL}" translate="no">{CONTACT_EMAIL}</a></p></section>')
    return list_page(lang, "drone-laws-map.html", T("Drone laws world map: where can you fly in 235 countries?".replace("235", str(len(VERIFIED))), f"Carte du monde des lois drone : où voler dans {len(VERIFIED)} pays ?"),
                     T("The world map of drone rules for tourists, updated with each change. Free to put on your own site, with pictures and figures for articles.",
                       "La carte du monde des règles drone pour les touristes, mise à jour à chaque changement. Gratuite à mettre sur ton site, avec images et chiffres pour les articles."),
                     T("World map of drone laws", "La carte du monde des lois drone"), T("Choose a country to see its rules, or put the map on your own site.", "Choisis un pays pour voir ses règles, ou mets la carte sur ton propre site."), inner)


def embed_page(lang):
    """Small map shown inside other websites. Links open the country page in a new tab."""
    fr = lang == "fr"
    T = lambda en, frs: frs if fr else en  # noqa: E731
    root = "" if lang == "en" else "../"
    name = lambda c: L(c["name"], lang) if lang in ("en", "fr") else NAMES_I18N[c["iso2"]][lang]  # noqa: E731
    opts = "".join(f'<option value="countries/{c["slug"]}.html">{e(name(c))}</option>' for c in sorted_countries(lang))
    title = T("World map of drone laws", "La carte du monde des lois drone")
    return f"""<!DOCTYPE html>
<html lang="{HTML_LANG.get(lang, lang)}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>{title} | CanIDrone</title><meta name="description" content="{T("Choose a country to see its drone rules.", "Choisis un pays pour voir ses règles drone.")}">
<link rel="canonical" href="{SITE["base_url"]}{"" if lang == "en" else lang + "/"}drone-laws-map.html"><base target="_blank">
<link rel="stylesheet" href="{root}assets/style.css?v={BUILD}">
<script defer src="{root}assets/config.js?v={BUILD}"></script>
<script defer src="{root}assets/visit.js?v={BUILD}"></script>
</head>
<body class="embed">
<main><h1>{T("Can I fly my drone there?", "Puis-je y faire voler mon drone ?")}</h1>
<form onsubmit="return false"><label><span>{T("Where are you going?", "Où pars-tu ?")}</span><select onchange="if (this.value) window.open(this.value, '_blank')"><option value="">{T("Choose a country", "Choisis un pays")}</option><optgroup label="{T("Countries", "Pays")}" translate="no">{opts}</optgroup></select></label></form>
{flat_map(lang)}{flat_key(lang)}
<p class="by"><a href="index.html">{T("Rules and checklists on", "Règles et checklists sur")} <strong translate="no">CanIDrone.com</strong></a></p></main>
</body>
</html>
"""


def llms_txt():
    """A plain summary for AI assistants: the answer for each country and the page to open and quote."""
    b = SITE["base_url"]
    rows = []
    for c in sorted(VERIFIED, key=lambda c: c["name"]["en"]):
        k, n, lead = answer(c)
        rows.append(f'- [{c["name"]["en"]}]({b}countries/{c["slug"]}.html): ' + " ".join(x for x in (BIG[k][0].replace("{n}", str(n)), start_text(k, n, lead, "en"), c["summary"]["en"], "Not confirmed by the civil aviation authority." if c.get("unconfirmed") else "", f'Checked {c.get("checked", CHECKED)}.') if x))
    return f"""# CanIDrone

> Drone rules for travellers in {len(VERIFIED)} countries and territories: whether a tourist may bring and fly a drone, what to do before leaving, prices, delays, customs, insurance, maximum height, no-fly maps, and batteries on the plane. Each page gives its official sources and the date of its last check. Free, no account needed. Independent guide, not a government site and not legal advice.

The short answers below are for a visitor with a camera drone of 249 g (a DJI Mini, for example) who has done no paperwork yet. A lighter drone may need less (some countries only ask from 100 or 200 g), a heavier one often needs more: open the page of the country, which has the full checklist. Rules change, so quote the date of the check and link to the page.

Address of a page: {b}countries/<name-of-the-country>.html in English. Other languages: {", ".join(f"{b}{l}/countries/... ({LANG_NAMES[l]})" for l in LANGS if l != "en")}.

## Lists

- [Drone laws by country]({b}drone-laws-by-country.html): every country in one table, with the answer, when to start and the maximum height
- [Countries where drones are banned]({b}countries-where-drones-are-banned.html): where a tourist should leave the drone at home, and why
- [Can you take a drone on a plane?]({b}drone-on-a-plane.html): battery limits and the rules of 50 airlines
- [Drone rules that just changed]({b}drone-law-changes.html): the latest changes with their date and source (feed: {b}changes.xml)
- [World map of drone laws]({b}drone-laws-map.html): the map, free to embed, and the figures
- Rules of one airline: {b}airlines/<name>.html, for example {b}airlines/ryanair.html
- [Where can I go with my drone?]({b}planner.html): countries ranked for a drone and its pilot's certificates
- [One checklist for several countries]({b}trip.html): add ?c=FR,JP to choose the countries by their ISO codes
- [How the rules are checked]({b}about.html)

## Answer by country

""" + "\n".join(rows) + "\n"


DESCS = {
    "about.html": ("Who makes CanIDrone, where the drone rules come from and how they are checked.", "Qui fait CanIDrone, d'où viennent les règles drone et comment elles sont vérifiées."),
    "privacy.html": ("What CanIDrone collects, why, and how to download or delete your data.", "Ce que CanIDrone collecte, pourquoi, et comment télécharger ou supprimer tes données."),
    "terms.html": ("Terms of use of CanIDrone: information only, your responsibility as a pilot, rules for your messages.", "Conditions d'utilisation de CanIDrone : information uniquement, ta responsabilité de pilote, règles pour tes messages."),
    "legal.html": ("Legal notice of CanIDrone: publisher, hosting and credits.", "Mentions légales de CanIDrone : éditeur, hébergement et crédits."),
}



def text_page(lang, rel, title, paras):
    d = DESCS.get(rel, (title, title))
    return page(lang, rel, title + " | CanIDrone", d[1] if lang == "fr" else d[0], f'<section class="head"><div class="wrap"><h1>{e(title)}</h1></div></section><div class="wrap"><div class="read">' +
                "".join(f"<p>{p}</p>" for p in paras) + "</div></div>")


ABOUT = {
    "en": ["CanIDrone helps travelling drone pilots understand the rules of each country before they pack their drone.",
           "The rules come from the official pages of the aviation authorities (EASA in Europe and each national authority), linked on every country page. When we found no official text, the page says so in its first lines. Each page shows the date of the last check, and an automated assistant re-checks them regularly.",
           "CanIDrone is an independent guide. It is not a government website and does not give legal advice. Rules change and local restrictions apply: always confirm with the authority of the country you visit.",
           "The site is published by Arnould Mesnard, in France. You can write to him from the contact page."],
    "fr": ["CanIDrone aide les pilotes de drone qui voyagent à comprendre les règles de chaque pays avant de partir.",
           "Les règles viennent des pages officielles de l'aviation civile (l'AESA en Europe et l'autorité de chaque pays), en lien sur chaque page pays. Quand nous n'avons pas trouvé de texte officiel, la page le dit dès le début. Chaque page indique la date de la dernière vérification, et un assistant automatique les revérifie régulièrement.",
           "CanIDrone est un guide indépendant. Ce n'est pas un site gouvernemental et il ne donne pas de conseil juridique. Les règles changent et des restrictions locales s'appliquent : confirme toujours auprès de l'autorité du pays visité.",
           "Le site est publié par Arnould Mesnard, en France. Tu peux lui écrire depuis la page contact."]}
PRIVACY = {
    "en": ["<strong>What we collect.</strong> If you create an account: your email, nickname, the drones and certificates you enter, and what you publish: experiences, photos, questions, answers, comments and likes.",
           "<strong>Why.</strong> Only to provide the service: personalised checklists and pilots' experiences. No sale of data, no advertising profile.",
           "<strong>Where.</strong> Data is stored with our database provider (Supabase). What you publish is public, with the name you chose: experiences, photos, questions, answers and comments.",
           "<strong>Only on your device.</strong> The boxes you tick, your drone and country of residence without an account, the numbers you type for the customs sheet and the pages saved for offline use stay in your browser. We never receive them.",
           "<strong>Visits.</strong> We count how many people come, which pages they open, from which site and from which country they arrive, and how many create an account. No cookie, and no other site or company takes part.",
           "To count each person once a day, our server makes a code from your IP address, your browser and a secret that changes every day. The code and the secret are deleted the next day: only totals remain, and your IP address is not kept.",
           "<strong>Email alerts.</strong> If you ask for an email when the rules of a country change, we keep the country and the language of the email with your account. Every email has a link to stop, and you can remove the alert in your account.",
           "<strong>Error reports.</strong> If you report an error on a page: your message, the link you give and your email if you leave it, kept while we handle the message. To limit spam, we keep an encoded fingerprint (hash) of your connection, not your IP address itself.",
           "<strong>Your rights (GDPR).</strong> You can see and edit your data in your account, download all of it as one file (\"Download my data\"), and delete your account and all your data at any time with the button at the bottom of the account page. For any request: canidrone@gmail.com.",
           "<strong>Cookies.</strong> Only what is needed to keep you signed in and remember your choices. If ads or cookie-based statistics are added, a banner will ask for your consent first."],
    "fr": ["<strong>Ce que nous collectons.</strong> Si tu crées un compte : ton e-mail, ton pseudo, les drones et certificats que tu saisis, et ce que tu publies : retours d'expérience, photos, questions, réponses, commentaires et j'aime.",
           "<strong>Pourquoi.</strong> Uniquement pour fournir le service : checklists personnalisées et retours de pilotes. Aucune revente de données, aucun profil publicitaire.",
           "<strong>Où.</strong> Les données sont stockées chez notre hébergeur de base de données (Supabase). Ce que tu publies est public, avec le pseudo que tu as choisi : retours, photos, questions, réponses et commentaires.",
           "<strong>Seulement sur ton appareil.</strong> Les cases que tu coches, ton drone et ton pays de résidence sans compte, les numéros que tu tapes pour la fiche douane et les pages gardées pour le hors-ligne restent dans ton navigateur. Nous ne les recevons jamais.",
           "<strong>Visites.</strong> Nous comptons combien de personnes viennent, quelles pages elles ouvrent, depuis quel site et quel pays elles arrivent, et combien créent un compte. Aucun cookie, et aucun autre site ni aucune entreprise n'y participe.",
           "Pour compter chaque personne une seule fois par jour, notre serveur fabrique un code avec ton adresse IP, ton navigateur et un secret qui change chaque jour. Le code et le secret sont effacés le lendemain : il ne reste que des totaux, et ton adresse IP n'est pas gardée.",
           "<strong>Alertes par e-mail.</strong> Si tu demandes un e-mail quand les règles d'un pays changent, nous gardons le pays et la langue de l'e-mail avec ton compte. Chaque e-mail a un lien pour arrêter, et tu peux retirer l'alerte dans ton compte.",
           "<strong>Signalements d'erreur.</strong> Si tu signales une erreur sur une page : ton message, le lien que tu donnes et ton e-mail si tu le laisses, conservés le temps de traiter le message. Pour limiter le spam, nous gardons une empreinte codée (hash) de ta connexion, pas ton adresse IP elle-même.",
           "<strong>Tes droits (RGPD).</strong> Tu peux consulter et modifier tes données dans ton compte, toutes les télécharger dans un fichier (« Télécharger mes données »), et supprimer ton compte et toutes tes données à tout moment avec le bouton en bas de la page compte. Pour toute demande : canidrone@gmail.com.",
           "<strong>Cookies.</strong> Seulement ce qui est nécessaire pour rester connecté et retenir tes choix. Si de la publicité ou des statistiques avec cookies sont ajoutées, une bannière te demandera d'abord ton accord."]}
if not ALERTS_ON:
    PRIVACY = {k: [x for x in v if not x.startswith(("<strong>Email alerts.", "<strong>Alertes par e-mail."))] for k, v in PRIVACY.items()}
if ADS_ON:  # what Google asks a site with AdSense to tell its visitors (support.google.com/adsense/answer/1348695)
    _choice = lambda a, b: f' <button type="button" class="btn ghost sm" data-ad-choices>{a}</button> <span role="status"><span data-ad-nochoice hidden>{b}</span></span>'  # noqa: E731
    PRIVACY["en"][1] = "<strong>Why.</strong> Only to provide the service: personalised checklists and pilots' experiences. We do not sell your data. Your account, your drones and your papers are never given to Google for ads."
    PRIVACY["en"][-1:] = [
        "<strong>Ads.</strong> The site is free thanks to ads shown by Google AdSense. Google and its partners use cookies to choose ads based on your visits to this site and to other sites. Where the law requires it, as in Europe, Google asks for your agreement first, and you can refuse.</p><p>"
        'Everywhere, you can turn off personalised ads in <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener">Google\'s ad settings</a>, or those of other companies on <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener">aboutads.info</a>. Google explains <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener">what it does with this data</a>.</p><p class="row-actions">'
        + _choice("Change my ad choices", "Google has no choice to offer you here. If you are in Europe, an ad blocker may be hiding it."),
        "<strong>Cookies.</strong> Ours only keep you signed in and remember your choices. Google's are for ads, as explained above."]
    PRIVACY["fr"][1] = "<strong>Pourquoi.</strong> Uniquement pour fournir le service : checklists personnalisées et retours de pilotes. Nous ne vendons pas tes données. Ton compte, tes drones et tes papiers ne sont jamais donnés à Google pour la publicité."
    PRIVACY["fr"][-1:] = [
        "<strong>Publicité.</strong> Le site est gratuit grâce aux publicités affichées par Google AdSense. Google et ses partenaires utilisent des cookies pour choisir les publicités selon tes visites sur ce site et sur d'autres. Là où la loi l'exige, comme en Europe, Google te demande d'abord ton accord, et tu peux refuser.</p><p>"
        'Partout, tu peux désactiver les publicités personnalisées dans <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener">les paramètres de Google</a>, ou celles d\'autres entreprises sur <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener">aboutads.info</a>. Google explique <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener">ce qu\'il fait de ces données</a>.</p><p class="row-actions">'
        + _choice("Changer mes choix de publicité", "Google n'a aucun choix à te proposer ici. Si tu es en Europe, un bloqueur de publicité le cache peut-être."),
        "<strong>Cookies.</strong> Les nôtres servent seulement à te garder connecté et à retenir tes choix. Ceux de Google servent à la publicité, comme expliqué plus haut."]
TERMS = {
    "en": ["CanIDrone provides information, not legal advice. You remain responsible for every flight and for checking the official rules and zone maps.",
           "What other pilots write on CanIDrone is not a flight permission: always check the official rules. Do not publish illegal flights.",
           "Content that breaks these rules is hidden automatically after several reports and may be removed. Accounts that break them may be blocked from publishing or closed.",
           "By publishing photos you confirm you own them and allow CanIDrone to display them on the site. No photos showing identifiable people without their consent.",
           "In your experiences and answers, share only what you lived yourself and flights that respected the local rules. No personal details about other people, no insults, no advertising."],
    "fr": ["CanIDrone fournit des informations, pas des conseils juridiques. Tu restes responsable de chaque vol et de la vérification des règles et cartes officielles.",
           "Ce que les autres pilotes écrivent sur CanIDrone n'est pas une autorisation de vol : vérifie toujours les règles officielles. Ne publie pas de vols illégaux.",
           "Les contenus qui enfreignent ces règles sont masqués automatiquement après plusieurs signalements et peuvent être supprimés. Les comptes qui les enfreignent peuvent être bloqués pour la publication ou fermés.",
           "En publiant des photos, tu confirmes en être l'auteur et autorises CanIDrone à les afficher sur le site. Pas de photos montrant des personnes identifiables sans leur accord.",
           "Dans tes retours et réponses, partage seulement ce que tu as vécu toi-même et des vols qui respectaient les règles locales. Pas d'infos personnelles sur d'autres gens, pas d'insultes, pas de publicité."]}


CONTACT_EMAIL = "canidrone@gmail.com"
LEGAL = {
    "fr": ["<strong>Éditeur du site.</strong> Arnould Mesnard, entrepreneur individuel (EI), 28 allée des Épines, 78160 Marly-le-Roi, France. SIREN 989 211 487. "
           f'Contact : <a href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a>.',
           "<strong>Directeur de la publication.</strong> Arnould Mesnard.",
           "<strong>Hébergement du site.</strong> GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.",
           "<strong>Données des comptes.</strong> Supabase, Inc. (base de données et authentification), supabase.com.",
           "<strong>Informations.</strong> CanIDrone est un guide indépendant, sans lien avec les autorités de l'aviation civile. Les informations sont données à titre indicatif et ne constituent pas un conseil juridique.",
           "<strong>Cartes et données.</strong> Le globe utilise les frontières de Natural Earth (domaine public)."],
    "en": ["<strong>Publisher.</strong> Arnould Mesnard, sole trader (EI), 28 allée des Épines, 78160 Marly-le-Roi, France. SIREN 989 211 487. "
           f'Contact: <a href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a>.',
           "<strong>Publication director.</strong> Arnould Mesnard.",
           "<strong>Hosting.</strong> GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, United States.",
           "<strong>Account data.</strong> Supabase, Inc. (database and authentication), supabase.com.",
           "<strong>Information.</strong> CanIDrone is an independent guide, not affiliated with any civil aviation authority. Information is indicative and is not legal advice.",
           "<strong>Maps and data.</strong> The globe uses the borders of Natural Earth (public domain)."]}


def mailto(subject, body=""):
    from urllib.parse import quote
    return f"mailto:{CONTACT_EMAIL}?subject={quote(subject)}" + (f"&body={quote(body)}" if body else "")



def contact_page(lang):
    fr = lang == "fr"
    body = f"""<section class="head"><div class="wrap"><h1>Contact</h1>
<p>{"Une question, une idée, ou une info fausse sur le site ? Écris-nous, on répond vite." if fr else "A question, an idea, or something wrong on the site? Write to us, we answer quickly."}</p></div></section>
<div class="wrap"><div class="read"><p translate="no"><strong><a href="{e(mailto("[CanIDrone]"))}">{CONTACT_EMAIL}</a></strong></p><div class="row-actions">
  <a class="btn" href="{e(mailto("[CanIDrone] Question"))}">{ic("mail")}<span>{"Écrire un message" if fr else "Write a message"}</span></a>
  <a class="btn ghost" data-rule-report="" data-page="{"" if lang == "en" else lang + "/"}contact.html" href="{e(mailto("[CanIDrone] Erreur sur le site" if fr else "[CanIDrone] Error on the site", ("Page concernée :\nCe qui est faux :\nSource officielle (si tu l'as) :\n" if fr else "Page:\nWhat is wrong:\nOfficial source (if you have it):\n")))}">{ic("flag")}<span>{"Signaler une erreur" if fr else "Report an error"}</span></a>
  <a class="btn ghost" href="{e(mailto("[CanIDrone] Partenariat" if fr else "[CanIDrone] Partnership"))}">{ic("handshake")}<span>{"Partenariat" if fr else "Partnership"}</span></a></div></div></div>"""
    return page(lang, "contact.html", ("Contact | CanIDrone"), ("Une question, une erreur à signaler ou un partenariat ? Écris à l'équipe CanIDrone." if lang == "fr" else
                "A question, an error to report or a partnership? Write to the CanIDrone team."), body)


NOT_FOUND = {"en": ("This page is off the map", "The link may be broken, or the page has moved."), "fr": ("Cette page est hors de la carte", "Le lien est peut-être cassé, ou la page a changé d'adresse."),
             "es": ("Esta página está fuera del mapa", "Puede que el enlace esté roto o que la página haya cambiado de sitio."), "de": ("Diese Seite liegt außerhalb der Karte", "Vielleicht ist der Link defekt oder die Seite ist umgezogen."),
             "it": ("Questa pagina è fuori dalla mappa", "Il link potrebbe essere rotto, oppure la pagina è stata spostata."), "pt": ("Esta página está fora do mapa", "A ligação pode estar errada ou a página mudou de sítio."), "br": ("Esta página está fora do mapa", "O link pode estar errado ou a página mudou de lugar.")}


OFFLINE = {"en": ("No network, and this page is not saved yet", "Pages you have already opened work without network. Saved on this device:"), "fr": ("Pas de réseau, et cette page n'est pas encore enregistrée", "Les pages déjà ouvertes marchent sans réseau. Enregistrées sur cet appareil :"),
           "es": ("Sin conexión, y esta página aún no está guardada", "Las páginas que ya abriste funcionan sin conexión. Guardadas en este dispositivo:"), "de": ("Kein Netz, und diese Seite ist noch nicht gespeichert", "Bereits geöffnete Seiten funktionieren ohne Netz. Auf diesem Gerät gespeichert:"),
           "it": ("Nessuna rete, e questa pagina non è ancora salvata", "Le pagine già aperte funzionano senza rete. Salvate su questo dispositivo:"), "pt": ("Sem rede, e esta página ainda não está guardada", "As páginas que já abriste funcionam sem rede. Guardadas neste dispositivo:"),
           "br": ("Sem internet, e esta página ainda não está salva", "As páginas que você já abriu funcionam sem internet. Salvas neste aparelho:")}


def lost_page(offline=False):
    """404.html and offline.html: English by default, then the language of the address that was asked for.
    offline.html is shown by sw.js; it lists the country pages kept on the device."""
    from urllib.parse import urlparse
    base = urlparse(SITE["base_url"]).path  # absolute path: works whatever folder the page is shown for
    texts = {l: [*x, TX["fr"]["map"] if l == "fr" else TX["en"]["map"] if l == "en" else TR[l].tr_plain(TX["en"]["map"]) or TX["en"]["map"]] for l, x in (OFFLINE if offline else NOT_FOUND).items()}
    old = "" if offline else 'var m=p.match(/^(.*[/]countries[/][^/]+)[/][^/]+[.]html$/);if(m)return location.replace(m[1]+".html");if(/[/](spots|feed|pilot)[.]html$/.test(p))return location.replace("index.html");'
    saved = """if(window.caches)caches.keys().then(function(k){return Promise.all(k.map(function(n){return caches.open(n).then(function(c){return c.keys()})}))}).then(function(r){var u=document.getElementById("nf-l"),seen={};[].concat.apply([],r).forEach(function(q){var h=new URL(q.url).pathname,m=h.match(/[/]countries[/]([^/]+)[.]html$/);if(!m||seen[h])return;seen[h]=1;caches.match(q).then(function(x){return x.text()}).then(function(t){var d=new DOMParser().parseFromString(t,"text/html").querySelector("h1");if(!d)return;var li=document.createElement("li"),a=document.createElement("a");a.href=h;a.textContent=d.textContent;li.appendChild(a);u.appendChild(li)})})});""" if offline else ""
    body = f"""<section class="head"><div class="wrap"><h1 id="nf-t">{texts["en"][0]}</h1><p id="nf-p">{texts["en"][1]}</p></div></section>
<div class="wrap"><div class="read">{'<ul id="nf-l"></ul>' if offline else ""}<div class="row-actions"><a class="btn" id="nf-a" href="{base}index.html">{texts["en"][2]}</a></div></div></div>
<script>(function(){{var p=location.pathname;{old}
var N={json.dumps(texts, ensure_ascii=False)},l=(p.slice({len(base)}).match(/^(fr|es|de|it|pt|br)([/]|$)/)||[])[1];if(l){{document.getElementById("nf-t").textContent=N[l][0];document.getElementById("nf-p").textContent=N[l][1];document.getElementById("nf-a").textContent=N[l][2];document.getElementById("nf-a").href="{base}"+l+"/index.html"}}{saved}}})()</script>"""
    name = "offline.html" if offline else "404.html"
    html = page("en", name, ("No network" if offline else "Page not found") + " | CanIDrone", "No network" if offline else "Page not found", body, head='<meta name="robots" content="noindex">')
    html = re.sub(r'<link rel="alternate" hreflang="[^"]+" href="[^"]+">|<link rel="canonical"[^>]+>', "", html)
    html = re.sub(r'(href|src)="(?!https?:|mailto:|#|/)([^"]+)"', lambda m: f'{m.group(1)}="{base}{m.group(2)}"', html).replace('data-root=""', f'data-root="{base}"').replace('data-langroot=""', f'data-langroot="{base}"')
    return re.sub(r'<option value="([^"]*)' + name.replace(".", r"\.") + '"', lambda m: f'<option value="{base}{m.group(1)}index.html"', html)


for _l in NEW_LANGS:  # rendered in English, translated afterwards
    for _d in (TX, ABOUT, PRIVACY, TERMS, LEGAL):
        _d[_l] = _d["en"]


LONG_DATE = {"en": "{d} {m} {y}", "fr": "{d} {m} {y}", "es": "{d} de {m} de {y}", "de": "{d}. {m} {y}", "it": "{d} {m} {y}", "pt": "{d} de {m} de {y}", "br": "{d} de {m} de {y}"}
MONTHS = {"en": "January February March April May June July August September October November December", "fr": "janvier février mars avril mai juin juillet août septembre octobre novembre décembre",
          "es": "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre", "de": "Januar Februar März April Mai Juni Juli August September Oktober November Dezember",
          "it": "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre", "pt": "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro"}
MONTHS["br"] = MONTHS["pt"]


def rule_sentences():
    """The sentence templates that come from the rules of the countries (not from the scripts)."""
    out = set()

    def walk(o):
        if isinstance(o, dict):
            if isinstance(o.get("en"), str):
                out.add(TR["es"]._tpl(o["en"].strip(), []))
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk([VERIFIED, CUSTOMS, GUIDE])
    return out


def short(s, most=158):
    """A search description: whole sentences if they fill most of the line, else cut between two words."""
    if len(s) <= most:
        return s
    end = max((m.end() for m in re.finditer(r"[.!?](?= )", s[:most + 1])), default=0)
    return s[:end] if end >= 95 else s[:most - 1].rsplit(" ", 1)[0].rstrip(",;:–-(") + "…"


def loc(html_text, lang):
    """Pages in es/de/it/pt/br are rendered in English, then translated sentence by sentence. Dates and headings are set after the translation."""
    out = TR[lang].tr_html(html_text) if lang in NEW_LANGS else html_text
    out = re.sub(r'(<meta (?:name="description"|property="og:description") content=")([^"]*)', lambda m: m.group(1) + e(short(html.unescape(m.group(2)).replace(GLUE, ""))), out).replace(GLUE, "")
    out = re.sub(r'(<time datetime="(\d{4})-(\d\d)-(\d\d)">)[^<]*(</time>)', lambda m: m.group(1) + LONG_DATE[lang].format(
        d="1er" if lang == "fr" and m.group(4) == "01" else int(m.group(4)), m=MONTHS[lang].split()[int(m.group(3)) - 1], y=m.group(2)) + m.group(5), out)
    out = re.sub(r'(<time datetime="(\d{4})-(\d\d)">)[^<]*(</time>)', lambda m: m.group(1) + (MONTHS[lang].split()[int(m.group(3)) - 1] + (" de " if lang in ("es", "pt", "br") else " ") + m.group(2)).capitalize() + m.group(4), out)
    if lang == "fr":  # a space that never breaks before : ; ? ! » and after «
        toks, skip = re.split(r"(<[^>]+>)", out), False
        for i, x in enumerate(toks):
            if i % 2:
                skip = x.startswith(("<script", "<style")) or skip and not x.startswith(("</script", "</style"))
            elif not skip:
                toks[i] = re.sub(r" ([:;?!»])", "\u00a0\\1", x).replace("« ", "«\u00a0")
        out = "".join(toks).replace("data-big>Non. Laisse-le", "data-big>Non. Laisse-\u2060le")  # no line break inside "Laisse-le" (same in checker.js)
    # text pages: "<p><strong>Title.</strong> text" becomes a heading and its paragraph
    return re.sub(r'<p><strong>([^<]{2,60}?)\.?</strong> ', r'<h2>\1</h2><p>', out) if '<div class="read">' in out else out


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    A = OUT / "assets"
    (A / "vendor").mkdir(parents=True)
    for d in ("data", "lang"):
        (A / d).mkdir()
    for f in ("style.css", "i18n.js", "ui.js", "config.js", "visit.js", "store.js", "checker.js", "globe.js", "worldmap.js", "account.js", "app.js", "planner.js", "trip.js", "guide.js", "social.js", "alert.js", "admin.js", *(("ads.js",) if ADS_ON else ()), *(("premium.js", "here.js", "sun.js") if PREMIUM_ON else ())):
        shutil.copy(ROOT / "src" / f, A / f)
    # the agent's journal, shown in the admin page (the repository is public anyway)
    shutil.copy(ROOT / "agent" / "journal.json", A / "agent_journal.json")
    shutil.copytree(ROOT / "vendor" / "fonts", A / "fonts")
    shutil.copytree(ROOT / "data" / "maps", A / "maps")
    for f in (ROOT / "vendor").iterdir():
        if f.is_file() and (PREMIUM_ON or f.name in ("supabase.js", "d3-geo.min.js", "lucide-LICENSE.txt")):  # only "Can I fly here?" (Premium) draws a flat map
            shutil.copy(f, A / "vendor" / f.name)
    shutil.copytree(ROOT / "data" / "press", A / "press")
    if (ROOT / "data" / "og").exists():
        shutil.copytree(ROOT / "data" / "og", A / "og")
    for f in ("icons.svg", "shapes.svg", "world.json", "globe.json", "globe50.json", "customs_sheet.json", "airlines.json", *(("airports.json", "countries-50m.json", "cities.txt") if PREMIUM_ON else ())):
        shutil.copy(ROOT / "data" / f, A / f)
    index = [{k: c[k] for k in ("iso2", "slug", "tier", "verdict", "cust") if k in c} | {"name": c["name"]} for c in INDEX]
    home = {c["iso2"]: {k: v for k, v in c["steps"].items() if k in ("register", "a1a3")} for c in VERIFIED if c["regime"] == "eu" and c.get("steps")}
    for lang in LANGS:
        names = {i: {("pt" if lang == "br" else lang): v[lang]} for i, v in NAMES_I18N.items()} if lang in NEW_LANGS else {}
        core = {"index": [{**c, "name": {**({"en": c["name"]["en"]} if lang == "en" else c["name"])}} for c in index], "drones": DRONES, "eu": sorted(EU_MEMBERS), "euAuthorities": EUA, "batterySrc": TRAVEL["battery_src"][0],
                "names": {i: {**v, "br": NAMES_I18N[i]["br"]} if lang == "br" else v for i, v in names.items()}, "euHome": localise(home, lang), "countries": [], "customs": {}, "detail": {}}
        (A / "data" / f"core-{lang}.js").write_text("window.FLYLEGAL=" + dumps(core) + ";\n", encoding="utf-8")
        (A / "data" / f"rules-{lang}.js").write_text("Object.assign(FLYLEGAL," + dumps({"countries": [{**localise({k: v for k, v in c.items() if k not in ("summary", "sources")}, lang), "name": c["name"]} for c in VERIFIED], "customs": localise(CUSTOMS, lang)}) + ");\n", encoding="utf-8")
        (A / "data" / f"detail-{lang}.json").write_text(dumps(localise({**GUIDE, **{k: GUIDE[v] for k, v in GUIDE_ALIAS.items()}}, lang)), encoding="utf-8")
        (A / "data" / f"sum-{lang}.json").write_text(dumps({c["iso2"]: L(c["summary"], lang) if lang in ("en", "fr") else TR[lang].tr_plain(c["summary"]["en"]) or c["summary"]["en"] for c in VERIFIED}), encoding="utf-8")
    urls = []
    for lang in LANGS:
        base = OUT / ("" if lang == "en" else lang)
        (base / "countries").mkdir(parents=True, exist_ok=True)
        pre = "" if lang == "en" else lang + "/"
        for rel, content in (("index.html", index_page(lang)), ("account.html", account_page(lang)),
                             ("about.html", text_page(lang, "about.html", "À propos de CanIDrone" if lang == "fr" else "About CanIDrone", ABOUT[lang])),
                             ("privacy.html", text_page(lang, "privacy.html", "Confidentialité" if lang == "fr" else "Privacy", PRIVACY[lang])),
                             ("terms.html", text_page(lang, "terms.html", "Conditions d'utilisation" if lang == "fr" else "Terms of use", TERMS[lang])),
                             ("legal.html", text_page(lang, "legal.html", "Mentions légales" if lang == "fr" else "Legal notice", LEGAL[lang])),
                             ("contact.html", contact_page(lang)), ("drone-laws-by-country.html", laws_page(lang)), ("countries-where-drones-are-banned.html", bans_page(lang)), ("drone-on-a-plane.html", flight_page(lang)), ("drone-law-changes.html", changes_page(lang)), ("drone-laws-map.html", map_page(lang)), ("trip.html", trip_page(lang)), ("planner.html", planner_page(lang)), *((("premium.html", premium_page(lang)), ("here.html", here_page(lang))) if PREMIUM_ON else ()),
                             ("moderation.html", moderation_page(lang)), ("admin.html", admin_page(lang))):
            (base / rel).write_text(loc(content, lang), encoding="utf-8")
            if rel not in ("account.html", "moderation.html", "admin.html"):
                urls.append(pre + rel.replace("index.html", ""))
        (base / "changes.xml").write_text(changes_feed(lang), encoding="utf-8")
        (base / "embed.html").write_text(loc(embed_page(lang), lang), encoding="utf-8")
        (base / "airlines").mkdir(exist_ok=True)
        for a in AIR_PAGES:
            (base / "airlines" / f"{a['slug']}.html").write_text(loc(airline_page(lang, a), lang).replace(AIR_TOKEN, e(a["name"])), encoding="utf-8")
            urls.append(f"{pre}airlines/{a['slug']}.html")
        for ci in INDEX:
            (base / "countries" / f"{ci['slug']}.html").write_text(loc(country_page(ci, lang), lang), encoding="utf-8")
            urls.append(f"{pre}countries/{ci['slug']}.html")
    # What scripts write on the page is translated in the browser with this dictionary: only the sentences of the scripts
    # (the rules themselves reach the page already translated, see localise)
    code = "".join((ROOT / "src" / f).read_text(encoding="utf-8") for f in ("i18n.js", "ui.js", "checker.js", "globe.js", "worldmap.js", "account.js", "app.js", "planner.js", "trip.js", "guide.js", "social.js", "alert.js"))
    code = {TR["es"]._tpl(re.sub(r'\\(["\'])', r"\1", m[1:-1]).strip(), []) for m in re.findall(r'"(?:[^"\\\n]|\\.)*"|`[^`$]*`', code)}  # every sentence written in the scripts
    dyn = set(json.loads((I18N_DIR / "dynamic.json").read_text(encoding="utf-8")))
    rules = rule_sentences()
    for l in NEW_LANGS:
        pack = {k: v for k, v in TR[l].table.items() if k == "{C}" or k in dyn and (k not in rules or k in code)}
        (A / "lang" / f"{l}.js").write_text("window.FL_TR=" + dumps(pack) + ";\nwindow.FL_PREP=" + dumps(PREPS_I18N.get(l, {})) + ";\n", encoding="utf-8")
    if COLLECT:
        miss = sorted(set().union(*(TR[l].collect for l in NEW_LANGS)))
        (I18N_DIR / "static_missing.json").write_text(json.dumps(miss, ensure_ascii=False, indent=0), encoding="utf-8")
        print("static templates missing:", len(miss))
    (OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
                                     "".join(f"  <url><loc>{SITE['base_url']}{u}</loc><lastmod>{max(LASTMOD.get(u.rsplit("/", 1)[-1], CHECKED), TEXT_DATE)}</lastmod></url>\n" for u in urls) + "</urlset>\n", encoding="utf-8")
    (OUT / "404.html").write_text(lost_page(), encoding="utf-8")
    (OUT / "offline.html").write_text(lost_page(offline=True), encoding="utf-8")
    from urllib.parse import urlparse
    base = urlparse(SITE["base_url"]).path
    for l in LANGS:  # one per language, so that the installed site opens in the visitor's language
        d = {"en": "Drone rules of every country and a checklist for your drone.", "fr": "Règles drone de chaque pays et checklist pour ton drone."}
        (OUT / ("" if l == "en" else l) / "manifest.webmanifest").write_text(json.dumps({
            "name": "CanIDrone", "short_name": "CanIDrone", "id": base + ("" if l == "en" else l + "/"), "start_url": base + ("" if l == "en" else l + "/") + "index.html", "scope": base,
            "display": "standalone", "background_color": "#ffffff", "theme_color": "#ffffff", "lang": HTML_LANG.get(l, l),
            "description": d.get(l) or TR[l].tr_plain(d["en"]) or d["en"],
            "icons": [{"src": base + "assets/icon-192.png", "sizes": "192x192", "type": "image/png"}, {"src": base + "assets/icon-512.png", "sizes": "512x512", "type": "image/png"},
                      {"src": base + "assets/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, ensure_ascii=False), encoding="utf-8")
    for f in (ROOT / "brand").iterdir():
        shutil.copy(f, OUT / "assets" / f.name)
    v = f"?v={BUILD}"
    core = ["index.html", "offline.html", "assets/globe.json", "assets/fonts/b612-latin-400-normal.woff2", "assets/fonts/b612-latin-700-normal.woff2", "assets/icon.svg",
            *(f"assets/{f}{v}" for f in ("style.css", "icons.svg", "config.js", "i18n.js", "ui.js", "store.js", "checker.js", "guide.js", "social.js", "alert.js", "app.js", "globe.js", "worldmap.js", "data/core-en.js", "vendor/d3-geo.min.js"))]
    (OUT / "sw.js").write_text((ROOT / "src" / "sw.js").read_text(encoding="utf-8").replace("cid-__BUILD__", "cid-" + BUILD).replace("= __CORE__;", "= " + dumps(core) + ";"), encoding="utf-8")
    # every robot is welcome; the search robots of the AI assistants are named because some of them ask for it (OAI-SearchBot = ChatGPT)
    ai = ("OAI-SearchBot", "ChatGPT-User", "GPTBot", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "MistralAI-User", "Bingbot")
    (OUT / "robots.txt").write_text("User-agent: *\nAllow: /\n\n" + "".join(f"User-agent: {a}\n" for a in ai) + f"Allow: /\n\nSitemap: {SITE['base_url']}sitemap.xml\n", encoding="utf-8")
    (OUT / "llms.txt").write_text(llms_txt(), encoding="utf-8")
    (OUT / f"{INDEXNOW}.txt").write_text(INDEXNOW, encoding="utf-8")
    (OUT / GSC_FILE).write_text(f"google-site-verification: {GSC_FILE}", encoding="utf-8")
    (OUT / "ads.txt").write_text(f"google.com, {ADSENSE}, DIRECT, f08c47fec0942fa0\n", encoding="utf-8")
    (OUT / ".nojekyll").write_text("", encoding="utf-8")
    host = urlparse(SITE["base_url"]).hostname
    if not host.endswith(".github.io"):
        (OUT / "CNAME").write_text(host + "\n", encoding="utf-8")  # custom domain for GitHub Pages
    print(f"Built {len(INDEX)} countries × {len(LANGS)} languages ({sum(c['tier'] == 'verified' for c in INDEX)} verified) into {OUT}")


if __name__ == "__main__":
    main()
