#!/bin/bash
cd /workspace/gemini4-live-demo/sing-lab
run() { echo "== $1 $2"; node live.mjs $2 $1-$2-r2 - prompts/$1_sys2.txt prompts/$1_user.txt 2>&1 | cut -c1-200; sleep 7; }
run br Aoede; run br Leda; run mx Aoede; run mx Leda; run mx Vindemiatrix; run ng Leda; run ng Aoede; run ko Leda; run ko Aoede
echo ALLDONE
