# NOTICE & CHANGES — /reader/pdf (folio)

## Upstream source & license status
- Upstream repository: https://github.com/proclus381/folio
- Upstream commit: `0225c88`
- License status as of 2026-12-24: **NO LICENSE FILE** in upstream repository (GitHub issue #5 "License" unanswered).
- **Published for testing**: the upstream project has no licence as of 2026-12-24 and has given no permission to reuse it. On 2026-12-24 the site owner chose to publish this reader on epub.co.il for testing only, for Hebrew.
- Credit: Based on [Folio by proclus381](https://github.com/proclus381/folio). For testing only, for Hebrew. The same line is shown on the PDF shelf and in Settings > Help.
- Removal: if the upstream author asks, the PDF reader can be taken down quickly by rebuilding and redeploying the site with the reader from the last version before it (`feature/reader-v2` at `b737b64`), or by a normal revert commit on `main` that restores the previous deployed site (`a78f521`). Either way `/reader/` goes back to the EPUB reader alone.
- Vendored libraries (`vendor/three`, `vendor/pdfjs`, `vendor/pdf-lib`) and fonts keep their own upstream licenses (see their respective `LICENSE*` files). Hebrew UI and 3D spine/cover fonts are reused from `../fonts/` (OFL-licensed Frank Ruhl Libre & Assistant).

## Our independent files (reusable even if folio is replaced)
- `reader/js/format-router.js` — magic-byte detection (PDF vs EPUB), format chooser state, IndexedDB handoff between `/reader/` and `/reader/pdf/`, read-only saved PDFs listing for `/reader/`
- `reader/pdf/js/he-rtl.js` — per-book direction detection (ViewerPreferences `/Direction /R2L`, document language, Hebrew/Arabic script ratio, scanned-PDF default), physical/logical spread duality helpers, magic-byte EPUB sniff
- `reader/pdf/js/he-text.js` — Hebrew text normalization helpers, visual-order query variants, logical-order copy restoration
- `reader/pdf/js/he-strings.js` — Hebrew UI localization dictionary
- `reader/pdf/js/fallback-2d.js` — plain 2D canvas/HTML PDF reader fallback when WebGL is unavailable
- `reader/pdf/js/sounds.js` — background sound chosen in Settings while a book is open (off, rain, waves, pink noise, brown noise, soft tone). Every sound is synthesised by our own code in the browser from noise and tones; no recordings, and nothing taken from Slack or any other service.

## Modified upstream folio files
1. `reader/pdf/index.html` — `lang="he" dir="rtl"`, Hebrew labels/titles, back-to-`/reader/` link (`#back-to-reader`), direction toggle button (`#rb-dir`)
2. `reader/pdf/css/app.css` — self-hosted OFL Hebrew `@font-face` (`Frank Ruhl Libre`, `Assistant`), RTL logical properties, directional icon mirroring, bidi `unicode-bidi: plaintext`, mobile touch targets, `prefers-reduced-motion`
3. `reader/pdf/sw.js` — scoped to `/reader/pdf/`, cache prefix `folio-pdf-`, never deletes `reader-*` caches, avoids 308 `index.html`, lazy-caches heavy textures
4. `reader/pdf/js/leaves.js` — optional `rtl` parameter in `onRight()` and `pagesAt()`
5. `reader/pdf/js/library.js` — calls `detectPdfDirection()` on import, stores `meta.rtl` and `meta.rtlSource`, catches EPUB files renamed to `.pdf` via magic bytes
6. `reader/pdf/js/reader.js` — physical/logical spread duality (`physS`/`logS`), RTL `sidesOf`/`leafWith`/`spreadPages`/`open`/`saveSpread`/`toggleBookmark`/`updateBar`/`key`, live `setRtl()` toggle, Hebrew toasts; the shut right-to-left book in the reader's hands is placed through `this.model.group` (not the shelf `book`), and `setRtl()` also moves the hinge (`d.hingeRight`) so the spine follows a direction change while reading
7. `reader/pdf/js/turning.js` — `next()`/`prev()` respect `this.rtl`, boundary nudge respects `this.rtl`
8. `reader/pdf/js/gestures.js` — physical taps and swipes call `this.step(dir)` directly
9. `reader/pdf/js/reader-view.js` — `pageHere()` respects `this.rtl`
10. `reader/pdf/js/pages.js` — passes `this.rtl` to `onRight()` for inner-margin sampling
11. `reader/pdf/js/markers.js` — places 3D bookmark flags at physical leaf position for RTL books
12. `reader/pdf/js/text.js` — strips Hebrew geresh/gershayim/maqaf, visual-order Hebrew search fallback, logical-order copy in `plain()`, RTL-safe `letterAt()` and `boxes()`; `fold()` drops stray spaces that PDF extraction puts beside nikud/cantillation marks, marks a space between a mark and the next Hebrew letter as optional, and reads a hyphen/en dash between two Hebrew letters on one line as a space (like a maqaf); `findFolded()` matches with those optional spaces, used by `find()`
13. `reader/pdf/js/stamping.js` — adds `Frank Ruhl Libre` fallback for Hebrew 3D spine/cover stamping
14. `reader/pdf/js/titles.js` — adds `Frank Ruhl Libre` fallback for Hebrew shelf backdrop titles
15. `reader/pdf/js/arrange.js` — Hebrew shelf grouping & sorting labels
16. `reader/pdf/js/ui.js` — direction toggle button `#rb-dir`, RTL spread page order, logical `inset-inline-start` on `#goto-flags`, Hebrew labels/toasts
17. `reader/pdf/js/ui-book.js` — Hebrew tabs, search, bookmarks, notes labels & `dir="auto"` inputs
18. `reader/pdf/js/ui-panel.js` — Hebrew library list, settings, book details, Reading Direction toggle (`#d-rtl-toggle`), bidi `<bdi>` & `dir="auto"`; changing the direction from the details panel on the shelf calls `shelf.syncPaper()` so the spine moves to the other side of the cover there too
19. `reader/pdf/js/ui-common.js` — `dir="auto"` & placeholder on search inputs
20. `reader/pdf/js/main.js` — preloads Hebrew OFL fonts, handles `?handoff=1` & `?open=<id>`, `prefers-reduced-motion`, WebGL-unavailable `Fallback2DReader`, Hebrew error toasts
21. `reader/pdf/js/words.js` — search-hit highlights are placed on the pages around the open spread as `spreadPages()` reports it, so a right-to-left book (whose spreads count from the other end) gets its highlights on the pages actually shown
