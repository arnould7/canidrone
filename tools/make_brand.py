"""Renders the PNG icons and the share preview image (og.png) into brand/. Run once: python3 tools/make_brand.py"""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
B = ROOT / "brand"
svg = (B / "icon.svg").read_text()
world = json.loads((ROOT / "data/world.json").read_text())
ver = {c["iso2"]: c["verdict"] for c in json.loads((ROOT / "data/countries.json").read_text())["countries"]}
COL = {"easy": "#2f9e6e", "paperwork": "#e6a23c", "restricted": "#d64545"}
shapes = "".join((f'<path d="{c["d"]}" fill="{COL.get(ver.get(c["iso2"]), "#d7dce4")}" stroke="#fff" stroke-width=".4"/>' if not c.get("dot") else "") for c in world["countries"])
W, H = world["w"], world["h"]
og = f"""<html><body style="margin:0;width:1200px;height:630px;background:#f6f8fb;font-family:Inter,system-ui,sans-serif;overflow:hidden;position:relative">
<svg viewBox="{W*0.36} {H*0.06} {W*0.42} {W*0.42*630/1200*1.9}" style="position:absolute;right:-40px;top:0;width:760px;height:630px" preserveAspectRatio="xMidYMid slice">{shapes}</svg>
<div style="position:absolute;left:0;top:0;width:620px;height:630px;background:linear-gradient(90deg,#f6f8fb 72%,rgba(246,248,251,0))"></div>
<div style="position:absolute;left:70px;top:150px;width:560px">
 <div style="display:flex;align-items:center;gap:18px"><div style="width:84px;height:84px">{svg}</div>
 <div style="font-size:64px;font-weight:800;color:#14213d;letter-spacing:-1.5px">CanI<span style="color:#0b6e4f">Drone</span></div></div>
 <div style="font-size:36px;font-weight:700;color:#14213d;margin-top:34px;line-height:1.2">Can I fly my drone there?</div>
 <div style="font-size:26px;color:#5b6475;margin-top:14px;line-height:1.35">Drone rules for every country, explained simply. Checklist, official links and spots.</div>
</div></body></html>"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for size, name, pad in ((192, "icon-192.png", 0), (512, "icon-512.png", 0), (180, "apple-touch-icon.png", 0), (512, "icon-maskable-512.png", 0.12)):
        pg = b.new_page(viewport={"width": size, "height": size})
        inner = int(size * (1 - 2 * pad))
        bg = "#0b6e4f" if pad else "transparent"
        pg.set_content(f'<html><body style="margin:0;background:{bg};display:flex;align-items:center;justify-content:center;width:{size}px;height:{size}px"><div style="width:{inner}px;height:{inner}px">{svg}</div></body></html>')
        pg.screenshot(path=str(B / name), omit_background=not pad); pg.close()
    pg = b.new_page(viewport={"width": 1200, "height": 630}); pg.set_content(og); pg.wait_for_timeout(300)
    pg.screenshot(path=str(B / "og.png")); b.close()
print("brand assets written:", sorted(x.name for x in B.iterdir()))
