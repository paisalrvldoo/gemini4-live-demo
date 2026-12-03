// Headless Chrome, real API: loads the sing page, hits "Sing it" with the key from env, records transcript + screenshots.
import {chromium} from "playwright-core"; import fs from "node:fs";
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"]});
const p = await (await b.newContext({viewport: {width: 980, height: 1000}})).newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.goto("http://localhost:8080/sing/"); await p.waitForTimeout(500);
await p.screenshot({path: "assets/sing-page-top.png", fullPage: false});
await p.fill("#key", process.env.GEMINI_API_KEY); await p.click("#sing");
await p.waitForFunction(() => document.getElementById("st").textContent === "done" || document.getElementById("err").textContent, null, {timeout: 70000});
const res = {status: await p.textContent("#st"), transcript: await p.textContent("#tr"), err: await p.textContent("#err"), pageErrors: errs};
await p.locator("#sing").scrollIntoViewIfNeeded(); await p.screenshot({path: "assets/sing-page-live.png"});
fs.writeFileSync("test/evidence/sing-live-browser.json", JSON.stringify(res, null, 2)); console.log(JSON.stringify(res)); await b.close();
