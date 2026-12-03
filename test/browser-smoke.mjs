// Headless Chrome smoke test of docs/index.html against the mock server (no real key needed).
// Usage: node test/browser-smoke.mjs <fake-mic.wav>
import {chromium} from "playwright-core";
const wav = process.argv[2];
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", headless: true, args: [
  "--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${wav}`, "--autoplay-policy=no-user-gesture-required"]});
const ctx = await b.newContext({viewport: {width: 1000, height: 900}, permissions: ["microphone"]});
const p = await ctx.newPage(); const logs = [];
p.on("console", m => logs.push(m.text())); p.on("pageerror", e => logs.push("PAGEERROR " + e.message));
await p.goto("http://localhost:8080/?endpoint=" + encodeURIComponent("ws://localhost:8787"));
await p.screenshot({path: "assets/ui-idle.png"});
const res = {};
// interpreter mode
await p.click("#mic"); await p.waitForFunction(() => window.__g4.hist.length > 0, null, {timeout: 15000});
await p.waitForTimeout(800);
res.interp = {latency: await p.textContent("#latnum"), left: await p.textContent("#left"), right: await p.textContent("#right"), status: await p.textContent("#status")};
await p.screenshot({path: "assets/ui-mock-interpreter.png"});
await p.click("#mic");
// chat mode with typed text
await p.click("#tab-chat"); await p.click("#mic"); await p.waitForFunction(() => window.__g4.ready);
await p.fill("#txt", "hi"); await p.click("#send");
await p.waitForFunction(() => window.__g4.hist.length > 0, null, {timeout: 10000}); await p.waitForTimeout(600);
res.chat = {latency: await p.textContent("#latnum"), right: await p.textContent("#right")};
await p.screenshot({path: "assets/ui-mock-chat.png"});
res.errors = logs.filter(l => /PAGEERROR|Uncaught/.test(l));
console.log(JSON.stringify(res, null, 2)); await b.close();
