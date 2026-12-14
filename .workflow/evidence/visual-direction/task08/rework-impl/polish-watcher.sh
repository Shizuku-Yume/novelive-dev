#!/bin/bash
out=/tmp/vd-08/rework-impl/polish-missing
mkdir -p "$out"
end=$((SECONDS + 1500))
while [ $SECONDS -lt $end ]; do
  for f in /tmp/novelive-polish-journey-*/missing.log /tmp/polish-journey-*/missing.log; do
    [ -f "$f" ] || continue
    dir=$(basename "$(dirname "$f")")
    cp "$f" "$out/$dir.log" 2>/dev/null
  done
  sleep 2
done
