"""Renders the PNG icons and the share preview image (og.png) into brand/, from brand/icon.svg and the built home page.
Run after build.py: python3 tools/make_brand.py, then build again."""
import functools
import http.server
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
B = ROOT / "brand"
svg = (B / "icon.svg").read_text()


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "docs")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
OG = """.nav,.langs,.find,.pick,.globe-zoom,.key,.top{display:none!important}
.home>.wrap{min-height:630px!important;padding:78px 0 0!important}.lead h1{font-size:86px!important}.lead>p{font-size:27px!important;line-height:1.45!important}.home{border:0!important}
.home>.wrap::before{content:"";position:absolute;left:0;bottom:62px;width:64px;height:64px;background:url(assets/icon.svg)}.home>.wrap::after{content:"CanIDrone";position:absolute;left:84px;bottom:66px;font-weight:700;font-size:38px;letter-spacing:-.03em}"""
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for size, name, pad in ((192, "icon-192.png", 0), (512, "icon-512.png", 0), (180, "apple-touch-icon.png", 0.1), (512, "icon-maskable-512.png", 0.16)):
        pg = b.new_page(viewport={"width": size, "height": size})
        inner = int(size * (1 - 2 * pad))
        pg.set_content(f'<html><body style="margin:0;background:{"#a5d2e3" if pad else "transparent"};display:grid;place-items:center;width:{size}px;height:{size}px"><div style="width:{inner}px;height:{inner}px;line-height:0">{svg}</div></body></html>')
        pg.screenshot(path=str(B / name), omit_background=not pad)
        pg.close()
    pg = b.new_page(viewport={"width": 1200, "height": 630}, reduced_motion="reduce")
    pg.goto(f"http://127.0.0.1:{srv.server_port}/index.html")
    pg.add_style_tag(content=OG)
    pg.wait_for_timeout(3000)
    pg.screenshot(path=str(B / "og.png"))
    b.close()
print("brand assets written:", sorted(x.name for x in B.iterdir()))
