"""Static audit of docs/: broken internal links, leftover template markers, missing titles/descriptions, hreflang targets, duplicate ids."""
import re, sys, json, collections
from pathlib import Path
from urllib.parse import urlparse, unquote
D = Path(__file__).resolve().parent.parent / "docs"
BASE_URL = json.loads((D.parent / "data" / "countries.json").read_text(encoding="utf-8"))["site"]["base_url"]
pages = sorted(p for p in D.rglob("*.html") if not re.fullmatch(r"google[0-9a-f]{16}\.html", p.name))  # not the Search Console proof
issues = collections.defaultdict(list)
HREF = re.compile(r'(?:href|src)="([^"]+)"')
for p in pages:
    rel = p.relative_to(D).as_posix()
    s = p.read_text(encoding="utf-8")
    body = re.sub(r"<script.*?</script>", "", s, flags=re.S)
    text = re.sub(r"<[^>]+>", " ", body)
    for pat, name in [(r"\{[CND]\}", "placeholder {C}/{N}/{D}"), (r"</?\d+/?>", "marker <1>"), (r"\bundefined\b", "undefined"), (r"\bNaN\b", "NaN"),
                      (r"\bNone\b", "None"), (r"\[object Object\]", "[object Object]"), (r"\{'en'|\{\"en\"", "raw dict")]:
        src = body if name == "marker <1>" else text
        if name == "marker <1>":
            src = re.sub(r"<[a-zA-Z/!][^>]*>", "", body)
        if re.search(pat, src):
            issues[name].append(rel)
    if not re.search(r"<title>[^<]{5,}</title>", s): issues["no title"].append(rel)
    if rel not in ("404.html", "offline.html") and not re.search(r'<meta name="description" content="[^"]{20,}"', s): issues["no description"].append(rel)
    ids = re.findall(r'\sid="([^"]+)"', s)
    dup = [i for i, c in collections.Counter(ids).items() if c > 1]
    if dup: issues["duplicate id"].append(f"{rel} {dup[:3]}")
    for u in HREF.findall(s):
        if u.startswith(("http://", "https://", "mailto:", "tel:", "data:", "#", "javascript:")) or "{" in u: continue
        path = unquote(urlparse(u).path)
        if not path: continue
        tgt = (D / path.lstrip("/") if path.startswith("/") else p.parent / path).resolve()
        if tgt.is_dir(): tgt = tgt / "index.html"
        if not tgt.exists(): issues["broken internal link"].append(f"{rel} -> {u}")
    for u in re.findall(r'hreflang="[^"]+" href="([^"]+)"', s):
        if u.startswith(BASE_URL):
            path = u[len(BASE_URL):] or "index.html"
            if path.endswith("/"): path += "index.html"
            if not (D / path).exists(): issues["hreflang target missing"].append(f"{rel} -> {u}")
print("pages:", len(pages))
for k, v in issues.items():
    print(f"\n## {k}: {len(v)}")
    for x in v[:8]: print("  ", x)
json.dump(issues, open("/tmp/audit_static.json", "w"), indent=0)
