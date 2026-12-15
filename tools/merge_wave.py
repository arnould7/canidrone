"""Merge a wave file into data/countries.json (adds or replaces verified countries). Usage: python3 tools/merge_wave.py wave1_europe"""
import json, sys, re, importlib, unicodedata
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
wave = importlib.import_module(sys.argv[1]).W
data = json.loads((ROOT / "data/countries.json").read_text(encoding="utf-8"))
world = {c["iso2"]: c for c in json.loads((ROOT / "data/world.json").read_text(encoding="utf-8"))["countries"]}
def slugify(s): return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()).strip("-")
by = {c["iso2"]: i for i, c in enumerate(data["countries"])}
for c in wave:
    w = world[c["iso2"]]
    c = {"slug": slugify(w["en"]), "iso2": c["iso2"], "name": {"en": w["en"], "fr": w["fr"]}, **c}
    if c["iso2"] in by: data["countries"][by[c["iso2"]]] = c
    else: data["countries"].append(c)
(ROOT / "data/countries.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
print(len(wave), "countries merged;", len(data["countries"]), "verified in total")
