# Gemini 4 Live demo

One HTML file (`docs/index.html`, no build step, no dependencies) that talks to the Gemini Live API from the browser:

- **Interpreter**: `gemini-4-live-translate`. Speak Indonesian, hear English (or another target language) while you talk.
- **Voice chat**: `gemini-4-live`. Talk to the model by voice or type a message and get audio back.

Bring your own free key from <https://aistudio.google.com/apikey>. The key goes from your browser straight to Google over a WebSocket. It is kept in `sessionStorage` (or `localStorage` if you tick "remember on this device") and is never sent anywhere else. Nothing here runs on a server.

Note: on the free tier, Google says your input and output may be used to improve its products. Don't say private things.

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
