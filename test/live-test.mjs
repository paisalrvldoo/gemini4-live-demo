// End-to-end check against the real Live API. Needs GEMINI_API_KEY (free AI Studio key is fine).
// Usage: GEMINI_API_KEY=... node test/live-test.mjs [--endpoint ws://localhost:8787] [--audio file.pcm]
// Writes evidence to test/evidence/<name>.json. The key is never printed or saved.
import fs from "node:fs";
const args = process.argv.slice(2);
const arg = n => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : null; };
const BASE = arg("endpoint") || "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";
const KEY = process.env.GEMINI_API_KEY || "";
const label = arg("label") || (arg("endpoint") ? "mock" : "live");
if (!KEY && !arg("endpoint")) { console.error("Set GEMINI_API_KEY (free key: https://aistudio.google.com/apikey)"); process.exit(2); }

function session(setup, onOpen) {
  return new Promise((resolve) => {
    const bufs = []; const ev = {setupMs: null, firstAudioMs: null, audioBytes: 0, inputText: "", outputText: "", closed: null, error: null};
    const ws = new WebSocket(BASE + "?key=" + encodeURIComponent(KEY));
    const t0 = performance.now(); let tSend = 0, done = false;
    const finish = () => { if (!done) { done = true; try { ws.close(); } catch {} Object.defineProperty(ev, "pcm24", {value: Buffer.concat(bufs), enumerable: false}); resolve(ev); } };
    const timer = setTimeout(() => { ev.error = ev.error || "timeout"; finish(); }, 25000);
    ws.onopen = () => ws.send(JSON.stringify(setup));
    ws.onerror = () => { ev.error = "ws error"; };
    ws.onclose = e => { ev.closed = {code: e.code, reason: (e.reason || "").slice(0, 200)}; clearTimeout(timer); finish(); };
    ws.onmessage = async e => {
      let t = e.data; if (t instanceof Blob) t = await t.text();
      const m = JSON.parse(t);
      if (m.setupComplete !== undefined) { ev.setupMs = Math.round(performance.now() - t0); tSend = performance.now(); onOpen(ws, () => { tSend = performance.now(); }); return; }
      const sc = m.serverContent; if (!sc) return;
      if (sc.inputTranscription) ev.inputText += sc.inputTranscription.text || "";
      if (sc.outputTranscription) ev.outputText += sc.outputTranscription.text || "";
      for (const p of (sc.modelTurn?.parts || [])) if (p.inlineData?.data) {
        if (ev.firstAudioMs === null) ev.firstAudioMs = Math.round(performance.now() - tSend);
        const bb = Buffer.from(p.inlineData.data, "base64"); bufs.push(bb); ev.audioBytes += bb.length;
      }
      if (sc.turnComplete) { clearTimeout(timer); setTimeout(finish, 300); }
    };
  });
}

function wav(pcm, rate) { const h = Buffer.alloc(44); h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); }
function saveWav(name, pcm) { if (pcm.length) { fs.mkdirSync(new URL("./evidence/", import.meta.url), {recursive: true}); fs.writeFileSync(new URL(`./evidence/${label}-${name}.wav`, import.meta.url), wav(pcm, 24000)); } }
const out = {label, when: new Date().toISOString(), endpoint: arg("endpoint") ? "custom" : "google", tests: {}};

// 1) text turn to gemini-4-live
out.tests.chat_text = await session({setup: {model: "models/gemini-4-live",
  generationConfig: {responseModalities: ["AUDIO"]}, outputAudioTranscription: {}}},
  (ws, mark) => { mark(); ws.send(JSON.stringify({realtimeInput: {text: "Say hello in one short sentence."}})); });

saveWav("chat_text-reply", out.tests.chat_text.pcm24 || Buffer.alloc(0));

// 1b) --tts: have gemini-4-live SPEAK an Indonesian sentence, then use it as the translate test input
let ttsPcm16 = null;
if (args.includes("--tts")) {
  const r = await session({setup: {model: "models/gemini-4-live", generationConfig: {responseModalities: ["AUDIO"]}, outputAudioTranscription: {}}},
    (ws, mark) => { mark(); ws.send(JSON.stringify({realtimeInput: {text: "Ucapkan persis kalimat ini dalam bahasa Indonesia, tanpa tambahan apa pun: Selamat pagi, hari ini saya mau belajar membuat aplikasi suara dengan Gemini."}})); });
  out.tests.tts_indonesian_source = r; saveWav("tts_indonesian_source", r.pcm24);
  const {execFileSync} = await import("node:child_process");
  const tmp = "/tmp/g4-tts24.pcm"; fs.writeFileSync(tmp, r.pcm24);
  ttsPcm16 = execFileSync("ffmpeg", ["-v", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", tmp, "-f", "s16le", "-ar", "16000", "-ac", "1", "-"], {maxBuffer: 1 << 28});
  ttsPcm16 = Buffer.concat([ttsPcm16, Buffer.alloc(16000 * 2 * 2)]); // 2 s of silence so the model can finish the utterance
}

// 2) audio into gemini-4-live-translate (needs raw 16 kHz mono s16le PCM)
const audioPath = arg("audio");
if (audioPath || ttsPcm16) {
  const pcm = ttsPcm16 || fs.readFileSync(audioPath);
  out.tests.translate_audio = await session({setup: {model: "models/gemini-4-live-translate",
    generationConfig: {responseModalities: ["AUDIO"], translationConfig: {targetLanguageCode: "en", echoTargetLanguage: false}},
    inputAudioTranscription: {}, outputAudioTranscription: {}}},
    async (ws, mark) => {
      mark();
      for (let i = 0; i < pcm.length; i += 3200) {          // 100 ms = 1600 samples = 3200 bytes
        ws.send(JSON.stringify({realtimeInput: {audio: {data: pcm.subarray(i, i + 3200).toString("base64"), mimeType: "audio/pcm;rate=16000"}}}));
        await new Promise(r => setTimeout(r, 100));
      }
      setTimeout(() => ws.close(), 5000); // translate is a continuous stream with no turnComplete: wait 5 s for the tail, then close
    });
  saveWav("translate_audio-out", out.tests.translate_audio.pcm24 || Buffer.alloc(0));
}
fs.mkdirSync(new URL("./evidence/", import.meta.url), {recursive: true});
const f = new URL(`./evidence/${label}.json`, import.meta.url);
fs.writeFileSync(f, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
