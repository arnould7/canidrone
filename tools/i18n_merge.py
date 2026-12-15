"""Merges translated lines (i18n/raw/<lang>_*.tsv: "id<TAB>text", ids from i18n/src_ids.json) into i18n/<lang>.json.
Lines whose {C}/{N}/{D} placeholders or <1>…</1> markers don't match the English template are rejected."""
import json, re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent / "i18n"
MARK = re.compile(r"</?\d+/?>")
def sig(s): return (s.count("{C}"), s.count("{N}"), s.count("{D}"), sorted(MARK.findall(s)))
dyn = set(json.loads((R / "dynamic.json").read_text(encoding="utf-8"))) if (R / "dynamic.json").exists() else set()
if (R / "dynamic_missing.json").exists():
    dyn |= set(json.loads((R / "dynamic_missing.json").read_text(encoding="utf-8")))
(R / "dynamic.json").write_text(json.dumps(sorted(dyn), ensure_ascii=False, indent=0), encoding="utf-8")
for lang in ("es", "de", "it", "br"):
    f = R / f"{lang}.json"
    table = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    bad, n = [], 0
    for raw in sorted((R / "raw").glob(f"{lang}_*.tsv")):
        ids = json.loads((R / f"src_ids_{raw.stem.split('_')[1]}.json").read_text(encoding="utf-8"))
        for line in raw.read_text(encoding="utf-8").splitlines():
            if "\t" not in line:
                continue
            i, tr = line.split("\t", 1)
            src = ids.get(i.strip())
            if src is None:
                continue
            if sig(src) != sig(tr):
                bad.append(i)
                continue
            table[src] = tr.strip()
            n += 1
    f.write_text(json.dumps(table, ensure_ascii=False, indent=0, sort_keys=True), encoding="utf-8")
    print(lang, "lines", n, "table", len(table), "rejected", bad)
# Portugal Portuguese is made from the Brazilian table
import runpy
runpy.run_path(str(pathlib.Path(__file__).resolve().parent / "pt_from_br.py"))
