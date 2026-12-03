# Gemini TTS (generateContent) take generator. Key from env, never printed.
# usage: python tts.py <model> <voice> <outname> <langcode|-> <promptfile> <textfile>
import os, sys, json, base64, urllib.request, wave, time
model, voice, out, lang, pf, tf = sys.argv[1:7]
key = os.environ["GEMINI_API_KEY"]
prompt = open(pf).read().strip(); text = open(tf).read().strip()
body = {"contents": [{"parts": [{"text": (prompt + "\n\n" + text) if prompt else text}]}],
        "generationConfig": {"responseModalities": ["AUDIO"],
          "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}
if lang != "-": body["generationConfig"]["speechConfig"]["languageCode"] = lang
req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": key})
t = time.time()
try:
    r = json.load(urllib.request.urlopen(req, timeout=120))
except urllib.error.HTTPError as e:
    msg = json.loads(e.read().decode()).get("error", {}).get("message", "")[:200]; print("HTTP", e.code, msg); sys.exit(1)
pcm = b""
for c in r.get("candidates", []):
    for p in c.get("content", {}).get("parts", []):
        if "inlineData" in p: pcm += base64.b64decode(p["inlineData"]["data"])
if not pcm: print("no audio", json.dumps(r)[:300]); sys.exit(1)
w = wave.open(f"takes/{out}.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(pcm); w.close()
print(f"ok {out} {len(pcm)/48000:.1f}s in {time.time()-t:.1f}s")
