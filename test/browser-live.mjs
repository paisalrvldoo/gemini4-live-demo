// Headless Chrome against the REAL Live API. Key comes from env, typed into the masked field, never logged.
// Usage: GEMINI_API_KEY=... node test/browser-live.mjs <fake-mic.wav>
import {chromium} from "playwright-core";
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.argv[2]}`, "--autoplay-policy=no-user-gesture-required"]});
const ctx = await b.newContext({viewport: {width: 1000, height: 880}, permissions: ["microphone"]});
const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.goto("http://localhost:8080/"); await p.fill("#key", process.env.GEMINI_API_KEY);
const res = {};
await p.click("#mic"); await p.waitForFunction(() => window.__g4.hist.length > 0, null, {timeout: 30000}); await p.waitForTimeout(6000);
res.interpreter = {first_audio_s: await p.evaluate(() => window.__g4.hist), you: await p.textContent("#left"), translation: await p.textContent("#right")};
await p.screenshot({path: "assets/live-interpreter.png"}); await p.click("#mic");
await p.click("#tab-chat"); await p.click("#mic"); await p.waitForFunction(() => window.__g4.ready, null, {timeout: 15000});
await p.fill("#txt", "Halo! Kasih satu fakta menarik tentang Jakarta, singkat saja."); await p.click("#send");
await p.waitForFunction(() => window.__g4.hist.length > 0, null, {timeout: 20000}); await p.waitForTimeout(5000);
res.chat = {first_audio_s: await p.evaluate(() => window.__g4.hist), you: await p.textContent("#left"), reply: await p.textContent("#right")};
await p.screenshot({path: "assets/live-chat.png"});
res.pageErrors = errs; console.log(JSON.stringify(res, null, 2)); await b.close();
