#!/bin/bash
cd /workspace/gemini4-live-demo/sing-lab
for id in ja ko br fr in mx ng id; do for v in Alnilam Kore Sadaltager; do
  [ "$id" = id ] && [ "$v" = Alnilam ] && continue
  echo "== $id $v"; node live.mjs $v v2-$id-$v - prompts/${id}_sys2.txt prompts/${id}_user.txt 2>&1 | cut -c1-160; sleep 8
done; done
echo ALLDONE
