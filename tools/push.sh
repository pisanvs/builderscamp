#!/bin/bash
# Upload page assets to the live service. Usage: ./push.sh <version>
B=https://probe-production-2872e057.up.railway.app; K=$(cat /home/claude/bc/.upkey); V=$(date +%s)
cd /home/claude/bc/web/a
for f in *; do
  if [[ $f == *.js ]]; then sed "s/__V__/$V/g" "$f" > /tmp/up_$f; src=/tmp/up_$f; else src=$f; fi
  echo "$f $(curl -s -m 40 -X PUT -H "x-key: $K" --data-binary @"$src" $B/_up/$f)"
done
