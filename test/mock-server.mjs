// Minimal stand-in for the Live API so the page and CLI can be smoke-tested WITHOUT a key.
// It is NOT Gemini: it answers with a synthetic tone and canned transcripts. Dev dependency: ws.
import {WebSocketServer} from "ws";
const wss = new WebSocketServer({port: 8787});
function tone(sec = 1.2) { const n = 24000 * sec, b = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 24000 * 2 * Math.PI * 440) * 6000 * Math.min(1, (n - i) / 4000)), i * 2); return b.toString("base64"); }
wss.on("connection", ws => {
  let chunks = 0, answered = false, model = "";
  ws.on("message", raw => {
    const m = JSON.parse(raw.toString());
    if (m.setup) { model = m.setup.model; ws.send(JSON.stringify({setupComplete: {}})); return; }
    const ri = m.realtimeInput; if (!ri) return;
    if (ri.text) { setTimeout(() => reply(ws, "Hello there! (mock)", ri.text), 350); return; }
    if (ri.audio && ++chunks === 12 && !answered) { answered = true; setTimeout(() => { reply(ws, model.includes("translate") ? "Good morning, how are you today? (mock)" : "I heard you. (mock)", "selamat pagi, apa kabar? (mock)"); }, 400); }
  });
});
function reply(ws, out, inp) {
  const send = o => ws.readyState === 1 && ws.send(JSON.stringify(o));
  send({serverContent: {inputTranscription: {text: inp}}});
  send({serverContent: {modelTurn: {parts: [{inlineData: {mimeType: "audio/pcm;rate=24000", data: tone()}}]}}});
  send({serverContent: {outputTranscription: {text: out}}});
  send({serverContent: {turnComplete: true}});
}
console.log("mock Live API on ws://localhost:8787");
