// Edit-list video builder. usage: node make_video2.mjs <edit.json> <out.mp4>
// edit.json: {"hook": "...", "segments":[{"sid":"br","from":0,"to":17.2,"lines":"both"|"first"}], "end": true}
import {chromium} from "playwright-core"; import fs from "node:fs"; import {execFileSync} from "node:child_process";
const [editPath, outPath] = process.argv.slice(2); const E = JSON.parse(fs.readFileSync(editPath));
const TM = JSON.parse(fs.readFileSync("v2/timing.json")); const XF = 0.35;
const S = Object.fromEntries([
 ["id",{flag:"🇮🇩",c:"Indonesia",style:"pop ballad",l:["Bintang kecil di langit malam,","terangi aku hingga fajar datang."],g:"Little star in the night sky, light me up until dawn comes."}],
 ["ja",{flag:"🇯🇵",c:"Japan",style:"ballad",l:["夜空の小さな星よ、","朝がくるまで 照らしておくれ。"],g:"Little star of the night sky, shine on me until morning comes."}],
 ["ko",{flag:"🇰🇷",c:"South Korea",style:"ballad",l:["밤하늘 작은 별아,","아침이 올 때까지 나를 비춰 줘."],g:"Little star in the night sky, light me up until morning comes."}],
 ["br",{flag:"🇧🇷",c:"Brazil",style:"bossa nova",l:["Estrelinha lá no céu,","brilha pra mim até o amanhecer."],g:"Little star up in the sky, shine for me until sunrise."}],
 ["fr",{flag:"🇫🇷",c:"France",style:"chanson",l:["Petite étoile dans la nuit,","brille pour moi jusqu'au matin."],g:"Little star in the night, shine for me until morning."}],
 ["in",{flag:"🇮🇳",c:"India",style:"Hindi film-song",l:["नन्हे तारे, रात के आसमान में,","भोर होने तक मेरे लिए जगमगाना।"],g:"Little star in the night sky, sparkle for me until dawn."}],
 ["mx",{flag:"🇲🇽",c:"Mexico",style:"bolero",l:["Estrellita en la noche,","brilla para mí hasta el amanecer."],g:"Little star in the night, shine for me until sunrise."}],
 ["ng",{flag:"🇳🇬",c:"Nigeria",style:"Afro-pop / highlife",l:["Small star wey dey for night sky,","shine for me till morning come."],g:"Small star in the night sky, shine for me till morning comes."}]]);
const order = E.segments.map(s => s.sid);
const css = `*{box-sizing:border-box}body{margin:0;width:1280px;height:720px;background:radial-gradient(900px 500px at 15% 0,#1b2b52,transparent 60%),radial-gradient(800px 500px at 100% 0,#3a1a40,transparent 55%),#0b0d12;color:#e9edf5;font-family:'Noto Sans','Noto Sans CJK SC','Noto Sans Devanagari','Noto Sans KR','Noto Color Emoji',sans-serif;position:relative;overflow:hidden}
.top{position:absolute;left:50px;right:50px;top:28px;display:flex;justify-content:space-between;align-items:center;font-size:24px;color:#8b95a8}.top b{color:#e9edf5;font-size:28px}
.prog{display:flex;gap:10px;font-size:26px}.prog span{opacity:.3}.prog span.on{opacity:1;transform:scale(1.25)}
.mid{position:absolute;left:50px;right:50px;top:100px;text-align:center}.flag{font-size:92px;line-height:1.1}.cn{font-size:40px;font-weight:700;margin-top:4px}.st{font-size:22px;color:#5eead4;margin-top:2px}
.l{font-size:50px;line-height:1.25;margin-top:22px;opacity:.35}.l.on{opacity:1}.gl{font-size:24px;color:#8b95a8;margin-top:18px}
.hook{position:absolute;left:0;right:0;top:0;bottom:0;background:rgba(11,13,18,.82);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.hook .h1{font-size:64px;font-weight:800;letter-spacing:-.02em;line-height:1.1}.hook .h2{font-size:30px;color:#5eead4;margin-top:18px}
.foot{position:absolute;left:50px;right:50px;bottom:22px;display:flex;justify-content:space-between;font-size:20px;color:#8b95a8}`;
const head = sid => `<div class="top"><b>${E.title || "Gemini 4 Live sings"}</b><div class="prog">${order.map(k => `<span class="${k === sid ? "on" : ""}">${S[k].flag}</span>`).join("")}</div></div>`;
const foot = `<div class="foot"><span>AI-generated vocals · gemini-4-live · pitch-corrected, self-made backing</span><span>paisalrvldoo.github.io/gemini4-live-demo/sing</span></div>`;
const frame = (sid, act, lines, hook) => { const s = S[sid]; const l2 = lines === "first" ? "" : `<div class="l ${act === 1 ? "on" : ""}">${s.l[1]}</div>`;
  return `<style>${css}</style>${head(sid)}<div class="mid"><div class="flag">${s.flag}</div><div class="cn">${s.c}</div><div class="st">${s.style}</div><div class="l ${act === 0 ? "on" : ""}">${s.l[0]}</div>${l2}<div class="gl">${s.g}</div></div>${foot}${hook ? `<div class="hook"><div class="h1">${hook[0]}</div><div class="h2">${hook[1]}</div></div>` : ""}`; };
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"]});
const p = await (await b.newContext({viewport: {width: 1280, height: 720}})).newPage();
fs.mkdirSync("video-src/v2", {recursive: true}); let fi = 0; const list = []; const shot = async html => { const f = `video-src/v2/f${fi++}.png`; await p.setContent(html); await p.waitForTimeout(120); await p.screenshot({path: f}); return f; };
const parts = [];
for (let i = 0; i < E.segments.length; i++) {
  const g = E.segments[i]; const tm = TM[g.sid]; const from = g.from ?? 0; const to = g.to ?? (g.lines === "first" ? tm.split + 0.25 : tm.dur);
  const len = to - from - (i < E.segments.length - 1 ? XF : 0); let rel = Math.min(len, Math.max(0.5, tm.split - from));
  const hook = i === 0 && E.hook ? E.hook : null; const hookT = hook ? Math.min(E.hookSec || 2.6, rel) : 0;
  if (hook) list.push([await shot(frame(g.sid, 0, g.lines, hook)), hookT]);
  if (g.lines === "first") list.push([await shot(frame(g.sid, 0, g.lines)), len - hookT]);
  else { list.push([await shot(frame(g.sid, 0, g.lines)), rel - hookT]); list.push([await shot(frame(g.sid, 1, g.lines)), len - rel]); }
  parts.push({f: `v2/${g.sid}-mix.wav`, from, to, fadeOut: g.lines === "first"});
}
const endHtml = `<style>${css}</style><div class="mid" style="top:200px"><div class="cn" style="font-size:52px">${E.endTitle || "One star, eight countries"}</div><div class="st" style="font-size:28px;margin-top:14px">gemini-4-live · free tier · AI-generated vocals</div><div class="l on" style="font-size:36px;margin-top:40px">paisalrvldoo.github.io/gemini4-live-demo/sing</div><div class="gl">Make it sing your own lyrics with a free AI Studio key</div></div>`;
list.push([await shot(endHtml), 3]); await b.close();
fs.writeFileSync("video-src/v2/list.txt", list.map(([f, d]) => `file '${f.replace("video-src/v2/", "")}'\nduration ${d.toFixed(3)}`).join("\n") + `\nfile '${list[list.length - 1][0].replace("video-src/v2/", "")}'\n`);
// audio: trim each part, fade cut lines, crossfade chain, pad for end card
const ins = parts.flatMap(x => ["-i", x.f]); let fc = parts.map((x, i) => `[${i}:a]atrim=start=${x.from}:end=${x.to},asetpts=PTS-STARTPTS${x.fadeOut ? `,afade=t=out:st=${(x.to - x.from - 0.45).toFixed(2)}:d=0.45` : ""}[p${i}]`).join(";");
let prev = "[p0]"; for (let i = 1; i < parts.length; i++) { fc += `;${prev}[p${i}]acrossfade=d=${XF}:c1=tri:c2=tri[x${i}]`; prev = `[x${i}]`; }
fc += `;${prev}apad=pad_dur=3.2,loudnorm=I=-15:TP=-1.5:LRA=9[a]`;
execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...ins, "-filter_complex", fc, "-map", "[a]", "-ar", "44100", "video-src/v2/audio.wav"]);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "video-src/v2/list.txt", "-i", "video-src/v2/audio.wav", "-filter_complex",
  "[0:v]fps=25,format=rgb24,split[b1][b2];[b2]crop=1100:150:90:520[reg];[1:a]showfreqs=s=1100x150:mode=bar:fscale=log:ascale=log:win_size=4096:overlap=0.75:averaging=4:colors=cyan:rate=25,format=rgb24[w];[reg][w]blend=all_mode=lighten[bl];[b1][bl]overlay=90:520,format=yuv420p[v]",
  "-map", "[v]", "-map", "1:a", "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", outPath]);
console.log("ok", outPath, execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration,size", "-of", "csv=p=0", outPath]).toString().trim());
