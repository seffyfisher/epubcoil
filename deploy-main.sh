#!/usr/bin/env bash
# Box deploy (used until the Actions workflow can be enabled): build the whole site with site.sh,
# replace main's tree with it as one normal (never forced) commit, push, then smoke-check live.
# Usage: deploy-main.sh [MAIN_CHECKOUT]   (default /workspace/epubcoil)
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
MAIN=${1:-/workspace/epubcoil}
# The box's GitHub login lives in gh; the env PAT has no write access to this repo.
export GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=credential.helper GIT_CONFIG_VALUE_0= \
       GIT_CONFIG_KEY_1=credential.helper GIT_CONFIG_VALUE_1='!/usr/local/bin/gh auth git-credential'
unset GITHUB_TOKEN GH_TOKEN
OUT=$(mktemp -d /tmp/epubcoil-out.XXXXXX)/site
"$HERE/site.sh" "$OUT"
cd "$MAIN"
[ "$(git rev-parse --abbrev-ref HEAD)" = main ] || { echo "$MAIN is not on main"; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "$MAIN has uncommitted changes"; exit 1; }
git pull -q --ff-only origin main
# Replace the whole tree (except git metadata) with the freshly assembled site.
find "$MAIN" -mindepth 1 -maxdepth 1 ! -name .git ! -name .github -exec rm -rf {} +
cp -a "$OUT/." "$MAIN/"
git add -A
if git diff --cached --quiet; then echo "nothing changed"; else
  SHAS=$(python3 -c "import json;d=json.load(open('deploy.json'));print('hub %(hub)s reader %(reader)s writer %(writer)s'%d)")
  git commit -qm "deploy: $SHAS (site.sh)"
  git push -q origin main
fi
BUILT=$(python3 -c "import json;print(json.load(open('deploy.json'))['built'])")
"$HERE/smoke.sh" https://epub.co.il "$BUILT"
# Live QA: the core-flow matrix (Chromium, Firefox, WebKit, iPhone, Pixel) against production.
WRITER_QA=${WRITER_QA:-/workspace/epubcoil-writer}
if [ "${SKIP_QA:-0}" != 1 ] && [ -f "$WRITER_QA/playwright.qa.config.js" ]; then
  (cd "$WRITER_QA" && npm run qa:prod)
fi
