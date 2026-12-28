"""Builds data/travel.json: customs warnings, temporary restrictions, emergency numbers,
UK travel-advice links and city lists for the flying weather.
Customs and temporary-restriction texts are hand-checked against official pages (checked 2026-12-15).
Re-run: python3 tools/make_travel.py  (inputs: tools/fcdo_map.json from the GOV.UK index, tools/emergency_numbers.json from libphonenumber)."""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
FD = "https://www.diplomatie.gouv.fr/fr/information-par-pays/"
UK = "https://www.gov.uk/foreign-travel-advice/"


def fd(slug, page, name):
    return {"name": f"France Diplomatie – {name}", "url": f"{FD}{slug}/conseils-aux-voyageurs-{page}"}


def uk(slug, page, name):
    return {"name": f"GOV.UK – {name}", "url": f"{UK}{slug}/{page}" if page else f"{UK}{slug}"}


# lvl: ban = do not bring it / permit = authorisation needed before arriving / check = extra local limits
CUSTOMS = {
    "MA": {"lvl": "ban",
           "fr": "Importation interdite sans autorisation préalable : un drone trouvé dans les bagages est confisqué par la douane, avec amende possible.",
           "en": "Import banned without prior authorisation: a drone found in your luggage is confiscated by customs and you may be fined.",
           "src": [fd("maroc", "entree-sejour", "Maroc"), uk("morocco", "safety-and-security", "Morocco")]},
    "EG": {"lvl": "ban",
           "fr": "Importer ou utiliser un drone est interdit sans autorisation préalable du ministère de la Défense. Le matériel est confisqué et jamais rendu ; la loi prévoit jusqu'à 7 ans de prison.",
           "en": "Importing or using a drone is banned without prior permission from the Ministry of Defence. The equipment is confiscated and never returned; the law allows up to 7 years in prison.",
           "src": [fd("egypte", "informations-utiles", "Égypte"), uk("egypt", "safety-and-security", "Egypt")]},
    "DZ": {"lvl": "ban",
           "fr": "Entrer en Algérie avec un drone est illégal sans autorisation (comme les jumelles et télescopes). En cas de doute, contactez la douane algérienne avant de partir.",
           "en": "Bringing a drone into Algeria is illegal without authorisation (like binoculars and telescopes). If in doubt, contact Algerian customs before you travel.",
           "src": [uk("algeria", "safety-and-security", "Algeria")]},
    "CU": {"lvl": "ban",
           "fr": "Les drones sont interdits à l'entrée : ils sont confisqués à l'arrivée et rendus seulement au départ, parfois après une longue démarche.",
           "en": "Drones may not be brought in: they are confiscated on arrival and only returned when you leave, sometimes after a lengthy process.",
           "src": [uk("cuba", "entry-requirements", "Cuba")]},
    "NI": {"lvl": "ban",
           "fr": "Posséder ou utiliser un drone est interdit (loi 1230 de décembre 2024, qui oblige à remettre les drones aux autorités). Ne l'emportez pas.",
           "en": "Owning or using a drone is prohibited (Law 1230 of December 2024 requires drones to be handed in to the authorities). Don't bring one.",
           "src": [uk("nicaragua", "", "Nicaragua")]},
    "IN": {"lvl": "ban",
           "fr": "Les étrangers n'ont pas le droit de piloter un drone de loisir en Inde. Pour un besoin professionnel, il faut passer par une entreprise indienne autorisée.",
           "en": "Foreigners are not allowed to fly recreational drones in India. Professional work has to go through an authorised Indian company.",
           "src": [fd("inde", "informations-utiles", "Inde")]},
    "UZ": {"lvl": "ban",
           "fr": "Importer et utiliser un drone est en grande partie interdit : il faut une licence d'importation et une autorisation de vol avant d'arriver. Sinon : amende, prison possible et confiscation.",
           "en": "Importing and using drones is largely prohibited: you need an import licence and permission to fly before you arrive. Otherwise: fines, possible prison and confiscation.",
           "src": [uk("uzbekistan", "entry-requirements", "Uzbekistan")]},
    "IR": {"lvl": "ban",
           "fr": "Il faut l'autorisation des autorités iraniennes pour importer ou utiliser un drone. Sans elle, c'est illégal et vous risquez d'être arrêté.",
           "en": "You need permission from the Iranian authorities to import or use a drone. Without it, it is illegal and you could be arrested.",
           "src": [uk("iran", "safety-and-security", "Iran")]},
    "TN": {"lvl": "permit",
           "fr": "Utiliser un drone demande une autorisation préalable des autorités tunisiennes. Sans elle : confiscation et possible retenue par la police.",
           "en": "Using a drone needs prior authorisation from the Tunisian authorities. Without it: confiscation and you may be held by the police.",
           "src": [fd("tunisie", "informations-utiles", "Tunisie")]},
    "KE": {"lvl": "permit",
           "fr": "Usage strictement encadré et interdit dans les parcs nationaux. Sans les autorisations, le drone peut être retenu à l'aéroport : renseignez-vous auprès de l'ambassade du Kenya.",
           "en": "Strictly regulated and banned in national parks. Without the permits, the drone can be held at the airport: ask the Kenyan embassy before you go.",
           "src": [fd("kenya", "informations-utiles", "Kenya")]},
    "TR": {"lvl": "permit",
           "fr": "Drone de 500 g ou plus : la douane peut le saisir et exiger un formulaire de conformité technique (FR.03) de l'aviation civile turque. Plus léger : la dispense d'enregistrement a pris fin le 30 juillet 2026.",
           "en": "Drones of 500 g or more: customs can seize them and ask for a technical conformity form (FR.03) from the Turkish civil aviation authority. Lighter ones: the exemption from registration ended on 30 July 2026.",
           "src": [fd("turquie", "informations-utiles", "Turquie"),
                   {"name": "SHGM – SHT-İHA", "url": "https://web.shgm.gov.tr/documents/sivilhavacilik/files/mevzuat/SHT-IHA_Rev-05.pdf"}]},
    "KG": {"lvl": "check",
           "fr": "Interdit de photographier ou de faire voler un drone près de tout site militaire ou de sécurité (frontières, police). Vérifiez auprès de l'ambassade que votre modèle peut être importé.",
           "en": "It is illegal to take photos or fly drones near anything military or security-related (borders, police). Check with the embassy that your model may be imported.",
           "src": [uk("kyrgyzstan", "safety-and-security", "Kyrgyzstan")]},
    "LK": {"lvl": "permit",
           "fr": "Avant d'importer un drone, il faut l'accord du ministère de la Défense, de l'aviation civile (CAASL), du régulateur des télécoms (TRCSL) et du service des importations. Jamais près des bases militaires ni des bâtiments officiels.",
           "en": "Before importing a drone you need clearances from the Ministry of Defence, the Civil Aviation Authority (CAASL), the telecom regulator (TRCSL) and the import control department. Never near military bases or government buildings.",
           "src": [{"name": "CAASL – Drones", "url": "https://www.caa.lk/en/drones"}, uk("sri-lanka", "safety-and-security", "Sri Lanka")]},
}

TEMP = {
    "FR": {"fr": "Des zones interdites temporaires s'ajoutent à la carte (14 juillet, visites officielles, grands événements). Elles sont publiées par le SIA (NOTAM et SUP AIP), et les préfectures peuvent aussi interdire les drones par arrêté (feux, manifestations).",
           "en": "Temporary no-fly zones are added to the map (14 July, official visits, big events). They are published by the SIA (NOTAMs and AIP supplements), and prefectures can also ban drones by local order (fires, events).",
           "link": {"name": "SIA – information aéronautique (DGAC)", "url": "https://www.sia.aviation-civile.gouv.fr/"}},
    "DE": {"fr": "Les restrictions temporaires (événements, visites officielles) sont aussi affichées sur la carte officielle dipul.",
           "en": "Temporary restrictions (events, official visits) are also shown on the official dipul map.",
           "link": {"name": "dipul – Temporary operational restrictions", "url": "https://dipul.bund.de/homepage/en/temporary-operational-restrictions"}},
    "CH": {"fr": "Avant chaque vol, consultez aussi le DABS (bulletin quotidien de l'espace aérien), qui reprend les restrictions temporaires.",
           "en": "Before every flight, also check the DABS (daily airspace bulletin), which lists the temporary restrictions.",
           "link": {"name": "OFAC – Restrictions géographiques de vol", "url": "https://www.bazl.admin.ch/fr/restrictions-geographiques-vol"}},
    "US": {"fr": "Les restrictions temporaires (TFR : stades, feux de forêt, déplacements du président…) sont listées par la FAA.",
           "en": "Temporary flight restrictions (TFRs: stadiums, wildfires, presidential movements…) are listed by the FAA.",
           "link": {"name": "FAA – Temporary Flight Restrictions", "url": "https://tfr.faa.gov/tfr3/?page=list"}},
}

# Battery rules (IATA guidance for passengers, 2025-2026)
BATTERY_SRC = [{"name": "IATA – Passengers travelling with lithium batteries", "url": "https://www.iata.org/contentassets/6fea26dd84d24b26a7a1fd5788561d6e/passenger-lithium-battery.pdf"},
               {"name": "FAA PackSafe – Lithium batteries", "url": "https://www.faa.gov/hazmat/packsafe/lithium-batteries"}]


def main():
    fcdo = json.load(open(ROOT / "tools/fcdo_map.json"))
    fcdo.update({"TR": "turkey", "CN": "china"})
    emerg = json.load(open(ROOT / "tools/emergency_numbers.json"))
    first = ["911", "999", "000", "112"]
    em = {}
    for cc, nums in emerg.items():
        if not nums:
            continue
        lead = next((n for n in first if n in nums and n != "112"), None)
        em[cc] = ([lead] if lead else []) + [n for n in nums if n != lead]
    cities = json.load(open(ROOT / "data/country_cities.json"))
    out = {"customs": CUSTOMS, "temp": TEMP, "battery_src": BATTERY_SRC, "fcdo": fcdo, "emergency": em, "cities": cities,
           "checked": "2026-12-15"}
    (ROOT / "data/travel.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("customs", len(CUSTOMS), "fcdo", len(fcdo), "emergency", len(em), "cities", len(cities))


if __name__ == "__main__":
    main()
