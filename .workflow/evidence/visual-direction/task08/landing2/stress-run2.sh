#!/bin/bash
for i in $(seq 1 32); do yes > /dev/null & done
LOADPIDS=$(jobs -p)
sleep 1
/home/shizuku/Project/Novelive-omp-artifacts/visual-direction-2026-12-06/headless npx playwright test tests/e2e/m4-window-state.spec.ts tests/e2e/m4-single-instance.spec.ts tests/e2e/m4-gate.spec.ts tests/e2e/m0-ui-shell.spec.ts tests/e2e/m3-text.spec.ts > /tmp/vd-08/landing2/ws-stress2.log 2>&1
echo "exit=$?"
kill $LOADPIDS 2>/dev/null
grep -a 'passed\|failed' /tmp/vd-08/landing2/ws-stress2.log | tail -2
grep -a -A6 '1) tests' /tmp/vd-08/landing2/ws-stress2.log | head -8
