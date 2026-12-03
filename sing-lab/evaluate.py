import sys, json, glob, os, time
sys.path.insert(0, ".")
os.environ.setdefault("JUDGE_MODEL", "gemini-3.5-flash-lite")
import metrics, judge
songs = {s["id"]: s for s in json.load(open("songs.json"))}
out = {}
for p in sorted(glob.glob(sys.argv[1])):
    n = os.path.basename(p)[:-4]; sid = n.split("-")[0]
    m = metrics.analyze(p)
    j = judge.judge(p, " / ".join(songs[sid]["lines"])) if sid in songs else {}
    if isinstance(j, list): j = j[0] if j else {}
    out[n] = {"metrics": m, "judge": j}
    print(n, m["dur_s"], "plat", m["plateau_pct_of_voiced"], "rng", m["pitch_range_semitones"], "|", j.get("sung_or_spoken"), j.get("melodic_pitch_changes"), j.get("sounds_human_vs_synthetic"), "|", str(j.get("lyrics_heard", ""))[:80], "|", str(j.get("artifacts", ""))[:50], flush=True)
    time.sleep(2)
json.dump(out, open(sys.argv[2], "w"), ensure_ascii=False, indent=1)
