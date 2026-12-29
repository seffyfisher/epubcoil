#!/usr/bin/env bash
# Post-deploy smoke check. Usage: smoke.sh [BASE_URL] [EXPECTED_DEPLOY_JSON_SUBSTRING]
# Waits (up to ~10 min) until /deploy.json shows the expected build, then checks key URLs.
set -uo pipefail
BASE=${1:-https://epub.co.il}; EXPECT=${2:-}
if [ -n "$EXPECT" ]; then
  for i in $(seq 1 60); do
    curl -fsS "$BASE/deploy.json?t=$RANDOM$i" 2>/dev/null | grep -q "$EXPECT" && { echo "live build matches $EXPECT"; break; }
    [ "$i" = 60 ] && { echo "SMOKE FAILED: live deploy.json never showed $EXPECT"; exit 1; }
    sleep 10
  done
fi
bad=0
for u in / /cover-studio /reader/ /writer/ /hebrew.epub /writer/sw.js /reader/sw.js /writer/manifest.webmanifest /sitemap-0.xml /basics/; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE$u?smoke=$RANDOM")
  echo "$code $u"; [ "$code" = 200 ] || bad=1
done
[ $bad = 0 ] && echo "SMOKE OK" || { echo "SMOKE FAILED"; exit 1; }
