"""TikTok version of finished videos: same picture and sound, stops before the page about the site.
  python3 tools/reels/tiktok_cut.py <scripts.json> <folder of the videos> [id ...]   -> <id>-tiktok.mp4"""
import json, pathlib, subprocess, sys
import reel as R
d = pathlib.Path(sys.argv[2])
for s in json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")):
    if sys.argv[3:] and s["id"] not in sys.argv[3:]: continue
    f = d / f"{s['id']}.mp4"
    if not f.exists(): continue
    R.build_audio(s); t = s["t_end"] - .03; real = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)]))
    assert abs(real - s["dur"]) < .1, (s["id"], real, s["dur"])
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(f), "-t", f"{t:.3f}", "-af", f"afade=t=out:st={t-.25:.3f}:d=0.25", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(d / f"{s['id']}-tiktok.mp4")], check=True)
    print(s["id"], round(real, 2), "->", round(t, 2), flush=True)
