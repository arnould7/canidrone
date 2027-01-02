"""Vertical videos with a voice, in the style Arnould approved on 29 December 2026.
  python3 tools/reels/reel.py <scripts.json> <out folder> [id id ...] [--stills]
Setup and rules: README.md in this folder.
Say only what the page of the country says. *words* in a sentence = yellow in the captions."""
import json, os, pathlib, re, subprocess, sys
import numpy as np
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent.parent; sys.path.insert(0, str(ROOT))
WORK = pathlib.Path(os.environ.get("REELS_LIB", "/home/claude/work")); SR = 24000; FPS = 30; GAP = .16
VOICE, SPEED = "am_michael", 1.12
CENTERS = {"VA": [12.4534, 41.9029, 9000, 1], "SC": [55.45, -4.68, 1500, 1], "PN": [-130.1, -25.07, 900, 1]}  # too small for the map: a dot

def lib(p): return (WORK / "node_modules" / p).read_text(encoding="utf-8")

def statuses():
    import build as B
    m = {"f-go": "go", "f-step": "step", "f-ban": "ban"}
    return {i: m.get(B.field(c, B.answer(c)[0]), "ask") for i, c in B.BY_ISO_V.items()}

_K = None
def speak(text):
    global _K
    if _K is None:
        from kokoro_onnx import Kokoro
        _K = Kokoro(str(WORK / "kokoro-v1.0.onnx"), str(WORK / "voices-v1.0.bin"))
    a, sr = _K.create(text.replace("*", ""), voice=VOICE, speed=SPEED, lang="en-us"); assert sr == SR
    nz = np.flatnonzero(np.abs(a) > .012); return a[max(0, nz[0] - 400):nz[-1] + 1400]

def chunks(text, a, dur):
    """Split a sentence into short captions; each word gets time in proportion to its length."""
    ws = text.split(); w = [len(re.sub(r"\W", "", x)) + 2 + (5 if x.rstrip("*")[-1] in ",.?!:" else 0) + (4 if re.search(r"\d", x) else 0) for x in ws]; tot = sum(w)
    out, cur, n, t, start = [], [], 0, a, a
    for i, x in enumerate(ws):
        cur.append(x); n += len(x) + 1; t += dur * w[i] / tot; nxt = len(ws[i + 1]) if i + 1 < len(ws) else 0
        if i == len(ws) - 1 or (x.rstrip("*")[-1] in ",.?!:" and n > 9) or n + nxt > 34: out.append((start, t, cur)); start, cur, n = t, [], 0
    if len(out) > 1 and len(" ".join(out[-1][2])) < 9: x = out.pop(); y = out.pop(); out.append((y[0], x[1], y[2] + x[2]))
    res, star = [], False
    for s, e, c in out:
        lines, l = [], []; k = len(" ".join(c).replace("*", "")); lim = 21 if k <= 21 else min(21, -(-k // -(-k // 21)) + 4)
        for x in c:
            if l and len(" ".join(l + [x]).replace("*", "")) > lim: lines.append(l); l = []
            l.append(x)
        lines.append(l); hl = []
        for l in lines:
            h = []
            for x in l:
                on = star or "*" in x; star ^= x.count("*") % 2 == 1; y = x.replace("*", "").replace("&", "&amp;")
                h.append(f"<b>{y}</b>" if on else y)
            hl.append(" ".join(h).replace("</b> <b>", " "))
        res.append({"a": round(s, 3), "b": round(e, 3), "lines": hl})
    return res

def build_audio(s):
    t = .12; tracks, caps = [], []
    def add(lines, cap=True):
        nonlocal t
        for x in lines:
            v = speak(x); tracks.append((t, v)); d = len(v) / SR
            if cap: caps.extend(chunks(x, t, d))
            t += d + GAP
    add(s["hook_say"], False); s["t_hook"] = round(t, 3); hits = [(.7, "stamp"), (t, "whoosh")]
    for it in s["items"]:
        it["a"] = round(t, 3); hits.append((t + .1, "whoosh")); t += .35; m = len(tracks); add(it["say"])
        if it.get("stamp"):
            it["st"] = round(tracks[m + it.get("stamp_at", 0)][0] - it["a"] + it.get("stamp_off", 1.5), 2); hits.append((it["a"] + it["st"] + .12, "stamp"))
        t += .15
    s["t_end"] = round(t, 3); hits.append((t + .25, "ding")); t += .15; add(s["end_say"]); s["dur"] = round(t + 1.1, 3); s["caps"] = caps
    n = int(s["dur"] * SR); u = np.arange(n) / SR; x = np.zeros(n); rng = np.random.default_rng(3)
    for f, a in ((110, .020), (164.81, .014), (220, .010), (329.63, .005)): x += a * np.sin(2 * np.pi * f * u) * (.7 + .3 * np.sin(2 * np.pi * u))
    for b in np.arange(0, s["dur"], .5):  # light pulse
        i = int(b * SR); m = min(int(.12 * SR), n - i); z = np.arange(m) / SR; x[i:i + m] += .045 * np.sin(2 * np.pi * (78 * z - 90 * z * z)) * np.exp(-z * 34)
    for at, k in hits:
        i = int(at * SR); L = {"stamp": .35, "whoosh": .5, "ding": .9}[k]; m = min(int(L * SR), n - i); z = np.arange(m) / SR
        if k == "stamp": y = .34 * np.sin(2 * np.pi * (120 * z - 110 * z * z)) * np.exp(-z * 16) + .07 * rng.standard_normal(m) * np.exp(-z * 60)
        elif k == "whoosh": y = .11 * np.convolve(rng.standard_normal(m), np.ones(9) / 9, "same") * np.sin(np.pi * z / L) ** 2
        else: y = .10 * (np.sin(2 * np.pi * 659.25 * z) + .6 * np.sin(2 * np.pi * 987.77 * z)) * np.exp(-z * 5)
        x[i:i + m] += y
    x *= np.minimum(1, (s["dur"] - u) / .6)
    for at, v in tracks: i = int(at * SR); x[i:i + len(v)] += v[:n - i] * .95
    return np.tanh(x)

def page_html(s, tpl="reel.html"):
    import build as B
    r = {"FONT400": f"file://{ROOT}/vendor/fonts/b612-latin-400-normal.woff2", "FONT700": f"file://{ROOT}/vendor/fonts/b612-latin-700-normal.woff2", "MARK": B.MARK,
         "D3SRC": lib("d3-array/dist/d3-array.min.js") + "\n" + lib("d3-geo/dist/d3-geo.min.js"), "TOPOSRC": lib("topojson-client/dist/topojson-client.min.js"),
         "SPEC": json.dumps(s, ensure_ascii=False), "TOPOJSON": (ROOT / "data/globe50.json").read_text(), "STATUS": json.dumps(statuses()), "CENTERS": json.dumps(CENTERS)}
    return re.sub(r"\b(" + "|".join(r) + r")\b", lambda m: r[m[1]], (HERE / tpl).read_text(encoding="utf-8"))

def main(src, out, ids, stills):
    import soundfile as sf
    from playwright.sync_api import sync_playwright
    out = pathlib.Path(out).resolve(); out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for s in json.loads(pathlib.Path(src).read_text(encoding="utf-8")):
            if ids and s["id"] not in ids: continue
            wav = out / f"_{s['id']}.wav"; sf.write(wav, build_audio(s), SR); f = out / f"_{s['id']}.html"; f.write_text(page_html(s), encoding="utf-8")
            pg = b.new_page(viewport={"width": 1080, "height": 1920}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.goto(f"file://{f}"); pg.evaluate("ready"); assert not errs, errs
            if stills:
                ts = [1.2] + [x for i in s["items"] for x in (i["a"] + .5, i["a"] + i.get("st", 2.6) + .6)] + [s["t_end"] + 1.2]
                for k, t in enumerate(ts): pg.evaluate("t=>frame(t)", t); pg.screenshot(path=str(out / f"{s['id']}-{k}.jpg"), type="jpeg", quality=80)
                print(s["id"], s["dur"], "s", len(ts), "stills", flush=True)
            else:
                tmp = out / f"_{s['id']}.mp4"
                ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-", "-i", str(wav), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-vf", "scale=out_range=tv,format=yuv420p", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", str(tmp)], stdin=subprocess.PIPE)
                for i in range(int(s["dur"] * FPS)): pg.evaluate("t=>frame(t)", i / FPS); ff.stdin.write(pg.screenshot(type="jpeg", quality=92))
                ff.stdin.close(); assert ff.wait() == 0; tmp.rename(out / f"{s['id']}.mp4"); print(s["id"], s["dur"], "s", (out / f"{s['id']}.mp4").stat().st_size // 1000, "KB", flush=True)
            assert not errs, errs; pg.close(); wav.unlink(); f.unlink()
        b.close()

if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]; main(a[0], a[1], a[2:], "--stills" in sys.argv)
