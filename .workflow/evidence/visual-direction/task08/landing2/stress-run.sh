#!/bin/bash
# saturate all 16 cores, then run the spec
for i in $(seq 1 16); do yes > /dev/null & done
LOADPIDS=$(jobs -p)
sleep 1
/home/shizuku/Project/Novelive-omp-artifacts/visual-direction-2026-12-06/headless npx playwright test tests/e2e/m4-window-state.spec.ts > /tmp/vd-08/landing2/ws-stress.log 2>&1
echo "exit=$?"
kill $LOADPIDS 2>/dev/null
grep -a 'passed\|failed' /tmp/vd-08/landing2/ws-stress.log | tail -2
