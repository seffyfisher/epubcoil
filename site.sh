#!/usr/bin/env bash
# Build and assemble the whole epub.co.il site from its source branches into one folder.
#   hub    = Astro knowledge hub (feature/knowledge-hub)      -> /
#   reader = static foliate-js PWA (feature/reader-v2:reader/) -> /reader/
#   writer = Vite PWA (feature/writer)                          -> /writer/
# Usage: site.sh OUT_DIR   (env HUB_REF, READER_REF, WRITER_REF override the refs)
# /reader/ and /writer/ are always taken from their own branches and copied AFTER the hub,
# so a hub build can never remove or replace them; guards below fail the run otherwise.
set -euo pipefail
OUT=${1:?usage: site.sh OUT_DIR}
HUB_REF=${HUB_REF:-origin/feature/knowledge-hub}
READER_REF=${READER_REF:-origin/feature/reader-v2}
WRITER_REF=${WRITER_REF:-origin/feature/writer}
REPO=${REPO:-https://github.com/seffyfisher/epubcoil.git}
WORK=$(mktemp -d "${TMPDIR:-/tmp}/epubcoil-site.XXXXXX")
trap 'rm -rf "$WORK"' EXIT
log() { printf '\n== %s\n' "$*"; }

log "fetch sources"
git clone -q --no-checkout "$REPO" "$WORK/repo"
git -C "$WORK/repo" fetch -q origin feature/knowledge-hub feature/reader-v2 feature/writer
for x in hub:$HUB_REF reader:$READER_REF writer:$WRITER_REF; do
  name=${x%%:*}; ref=${x#*:}
  git -C "$WORK/repo" worktree add -q --detach "$WORK/$name" "$ref"
  echo "$name $(git -C "$WORK/$name" rev-parse --short HEAD)"
done
HUB_SHA=$(git -C "$WORK/hub" rev-parse --short HEAD)
READER_SHA=$(git -C "$WORK/reader" rev-parse --short HEAD)
WRITER_SHA=$(git -C "$WORK/writer" rev-parse --short HEAD)

log "build hub"
(cd "$WORK/hub" && npm ci --no-audit --no-fund --loglevel=error && npm run build)
log "build writer"
(cd "$WORK/writer" && npm ci --no-audit --no-fund --loglevel=error && npm run build)
# Writer QA gate (unit + worker tests, Chromium QA suite: DOCX corpus with epubcheck,
# core flows, scale budgets, data safety, axe; then DAISY Ace). SKIP_QA=1 to bypass.
if [ "${SKIP_QA:-0}" != 1 ]; then
  log "reader tests"
  # READER_TESTED_SHA: full SHA of a reader commit whose full suite already passed in an earlier run.
  # Only when it equals the reader being built, the reader suite is not repeated; any other value runs it.
  READER_FULL_SHA=$(git -C "$WORK/reader" rev-parse HEAD)
  if [ -n "${READER_TESTED_SHA:-}" ] && [ "$READER_TESTED_SHA" = "$READER_FULL_SHA" ]; then
    echo "reader tests: already passed on $READER_FULL_SHA (see ${READER_TESTED_LOG:-/workspace/epubcoil-pdf-notes/deploy/deploy-main-1.log})"
    (cd "$WORK/reader" && npm ci --no-audit --no-fund --loglevel=error)
  else
    (cd "$WORK/reader" && npm ci --no-audit --no-fund --loglevel=error && npx playwright test)
  fi
  log "writer QA gate"
  # The writer's preview tests embed the reader that is about to ship, not the live one.
  export QA_READER_DIR="$WORK/reader/reader"
  [ -x /workspace/qa-tools/node_modules/.bin/ace-puppeteer ] && export ACE_BIN=/workspace/qa-tools/node_modules/.bin/ace-puppeteer
  (cd "$WORK/writer" && npm --prefix sync ci --no-audit --no-fund --loglevel=error && npm test && npm run qa:gate && npm run qa:ace && npm run build)
fi

log "assemble $OUT"
rm -rf "$OUT"; mkdir -p "$OUT"
cp -a "$WORK/hub/dist/." "$OUT/"
rm -rf "$OUT/reader" "$OUT/writer"
mkdir -p "$OUT/reader" "$OUT/writer"
(cd "$WORK/reader/reader" && tar --exclude=./README.md -cf - .) | (cd "$OUT/reader" && tar -xf -)
# Keep the short URL on the same source as the installed reader's offline studio.
# Pages serves this file at /cover-studio, retaining the hash for book settings.
sed 's|src="./js/cover-studio.js"|src="/reader/pdf/js/cover-studio.js"|' "$OUT/reader/pdf/cover-studio.html" > "$OUT/cover-studio.html"
grep -q 'src="/reader/pdf/js/cover-studio.js"' "$OUT/cover-studio.html" || { echo 'missing studio module'; exit 1; }

cp -a "$WORK/writer/dist/." "$OUT/writer/"
echo "epub.co.il" > "$OUT/CNAME"
touch "$OUT/.nojekyll"
rm -f "$OUT/_review.json"  # build-time review report, not for the site
cat > "$OUT/deploy.json" <<JSON
{"hub":"$HUB_SHA","reader":"$READER_SHA","writer":"$WRITER_SHA","built":"$(date -u +%Y-%m-%dT%H:%M:%SZ)"}
JSON

log "guards"
fail() { echo "GUARD FAILED: $*" >&2; exit 1; }
for f in index.html 404.html hebrew.epub CNAME .nojekyll sitemap-0.xml \
         reader/index.html reader/sw.js reader/manifest.webmanifest reader/vendor/foliate-js/view.js \
         writer/index.html writer/sw.js writer/manifest.webmanifest; do
  [ -s "$OUT/$f" ] || [ "$f" = .nojekyll -a -e "$OUT/$f" ] || fail "missing $f"
done
grep -q "writer-" "$OUT/writer/sw.js" || fail "writer SW cache prefix"
grep -q "OWN_CACHE" "$OUT/reader/sw.js" || fail "reader SW must only delete its own caches"
for p in reader writer; do grep -q "https://epub.co.il/$p/" "$OUT/sitemap-0.xml" || fail "sitemap lacks /$p/"; done
pages=$(find "$OUT" -name '*.html' -not -path "$OUT/reader/*" -not -path "$OUT/writer/*" | wc -l)
[ "$pages" -ge "${MIN_PAGES:-30}" ] || fail "only $pages hub pages"
echo "ok: $pages hub pages; hub $HUB_SHA reader $READER_SHA writer $WRITER_SHA"
echo "HUB_SHA=$HUB_SHA READER_SHA=$READER_SHA WRITER_SHA=$WRITER_SHA" > "$OUT/../site-shas.env" 2>/dev/null || true
