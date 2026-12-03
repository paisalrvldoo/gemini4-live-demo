// Builds frames (Chrome) for the medley video. Timing from timing.json + polished durations. Run: node make_video.mjs
import {chromium} from "playwright-core"; import fs from "node:fs"; import {execFileSync} from "node:child_process";
const T = JSON.parse(fs.readFileSync("timing.json")); const XFADE = 0.5;
const S = [
 {id:"id",flag:"🇮🇩",c:"Indonesia",style:"pop ballad",l:["Bintang kecil di langit malam,","terangi aku hingga fajar datang."],g:"Little star in the night sky, light me up until dawn comes."},
 {id:"ja",flag:"🇯🇵",c:"Japan",style:"ballad",l:["夜空の小さな星よ、","朝がくるまで 照らしておくれ。"],g:"Little star of the night sky, shine on me until morning comes."},
 {id:"ko",flag:"🇰🇷",c:"South Korea",style:"ballad",l:["밤하늘 작은 별아,","아침이 올 때까지 나를 비춰 줘."],g:"Little star in the night sky, light me up until morning comes."},
 {id:"br",flag:"🇧🇷",c:"Brazil",style:"bossa nova",l:["Estrelinha lá no céu,","brilha pra mim até o amanhecer."],g:"Little star up in the sky, shine for me until sunrise."},
 {id:"fr",flag:"🇫🇷",c:"France",style:"chanson",l:["Petite étoile dans la nuit,","brille pour moi jusqu'au matin."],g:"Little star in the night, shine for me until morning."},
 {id:"in",flag:"🇮🇳",c:"India",style:"Hindi film-song",l:["नन्हे तारे, रात के आसमान में,","भोर होने तक मेरे लिए जगमगाना।"],g:"Little star in the night sky, sparkle for me until dawn."},
 {id:"mx",flag:"🇲🇽",c:"Mexico",style:"bolero",l:["Estrellita en la noche,","brilla para mí hasta el amanecer."],g:"Little star in the night, shine for me until sunrise."},
 {id:"ng",flag:"🇳🇬",c:"Nigeria",style:"Afro-pop / highlife",l:["Small star wey dey for night sky,","shine for me till morning come."],g:"Small star in the night sky, shine for me till morning comes."}];
const dur = id => parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `polished/${id}.wav`]).toString());
const css = `*{box-sizing:border-box}body{margin:0;width:1280px;height:720px;background:radial-gradient(900px 500px at 15% 0,#1b2b52,transparent 60%),radial-gradient(800px 500px at 100% 0,#3a1a40,transparent 55%),#0b0d12;color:#e9edf5;font-family:'Noto Sans','Noto Sans CJK SC','Noto Sans Devanagari','Noto Sans KR','Noto Color Emoji',sans-serif;position:relative;overflow:hidden}
.top{position:absolute;left:50px;right:50px;top:28px;display:flex;justify-content:space-between;align-items:center;font-size:24px;color:#8b95a8}
.top b{color:#e9edf5;font-size:28px}.prog{display:flex;gap:10px;font-size:26px}.prog span{opacity:.3}.prog span.on{opacity:1;filter:none;transform:scale(1.25)}
.mid{position:absolute;left:50px;right:50px;top:100px;text-align:center}
.flag{font-size:92px;line-height:1.1}.cn{font-size:40px;font-weight:700;margin-top:4px}.st{font-size:22px;color:#5eead4;margin-top:2px}
.l{font-size:50px;line-height:1.25;margin-top:22px;opacity:.35;transition:none}.l.on{opacity:1}.l1{margin-top:26px}
.gl{font-size:24px;color:#8b95a8;margin-top:18px}
.foot{position:absolute;left:50px;right:50px;bottom:22px;display:flex;justify-content:space-between;font-size:20px;color:#8b95a8}`;
const head = i => `<div class="top"><b>Gemini 4 Live sings</b><div class="prog">${S.map((s, k) => `<span class="${k === i ? "on" : ""}">${s.flag}</span>`).join("")}</div></div>`;
const foot = `<div class="foot"><span>AI-generated vocals · gemini-4-live</span><span>paisalrvldoo.github.io/gemini4-live-demo/sing</span></div>`;
const frame = (i, active) => { const s = S[i]; return `<style>${css}</style>${head(i)}<div class="mid"><div class="flag">${s.flag}</div><div class="cn">${s.c}</div><div class="st">${s.style}</div><div class="l l1 ${active === 0 ? "on" : active === 2 ? "on" : ""}">${s.l[0]}</div><div class="l ${active >= 1 ? "on" : ""}">${s.l[1]}</div><div class="gl">${s.g}</div></div>${foot}`; };
const end = `<style>${css}</style><div class="mid" style="top:210px"><div class="cn" style="font-size:54px">One star, eight countries</div><div class="st" style="font-size:30px;margin-top:14px">sung by gemini-4-live</div><div class="l on" style="font-size:36px;margin-top:40px">paisalrvldoo.github.io/gemini4-live-demo/sing</div><div class="gl">Make it sing your own lyrics with a free AI Studio key</div></div>${foot}`;
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"]});
const p = await (await b.newContext({viewport: {width: 1280, height: 720}})).newPage();
const shot = async (html, f) => { await p.setContent(html); await p.waitForTimeout(150); await p.screenshot({path: f}); };
const list = []; const durs = []; let total = 0;
for (let i = 0; i < S.length; i++) {
  const d = dur(S[i].id), t = T[S[i].id], s0 = Math.max(0, t.start - 0.1);
  let split = (t.split ?? 0) - s0; const act = Math.max(0.1, t.end - s0 + 0.15);
  if (!(split / act > 0.35 && split / act < 0.65)) split = act * 0.5;
  const segLen = i < S.length - 1 ? d - XFADE : d;       // overlap handled by acrossfade
  await shot(frame(i, 0), `video-src/f${i}a.png`); await shot(frame(i, 1), `video-src/f${i}b.png`);
  list.push([`video-src/f${i}a.png`, split], [`video-src/f${i}b.png`, segLen - split]); durs.push(d); total += segLen;
}
await shot(end, "video-src/end.png"); list.push(["video-src/end.png", 3.5]);
fs.writeFileSync("video-src/list.txt", list.map(([f, d]) => `file '${f.replace("video-src/", "")}'\nduration ${d.toFixed(3)}`).join("\n") + `\nfile 'end.png'\n`);
fs.writeFileSync("video-src/durs.json", JSON.stringify({durs, total})); await b.close(); console.log("frames ok, audio total ≈", total.toFixed(1));
