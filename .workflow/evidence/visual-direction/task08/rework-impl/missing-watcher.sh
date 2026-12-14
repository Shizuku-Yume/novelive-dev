#!/bin/bash
# Continuously copy any missing.log appearing under /tmp/novelive-visual-workbench-*
# into the scratch dir before the test's finally-block deletes it.
out=/tmp/vd-08/rework-impl/missing-captured
mkdir -p "$out"
end=$((SECONDS + 900))
while [ $SECONDS -lt $end ]; do
  for f in /tmp/novelive-visual-workbench-*/missing.log; do
    [ -f "$f" ] || continue
    dir=$(basename "$(dirname "$f")")
    cp "$f" "$out/$dir.log" 2>/dev/null
  done
  sleep 2
done
