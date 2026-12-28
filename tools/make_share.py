"""Draws data/og/<iso>-<answer>.png: the picture shown when the page of a country is shared (1200 x 630, no words, so one picture serves every language).
Needs Playwright with Google Chrome and Pillow. Run it after the answer of a country has changed: python3 tools/make_share.py
Until then the page falls back on the general picture (share_pic in build.py), so a wrong colour is never shown."""
import base64
import io
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import build as B  # noqa: E402

OUT = ROOT / "data" / "og"
OUT.mkdir(exist_ok=True)
FIELD = {"go": "#9ed8ae", "step": "#f8d368", "ban": "#f5c3cb", "ask": "#ddd8e6"}
FONT = base64.b64encode((ROOT / "vendor" / "fonts" / "b612-latin-700-normal.woff2").read_bytes()).decode()
CSS = f"""@font-face{{font-family:B;src:url(data:font/woff2;base64,{FONT})}}*{{margin:0}}body{{width:1200px;height:630px;position:relative;overflow:hidden;font-family:B;color:#1c1330}}
img{{position:absolute;right:0;top:-135px;width:1000px;height:900px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 22%)}}
div{{position:absolute;left:64px;bottom:56px;display:flex;align-items:center;gap:22px;font-size:50px;letter-spacing:-.02em}}svg{{width:92px;height:92px}}
.mk-g{{fill:#9ed8ae}}.mk-r{{fill:#f5c3cb}}.mk-h{{fill:none;stroke:#c2185b;stroke-width:4}}.mk-o{{fill:none;stroke:#1c1330;stroke-width:5}}"""
want = {f'{c["iso2"].lower()}-{B.field(c, B.answer(c)[0])[2:]}': c["iso2"].lower() for c in B.VERIFIED}
for f in OUT.glob("*.png"):
    if f.stem not in want:
        f.unlink()
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    g = b.new_page(viewport={"width": 1200, "height": 630}, color_scheme="light")
    for name, iso in want.items():
        if (OUT / f"{name}.png").exists() and "--all" not in sys.argv:
            continue
        svg = base64.b64encode((ROOT / "data" / "maps" / f"{iso}.svg").read_bytes()).decode()
        g.set_content(f'<style>{CSS}body{{background:{FIELD[name.split("-")[1]]}}}</style><img src="data:image/svg+xml;base64,{svg}"><div>{B.MARK}<span>CanIDrone</span></div>')
        g.wait_for_function("document.images[0].complete && document.fonts.status === 'loaded'")
        Image.open(io.BytesIO(g.screenshot())).convert("RGB").quantize(48).save(OUT / f"{name}.png", optimize=True)
    b.close()
print(len(want), "pictures", sum(f.stat().st_size for f in OUT.glob("*.png")) // 1024, "KB")
