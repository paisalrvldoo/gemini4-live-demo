# Objective "is it singing?" check: sustained-note plateaus + pitch range + in-key-ness. Not a quality judge.
import sys, json, numpy as np, librosa
def analyze(path):
    y, sr = librosa.load(path, sr=16000)
    dur = len(y) / sr
    f0, vf, _ = librosa.pyin(y, fmin=70, fmax=900, sr=sr, frame_length=1024, hop_length=160)
    hop = 160 / sr
    midi = np.where(vf & ~np.isnan(f0), librosa.hz_to_midi(np.nan_to_num(f0, nan=100)), np.nan)
    voiced = ~np.isnan(midi)
    # note plateaus: runs of >=120 ms where pitch stays within +-0.5 semitone of the run median
    plateau = np.zeros(len(midi), bool); i = 0; n = len(midi); notes = []
    while i < n:
        if not voiced[i]: i += 1; continue
        j = i
        while j < n and voiced[j]: j += 1
        seg = midi[i:j]; k = 0
        while k < len(seg):
            l = k + 1
            while l <= len(seg) and np.nanmax(np.abs(seg[k:l] - np.median(seg[k:l]))) <= 0.5: l += 1
            l -= 1
            if (l - k) * hop >= 0.12: plateau[i + k:i + l] = True; notes.append((float(np.median(seg[k:l])), (l - k) * hop))
            k = max(l, k + 1)
        i = j
    vr = voiced.sum()
    res = {"dur_s": round(dur, 1), "voiced_pct": round(100 * vr / n, 0),
           "plateau_pct_of_voiced": round(100 * plateau.sum() / max(vr, 1), 0),
           "median_note_len_ms": round(1000 * float(np.median([d for _, d in notes])), 0) if notes else 0,
           "pitch_range_semitones": round(float(np.nanpercentile(midi, 95) - np.nanpercentile(midi, 5)), 1) if vr > 10 else 0,
           "n_notes": len(notes)}
    if len(notes) >= 3:
        pm = np.array([m for m, _ in notes]); best = min(np.mean(np.abs(((pm - o + 0.5) % 1) - 0.5)) for o in np.linspace(0, 1, 50, endpoint=False))
        res["tuning_dev_semitones"] = round(float(best), 2)   # 0 = every note on a grid, 0.25 = random
    return res
if __name__ == "__main__":
    for p in sys.argv[1:]: print(p.split("/")[-1], json.dumps(analyze(p)))
