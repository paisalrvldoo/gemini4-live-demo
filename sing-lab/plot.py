import sys, numpy as np, librosa, matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
files = sys.argv[2:]; fig, ax = plt.subplots(len(files), 1, figsize=(11, 2.3 * len(files)), sharex=False)
ax = np.atleast_1d(ax)
for a, p in zip(ax, files):
    y, sr = librosa.load(p, sr=16000); f0, vf, _ = librosa.pyin(y, fmin=70, fmax=900, sr=sr, frame_length=1024, hop_length=160)
    t = np.arange(len(f0)) * 160 / sr; m = np.where(vf, librosa.hz_to_midi(np.nan_to_num(f0, nan=100)), np.nan)
    a.plot(t, m, ".", ms=3); a.set_ylabel("MIDI"); a.set_title(p.split("/")[-1], fontsize=9); a.grid(alpha=.3)
plt.tight_layout(); plt.savefig(sys.argv[1], dpi=70)
