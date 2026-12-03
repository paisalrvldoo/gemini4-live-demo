# Gentle pitch correction (Praat PSOLA via parselmouth) + self-made backing in the detected key.
# usage: python tune.py <in.wav> <out_prefix> [strength=0.85]
import sys, json, numpy as np, parselmouth
from parselmouth.praat import call
MAJOR = np.array([0, 2, 4, 5, 7, 9, 11])

def f0_track(snd, step=0.01):
    p = snd.to_pitch_ac(time_step=step, pitch_floor=75, pitch_ceiling=900, voicing_threshold=0.5)
    t = p.xs(); f = p.selected_array["frequency"]; return t, f

def midi(f): return 69 + 12 * np.log2(f / 440.0)

def detect_key(m, w=None):
    pcs = np.mod(m, 12); best = None
    for tonic in range(12):
        sc = (MAJOR + tonic) % 12
        d = np.min(np.abs(((pcs[:, None] - sc[None, :]) + 6) % 12 - 6), axis=1)
        s = np.mean(d)
        if best is None or s < best[0]: best = (s, tonic)
    return best[1]

def scale_dev_cents(m, tonic):
    sc = (MAJOR + tonic) % 12; pcs = np.mod(m, 12)
    d = np.min(np.abs(((pcs[:, None] - sc[None, :]) + 6) % 12 - 6), axis=1); return d * 100

def semitone_dev_cents(m): return np.abs(m - np.round(m)) * 100

def medfilt(x, k):
    h = k // 2; xp = np.pad(x, h, mode="edge"); return np.array([np.median(xp[i:i + k]) for i in range(len(x))])

def snap(m, tonic):
    allowed = np.array([o * 12 + tonic + s for o in range(2, 9) for s in MAJOR])
    return allowed[np.argmin(np.abs(m[:, None] - allowed[None, :]), axis=1)]

def tune(path, strength=0.85):
    snd = parselmouth.Sound(path); t, f = f0_track(snd)
    v = f > 0; m = np.full(len(f), np.nan); m[v] = midi(f[v])
    tonic = detect_key(m[v])
    # work per voiced run
    target = np.full(len(f), np.nan); i = 0; n = len(f)
    while i < n:
        if not v[i]: i += 1; continue
        j = i
        while j < n and v[j]: j += 1
        seg = m[i:j]; sm = medfilt(seg, 9) if len(seg) >= 9 else np.full(len(seg), np.median(seg))
        tgt = snap(sm, tonic).astype(float)
        # hysteresis: drop 1-2 frame flickers
        for k in range(1, len(tgt) - 1):
            if tgt[k] != tgt[k - 1] and tgt[k + 1] == tgt[k - 1]: tgt[k] = tgt[k - 1]
        # retune speed ~30 ms (one-pole smoothing of the target)
        out = np.copy(tgt); a = 0.55
        for k in range(1, len(out)): out[k] = a * out[k - 1] + (1 - a) * tgt[k]
        vib = seg - sm                              # keep natural micro-variation (vibrato)
        target[i:j] = sm + strength * (out - sm) + 0.6 * vib
        i = j
    man = call(snd, "To Manipulation", 0.01, 75, 900)
    tier = call("Create PitchTier", "tuned", snd.xmin, snd.xmax)
    for tt, mm in zip(t, target):
        if not np.isnan(mm): call(tier, "Add point", float(tt), float(440 * 2 ** ((mm - 69) / 12)))
    call([tier, man], "Replace pitch tier")
    res = call(man, "Get resynthesis (overlap-add)")
    t2, f2 = f0_track(res); v2 = f2 > 0; m2 = midi(f2[v2])
    stats = {"key_tonic_pc": int(tonic),
             "before": {"scale_dev_cents_mean": round(float(np.mean(scale_dev_cents(m[v], tonic))), 1), "semitone_dev_cents_mean": round(float(np.mean(semitone_dev_cents(m[v]))), 1)},
             "after": {"scale_dev_cents_mean": round(float(np.mean(scale_dev_cents(m2, tonic))), 1), "semitone_dev_cents_mean": round(float(np.mean(semitone_dev_cents(m2))), 1)}}
    return snd, res, tonic, stats, (t, target)

if __name__ == "__main__":
    src, pre = sys.argv[1], sys.argv[2]; st = float(sys.argv[3]) if len(sys.argv) > 3 else 0.85
    snd, res, tonic, stats, _ = tune(src, st)
    res.save(pre + "-tuned.wav", "WAV"); json.dump(stats, open(pre + "-tune.json", "w"), indent=1); print(json.dumps(stats))
