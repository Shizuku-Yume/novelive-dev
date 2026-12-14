#!/bin/bash
# Probe the live polish run's project.db every 5s, logging candidate/card state.
out=/tmp/vd-08/rework-impl/polish-probe.log
: > "$out"
end=$((SECONDS + 1100))
while [ $SECONDS -lt $end ]; do
  for db in /tmp/novelive-polish-journey-*/projects/*/project.db; do
    [ -f "$db" ] || continue
    python3 - "$db" >> "$out" 2>/dev/null <<'PYEOF'
import sqlite3, sys, time
try:
    db = sqlite3.connect(f"file:{sys.argv[1]}?mode=ro", uri=True)
    cards = db.execute("SELECT card_id, status FROM visual_card").fetchall()
    cands = db.execute("SELECT card_id, costume_id, version, COUNT(*) FROM visual_candidate GROUP BY card_id, costume_id, version").fetchall()
    print(f"{time.strftime('%H:%M:%S')} cards={cards} cands={cands}")
except Exception as e:
    print(f"{time.strftime('%H:%M:%S')} err {str(e)[:60]}")
PYEOF
  done
  sleep 5
done
