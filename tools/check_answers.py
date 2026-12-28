"""Checks that the answer written in each country page by build.py (answer()) is the one the scripts give (FL.answer in checker.js),
for the drone and the country of residence shown first. Run after build.py: python3 tools/check_answers.py"""
import functools
import http.server
import re
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
DOCS = Path(__file__).resolve().parent.parent / "docs"


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(DOCS)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = """() => { const o = {}; FL.countryIndex.forEach(ci => { const c = FL.countryFor(ci.iso2), it = FL.check(c, FL.droneOf("m:dji-mini-4-pro", []), FL.homeIso(), {}), a = FL.answer(c, it);
  o[ci.slug] = [FL.answerText(a), FL.answerField(a, c), FL.startText(a)]; }); return o; }"""
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for lang in ("", "fr/"):
        g = b.new_page()
        g.goto(f"http://127.0.0.1:{srv.server_port}/{lang}planner.html")
        g.wait_for_function("!!(window.FL && FL.answer)")
        for slug, (text, field, start) in g.evaluate(JS).items():
            h = (DOCS / lang / "countries" / f"{slug}.html").read_text(encoding="utf-8")
            t, f = re.search(r"data-big>([^<]+)<", h).group(1).replace("\u00a0", " "), re.search(r'<section class="ans ([\w-]+)"', h).group(1)
            s = re.search(r"data-when>([^<]*)<", h).group(1).replace("\u00a0", " ")
            if (t.replace("&#x27;", "'"), f, s.replace("&#x27;", "'")) != (text, field, start):
                bad += 1
                print(lang + slug, "| page:", t, f, s, "| script:", text, field, start)
    b.close()
print("differences:", bad)
raise SystemExit(bool(bad))
