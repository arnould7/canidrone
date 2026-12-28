"""Short vertical videos from the rules of the site: python3 tools/video/make.py <out folder> [fr|en] [ISO ISO…]. Needs playwright and ffmpeg.
The words are in SHOTS: say only what the page of the country says. 1080x1920, 30 fps, about 13 s, sound made here (no rights to clear)."""
import json, pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT))
import build as B
from playwright.sync_api import sync_playwright

NO, BEST = ("Non. Laisse-\u2060le à la maison.", "No. Leave it at home."), ("Mieux vaut le laisser à la maison.", "Best to leave it at home.")
yes = lambda n: (f"Oui, après {n} étape{'s' if n > 1 else ''}.", f"Yes, after {n} step{'s' if n > 1 else ''}.")
SHOTS = {  # iso: hook, verdict, two reasons, each (fr, en)
    "MA": (("Ton drone au Maroc ?", "Your drone in Morocco?"), NO, ("Interdit sans autorisation obtenue avant le voyage.", "Banned without a permit obtained before the trip."), ("Pas déclaré ? Il est saisi à la douane.", "Not declared? Customs seize it.")),
    "TR": (("Ton drone en Turquie ?", "Your drone in Türkiye?"), BEST, ("La dispense des moins de 500 g a pris fin le 30 juillet 2026.", "The exemption for drones under 500 g ended on 30 July 2026."), ("Et pas de démarche claire pour un visiteur.", "And there is no clear way for a visitor to register.")),
    "AE": (("Ton drone à Dubaï ?", "Your drone in Dubai?"), NO, ("Vols suspendus le 28 février 2026, sans reprise annoncée pour le loisir.", "Flights suspended on 28 February 2026, no restart announced for leisure."), ("Même avant, seuls les résidents pouvaient voler pour le loisir.", "Even before, only residents could fly for fun.")),
    "JP": (("Ton drone au Japon ?", "Your drone in Japan?"), yes(2), ("Enregistre-le en ligne dès 100 g.", "Register it online from 100 g."), ("En ville ou de nuit : permis à demander des semaines avant.", "Over towns or at night: ask for a permit weeks ahead.")),
    "EG": (("Ton drone en Égypte ?", "Your drone in Egypt?"), NO, ("Il faut l’accord du ministère de la Défense.", "You need the Ministry of Defence to agree."), ("Sinon il est saisi à l’aéroport, et tu risques la prison.", "Otherwise it is seized at the airport, and you risk prison.")),
    "TH": (("Ton drone en Thaïlande ?", "Your drone in Thailand?"), yes(3), ("Double enregistrement, assurance et accord de vol.", "Two registrations, insurance and a flight approval."), ("Commence au moins 2 semaines avant.", "Start at least 2 weeks before.")),
    "MX": (("Ton drone au Mexique ?", "Your drone in Mexico?"), NO, ("La règle n’accepte pas les pilotes étrangers…", "The rule does not accept foreign pilots…"), ("…sauf accord entre les deux pays.", "…unless the two countries have an agreement.")),
    "GR": (("Ton drone en Grèce ?", "Your drone in Greece?"), yes(1), ("Règles européennes : ton enregistrement français est valable.", "European rules: one EU registration works everywhere in the EU."), ("Sites archéologiques : permis spécial.", "Archaeological sites: special permit.")),
    "MU": (("Ton drone à Maurice ?", "Your drone in Mauritius?"), yes(1), ("Enregistrement obligatoire, même pour le loisir.", "Registration is mandatory, even for fun."), ("Commence au moins 4 mois avant.", "Start at least 4 months before.")),
    "IN": (("Ton drone en Inde ?", "Your drone in India?"), NO, ("Les étrangers ne peuvent pas y voler pour le loisir.", "Foreigners may not fly for fun there."), ("Les vols pros passent par une entreprise indienne.", "Professional work goes through an Indian company.")),
}
END = (("Et ton prochain voyage ?", "Les règles drone de 235 pays, gratuit", "Réponse pour un drone à caméra de moins de 250 g. Vérifiée en décembre 2026."), ("Where are you going next?", "Drone rules of 235 countries, free", "Answer for a camera drone under 250 g. Checked in December 2026."))
FPS, T1, T2, T3, T4, DUR = 30, 2.3, 5.0, 7.4, 10.0, 13.2
F = f"file://{ROOT}/vendor/fonts/b612-latin-"
HTML = """<meta charset=utf-8><style>
@font-face{font-family:B612;font-weight:400;src:url(%F%400-normal.woff2)}@font-face{font-family:B612;font-weight:700;src:url(%F%700-normal.woff2)}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1920px;overflow:hidden;font-family:B612,"DejaVu Sans",sans-serif;color:#1c1330;background:#a5d2e2;position:relative}
.grid{position:absolute;inset:0;background:repeating-linear-gradient(90deg,#1c133014 0 2px,transparent 2px 180px),repeating-linear-gradient(0deg,#1c133014 0 2px,transparent 2px 180px)}
.field{position:absolute;inset:0;background:%BG%}.hatch{position:absolute;left:0;right:0;top:0;height:56px;background:%EDGE%;border-bottom:6px solid #1c1330}
.t{position:absolute;left:72px;width:900px;font-weight:700;letter-spacing:-.02em;text-wrap:balance}
#hook{top:230px;font-size:118px;line-height:1.04}#say{top:230px;font-size:128px;line-height:1.02}#small{top:150px;font-size:44px;letter-spacing:0;width:860px}
.r{position:absolute;left:72px;width:880px;font-weight:700;font-size:62px;line-height:1.2;padding:34px 40px;background:#fff;border:6px solid #1c1330;border-radius:14px;text-wrap:balance}
#r1{top:%R1%px}#map,#map2{position:absolute;left:-105px;top:759px;width:1290px;height:1161px;-webkit-mask-image:linear-gradient(transparent,#000 14%)}#map2{opacity:.5}#map svg,#map2 svg{width:1290px;height:1161px;display:block}#map .c{stroke-width:4.5}
#end{position:absolute;inset:0;background:#1c1330;color:#fff}#end svg{position:absolute;left:72px;top:230px;width:150px;height:150px}.mk-g{fill:#3f9b62}.mk-r{fill:#fbe3e7}.mk-h{fill:none;stroke:#c01f45;stroke-width:4}.mk-o{fill:none;stroke:#fff;stroke-width:4}#end .q{position:absolute;left:72px;top:430px;width:900px;font-size:112px;font-weight:700;line-height:1.05;letter-spacing:-.02em;text-wrap:balance}#end .u{position:absolute;left:72px;top:850px;font-size:104px;font-weight:700;color:#1c1330;background:#f8d368;padding:22px 34px 26px;border-radius:14px;letter-spacing:-.02em}#end .s{position:absolute;left:72px;top:1070px;width:860px;font-size:54px;line-height:1.3;text-wrap:balance}#end .n{position:absolute;left:72px;top:1290px;width:800px;font-size:34px;line-height:1.45;color:#cfc6e2}
</style><div class=grid></div><div class=t id=hook>%HOOK%</div><div id=map>%MAP%</div><div class=field id=field><div id=map2>%MAP%</div><div class=hatch></div></div>
<div class=t id=small>%HOOK%</div><div class=t id=say>%SAY%</div><div class=r id=r1>%R_1%</div><div class=r id=r2>%R_2%</div>
<div id=end>%MARK%<div class=q>%Q%</div><div class=u>canidrone.com</div><div class=s>%S%</div><div class=n>%N%</div></div>
<script>
const $=i=>document.getElementById(i),out=x=>1-Math.pow(1-Math.min(1,Math.max(0,x)),4),io=x=>{x=Math.min(1,Math.max(0,x));return x<.5?8*x**4:1-Math.pow(-2*x+2,4)/2};
const T1=%T1%,T2=%T2%,T3=%T3%,T4=%T4%;
const r1=$('r1'),r2=$('r2');
window.ready=document.fonts.ready.then(()=>{const s=$('say').getBoundingClientRect();r1.style.top=Math.max(690,s.bottom+70)+'px';r2.style.top=(r1.getBoundingClientRect().bottom+34)+'px';return r2.getBoundingClientRect().bottom});
function show(e,p,y=70){e.style.opacity=Math.min(1,p*1.6);e.style.transform=`translateY(${(1-p)*y}px)`}
window.frame=t=>{
 show($('hook'),out(t/.5+.55),40);$('map').style.opacity=1;const m=out((t-.15)/.8);$('map').style.transform=`scale(${.82+.18*m})`;$('map').style.opacity=m;
 const w=io((t-T1)/.55);$('field').style.clipPath=`inset(${(1-w)*100}% 0 0 0)`;
 show($('small'),out((t-T1-.3)/.5));show($('say'),out((t-T1-.35)/.5));show(r1,out((t-T2)/.5));show(r2,out((t-T3)/.5));
 const e=io((t-T4)/.55);$('end').style.clipPath=`inset(0 0 ${(1-e)*100}% 0)`;[...$('end').children].forEach((c,i)=>show(c,out((t-T4-.35-i*.12)/.5)));
};
window.moving=t=>[[0,1],[T1,T1+.95],[T2,T2+.55],[T3,T3+.55],[T4,T4+1.35]].some(([a,b])=>t>=a-.04&&t<=b+.04);
</script>"""
COL = {"f-go": ("#9ed8ae", "#3f9b62"), "f-step": ("#f8d368", "#f3bd3a"), "f-ban": ("#f5c3cb", "repeating-linear-gradient(135deg,#c01f45 0 14px,#fbe3e7 14px 34px)")}


def sound(path):
    """A soft pad, a click when the answer lands, two ticks for the reasons."""
    import numpy as np, wave
    sr = 44100; t = np.arange(int(DUR * sr)) / sr; x = np.zeros_like(t)
    for f, a in ((110, .10), (164.81, .07), (220, .05), (329.63, .025)):
        x += a * np.sin(2 * np.pi * f * t + .6 * np.sin(2 * np.pi * .23 * t + f)) * (.75 + .25 * np.sin(2 * np.pi * .5 * t))
    def hit(at, f0, dur, amp, drop=0.0):
        i = int(at * sr); n = int(dur * sr); u = np.arange(n) / sr; x[i:i + n] += (amp * np.sin(2 * np.pi * (f0 * u - drop * u * u)) * np.exp(-u / (dur / 5)))[:len(x) - i]
    hit(.05, 440, .35, .16); hit(T1 + .3, 150, .7, .55, 60); hit(T1 + .3, 880, .25, .10); hit(T2 + .05, 660, .3, .20); hit(T3 + .05, 740, .3, .20); hit(T4 + .3, 523.25, .9, .20); hit(T4 + .42, 783.99, .9, .16)
    env = np.minimum(1, t / .4) * np.minimum(1, (DUR - t) / 1.0); x = np.tanh(x * env * 1.1) * .8
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((x * 32767).astype("<i2").tobytes())


def html(iso, l):
    c = B.BY_ISO_V[iso]; fr = l == "fr"; k = 0 if fr else 1
    hook, say, a, b = (x[k] for x in SHOTS[iso]); kind, n, _ = B.answer(c); real = B.BIG[kind][fr].replace("{n}", str(n))
    assert say.replace("\u2060", "") == real, (iso, l, say, real)  # the video never says something else than the site
    svg = (ROOT / "data" / "maps" / f"{iso.lower()}.svg").read_text(encoding="utf-8")
    bg, edge = COL[B.field(c, kind)]
    q, s, nt = END[k]
    return (HTML.replace("%F%", F).replace("%BG%", bg).replace("%EDGE%", edge).replace("%HOOK%", hook).replace("%SAY%", say).replace("%R_1%", a).replace("%R_2%", b).replace("%R1%", "760")
            .replace("%MAP%", svg).replace("%MARK%", B.MARK).replace("%Q%", q).replace("%S%", s).replace("%N%", nt).replace("%T1%", str(T1)).replace("%T2%", str(T2)).replace("%T3%", str(T3)).replace("%T4%", str(T4)))


def main(out, langs, isos):
    out = pathlib.Path(out); out.mkdir(parents=True, exist_ok=True); wav = out / "_sound.wav"; sound(wav)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for l in langs:
            for iso in isos:
                pg = b.new_page(viewport={"width": 1080, "height": 1920}); f = out / "_p.html"; f.write_text(html(iso, l), encoding="utf-8")
                pg.goto(f"file://{f.resolve()}"); low = pg.evaluate("ready"); assert low < 1560, (iso, l, low)
                name = out / f"drone-{B.BY_ISO_V[iso]['slug']}-{l}.mp4"; tmp = out / "_tmp.mp4"
                ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-", "-i", str(wav), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", str(tmp)], stdin=subprocess.PIPE)
                last = None
                for i in range(int(DUR * FPS)):
                    t = i / FPS
                    if last is None or pg.evaluate("t=>moving(t)", t):
                        pg.evaluate("t=>frame(t)", t); last = pg.screenshot(type="jpeg", quality=92)
                    ff.stdin.write(last)
                ff.stdin.close(); assert ff.wait() == 0; tmp.rename(name); pg.close(); print(name.name, name.stat().st_size // 1000, "KB", flush=True)
        b.close()
    for x in ("_p.html", "_sound.wav"): (out / x).unlink()


if __name__ == "__main__":
    a = sys.argv[1:]; langs = [x for x in a[1:] if x in ("fr", "en")] or ["fr", "en"]; isos = [x for x in a[1:] if x.isupper()] or list(SHOTS)
    main(a[0], langs, isos)
