// gemini-4-live take generator. usage: node live.mjs <voice> <outname> <langcode|-> <sysfile> <textfile>
import fs from "node:fs";
const [voice, out, lang, sf, tf] = process.argv.slice(2);
const KEY = process.env.GEMINI_API_KEY;
const sys = fs.readFileSync(sf, "utf8").trim(), text = fs.readFileSync(tf, "utf8").trim();
const speechConfig = {voiceConfig: {prebuiltVoiceConfig: {voiceName: voice}}}; if (lang !== "-") speechConfig.languageCode = lang;
const setup = {setup: {model: "models/gemini-4-live", generationConfig: {responseModalities: ["AUDIO"], speechConfig},
  systemInstruction: {parts: [{text: sys}]}, outputAudioTranscription: {}}};
const ws = new WebSocket("wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=" + encodeURIComponent(KEY));
const bufs = []; let tr = "", t0 = 0, first = null, done = false;
const fin = () => { if (done) return; done = true; try { ws.close(); } catch {}
  const pcm = Buffer.concat(bufs); if (!pcm.length) { console.log("no audio", tr.slice(0, 100)); process.exit(1); }
  const h = Buffer.alloc(44); h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(`takes/${out}.wav`, Buffer.concat([h, pcm])); fs.writeFileSync(`takes/${out}.txt`, tr);
  console.log(`ok ${out} ${(pcm.length / 48000).toFixed(1)}s first=${first}ms transcript="${tr.slice(0, 90).replace(/\n/g, " ")}"`); process.exit(0); };
setTimeout(() => { console.log("timeout"); fin(); }, 45000);
ws.onopen = () => ws.send(JSON.stringify(setup));
ws.onclose = e => { if (!done && !bufs.length) { console.log("closed", e.code, (e.reason || "").slice(0, 160)); process.exit(1); } fin(); };
ws.onmessage = async e => { let t = e.data; if (t instanceof Blob) t = await t.text(); const m = JSON.parse(t);
  if (m.setupComplete !== undefined) { t0 = performance.now(); ws.send(JSON.stringify({realtimeInput: {text}})); return; }
  const sc = m.serverContent; if (!sc) return;
  if (sc.outputTranscription?.text) tr += sc.outputTranscription.text;
  for (const p of (sc.modelTurn?.parts || [])) if (p.inlineData?.data) { if (first === null) first = Math.round(performance.now() - t0); bufs.push(Buffer.from(p.inlineData.data, "base64")); }
  if (sc.turnComplete) setTimeout(fin, 400); };
