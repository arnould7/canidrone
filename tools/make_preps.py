"""Country names with the right little word in front, for pt/it/de (no Egito -> "no Egito", Stati Uniti -> "negli Stati Uniti").
Output: data/preps_i18n.json = {lang: {iso: {"em": "no Egito", "de": "do Egito"}}} (keys are the word used in translations)."""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
N = json.loads((ROOT / "data/names_i18n.json").read_text(encoding="utf-8"))

# ---------- Portuguese ----------
PT_NONE = {"Portugal", "Cuba", "Israel", "Angola", "Moçambique", "Cabo Verde", "Andorra", "Mônaco", "Malta", "Singapura", "Macau", "Hong Kong",
           "Taiwan", "Timor-Leste", "São Tomé e Príncipe", "Madagáscar", "Madagascar", "Chipre", "Omã", "Mónaco", "Singapura", "Moçambique", "Gibraltar", "Jersey", "Guernsey", "Aruba", "Curaçao",
           "Porto Rico", "Santa Lúcia", "Granada", "Dominica", "Barbados", "Mianmar (Birmânia)", "Djibuti", "Samoa", "Tonga", "Nauru", "Tuvalu",
           "Kiribati", "Vanuatu", "Palau", "Fiji", "Bahrein", "Mayotte", "Guam", "Niue", "Montserrat", "Anguila", "Santa Helena", "São Marinho",
           "São Cristóvão e Névis", "São Vicente e Granadinas", "São Bartolomeu", "São Martinho", "São Pedro e Miquelão", "Ilha de Man", "Ilha Norfolk",
           "Cingapura", "Guiné-Bissau", "Belize", "El Salvador", "Liechtenstein", "Luxemburgo", "Kosovo", "Mônaco", "Montenegro"}
PT_FEM_EXTRA = {"Guiné", "Guiné Equatorial", "Costa do Marfim", "Croácia"}
PT_MASC_A = {"Canadá", "Panamá", "Botsuana", "Gana", "Quênia", "Quénia", "Burkina Faso"}


def pt(name):
    if name in PT_NONE:
        return {"em": f"em {name}", "de": f"de {name}"}
    first = name.split(" ")[0].split("-")[0]
    if name.startswith(("Estados Unidos", "Países Baixos", "Emirados")):
        art = "os"
    elif name.startswith(("Filipinas", "Maldivas", "Bahamas", "Comores", "Seicheles", "Ilhas", "Bermudas")):
        art = "as"
    elif name in PT_FEM_EXTRA or (first.endswith("a") and name not in PT_MASC_A):
        art = "a"
    else:
        art = "o"
    em = {"o": "no", "a": "na", "os": "nos", "as": "nas"}[art]
    de = {"o": "do", "a": "da", "os": "dos", "as": "das"}[art]
    return {"em": f"{em} {name}", "de": f"{de} {name}"}


# ---------- Italian ----------
IT_A = {"Malta", "Cuba", "Singapore", "Cipro", "Madagascar", "Monaco", "Hong Kong", "Taiwan", "Macao", "Gibilterra", "Jersey", "Guernsey", "Aruba",
        "Curaçao", "Portorico", "Santa Lucia", "Grenada", "Dominica", "Barbados", "Nauru", "Tuvalu", "Kiribati", "Samoa", "Tonga", "Mauritius",
        "Saint-Barthélemy", "Saint Martin", "San Marino", "Mayotte", "Guam", "Niue", "Montserrat", "Anguilla", "Sant'Elena", "Israele", "Gibuti", "Bahrein"}


def it(name):
    if name in IT_A:
        return {"in": f"a {name}", "di": f"di {name}"}
    if name.startswith(("Stati Uniti", "Emirati")):
        return {"in": f"negli {name}", "di": f"degli {name}"}
    if name.startswith(("Paesi Bassi",)):
        return {"in": f"nei {name}", "di": f"dei {name}"}
    if name.startswith(("Filippine", "Maldive", "Seychelles", "Comore", "Bahamas", "Isole", "Bermuda")):
        return {"in": f"nelle {name}", "di": f"delle {name}"}
    first = name.split(" ")[0]
    if first in ("Regno",):
        return {"in": f"nel {name}", "di": f"del {name}"}
    if first in ("Repubblica", "Città", "Costa", "Corea", "Guinea", "Nuova", "Papua", "Arabia", "Bosnia", "Macedonia", "Sierra"):
        return {"in": f"in {name}" if first in ("Corea", "Guinea", "Nuova", "Papua", "Arabia", "Bosnia", "Macedonia", "Sierra", "Costa") else f"nella {name}", "di": f"della {name}"}
    if name[0] in "AEIOUÈÉaeiou":
        di = f"dell'{name}"
    elif first.endswith("a") and first not in ("Canada",):
        di = f"della {name}"
    else:
        di = f"del {name}"
    return {"in": f"in {name}", "di": di}


# ---------- German ----------
DE_M = {"Iran", "Irak", "Jemen", "Libanon", "Sudan", "Südsudan", "Tschad", "Niger", "Kongo-Kinshasa", "Kongo-Brazzaville", "Oman", "Senegal", "Kosovo"}
DE_F = {"Schweiz", "Türkei", "Slowakei", "Mongolei", "Ukraine", "Dominikanische Republik", "Zentralafrikanische Republik", "Côte d’Ivoire",
        "Republik Moldau", "Elfenbeinküste", "Westsahara", "Vatikanstadt"}
DE_PL = {"Vereinigte Staaten", "Niederlande", "Philippinen", "Malediven", "Seychellen", "Vereinigte Arabische Emirate", "Bahamas", "Komoren",
         "Salomonen", "Marshallinseln", "Färöer", "Kaimaninseln", "Cookinseln", "Falklandinseln", "Britische Jungferninseln", "Amerikanische Jungferninseln",
         "Nördliche Marianen", "Turks- und Caicosinseln", "Pitcairninseln", "Bermuda"}


def dat_pl(name):  # dative plural adjective ending: Vereinigte Staaten -> Vereinigten Staaten
    w = name.split(" ")
    return " ".join([x + "n" if i < len(w) - 1 and x.endswith("e") else (x + "n" if i == len(w) - 1 and not x.endswith(("n", "s")) else x) for i, x in enumerate(w)])


def de(name):
    if name == "Vereinigtes Königreich":
        return {"in": "im Vereinigten Königreich", "von": "vom Vereinigten Königreich"}
    if name in DE_M:
        return {"in": f"im {name}", "von": f"vom {name}"}
    if name in DE_F:
        n = name.replace("Dominikanische", "Dominikanischen").replace("Zentralafrikanische", "Zentralafrikanischen")
        return {"in": f"in der {n}", "von": f"von der {n}"}
    if name in DE_PL:
        n = dat_pl(name)
        return {"in": f"in den {n}", "von": f"von den {n}"}
    return {"in": f"in {name}", "von": f"von {name}"}


out = {"pt": {}, "br": {}, "it": {}, "de": {}}
for iso, v in N.items():
    out["pt"][iso] = pt(v["pt"])
    out["br"][iso] = pt(v["br"])
    out["it"][iso] = it(v["it"])
    out["de"][iso] = de(v["de"])
(ROOT / "data/preps_i18n.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
for iso in ("EG", "IT", "US", "FR", "PT", "NL", "CH", "IR", "GB", "BR", "PH", "MT", "CA"):
    print(iso, out["pt"][iso]["em"], "|", out["it"][iso]["in"], out["it"][iso]["di"], "|", out["de"][iso]["in"])
