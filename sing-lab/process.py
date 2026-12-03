# For each chosen take: tune -> backing -> mix -> mp3 + metrics. usage: python process.py picks.json
import sys, json, subprocess, os, numpy as np, parselmouth
sys.path.insert(0, "."); import tune as T, backing as B, voiceq as Q
picks = json.load(open(sys.argv[1])); os.makedirs("v2", exist_ok=True); report = {}
for sid, info in picks.items():
    src = f"finalists/{info['take']}.wav" if os.path.exists(f"finalists/{info['take']}.wav") else f"takes/{info['take']}.wav"
    snd, res, tonic, st, _ = T.tune(src, info.get("strength", 0.85)); tw = f"v2/{sid}-tuned.wav"; res.save(tw, "WAV")
    t, m, dur = B.notes_from(tw); pl = B.plan(t, m, dur, tonic); y = B.render(pl, dur, tonic, info.get("flavor", "normal"))
    import wave; pcm = (np.clip(y, -1, 1) * 32767).astype("<i2"); w = wave.open(f"v2/{sid}-backing.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100); w.writeframes(pcm.tobytes()); w.close()
    # chord-tone fit: raw vs tuned against the same chord plan
    def fit(path):
        tt, mm, _ = B.notes_from(path); v = ~np.isnan(mm)
        pcs = (np.round(mm[v]).astype(int) - tonic) % 12; ch = [B.CHORDS[pl[min(int(x // 2.0), len(pl) - 1)]["chord"]] for x in tt[v]]
        return round(100 * float(np.mean([p in c for p, c in zip(pcs, ch)])), 1), round(100 * float(np.isin(pcs, B.MAJOR).mean()), 1)
    raw_fit, tuned_fit = fit(src), fit(tw)
    # trim leading/trailing silence of the vocal for the mix
    s = parselmouth.Sound(tw); iv = s.to_intensity(); vals = iv.values[0]; xs = iv.xs(); loud = xs[vals > vals.max() - 35]
    a0, a1 = max(0, loud[0] - 0.15), min(s.xmax, loud[-1] + 0.2)
    fc = (f"[0:a]atrim=start={a0}:end={a1},asetpts=PTS-STARTPTS,aresample=44100,highpass=f=90,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3200:t=q:w=1:g=2,"
          "acompressor=threshold=-20dB:ratio=3:attack=8:release=160:makeup=2,apad=pad_dur=1.6,asplit[d][w];"
          "[w]aecho=0.8:0.88:35|80|150|240:0.28|0.22|0.16|0.1,lowpass=f=6500,volume=0.55[wet];[d][wet]amix=inputs=2:weights=1 0.7:normalize=0[voc];"
          f"[1:a]atrim=start={a0}:end={a1 + 1.6},asetpts=PTS-STARTPTS,aresample=44100,lowpass=f=5000,volume={info.get('bvol', 0.33)}[bk];"
          f"[voc][bk]amix=inputs=2:weights=1 1:normalize=0:duration=first,loudnorm=I=-15:TP=-1.5:LRA=8,afade=t=in:d=0.06,afade=t=out:st={a1 - a0 + 0.9}:d=0.7,aformat=channel_layouts=stereo[o]")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tw, "-i", f"v2/{sid}-backing.wav", "-filter_complex", fc, "-map", "[o]", "-c:a", "libmp3lame", "-b:a", "160k", f"v2/{sid}.mp3"], check=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"v2/{sid}.mp3", f"v2/{sid}-mix.wav"], check=True)
    qr, qt = Q.q(src), Q.q(tw)
    report[sid] = {"take": info["take"], "key_tonic_pc": int(tonic), "pitch": st, "chords": [w["chord"] for w in pl],
                   "melody_on_chord_tone_pct": {"raw": raw_fit[0], "tuned": tuned_fit[0]}, "melody_on_scale_pct": {"raw": raw_fit[1], "tuned": tuned_fit[1]},
                   "hnr_db": {"raw": qr["hnr_db"], "tuned": qt["hnr_db"]}, "jitter_pct": {"raw": qr["jitter_pct"], "tuned": qt["jitter_pct"]}}
    print(sid, json.dumps(report[sid]["pitch"]), "chordfit", raw_fit[0], "->", tuned_fit[0], "hnr", qr["hnr_db"], "->", qt["hnr_db"], flush=True)
json.dump(report, open("evidence/v2_report.json", "w"), indent=1, ensure_ascii=False)
