#!/bin/bash
# Spawn 6 concurrent -displayfd Xvfbs, capture the display numbers they report
rm -f /tmp/vd-08/landing2/dfd-*.out
for i in 1 2 3 4 5 6; do
  (Xvfb -displayfd 1 -screen 0 1920x1080x24 -nolisten tcp 2>/dev/null | head -1 > /tmp/vd-08/landing2/dfd-$i.out) &
done
wait
echo "reported display numbers:"
for i in 1 2 3 4 5 6; do echo -n "$i: "; cat /tmp/vd-08/landing2/dfd-$i.out 2>/dev/null; done
