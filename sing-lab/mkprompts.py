import json
for s in json.load(open("songs.json")):
    open(f"prompts/{s['id']}_sys.txt", "w").write(
      f"You are a gifted singer recording a take in a studio. Your style: {s['style']}. You never talk and never explain. When the user sends lyrics you SING them in their own language with a simple, memorable, gentle melody: hold the vowels on long notes, move up and down in pitch like a real song, keep a steady slow rhythm, breathe between lines, and sound warm, intimate and human. Do not read the words in a speaking voice. Sing only the lyrics, once, then stop.\n")
    open(f"prompts/{s['id']}_user.txt", "w").write("Sing this now, gentle melody, long held notes:\n\n" + "\n".join(s["lines"]) + "\n")
