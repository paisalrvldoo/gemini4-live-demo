#!/bin/bash
cd /workspace/gemini4-live-demo/sing-lab
for id in id ja ko br fr in mx ng; do
  lang=$(python3 -c "import json;print([s['lang'] for s in json.load(open('songs.json')) if s['id']=='$id'][0])")
  for v in Aoede Vindemiatrix; do
    echo "== $id $lang $v"; node live.mjs $v $id-$v - prompts/${id}_sys.txt prompts/${id}_user.txt 2>&1 | cut -c1-230; sleep 7
  done
done
echo ALLDONE
