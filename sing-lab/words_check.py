# AI listener: transcribe every word + sung/spoken. usage: python words_check.py out.json take1 take2 ...
import os, sys, json, base64, urllib.request, time
res = {}
for n in sys.argv[2:]:
    b = base64.b64encode(open(f"takes/{n}.wav", "rb").read()).decode()
    q = ("Transcribe EVERY word you hear, in order, including anything that is not song lyrics (spoken instructions, comments). Then: is it sung or spoken? "
         "Reply JSON: {\"every_word\":..., \"sung_or_spoken\":..., \"non_lyric_speech\": true|false}")
    body = {"contents": [{"parts": [{"inline_data": {"mime_type": "audio/wav", "data": b}}, {"text": q}]}], "generationConfig": {"responseMimeType": "application/json"}}
    for a in range(3):
        try:
            req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]})
            j = json.loads(json.load(urllib.request.urlopen(req, timeout=120))["candidates"][0]["content"]["parts"][0]["text"]); j = j[0] if isinstance(j, list) else j; res[n] = j; break
        except Exception as e: res[n] = {"err": str(e)[:60]}; time.sleep(8)
    j = res[n]; print(n, "|", j.get("sung_or_spoken"), "| nonlyric:", j.get("non_lyric_speech"), "|", str(j.get("every_word"))[:140], flush=True); time.sleep(3)
json.dump(res, open(sys.argv[1], "w"), ensure_ascii=False, indent=1)
