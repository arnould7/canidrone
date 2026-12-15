"""Shared sentences for the last waves (Dec 2026). Each sentence is written once in English and French,
so the other languages only need one translation per sentence (numbers and country names are filled in by the translator)."""
from wave2_holidays import C, T, CHECK, DJI, INS_CHECK

INS_ALL = lambda: {"rule": "all", "text": T("Liability insurance is mandatory, also for leisure flights. Carry the certificate.",
                                            "L'assurance responsabilité civile est obligatoire, même pour le loisir. Gardez l'attestation sur vous.")}

# ---- summaries
def S_ban(): return T("Tourists cannot legally fly a drone here: importing or using one needs a special permit that visitors do not get in practice. Leave your drone at home.",
                      "Les touristes ne peuvent pas voler légalement ici : importer ou utiliser un drone demande une autorisation spéciale que les visiteurs n'obtiennent pas en pratique. Laissez votre drone chez vous.")
def S_private(): return T("Private individuals may not import, own or fly drones. Do not bring yours.",
                          "Les particuliers n'ont pas le droit d'importer, de posséder ou de faire voler un drone. N'emportez pas le vôtre.")
def S_suspended(): return T("All private drone flights and permits are suspended until further notice.",
                            "Tous les vols de drone privés et les autorisations sont suspendus jusqu'à nouvel ordre.")
def S_conflict(): return T("Because of the security situation, drones are treated as a threat and flying one can lead to arrest. Do not bring one.",
                           "En raison de la situation sécuritaire, les drones sont considérés comme une menace et en faire voler un peut mener à une arrestation. N'en emportez pas.")
def S_permit(): return T("Every flight needs a prior permit from the civil aviation authority, tourists included. Apply well ahead.",
                         "Chaque vol demande une autorisation préalable de l'aviation civile, touristes compris. Faites la demande bien à l'avance.")
def S_import(): return T("You need an import permit before arriving and an authorisation for each flight from the civil aviation authority.",
                         "Il faut un permis d'importation avant d'arriver et une autorisation de l'aviation civile pour chaque vol.")
def S_reg(n): return T(f"Drones of {n} g or more must be registered with the civil aviation authority, tourists included.",
                       f"Les drones de {n} g ou plus doivent être enregistrés auprès de l'aviation civile, touristes compris.")
def S_reg_all(): return T("Every drone must be registered with the civil aviation authority before flying, whatever its weight.",
                          "Tout drone doit être enregistré auprès de l'aviation civile avant de voler, quel que soit son poids.")
def S_reg_permit(): return T("Drones must be registered and each flight needs an authorisation from the civil aviation authority.",
                             "Les drones doivent être enregistrés et chaque vol demande une autorisation de l'aviation civile.")
def S_easy(): return T("No registration or permit is needed for small drones flown for fun, as long as you follow the basic safety rules.",
                       "Pas d'enregistrement ni d'autorisation pour les petits drones en loisir, tant que vous respectez les règles de sécurité de base.")
def S_easa(): return T("European (EASA) drone rules apply: an EU operator registration and A1/A3 certificate are recognised.",
                       "Les règles drone européennes (EASA) s'appliquent : l'enregistrement d'exploitant et le certificat A1/A3 de l'UE sont reconnus.")
def S_unclear(): return T("No clear published rules for recreational drones. Ask the civil aviation authority in writing before you travel.",
                          "Pas de règles publiées claires pour les drones de loisir. Écrivez à l'aviation civile avant de partir.")
def S_empty(): return T("No one lives here permanently and no drone rules are published: any flight needs the permission of the administering authority.",
                        "Personne n'y vit en permanence et aucune règle drone n'est publiée : tout vol demande l'accord de l'administration du territoire.")
def S_police(): return T("There is no drone law yet: every drone must be registered with the police, and flying needs police permission, tourists included.",
                         "Il n'y a pas encore de loi sur les drones : chaque drone doit être déclaré à la police, et voler demande son autorisation, touristes compris.")
def J(*parts):
    """Join several sentences into one summary or body."""
    return {"en": " ".join(p["en"] for p in parts), "fr": " ".join(p["fr"] for p in parts)}

# ---- extra sentences used inside summaries/bodies
def X_customs(): return T("Without a permit, customs may hold the drone at the airport.", "Sans autorisation, la douane peut retenir le drone à l'aéroport.")
def X_tourist_hard(): return T("Guides report that it is hard for tourists to get.", "Les guides indiquent que c'est difficile à obtenir pour un touriste.")
def X_lead(n): return T(f"Apply at least {n} days ahead.", f"Faites la demande au moins {n} jours avant.")
def X_ask(): return T("Ask the civil aviation authority before you travel.", "Renseignez-vous auprès de l'aviation civile avant de partir.")

# ---- checklist items
def I_noimport(): return {"state": "stop", "title": T("Do not bring your drone", "N'emportez pas votre drone"),
                          "body": T("Without a special permit, customs can confiscate the drone, and it may not be returned.",
                                    "Sans autorisation spéciale, la douane peut confisquer le drone, et il peut ne pas être rendu.")}
def I_local(): return {"state": "stop", "title": T("Not open to foreign tourists", "Pas ouvert aux touristes étrangers"),
                       "body": T("Only locally registered organisations can get permits. Hire a local operator if you need aerial footage.",
                                 "Seuls des organismes enregistrés sur place peuvent obtenir une autorisation. Faites appel à un opérateur local si vous avez besoin d'images aériennes.")}
def I_permit(step=None, state="todo"):
    x = {"state": state, "title": T("Ask the civil aviation authority for a flight permit", "Demander une autorisation de vol à l'aviation civile"),
         "body": T("Write well before your trip with your passport, the drone's details, flight places and dates, and proof of insurance. Carry the permit when you fly.",
                   "Écrivez bien avant le voyage avec votre passeport, les caractéristiques du drone, les lieux et dates des vols et une attestation d'assurance. Gardez l'autorisation sur vous en vol.")}
    if step: x["step"] = step
    return x
def I_import(step=None):
    x = {"state": "todo", "title": T("Get an import permit before you travel", "Obtenir un permis d'importation avant de partir"),
         "body": T("Without it, customs can hold your drone at the airport until you leave.", "Sans lui, la douane peut retenir votre drone à l'aéroport jusqu'à votre départ.")}
    if step: x["step"] = step
    return x
def I_reg(n=0, step=None):
    x = {"state": "todo", "title": T("Register your drone with the civil aviation authority", "Enregistrer votre drone auprès de l'aviation civile"),
         "body": T(f"Required from {n} g, tourists included. Keep the certificate with you when flying.", f"Obligatoire dès {n} g, touristes compris. Gardez le certificat sur vous en vol.") if n else
                 T("Required for every drone, tourists included. Keep the certificate with you when flying.", "Obligatoire pour tout drone, touristes compris. Gardez le certificat sur vous en vol.")}
    if n: x["min_weight"] = n
    if step: x["step"] = step
    return x
def I_under(n):
    return {"max_weight": n - 1, "state": "ok", "title": T(f"Under {n} g: no registration", f"Moins de {n} g : pas d'enregistrement"),
            "body": T("The safety rules still apply: in sight, away from airports and people.", "Les règles de sécurité s'appliquent quand même : à vue, loin des aéroports et des personnes.")}
def I_ok(): return {"state": "ok", "title": T("No registration for flying for fun", "Pas d'enregistrement pour le loisir"),
                    "body": T("Follow the basic rules: in sight, in daylight, away from airports, crowds and sensitive sites.",
                              "Respectez les règles de base : à vue, de jour, loin des aéroports, de la foule et des sites sensibles.")}
def I_ask(state="warn"): return {"state": state, "title": T("Ask the civil aviation authority before you travel", "Demander à l'aviation civile avant de partir"),
                                 "body": T("Rules for visitors are unclear. Write to the authority and keep its written answer with you.",
                                           "Les règles pour les visiteurs ne sont pas claires. Écrivez à l'autorité et gardez sa réponse écrite sur vous.")}
def I_empty(): return {"state": "warn", "title": T("Ask the administering authority first", "Demander d'abord à l'administration du territoire"),
                       "body": T("Most visits are on organised expeditions or permits: ask the operator and the authority before taking a drone.",
                                 "La plupart des visites se font en expédition organisée ou avec un permis : demandez à l'organisateur et à l'autorité avant d'emporter un drone.")}
def I_custom(state, en_t, fr_t, en_b, fr_b, **kw):
    x = {"state": state, "title": T(en_t, fr_t), "body": T(en_b, fr_b)}
    x.update(kw)
    return x

# ---- extras
def E_sec(): return T("Never fly near military sites, borders, government buildings or airports: drones are seen as a security risk.",
                      "Ne volez jamais près des sites militaires, des frontières, des bâtiments officiels ou des aéroports : les drones y sont vus comme un risque de sécurité.")
def E_parks(): return T("National parks and nature reserves often forbid drones: ask before flying.",
                        "Les parcs nationaux et réserves naturelles interdisent souvent les drones : demandez avant de voler.")
def E_alt(n): return T(f"Stay below {n} m, in sight and in daylight.", f"Restez sous {n} m, à vue et de jour.")
def E_people(n): return T(f"Keep at least {n} m from people, vehicles and buildings that are not part of the flight.",
                          f"Restez à au moins {n} m des personnes, véhicules et bâtiments extérieurs au vol.")
def E_airport(n): return T(f"Stay at least {n} km from airports.", f"Restez à au moins {n} km des aéroports.")
def E_capital(city_en, city_fr): return T(f"Flying is banned over {city_en} and its surroundings.", f"Le vol est interdit au-dessus de {city_fr} et de ses environs.")
def E_film(): return T("Aerial photography may need a separate filming permit.", "Les prises de vue aériennes peuvent demander un permis de tournage à part.")
def E_travel(): return T("Many governments advise against travel to this country: check your foreign ministry's advice first.",
                         "Beaucoup de gouvernements déconseillent de se rendre dans ce pays : consultez d'abord les conseils de votre ministère des Affaires étrangères.")


def src(title, url): return {"title": title, "url": url}
def portal(name, url): return {"name": name, "url": url}

import json as _json, pathlib as _pl
_FCDO = _json.loads((_pl.Path(__file__).parent / "fcdo_map.json").read_text(encoding="utf-8"))
def gov(iso, name):
    """GOV.UK travel advice (local laws), used when the country publishes no drone page of its own."""
    return src(f"GOV.UK – {name} travel advice: local laws and customs", f"https://www.gov.uk/foreign-travel-advice/{_FCDO[iso]}/local-laws-and-customs")
def I_easa(): return {"state": "todo", "title": T("Register as a drone operator (European rules)", "Vous enregistrer comme exploitant de drone (règles européennes)"),
                      "body": T("An EU operator number and A1/A3 certificate are accepted. Without them, register with the national authority. Required from 250 g, or with a camera.",
                                "Un numéro d'exploitant et un certificat A1/A3 de l'UE sont acceptés. Sinon, enregistrez-vous auprès de l'autorité nationale. Obligatoire dès 250 g, ou avec une caméra.")}
def I_area(): return {"state": "warn", "title": T("Flight approval in restricted areas", "Autorisation de vol en zone réglementée"),
                      "body": T("Near airports, in cities, above 120 m and in no-fly zones you need an approval before flying.",
                                "Près des aéroports, en ville, au-dessus de 120 m et dans les zones interdites, il faut une autorisation avant de voler.")}
