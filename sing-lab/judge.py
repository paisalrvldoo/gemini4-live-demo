# AI second opinion (not a human ear): ask a Gemini text model with audio understanding to describe the take. Key from env.
import os, sys, json, base64, urllib.request
model = os.environ.get("JUDGE_MODEL", "gemini-3.8-flash")
def judge(path, lyrics_hint=""):
    b = base64.b64encode(open(path, "rb").read()).decode()
    q = ("Listen to this audio. Reply with strict JSON only: {\"sung_or_spoken\": \"sung|chanted|spoken\", \"melodic_pitch_changes\": 1-10, "
         "\"sounds_human_vs_synthetic\": 1-10 (10 = indistinguishable from a human singer), \"timbre_notes\": short, \"artifacts\": short, \"lyrics_heard\": transcription}. "
         + (f"Intended lyrics: {lyrics_hint}" if lyrics_hint else ""))
    body = {"contents": [{"parts": [{"inline_data": {"mime_type": "audio/wav", "data": b}}, {"text": q}]}], "generationConfig": {"responseMimeType": "application/json"}}
    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent", data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]})
    try: r = json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e: return {"error": e.code, "msg": json.loads(e.read().decode()).get("error", {}).get("message", "")[:120]}
    t = r["candidates"][0]["content"]["parts"][0]["text"]
    try: return json.loads(t)
    except Exception: return {"raw": t[:300]}
if __name__ == "__main__":
    for p in sys.argv[1:]: print(os.path.basename(p), json.dumps(judge(p), ensure_ascii=False))
