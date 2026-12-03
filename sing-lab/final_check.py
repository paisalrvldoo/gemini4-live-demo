import os, sys, json, base64, urllib.request, time
FIN = {"id":"id-Aoede","ja":"ja-Aoede","ko":"ko-Aoede","br":"br-Vindemiatrix","fr":"fr-Vindemiatrix","in":"in-Aoede","mx":"mx-Vindemiatrix-r2","ng":"ng-Vindemiatrix"}
res = {}
for sid, n in FIN.items():
    b = base64.b64encode(open(f"takes/{n}.wav","rb").read()).decode()
    q = ("Transcribe EVERY word you hear in this audio, in order, including anything that is not part of a song (spoken instructions, comments, humming syllables). Then say whether it is sung or spoken, "
         "and rate 1-10 how much it sounds like a real human singer. Reply as JSON: {\"every_word\":..., \"sung_or_spoken\":..., \"human_score\":..., \"issues\":...}")
    body = {"contents":[{"parts":[{"inline_data":{"mime_type":"audio/wav","data":b}},{"text":q}]}],"generationConfig":{"responseMimeType":"application/json"}}
    for attempt in range(3):
        req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", data=json.dumps(body).encode(), headers={"Content-Type":"application/json","x-goog-api-key":os.environ["GEMINI_API_KEY"]})
        try:
            r = json.load(urllib.request.urlopen(req, timeout=120)); t = r["candidates"][0]["content"]["parts"][0]["text"]; res[sid] = json.loads(t); break
        except Exception as e: res[sid] = {"err": str(e)[:80]}; time.sleep(8)
    j = res[sid]; j = j[0] if isinstance(j, list) and j else j
    print(sid, n, "|", j.get("sung_or_spoken"), j.get("human_score"), "|", str(j.get("every_word"))[:150], "|", str(j.get("issues"))[:80], flush=True); time.sleep(3)
json.dump(res, open("final_check.json","w"), ensure_ascii=False, indent=1)
