#!/usr/bin/env python3
"""Builds the CanIDrone static site (English at the root, French under /fr/) into docs/.

Usage: python3 build.py      (GitHub Pages serves the docs/ folder of the main branch)
Inputs: data/countries.json (verified rules), data/drones.json, data/world.json (map, made by tools/make_world.js)
"""
import html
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
GLOSS = DATA.get("glossary", [])
EU_MEMBERS = set(DATA["eu_members"])
CHECKED = SITE["checked"]
YEAR = CHECKED[:4]
LANGS = ("en", "fr")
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
for c in INDEX:
    if c["iso2"] in BBOX:
        c["bb"] = BBOX[c["iso2"]]

TX = {
    "en": {"map": "Rules map", "spots": "Spots", "account": "Account", "about": "About", "privacy": "Privacy", "terms": "Terms", "legal": "Legal notice", "contact": "Contact", "skip": "Skip to content",
           "foot": f"Rules last checked on {CHECKED} against official sources. Drone rules change: always confirm with the national authority before you fly. CanIDrone is an independent guide, not a government website, and not legal advice.",
           "other": "FR"},
    "fr": {"map": "Carte des règles", "spots": "Spots", "account": "Compte", "about": "À propos", "privacy": "Confidentialité", "terms": "Conditions", "legal": "Mentions légales", "contact": "Contact", "skip": "Aller au contenu",
           "foot": f"Règles vérifiées le {CHECKED} sur les sources officielles. Les règles changent : confirmez toujours auprès de l'autorité nationale avant de voler. CanIDrone est un guide indépendant, pas un site gouvernemental, et ne donne pas de conseil juridique.",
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


def page(lang, rel, title, desc, body, scripts=(), active=""):
    """rel = path of the page inside the language root, e.g. 'countries/spain.html'."""
    depth = rel.count("/")
    langroot = "../" * depth
    root = langroot + ("../" if lang == "fr" else "")
    other = "fr" if lang == "en" else "en"
    other_href = (root + ("fr/" if other == "fr" else "") + rel)
    canon = SITE["base_url"] + ("fr/" if lang == "fr" else "") + rel.replace("index.html", "")
    alt_en = SITE["base_url"] + rel.replace("index.html", "")
    alt_fr = SITE["base_url"] + "fr/" + rel.replace("index.html", "")
    t = TX[lang]
    nav = "".join(f'<a href="{langroot}{h}"{" class=on" if active == k else ""}{" data-nav-account" if k == "account" else ""}>{('<span class="nav-l">' + t[k] + '</span><span class="nav-s">' + ("Règles" if lang == "fr" else "Rules") + '</span>') if k == "map" else t[k]}</a>'
                  for k, h in (("map", "index.html"), ("spots", "spots.html"), ("account", "account.html")))
    tags = ['<script src="{r}assets/config.js"></script>',
            '<script>if(window.FLYLEGAL_CONFIG&&FLYLEGAL_CONFIG.supabaseUrl)document.write(\'<script src="{r}assets/vendor/supabase.js"><\\/script>\')</script>',
            '<script src="{r}assets/i18n.js"></script>', '<script src="{r}assets/data.js"></script>',
            '<script src="{r}assets/store.js"></script>', '<script src="{r}assets/checker.js"></script>']
    tags += [f'<script src="{{r}}assets/{s}"></script>' for s in scripts]
    tags.append('<script src="{r}assets/app.js"></script>')
    extra_css = '<link rel="stylesheet" href="{r}assets/vendor/leaflet.css">'.format(r=root) if "vendor/leaflet.js" in scripts else ""
    return f"""<!DOCTYPE html>
<html lang="{lang}" data-root="{root}" data-langroot="{langroot}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="claude:search" content="CanIDrone, a travel guide to drone rules worldwide with an interactive world map, a pre-flight checklist per country and drone, user accounts to save drones, certificates and trips, and a community map of drone spots with photos and videos. Light, clean pages with coloured checklist cards.">
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{e(canon)}">
<link rel="alternate" hreflang="en" href="{e(alt_en)}"><link rel="alternate" hreflang="fr" href="{e(alt_fr)}">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="CanIDrone"><meta property="og:url" content="{e(canon)}">
<meta property="og:image" content="{SITE["base_url"]}assets/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{root}assets/icon.svg" type="image/svg+xml"><link rel="icon" href="{root}assets/icon-192.png" sizes="192x192">
<link rel="apple-touch-icon" href="{root}assets/apple-touch-icon.png"><link rel="manifest" href="{root}manifest.webmanifest">
<meta name="theme-color" content="#0b6e4f" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0f1726" media="(prefers-color-scheme: dark)">
<link rel="stylesheet" href="{root}assets/style.css">{extra_css}
</head>
<body>
<a class="skip" href="#main">{t["skip"]}</a>
<header class="top"><div class="wrap">
  <a class="logo" href="{langroot}index.html">CanI<span>Drone</span></a>
  <nav>{nav}<a class="lang" href="{other_href}" hreflang="{other}">{t["other"]}</a></nav>
</div></header>
<main class="wrap" id="main">
{body}
</main>
<footer><div class="wrap"><p>{e(t["foot"])}</p>
<p><a href="{langroot}about.html">{t["about"]}</a> · <a href="{langroot}contact.html">{t["contact"]}</a> · <a href="{langroot}legal.html">{t["legal"]}</a> · <a href="{langroot}privacy.html">{t["privacy"]}</a> · <a href="{langroot}terms.html">{t["terms"]}</a></p></div></footer>
{chr(10).join(x.format(r=root) for x in tags)}
</body>
</html>
"""


def ins_rows(c, lang):
    bands = [(200, "< 250 g"), (500, "250 – 899 g"), (1000, "900 g – 3.9 kg" if lang == "en" else "900 g – 3,9 kg"), (5000, "4 – 25 kg")]
    R = {"req": ("Required", "Obligatoire"), "rec": ("Recommended", "Recommandée"), "a2": ("Required in A2 only", "Obligatoire en A2 seulement"),
         "film": ("Required if filming", "Obligatoire si vous filmez"), "chk": ("Check", "À vérifier")}
    i = 0 if lang == "en" else 1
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
    i = 0 if lang == "en" else 1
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
        who = ('<p class="step-who">Seulement si vous habitez dans ce pays (ou si vous vivez hors d\'Europe et y volez en premier). Sinon, faites-le dans votre propre pays.</p>' if lang == "fr"
               else '<p class="step-who">Only if you live in this country (or live outside Europe and fly here first). Otherwise, do it in your own country.</p>')
    note = f'<p class="step-note">{e(L(sp["note"], lang))}</p>' if sp.get("note") else ""
    if sp.get("src") == "guide":
        note += ('<p class="step-src">Prix relevé sur un guide spécialisé : à confirmer sur le site officiel.</p>' if lang == "fr"
                 else '<p class="step-src">Price taken from a specialised guide: confirm it on the official site.</p>')
    go = "Aller sur le site officiel" if lang == "fr" else "Go to the official site"
    return (f'<div class="step-card"><h3>{e(STEP_LABEL[k][i])}</h3>{who}<div class="tags">{"".join(tags)}</div>{note}'
            f'<a class="btn sm go" href="{e(sp["url"])}" target="_blank" rel="noopener">{go} – {e(sp["name"])} ↗</a></div>')


def steps_block(c, lang):
    st = c.get("steps")
    if not st:
        return ""
    fr = lang == "fr"
    eu = c["regime"] == "eu"
    cards = "".join(step_card(k, v, lang, eu) for k, v in st.items() if k in STEP_LABEL)
    if not cards:
        return ""
    head = "Les démarches, étape par étape" if fr else "What to do, step by step"
    sub = ("Prix, durée et lien direct vers le site officiel pour chaque démarche." if fr
           else "Price, time and a direct link to the official site for each step.")
    return f'<h2>{head}</h2><p class="muted">{sub}</p><div class="steps">{cards}</div>'


DJI = {"name": "DJI FlySafe GEO zone map", "url": "https://www.dji.com/flysafe/geo-map"}


def dji_block(lang):
    fr = lang == "fr"
    return (f'<h2>{"Carte des zones (non officielle)" if fr else "Zone map (unofficial)"}</h2>'
            f'<p>{"Nous n’avons pas encore la carte officielle de ce pays. En attendant, la carte DJI FlySafe montre les zones connues (aéroports, sites sensibles). Elle est indicative et ne remplace pas les données officielles." if fr else "We don’t have this country’s official map yet. Meanwhile, the DJI FlySafe map shows known zones (airports, sensitive sites). It is indicative only and does not replace official data."}</p>'
            f'<p><a class="btn sm go" href="{DJI["url"]}" target="_blank" rel="noopener">{"Ouvrir la carte DJI FlySafe (non officielle)" if fr else "Open the DJI FlySafe map (unofficial)"} ↗</a></p>')


def country_page(ci, lang):
    fr = lang == "fr"
    name = L(ci["name"], lang)
    title = (f"Drone en {name} : règles pour touristes ({YEAR}) | CanIDrone" if fr else f"Drone rules in {name} for travellers ({YEAR}) | CanIDrone")
    desc = (f"Peut-on voler en drone en/au {name} ? Enregistrement, certificat, assurance et zones interdites pour les visiteurs." if fr
            else f"Can you fly your drone in {name}? Registration, pilot certificate, insurance and no-fly zones for visitors.")
    gloss = (f'<h2>{"Les mots expliqués" if fr else "Words explained"}</h2><dl class="gloss">' +
             "".join(f"<dt>{e(L(g['term'], lang))}</dt><dd>{e(L(g['def'], lang))}</dd>" for g in GLOSS) + "</dl>")
    crumbs = f'<p class="crumbs"><a href="../index.html">{TX[lang]["map"]}</a> › {e(name)}</p>'
    checker = f'<div class="card" id="check" data-checker data-country="{ci["iso2"]}"></div>'
    eu_block = (f'<h2>{"Les règles européennes de base" if fr else "The basic European rules"}</h2><p>{e(L(EU["summary"], lang))}</p><ul>' +
                "".join(f"<li>{e(L(r, lang))}</li>" for r in EU["rules"]) + "</ul>")
    if ci["tier"] == "verified":
        c = by_iso[ci["iso2"]]
        v = c["verdict"]
        extras = "".join(f"<li>{e(L(x['text'], lang))}</li>" for x in c.get("extras", []))
        srcs = c["sources"] + (EU["sources"] if c["regime"] == "eu" else [])
        body = f"""{crumbs}
<section class="hero"><h1>{"Voler en drone" if fr else "Flying a drone in"} {e(name) if not fr else "– " + e(name)}</h1>
<p><span class="verdict"><i style="background:{VERDICT_COLOR[v]}"></i>{e(L(VERDICT_TXT[v], lang))}</span></p>
<p style="margin-top:10px">{e(L(c["summary"], lang))}</p></section>
{checker}
{steps_block(c, lang)}
<h2>{"L'essentiel" if fr else "At a glance"}</h2>
<table><tr><th>{"Qui fait les règles" if fr else "Who makes the rules"}</th><td>{e(c["authority"])}</td></tr>
<tr><th>{"Où s'inscrire" if fr else "Where to sign up"}</th><td>{link(c["register_portal"])}</td></tr>
<tr><th>{"Carte des zones interdites" if fr else "Map of forbidden zones"}</th><td>{link(c["map"])}</td></tr>
<tr><th>{"Assurance" if fr else "Insurance"}</th><td>{e(L(c["insurance"]["text"], lang))}</td></tr></table>
<h2>{"Faut-il une assurance ? (selon le poids du drone)" if fr else "Do I need insurance? (by drone weight)"}</h2>
<table><tr><th>{"Poids du drone" if fr else "Drone weight"}</th><th>{"Assurance RC" if fr else "Liability insurance"}</th></tr>{ins_rows(c, lang)}</table>
<h2>{"Ce qui est spécial dans ce pays" if fr else "What's special in this country"}</h2><ul>{extras}</ul>
{eu_block if c["regime"] == "eu" else ""}
{gloss}
<h2>{"Sources officielles" if fr else "Official sources"}</h2><ul class="sources">{"".join(f"<li>{link(s)}</li>" for s in srcs)}</ul>
<p class="note">{"Vérifié le" if fr else "Checked on"} {CHECKED}.</p>
<p><a class="btn ghost sm" href="{e(mailto(("[CanIDrone] Erreur – " if fr else "[CanIDrone] Error – ") + name, (("Page : " if fr else "Page: ") + SITE["base_url"] + ("fr/" if fr else "") + "countries/" + ci["slug"] + ".html\n" + ("Ce qui est faux :\nSource officielle (si tu l'as) :\n" if fr else "What is wrong:\nOfficial source (if you have it):\n"))))}">⚑ {"Signaler une info fausse ou périmée" if fr else "Report wrong or outdated info"}</a></p>"""
    elif ci["tier"] == "eu":
        body = f"""{crumbs}
<section class="hero"><h1>{"Voler en drone" if fr else "Flying a drone in"} {"– " if fr else ""}{e(name)}</h1>
<p><span class="verdict"><i style="background:var(--m-eu)"></i>{"Règles UE – détails nationaux pas encore vérifiés" if fr else "EU rules apply – national details not verified yet"}</span></p></section>
{checker}
<h2>{"Où faire les démarches" if fr else "Where to do the paperwork"}</h2>
<p>{"L'inscription comme exploitant et l'examen A1/A3 se font dans votre pays de résidence. Si vous habitez ici, retrouvez le site officiel de ce pays dans la liste de l'EASA (l'agence européenne de la sécurité aérienne)." if fr else "The operator sign-up and the A1/A3 test are done in the country where you live. If you live here, find this country's official site in the EASA list (the European aviation safety agency)."}</p>
<p><a class="btn sm go" href="{EUA["url"]}" target="_blank" rel="noopener">{"Aller sur le site officiel" if fr else "Go to the official site"} – {e(EUA["name"])} ↗</a></p>
{eu_block}
<p class="note">{"Les règles nationales (assurance, zones, âge minimum) n'ont pas encore été vérifiées pour ce pays. Consultez l'autorité nationale de l'aviation civile avant de voler." if fr else "National rules (insurance, zones, minimum age) have not been verified for this country yet. Check with the national civil aviation authority before flying."}</p>
{gloss}
<h2>{"Sources" if fr else "Sources"}</h2><ul class="sources">{"".join(f"<li>{link(s)}</li>" for s in EU["sources"])}</ul>"""
    else:
        body = f"""{crumbs}
<section class="hero"><h1>{"Voler en drone" if fr else "Flying a drone in"} {"– " if fr else ""}{e(name)}</h1>
<p><span class="verdict"><i style="background:var(--m-none)"></i>{"Règles pas encore vérifiées" if fr else "Rules not verified yet"}</span></p></section>
{checker}
<p>{"Nous n'avons pas encore vérifié les règles de ce pays sur les sources officielles. Avant de partir, contactez l'aviation civile du pays et son ambassade : certains pays interdisent même l'importation de drones." if fr else "We have not verified this country's rules against official sources yet. Before you travel, contact the country's civil aviation authority and its embassy: some countries ban importing drones altogether."}</p>
{dji_block(lang)}
{gloss}"""
    return page(lang, f"countries/{ci['slug']}.html", title, desc, body)


def index_page(lang):
    fr = lang == "fr"
    ver = [c for c in INDEX if c["tier"] == "verified"]
    links = "".join(f'<a class="country-link" href="countries/{c["slug"]}.html"><i style="background:{VERDICT_COLOR[c["verdict"]]}"></i>{e(L(c["name"], lang))}</a>'
                    for c in sorted(ver, key=lambda c: L(c["name"], lang)))
    body = f"""
<section class="hero">
  <h1>{"Puis-je voler avec mon drone là-bas ?" if fr else "Can I fly my drone there?"}</h1>
  <p class="tagline">{"Vérifie avant de partir : les règles drone de chaque pays, expliquées simplement." if fr else "Check before you go: every country's drone rules, explained simply."}</p>
  <p>{"Survolez la carte pour l'essentiel, cliquez pour les règles complètes, puis obtenez la checklist exacte pour votre drone." if fr else "Hover the map for the essentials, click for the full rules, then get the exact checklist for your drone."}</p>
</section>
<div class="map-wrap" id="worldmap"></div>
<h2 id="check-title">{"Votre checklist" if fr else "Your checklist"}</h2>
<div class="card" id="check" data-checker data-default="ES"></div>
<h2 id="countries">{"Pays vérifiés en détail" if fr else "Countries verified in detail"}</h2>
<div class="grid">{links}</div>
<p class="note">{"Tous les autres pays sont cliquables sur la carte. Les fiches sont complétées et revérifiées chaque semaine." if fr else "Every other country is clickable on the map. Country pages are added and re-checked every week."}</p>"""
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
                body, scripts=("vendor/leaflet.js", "spots.js"), active="spots")


def account_page(lang):
    return page(lang, "account.html", ("Mon compte | CanIDrone" if lang == "fr" else "My account | CanIDrone"),
                "CanIDrone account", '<div id="account-app"></div>', scripts=("account.js",), active="account")


def text_page(lang, rel, title, paras):
    return page(lang, rel, title + " | CanIDrone", title, f'<section class="hero"><h1>{e(title)}</h1></section><div class="card">' +
                "".join(f"<p>{p}</p>" for p in paras) + "</div>")


ABOUT = {
    "en": ["CanIDrone helps travelling drone pilots understand the rules of each country before they pack their drone.",
           "Every rule links to its official source: the EU Aviation Safety Agency (EASA) and national aviation authorities. Pages show the date they were last checked, and an automated assistant re-checks them regularly.",
           "CanIDrone is an independent guide. It is not a government website and does not give legal advice. Rules change and local restrictions apply: always confirm with the authority of the country you visit.",
           "Some links may be affiliate links: if you buy through them, CanIDrone may earn a small commission at no extra cost to you."],
    "fr": ["CanIDrone aide les pilotes de drone qui voyagent à comprendre les règles de chaque pays avant de partir.",
           "Chaque règle renvoie à sa source officielle : l'Agence européenne de la sécurité aérienne (AESA) et les autorités nationales. Les pages indiquent leur date de vérification, et un assistant automatique les revérifie régulièrement.",
           "CanIDrone est un guide indépendant. Ce n'est pas un site gouvernemental et il ne donne pas de conseil juridique. Les règles changent et des restrictions locales s'appliquent : confirmez toujours auprès de l'autorité du pays visité.",
           "Certains liens peuvent être affiliés : si vous achetez via ces liens, CanIDrone peut toucher une petite commission, sans surcoût pour vous."]}
PRIVACY = {
    "en": ["<strong>What we collect.</strong> If you create an account: your email, name, the drones, certificates, trips and saved spots you enter, and the spots, photos and comments you publish.",
           "<strong>Why.</strong> Only to provide the service: personalised checklists, reminders, and the community spot map. No sale of data, no advertising profile.",
           "<strong>Where.</strong> Data is stored with our database provider (Supabase). Photos you publish and your display name are public on the spot map.",
           "<strong>Your rights (GDPR).</strong> You can see and edit your data in your account, download all of it as one file (\"Download my data\"), and delete your account and all your data at any time with the button at the bottom of the account page. For any request: canidrone@gmail.com.",
           "<strong>Cookies.</strong> Only what is needed to keep you signed in and remember your choices. If ads or cookie-based statistics are added, a banner will ask for your consent first. The maps load tiles from OpenStreetMap, Esri and OpenTopoMap, official drone zones from the authorities' map services, and weather from Open-Meteo."],
    "fr": ["<strong>Ce que nous collectons.</strong> Si vous créez un compte : votre e-mail, votre nom, les drones, certificats, voyages et spots enregistrés que vous saisissez, et les spots, photos et commentaires que vous publiez.",
           "<strong>Pourquoi.</strong> Uniquement pour fournir le service : checklists personnalisées, rappels et carte communautaire des spots. Aucune revente de données, aucun profil publicitaire.",
           "<strong>Où.</strong> Les données sont stockées chez notre hébergeur de base de données (Supabase). Les photos publiées et votre nom affiché sont publics sur la carte des spots.",
           "<strong>Vos droits (RGPD).</strong> Vous pouvez consulter et modifier vos données dans votre compte, toutes les télécharger dans un fichier (« Télécharger mes données »), et supprimer votre compte et toutes vos données à tout moment avec le bouton en bas de la page compte. Pour toute demande : canidrone@gmail.com.",
           "<strong>Cookies.</strong> Seulement ce qui est nécessaire pour rester connecté et retenir vos choix. Si de la publicité ou des statistiques avec cookies sont ajoutées, une bannière vous demandera d'abord votre accord. Les cartes chargent les fonds d'OpenStreetMap, Esri et OpenTopoMap, les zones drone officielles des services de cartes des autorités, et la météo d'Open-Meteo."]}
TERMS = {
    "en": ["CanIDrone provides information, not legal advice. You remain responsible for every flight and for checking the official rules and zone maps.",
           "A spot shared on CanIDrone is not a flight permission. Do not publish spots in prohibited areas, photos showing identifiable people without consent, or illegal flights.",
           "Content that breaks these rules is hidden automatically after several reports and may be removed. Accounts that repeatedly break them may be closed.",
           "By publishing photos you confirm you own them and allow CanIDrone to display them on the site."],
    "fr": ["CanIDrone fournit des informations, pas des conseils juridiques. Vous restez responsable de chaque vol et de la vérification des règles et cartes officielles.",
           "Un spot partagé sur CanIDrone n'est pas une autorisation de vol. Ne publiez pas de spots en zone interdite, de photos montrant des personnes identifiables sans leur accord, ni de vols illégaux.",
           "Les contenus qui enfreignent ces règles sont masqués automatiquement après plusieurs signalements et peuvent être supprimés. Les comptes récidivistes peuvent être fermés.",
           "En publiant des photos, vous confirmez en être l'auteur et autorisez CanIDrone à les afficher sur le site."]}


CONTACT_EMAIL = "canidrone@gmail.com"
LEGAL = {
    "fr": ["<strong>Éditeur du site.</strong> Arnould Mesnard, entrepreneur individuel (EI), 28 allée des Épines, 78160 Marly-le-Roi, France. "
           f'Contact : <a href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a>.',
           "<strong>Directeur de la publication.</strong> Arnould Mesnard.",
           "<strong>Hébergement du site.</strong> GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.",
           "<strong>Données des comptes.</strong> Supabase, Inc. (base de données et authentification), supabase.com.",
           "<strong>Informations.</strong> CanIDrone est un guide indépendant, sans lien avec les autorités de l'aviation civile. Les informations sont données à titre indicatif et ne constituent pas un conseil juridique.",
           "<strong>Cartes et données.</strong> Fonds de carte © contributeurs OpenStreetMap (ODbL), imagerie © Esri, relief © OpenTopoMap (CC-BY-SA), frontières Natural Earth, villes GeoNames (CC BY 4.0), météo Open-Meteo (CC BY 4.0), zones drone © DGAC/IGN, © OFAC/swisstopo, © dipul/DFS."],
    "en": ["<strong>Publisher.</strong> Arnould Mesnard, sole trader (EI), 28 allée des Épines, 78160 Marly-le-Roi, France. "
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
    return page(lang, "contact.html", ("Contact | CanIDrone"), "Contact CanIDrone", body)


def not_found_page():
    from urllib.parse import urlparse
    base = urlparse(SITE["base_url"]).path  # absolute path: works whatever folder the 404 is shown for
    body = f"""<section class="hero"><h1>Oups, cette page n'existe pas</h1>
<p>This page doesn't exist. Le lien est peut-être cassé ou la page a changé de nom.</p></section>
<div class="card"><p><a class="btn" href="{base}fr/index.html">Carte des règles (FR)</a> <a class="btn ghost" href="{base}index.html">Rules map (EN)</a> <a class="btn ghost" href="{base}fr/spots.html">Spots</a></p></div>"""
    html = page("fr", "404.html", "Page introuvable | CanIDrone", "Page introuvable", body)
    return html.replace('data-root="../"', f'data-root="{base}"').replace('data-langroot=""', f'data-langroot="{base}fr/"').replace('href="../assets', f'href="{base}assets').replace('src="../assets', f'src="{base}assets').replace('href="../manifest', f'href="{base}manifest').replace('href="index.html"', f'href="{base}fr/index.html"').replace('href="spots.html"', f'href="{base}fr/spots.html"').replace('href="account.html"', f'href="{base}fr/account.html"').replace('href="about.html"', f'href="{base}fr/about.html"').replace('href="contact.html"', f'href="{base}fr/contact.html"').replace('href="legal.html"', f'href="{base}fr/legal.html"').replace('href="privacy.html"', f'href="{base}fr/privacy.html"').replace('href="terms.html"', f'href="{base}fr/terms.html"').replace('href="../404.html"', f'href="{base}404.html"')


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / "assets" / "vendor").mkdir(parents=True)
    for f in ("style.css", "i18n.js", "config.js", "store.js", "checker.js", "worldmap.js", "spots.js", "account.js", "app.js"):
        shutil.copy(ROOT / "src" / f, OUT / "assets" / f)
    for f in (ROOT / "vendor").iterdir():
        shutil.copy(f, OUT / "assets" / "vendor" / f.name)
    shutil.copy(ROOT / "data" / "world.json", OUT / "assets" / "world.json")
    shutil.copy(ROOT / "data" / "countries-50m.json", OUT / "assets" / "countries-50m.json")
    shutil.copy(ROOT / "data" / "cities.txt", OUT / "assets" / "cities.txt")
    (OUT / "assets" / "data.js").write_text("window.FLYLEGAL = " + json.dumps(
        {"countries": VERIFIED, "index": INDEX, "drones": DRONES, "eu": sorted(EU_MEMBERS), "euAuthorities": EUA}, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    urls = []
    for lang in LANGS:
        base = OUT / ("fr" if lang == "fr" else "")
        (base / "countries").mkdir(parents=True, exist_ok=True)
        pre = "fr/" if lang == "fr" else ""
        for rel, content in (("index.html", index_page(lang)), ("spots.html", spots_page(lang)), ("account.html", account_page(lang)),
                             ("about.html", text_page(lang, "about.html", "À propos de CanIDrone" if lang == "fr" else "About CanIDrone", ABOUT[lang])),
                             ("privacy.html", text_page(lang, "privacy.html", "Confidentialité" if lang == "fr" else "Privacy", PRIVACY[lang])),
                             ("terms.html", text_page(lang, "terms.html", "Conditions d'utilisation" if lang == "fr" else "Terms of use", TERMS[lang])),
                             ("legal.html", text_page(lang, "legal.html", "Mentions légales" if lang == "fr" else "Legal notice", LEGAL[lang])),
                             ("contact.html", contact_page(lang))):
            (base / rel).write_text(content, encoding="utf-8")
            if rel not in ("account.html",):
                urls.append(pre + rel.replace("index.html", ""))
        for ci in INDEX:
            (base / "countries" / f"{ci['slug']}.html").write_text(country_page(ci, lang), encoding="utf-8")
            urls.append(f"{pre}countries/{ci['slug']}.html")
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
    print(f"Built {len(INDEX)} countries × {len(LANGS)} languages ({sum(c['tier'] == 'verified' for c in INDEX)} verified) into {OUT}")


if __name__ == "__main__":
    main()
