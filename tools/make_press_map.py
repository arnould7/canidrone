"""Draws data/press/drone-laws-world-map-<en|fr>.png (2400 px wide), offered on drone-laws-map.html. Needs playwright + Pillow.
Run after a change of verdict: python3 tools/make_press_map.py, then python3 build.py."""
import io, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import build as B
from PIL import Image
from playwright.sync_api import sync_playwright

css = (ROOT / "src" / "style.css").read_text(encoding="utf-8").replace("url(fonts/", f"url(file://{ROOT}/vendor/fonts/")
TXT = {"en": ("Where can a tourist fly a drone?", "Rules checked in {d}. Free to publish with a link to canidrone.com"), "fr": ("Où un touriste peut-il voler en drone ?", "Règles vérifiées en {d}. Libre de publication avec un lien vers canidrone.com")}
y, m, _ = B.TODAY.split("-")
with sync_playwright() as p:
    b = p.chromium.launch()
    for l, (h, foot) in TXT.items():
        pg = b.new_page(viewport={"width": 1200, "height": 800}, device_scale_factor=2)
        html = f'''<html data-theme="light"><meta charset="utf-8"><style>{css}
          body {{ margin: 0; background: #fff; width: 1200px; }} .p {{ padding: 34px 40px 28px; }} h1 {{ font-size: 44px; margin: 0 0 20px; }} .flatmap {{ border-width: 2px; }}
          .mapkey {{ font-size: 20px; gap: 10px 34px; margin-top: 20px; }} .f {{ display: flex; justify-content: space-between; align-items: center; margin-top: 18px; font-size: 16px; }} .f strong {{ font-size: 22px; }}</style>
          <div class="p"><h1>{h}</h1>{B.flat_map(l)}{B.flat_key(l)}<div class="f"><span>{foot.format(d=B.MONTHS[l].split()[int(m) - 1] + " " + y)}</span><strong>canidrone.com</strong></div></div></html>'''
        f = ROOT / "data" / "press" / f"_{l}.html"; f.write_text(html, encoding="utf-8")
        pg.goto(f"file://{f}"); pg.wait_for_timeout(400)
        im = Image.open(io.BytesIO(pg.locator(".p").screenshot())).convert("RGB").quantize(128, dither=Image.Dither.NONE)
        im.save(ROOT / "data" / "press" / f"drone-laws-world-map-{l}.png"); f.unlink(); print(l, im.size)
    b.close()
