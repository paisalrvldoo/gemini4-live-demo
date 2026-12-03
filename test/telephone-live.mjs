// Headless Chrome against the REAL Live API: runs the telephone-game page, records video + screenshot.
// Usage: GEMINI_API_KEY=... node test/telephone-live.mjs <label> [langs] [sentence]
import {chromium} from "playwright-core"; import fs from "node:fs";
const [label = "run", langs = "ja,ar,fi,sw,ko,en", sentence] = process.argv.slice(2);
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"]});
fs.mkdirSync("test/video-tmp", {recursive: true});
const ctx = await b.newContext({viewport: {width: 860, height: 1000}, recordVideo: {dir: "test/video-tmp", size: {width: 860, height: 1000}}});
const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.goto("http://localhost:8080/telephone/"); await p.fill("#key", process.env.GEMINI_API_KEY); await p.fill("#langs", langs);
if (sentence) await p.fill("#sentence", sentence);
await p.waitForTimeout(800); const t = Date.now(); await p.click("#go");
let res; try { await p.waitForFunction(() => window.__tel && window.__tel.done, null, {timeout: 100000}); res = await p.evaluate(() => window.__tel); } catch (e) { res = {error: String(e).slice(0, 200), err: await p.textContent("#err")}; }
const pcm = await p.evaluate(() => { const enc = ch => { let n = 0; ch.forEach(c => n += c.length); const o = new Int16Array(n); let k = 0; ch.forEach(c => { o.set(c, k); k += c.length; }); let s = ""; const b = new Uint8Array(o.buffer); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }; return window.__pcm ? {speaker: enc(window.__pcm.speaker), hops: window.__pcm.hops.map(enc)} : null; });
const wav = b64 => { const pcm = Buffer.from(b64, "base64"), h = Buffer.alloc(44); h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); };
fs.mkdirSync("test/evidence", {recursive: true});
if (pcm) { fs.writeFileSync(`test/evidence/telephone-${label}-0-original.wav`, wav(pcm.speaker)); pcm.hops.forEach((x, i) => fs.writeFileSync(`test/evidence/telephone-${label}-${i + 1}-hop.wav`, wav(x))); }
await p.waitForTimeout(1500); await p.screenshot({path: `assets/telephone-${label}.png`, fullPage: true});
res.pageErrors = errs; res.wallS = (Date.now() - t) / 1000;
fs.mkdirSync("test/evidence", {recursive: true}); fs.writeFileSync(`test/evidence/telephone-${label}.json`, JSON.stringify(res, null, 2));
const v = await p.video().path(); await ctx.close(); fs.renameSync(v, `test/video-tmp/${label}.webm`); await b.close();
console.log(JSON.stringify(res, null, 2));
