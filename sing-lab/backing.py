# Self-made backing that follows the tuned vocal: diatonic chord per phrase window, soft pad + plucked arpeggio + bass.
# usage: python backing.py <tuned.wav> <tonic_pc> <out_prefix> <flavor>
import sys, json, numpy as np, parselmouth
SR = 44100; MAJOR = [0, 2, 4, 5, 7, 9, 11]
CHORDS = {"I": [0, 4, 7], "ii": [2, 5, 9], "iii": [4, 7, 11], "IV": [5, 9, 0], "V": [7, 11, 2], "vi": [9, 0, 4]}
def notes_from(path):
    s = parselmouth.Sound(path); p = s.to_pitch_ac(time_step=0.01, pitch_floor=75, pitch_ceiling=900)
    t = p.xs(); f = p.selected_array["frequency"]; m = np.where(f > 0, 69 + 12 * np.log2(np.maximum(f, 1) / 440), np.nan)
    return t, m, s.xmax
def plan(t, m, dur, tonic, win=2.0):
    # windows anchored on voiced material; chord = max duration-weighted chord-tone coverage
    edges = np.arange(0, dur + win, win); out = []
    prev = None
    for a, b in zip(edges[:-1], edges[1:]):
        sel = (t >= a) & (t < b) & ~np.isnan(m)
        pcs = (np.round(m[sel]).astype(int) - tonic) % 12 if sel.any() else np.array([], int)
        best, bs = "I", -1
        for name, tones in CHORDS.items():
            sc = np.isin(pcs, tones).mean() if len(pcs) else 0
            sc += 0.08 if name in ("I", "IV", "V", "vi") else 0
            sc += 0.05 if name == prev else 0
            if sc > bs: best, bs = name, sc
        out.append({"t": float(a), "d": float(b - a), "chord": best, "cover": round(float(np.isin(pcs, CHORDS[best]).mean()) if len(pcs) else 0, 2)})
        prev = best
    if out: out[-1]["chord"] = "I"
    return out
def hz(mm): return 440 * 2 ** ((mm - 69) / 12)
def pad(freqs, d):
    n = int(SR * d); tt = np.arange(n) / SR; y = np.zeros(n)
    for f in freqs:
        for det in (-0.15, 0.15):
            ff = f * 2 ** (det / 12 / 4); y += 0.5 * np.sin(2 * np.pi * ff * tt) + 0.12 * np.sin(4 * np.pi * ff * tt)
    env = np.minimum(1, tt / 0.6) * np.minimum(1, (d - tt) / 0.5)
    return y * env / (len(freqs) * 2)
def pluck(f, d):
    n = int(SR * d); L = max(2, int(SR / f)); buf = np.random.uniform(-1, 1, L) * 0.5; y = np.zeros(n)
    for i in range(n):
        y[i] = buf[i % L]; buf[i % L] = 0.996 * 0.5 * (buf[i % L] + buf[(i + 1) % L])
    return y * np.minimum(1, (d - np.arange(n) / SR) / 0.2)
def render(pl, dur, tonic, flavor):
    y = np.zeros(int(SR * (dur + 2)))
    base = 48 + tonic  # C3 region
    for w in pl:
        root = base + CHORDS[w["chord"]][0]; tones = sorted((base + 12 + ((c) % 12)) for c in CHORDS[w["chord"]])
        a = int(SR * w["t"]); seg = pad([hz(x) for x in tones], w["d"] + 0.4); y[a:a + len(seg)] += 0.5 * seg[:len(y) - a]
        b = pluck(hz(root - 12 if root - 12 >= 36 else root), w["d"]); y[a:a + len(b)] += 0.35 * b[:len(y) - a]
        arp = tones + [tones[0] + 12] if flavor != "sparse" else tones
        step = w["d"] / (len(arp) * 2 if flavor == "busy" else len(arp))
        for k in range(int(round(w["d"] / step))):
            p = pluck(hz(arp[k % len(arp)]), min(1.2, step * 3)); s = a + int(SR * k * step); y[s:s + len(p)] += 0.22 * p[:len(y) - s]
    return y / (np.max(np.abs(y)) + 1e-9) * 0.5
if __name__ == "__main__":
    src, tonic, pre, flavor = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else "normal"
    t, m, dur = notes_from(src); pl = plan(t, m, dur, tonic)
    y = render(pl, dur, tonic, flavor); import wave
    pcm = (np.clip(y, -1, 1) * 32767).astype("<i2"); w = wave.open(pre + "-backing.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close()
    v = ~np.isnan(m); pcs = (np.round(m[v]).astype(int) - tonic) % 12
    fit = {"chords": [w["chord"] for w in pl], "melody_on_scale_pct": round(100 * float(np.isin(pcs, MAJOR).mean()), 1),
           "melody_on_chord_tone_pct": round(100 * float(np.mean([np.isin([(int(round(mm)) - tonic) % 12], CHORDS[pl[min(int(tt // 2.0), len(pl) - 1)]["chord"]])[0] for tt, mm in zip(t[v], m[v])])), 1)}
    json.dump({"plan": pl, "fit": fit}, open(pre + "-backing.json", "w"), indent=1); print(json.dumps(fit))
