# NOTICE & CHANGES — /reader/pdf (folio)

## Upstream source & license status
- Upstream repository: https://github.com/proclus381/folio
- Upstream commit: `0225c88` (cloned locally at `/workspace/folio-pdf/upstream`, kept pristine)
- License status as of 2026-12-24: **NO LICENSE FILE** in upstream repository (GitHub issue #5 "License" unanswered).
- **IMPORTANT**: Do NOT push to GitHub, deploy to production, or expose behind a public URL until the upstream author grants an explicit license/permission. All work is local-only on branch `feature/pdf-reader`.
- Vendored libraries (`vendor/three`, `vendor/pdfjs`, `vendor/pdf-lib`) and fonts keep their own upstream licenses (see their respective `LICENSE*` files). Hebrew UI/cover fonts are reused from `../fonts/` (OFL-licensed Heebo, Assistant, Frank Ruhl Libre, David Libre, Noto Serif Hebrew).

## Architecture separation
Our own code (format chooser, routing, file type magic-byte detection, Hebrew RTL logic, Hebrew text normalization/search, Hebrew strings, mobile fallback) is kept in dedicated files wherever practical so the PDF reader engine can be replaced cleanly if upstream permission is not granted:
- `reader/js/format-router.js` — magic-byte detection (PDF vs EPUB), format chooser state, handoff between `/reader/` and `/reader/pdf/`, shared PDF library listing for `/reader/`
- `reader/pdf/js/he-rtl.js` — per-book direction detection (ViewerPreferences `/Direction /R2L`, document language, Hebrew/Arabic script ratio, manual toggle), RTL helpers
- `reader/pdf/js/he-strings.js` — Hebrew UI localization dictionary and DOM localizer
- `reader/pdf/js/he-text.js` — Hebrew text normalization (niqqud, presentation forms, geresh/gershayim, hyphenation, visual-order fallback search, logical-order selection/copy)
- `reader/pdf/js/fallback-2d.js` — plain 2D canvas/HTML fallback when WebGL is unavailable

## Changed upstream files (updated per stage)
- Stage (a): Initial unmodified import of upstream `0225c88` into `reader/pdf/`.
