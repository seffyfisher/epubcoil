#!/usr/bin/env bash
# DAISY Ace on every QA export (run after the corpus suite). Needs @daisy/ace; uses Playwright's Chromium.
set -euo pipefail
DIR=${QA_OUT:-artifacts/qa}/corpus
export PUPPETEER_EXECUTABLE_PATH=${PUPPETEER_EXECUTABLE_PATH:-$(ls -d ~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome | tail -1)}
ACE=${ACE_BIN:-npx -y -p @daisy/ace ace-puppeteer}
fail=0
for f in "$DIR"/*.epub; do
  n=$(basename "$f" .epub)
  $ACE -s -f -o "$DIR/ace/$n" "$f" || true
  outcome=$(python3 -c "import json;print(json.load(open('$DIR/ace/$n/report.json'))['earl:result']['earl:outcome'])")
  echo "ace $n: $outcome"; [ "$outcome" = pass ] || fail=1
done
exit $fail
