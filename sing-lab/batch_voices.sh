#!/bin/bash
cd /workspace/gemini4-live-demo/sing-lab
for v in Aoede Sulafat Leda Vindemiatrix Achernar Algieba Charon; do
  node live.mjs $v en2-$v - prompts/en_sing_sys.txt prompts/en2_user.txt; sleep 8
done
