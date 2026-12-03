# Proxy voice-quality metrics (not a human ear): HNR, jitter, shimmer, sung-note plateau %, scale deviation.
import sys, json, glob, os, numpy as np, parselmouth
from parselmouth.praat import call
sys.path.insert(0, "."); import tune as T
def q(path):
    s = parselmouth.Sound(path)
    if s.xmax < 2: return None
    h = s.to_harmonicity_cc(0.01, 75, 0.1, 1.0); hv = h.values[h.values > -100]
    pp = call(s, "To PointProcess (periodic, cc)", 75, 900)
    jit = call(pp, "Get jitter (local)", 0, 0, 0.0001, 0.02, 1.3); shim = call([s, pp], "Get shimmer (local)", 0, 0, 0.0001, 0.02, 1.3, 1.6)
    t, f = T.f0_track(s); v = f > 0
    if v.sum() < 50: return None
    m = T.midi(f[v]); tonic = T.detect_key(m)
    sm = T.medfilt(m, 9); stable = np.mean(np.abs(m - sm) < 0.35) * 100
    return {"dur": round(s.xmax, 1), "hnr_db": round(float(np.mean(hv)), 1), "jitter_pct": round(100 * jit, 2), "shimmer_pct": round(100 * shim, 1),
            "voiced_pct": round(100 * v.mean(), 0), "stable_pct": round(float(stable), 0), "scale_dev_cents": round(float(np.mean(T.scale_dev_cents(m, tonic))), 1),
            "range_st": round(float(np.percentile(m, 95) - np.percentile(m, 5)), 1)}
if __name__ == "__main__":
    out = {}
    for p in sorted(glob.glob(sys.argv[1])):
        r = q(p); out[os.path.basename(p)[:-4]] = r; print(os.path.basename(p), json.dumps(r))
    if len(sys.argv) > 2: json.dump(out, open(sys.argv[2], "w"), indent=1)
