# Gemini 4 Live demo

One HTML file (`docs/index.html`, no build step, no dependencies) that talks to the Gemini Live API from the browser:

- **Interpreter**: `gemini-4-live-translate`. Speak Indonesian, hear English (or another target language) while you talk.
- **Voice chat**: `gemini-4-live`. Talk to the model by voice or type a message and get audio back.

Bring your own free key from <https://aistudio.google.com/apikey>. The key goes from your browser straight to Google over a WebSocket. It is kept in `sessionStorage` (or `localStorage` if you tick "remember on this device") and is never sent anywhere else. Nothing here runs on a server.

Note: on the free tier, Google says your input and output may be used to improve its products. Don't say private things.

## Experiment: telephone game (`docs/telephone/`)

A sentence is read aloud by `gemini-4-live`, then passes through a chain of `gemini-4-live-translate` sessions that all run at the same time. Each hop hears only the previous hop's audio (24 kHz out, resampled to 16 kHz, fed in 100 ms chunks at real-time speed). Default chain: ja, ar, fi, sw, ko, en. Live: <https://paisalrvldoo.github.io/gemini4-live-demo/telephone/>

Real runs are in `test/evidence/telephone-run*.json` with recorded audio per hop, plus `assets/telephone-run3.png/.mp4/.gif`. `test/evidence/telephone-run4.json` is a run that hit the free-tier quota right after three back-to-back runs. Translators also stream near-silent frames while idle, so the page only counts frames with real energy as speech.

## Experiment: one star, eight countries (`docs/sing/`)

`gemini-4-live` sings the same two original lines in eight languages (Indonesia, Japan, South Korea, Brazil, France, India, Mexico, Nigeria), each with a regional style described in the prompt (genre and phrasing only, no singer names, no voice imitation). Live: <https://paisalrvldoo.github.io/gemini4-live-demo/sing/>

What the testing showed (details in `sing-lab/`):

- Google's docs describe Gemini 4 Live as conversational speech and don't promise singing. Prompted to sing, it does produce stepped, held pitches (see `docs/sing/pitch-evidence.png`: speaking glides, singing steps). It invents a new melody each take.
- It is unreliable. Of 36 takes, many were spoken, recited the prompt, ran for a minute, or truncated. The page uses the best takes. Voices used: Aoede and Vindemiatrix. Algieba did not sing in one try.
- Other free-tier models tried: `gemini-3.1-flash-tts-preview` held one pitch for the whole take (about 1 semitone range, a drone, not a melody). `gemini-3.8-flash-tts` with a singing tag was mostly speech-like. `gemini-2.5-pro-preview-tts` returned 429 on this key. Lyria 3.5 (made for songs with vocals) is listed as not available on the free tier, so I did not use it.
- Quality is honestly "AI voice singing". Tuning is loose. An AI listener (`gemini-3.5-flash-lite`) scored the same takes anywhere from 1 to 10 for "human", so I don't trust it. No human has rated them.
- Light polish only: high-pass, small EQ, compression, short reverb, loudness normalisation (`ffmpeg`, see `sing-lab/`). No backing track.
- The vocals are AI-generated. Label them as AI when sharing.

Scripts: `sing-lab/live.mjs` (take generator), `metrics.py` (pitch plateau check), `judge.py`/`final_check.py` (AI listener), `make_video.mjs` (caption frames). Medley video: `assets/sing-medley.mp4`.

### v2 (pitch-corrected + backing)

- Swept all 30 prebuilt voices on the Indonesian lines, then took extra takes with the strongest (Alnilam, Sadaltager, Kore). Picks were made with proxy metrics (Praat HNR, jitter, pitch stability) plus an AI-listener lyrics check. Three voices (Gacrux, Zephyr, Puck) sang lines from an existing Indonesian children's song instead of mine, so those takes were dropped.
- `sing-lab/tune.py` does gentle pitch correction to the detected major key (Praat PSOLA, vibrato kept). Average off-key distance dropped from about 27-38 cents to about 9-12 cents on all eight takes (`sing-lab/evidence/v2_report.json`, `docs/sing/v2.json`).
- `sing-lab/backing.py` builds a self-made backing (pad, plucked arpeggio, bass) whose chords follow the tuned melody. Melody-on-chord-tone went from 48-70% (raw) to 64-79% (tuned).
- Videos: `assets/sing-v2-short.mp4` (54 s, for X) and `assets/sing-v2-full.mp4` (2:39). v1 raw takes are still on the page behind the "v1: raw take" toggle.
- Still AI: the in-tune part is partly my processing, and nobody has rated it by ear.

## Run it

```bash
cd docs && python3 -m http.server 8080   # then open http://localhost:8080
```

Use headphones, otherwise the mic hears the translation. Mic access needs `localhost` or https.

## What it does

- Mic captured as 16 kHz mono 16-bit PCM, sent in 100 ms chunks (`audio/pcm;rate=16000`).
- Reply audio is 24 kHz PCM, queued and played gap-free. Barge-in (`interrupted`) stops playback.
- Live input and output transcripts.
- A latency readout measured in the browser (includes network):
  - Interpreter: first translated audio after you start speaking.
  - Voice chat: first audio after you stop speaking (local energy gate) or after you send text.

## Tests and evidence (`test/`)

| File | What |
| --- | --- |
| `live-test.mjs` | Node script against the real API. Text turn to `gemini-4-live`, optional `--tts` to have the model speak Indonesian and pipe that into `gemini-4-live-translate`. Saves JSON plus WAV output to `test/evidence/`. |
| `browser-live.mjs` | Headless Chrome drives the page against the real API with a fake mic file. |
| `mock-server.mjs`, `browser-smoke.mjs` | Local stand-in for the protocol (tone + canned text, not Gemini) for key-less smoke tests. |
| `evidence/` | Results from a real key. No key is stored. |

```bash
GEMINI_API_KEY=... node test/live-test.mjs --tts --label my-run
```

## Notes

- Models are in preview. Free-tier limits: 65,000 TPM for `gemini-4-live`, 20,000 TPM for `gemini-4-live-translate` (official pricing/rate-limit pages at time of writing).
- For a public production app, use ephemeral tokens instead of a raw key (see the Live API docs).
- `?endpoint=ws://...` overrides the WebSocket URL, used by the mock tests.
