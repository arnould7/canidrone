"""Builds data/icons.svg, the icon sprite of the site, from Lucide (ISC licence, https://lucide.dev).
Run once: npm pack lucide-static, unpack it, then python3 tools/make_icons.py <unpacked folder>"""
import re, sys
from pathlib import Path
SRC = Path(sys.argv[1]) / "icons"
USE = """drone printer clock coins calendar-check thumbs-up external-link map-pin mail clipboard-list battery-full file-text stamp luggage
plane-takeoff plane-landing message-circle circle-question-mark pen-line trash-2 flag search x plus minus check triangle-alert ban info lightbulb paperclip copy download
globe user-round route chevron-up chevron-down heart play wrench megaphone star map shield languages image users chart-column bot scroll-text arrow-left arrow-right palmtree handshake
circle-check rotate-ccw list-checks folder lock""".split()
out = []
for n in USE:
    f = SRC / f"{n}.svg"
    if not f.exists():
        print("missing", n); continue
    inner = re.search(r"<svg[^>]*>(.*)</svg>", f.read_text(encoding="utf-8"), re.S).group(1)
    out.append(f'<symbol id="{n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{re.sub(r"\s+", " ", inner).replace("> <", "><").strip()}</symbol>')
p = Path(__file__).parent.parent / "data" / "icons.svg"
p.write_text('<svg xmlns="http://www.w3.org/2000/svg"><!-- Lucide icons, ISC licence, https://lucide.dev/license -->' + "".join(out) + "</svg>", encoding="utf-8")
print(len(out), "icons", p.stat().st_size, "bytes")
