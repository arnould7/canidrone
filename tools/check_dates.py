"""Fails when the rules of a country changed but its "checked" date did not.
Usage: python3 tools/check_dates.py [git ref, default origin/main]
The date shows on the country page and in "The latest checks" on the home page: put the day the sources were read again."""
import datetime, json, pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
REF = sys.argv[1] if len(sys.argv) > 1 else "origin/main"
now = lambda p: json.loads((ROOT / p).read_text(encoding="utf-8"))
old = lambda p: json.loads(subprocess.run(["git", "show", f"{REF}:{p}"], cwd=ROOT, capture_output=True, text=True, check=True).stdout)


def countries(site):
    found = {}
    def walk(x):
        if isinstance(x, dict):
            if "iso2" in x and "summary" in x:
                found[x["iso2"]] = x
            for v in x.values():
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
    walk(site)
    return found


def rules(site, travel, changes):
    return {i: ({k: v for k, v in c.items() if k != "checked"}, travel["customs"].get(i), [x for x in changes if x["iso"] == i]) for i, c in countries(site).items()}


FILES = ("data/countries.json", "data/travel.json", "data/changes.json")
new_f, old_f = [now(p) for p in FILES], [old(p) for p in FILES]
new_r, old_r, new_c, old_c = rules(*new_f), rules(*old_f), countries(new_f[0]), countries(old_f[0])
today, bad = datetime.date.today().isoformat(), []
for i, r in new_r.items():
    seen, before = new_c[i].get("checked") or new_f[0]["site"]["checked"], (old_c.get(i) or {}).get("checked") or old_f[0]["site"]["checked"]
    if r != old_r.get(i) and not (seen == today or seen > before):
        bad.append(f'{i} {new_c[i]["name"]["en"]}: rules changed, "checked" still {seen}')
    if seen > today:
        bad.append(f'{i} {new_c[i]["name"]["en"]}: "checked" is in the future ({seen})')
print("\n".join(bad) or f"dates OK ({sum(r != old_r.get(i) for i, r in new_r.items())} countries changed since {REF})")
raise SystemExit(bool(bad))
