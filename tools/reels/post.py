"""Rule-change posts, 3 pictures of 1080x1350 each: python3 tools/reels/post.py <posts.json> <out folder> [id ...]"""
import json, pathlib, sys
import reel as R
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[2]).resolve(); out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for s in json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")):
        if sys.argv[3:] and s["id"] not in sys.argv[3:]: continue
        s = {"hook": "", "band": "", "caps": [], **s}; s["items"] = [{"iso": s["iso"], "status": s["status"], "src": s["src"]}]
        f = out / "_post.html"; f.write_text(R.page_html(s), encoding="utf-8")
        for n in range(3):
            pg = b.new_page(viewport={"width": 1080, "height": 1350}); pg.goto(f"file://{f}"); pg.evaluate("ready"); pg.evaluate("n=>slide(n)", n); pg.screenshot(path=str(out / f"{s['id']}-{n+1}.png")); pg.close()
        f.unlink(); print(s["id"])
