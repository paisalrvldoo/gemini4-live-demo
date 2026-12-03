#!/bin/bash
cd /workspace/gemini4-live-demo/sing-lab
for v in Zephyr Puck Charon Kore Fenrir Leda Orus Aoede Callirrhoe Autonoe Enceladus Iapetus Umbriel Algenib Despina Erinome Laomedeia Achernar Algieba Schedar Gacrux Pulcherrima Achird Zubenelgenubi Vindemiatrix Sadachbia Sadaltager Sulafat Alnilam Rasalgethi; do
  echo "== $v"; node live.mjs $v vs-id-$v - prompts/id_sys2.txt prompts/id_user.txt 2>&1 | cut -c1-180; sleep 9
done
echo ALLDONE
