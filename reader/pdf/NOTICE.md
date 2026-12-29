# PDF reader for epub.co.il

**Folio — Copyright (C) 2026 proclus381**

**Modified by epub.co.il on 24–29 December 2026.** This adapted PDF reader is
free software. You may use, modify and redistribute it under version 3 only of
the GNU General Public License (SPDX identifier `GPL-3.0-only`). It is supplied
without warranty, including any implied warranty of merchantability or fitness
for a particular purpose. See [LICENSE](LICENSE) for the full terms and
[COPYRIGHT](COPYRIGHT) for the upstream notice.

## Source and history

- On 29 December 2026 we added selectable shelf layouts, including horizontal
  stacks, a vertically scrolling tower, front-facing covers and a spine-only view.
  We also added labelled material samples to the shelf controls.
- [Folio](https://github.com/proclus381/folio) originally entered this repository
  at [0225c88](https://github.com/proclus381/folio/commit/0225c886afb2362fe3107d01c3c8d606fd5c18b2)
  on 24 December, before the author [published the GPLv3 terms](https://github.com/proclus381/folio/commit/ea1160e36cd8cbf9508f69f01ad9d3f1c83ec64c)
  on 26 December. The later notice does not expressly address earlier distributions.
- On 26 December we integrated the PDF zoom and line alignment changes from
  [4ad7243](https://github.com/proclus381/folio/commit/4ad7243) and selected
  [interface, rendering and storage fixes](https://github.com/proclus381/folio/commit/b8d9f05)
  as published in [f87dc45](https://github.com/proclus381/folio/tree/f87dc45aae83b6013b78d2ec3d72425b798b291f).
  We adapted page navigation and return points to this reader's stored logical
  page order. We kept Hebrew text handling, annotation positions and direct PDF import. We added custom covers with backup, deletion undo,
  keyboard navigation, bookmark colours, optional graphics compatibility for black
  pages, fullscreen and license access in both reader modes.
- On 26 December 2026 we also integrated the [Folio typesetter](https://github.com/proclus381/folio/tree/f87dc45aae83b6013b78d2ec3d72425b798b291f/js/type)
  and selected font packs. Our worker imports EPUB directly and adapts local
  documents and comics to the existing 3D reader. We preserve logical RTL page
  order, title and rights pages, omit synthetic padding, and keep the source
  file with the PDF in local storage and backups. The 2D fallback uses the same
  conversion. The [font packs](https://github.com/proclus381/folio/tree/f87dc45aae83b6013b78d2ec3d72425b798b291f/assets/type)
  are the upstream binaries, with each typeface's separate license preserved.
- On 28 December 2026 we added locally generated cover designs, the shelf and
  book details previews, and support for embedded EPUB cover images. The original
  Canvas renderer in [modern-cover.js](../js/modern-cover.js) takes design cues
  from [Saramago](https://nicksinclair.github.io/saramago/) by Nick Sinclair
  (geometric tiles), [iaco — tools](https://github.com/antonioiaconesso/iaco-tools)
  by Antonio Iaconesso (layered print), [Generative Covers](https://github.com/variablestudio/var-17006-generative-covers)
  by Marcin Ignac and Vladimir Kuchinov (a title band across a generated pattern)
  and [Pereplet](https://github.com/gurov/pereplet) (author series and guilloché).
  No code, fonts or artwork from those projects are bundled.
  Additional original illustrations in [cover-illustrations.js](../js/cover-illustrations.js)
  use the same generator as the standalone designer in [cover-studio.html](cover-studio.html).
  [The atelier](../js/cover-atelier.js) adds 40 original Canvas plates across
  [print and travel](../js/cover-posters.js), [depth and maps](../js/cover-space.js)
  and [craft](../js/cover-crafts.js). See the [visual research notes](https://github.com/seffyfisher/epubcoil/blob/feature/reader-v2/docs/cover-visual-research.md).
- The classic designer and the 3D reader share Folio’s original ornaments,
  lettering and spine layouts in [dies.js](../js/dies.js), extracted from
  stamping.js and adapted for selectable typefaces, inks and back boards.
  [jacket.js](js/jacket.js) uses [the same board and spine measurements](js/binding-dims.js)
  for flat PNG exports. The portable edition embeds the binding swatches,
  Folio Serif, Folio Caps and their [license](fonts/LICENSE-FolioSerif.txt).
  The 16 display fonts listed in [cover-fonts.js](../js/cover-fonts.js) are
  served locally under the SIL Open Font License. The individual licenses and
  copyright notices are included alongside the fonts in [reader/fonts](../fonts/).
- On 28 December 2026 we added reading settings and browser-based HTML
  pagination for EPUB and text documents. The reader uses local fonts, draws
  each new page into a searchable PDF and retains the source for later layout
  changes. The typesetting worker now handles comic archives only.
- The [deployed source](https://github.com/seffyfisher/epubcoil/tree/main/reader/pdf)
  includes this directory and the shared modules in [reader](../). The
  [reader source branch](https://github.com/seffyfisher/epubcoil/tree/feature/reader-v2)
  includes tests, package-lock.json, tools/document-worker.js and
  tools/build-documents.mjs. To rebuild the bundled document libraries on
  that branch, run `npm ci` and `npm run build:documents`. Run `python3 -m http.server 3000 --bind 127.0.0.1`
  from the repository root and open `/reader/pdf/`. No bundling is required.
- Third-party components keep their own terms. See [Three.js](vendor/three/LICENSE)
  and [pdf-lib](vendor/pdf-lib/LICENSE.md) (MIT), [PDF.js](vendor/pdfjs/LICENSE)
  (Apache 2.0), its [character maps](vendor/pdfjs/cmaps/LICENSE), [Foxit](vendor/pdfjs/standard_fonts/LICENSE_FOXIT)
  and [Liberation](vendor/pdfjs/standard_fonts/LICENSE_LIBERATION) fonts, and the
  OFL notices for [Folio Display](fonts/LICENSE-FolioDisplay.txt), [Folio Serif](fonts/LICENSE-FolioSerif.txt),
  [Frank Ruhl Libre](../fonts/LICENSE-frank-ruhl-libre) and [Assistant](../fonts/LICENSE-assistant).
  See also [typesetting fonts](assets/type/LICENSES.txt) and
  [document import libraries](../vendor/documents/LICENSES.txt). The upstream
  catalogue, scene and word division data are not bundled.

## Studio 3D preview

On 29 December 2026 we adapted the reader's closed BookModel, binding measurements
and right-to-left texture coordinates for the [interactive studio](js/studio-3d.js).
The preview reuses the three print plates. It uses the bundled Three.js renderer
and includes an orthographic fallback for browsers without WebGL2.

## Studio art collection

On 29 December 2026 we added [24 original abstract generators](../js/cover-abstract.js)
and ten text layouts. The built-in [collection](js/collection.js) includes work titles,
artists, dates and direct object links for 32 open-access reproductions from
[The Metropolitan Museum of Art](https://www.metmuseum.org/policies/image-resources)
and [The Cleveland Museum of Art](https://www.clevelandart.org/open-access).
The museums designate these images [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
The WebP files under assets/collection are resized for display and export.

On submission the studio can search [Openverse](https://openverse.org/),
[Wikimedia Commons](https://commons.wikimedia.org/), [The Met](https://metmuseum.github.io/),
[Rijksmuseum](https://data.rijksmuseum.nl/), [Wellcome Collection](https://wellcomecollection.org/),
[Internet Archive](https://archive.org/), [iNaturalist](https://www.inaturalist.org/),
[GBIF](https://www.gbif.org/) and [PhyloPic](https://www.phylopic.org/).
Hebrew searches use [Wikidata](https://www.wikidata.org/) for an English label when available.
Only the search term is sent, never the book metadata. Results are restricted to
CC0 or public domain designations ([PDM](https://creativecommons.org/publicdomain/mark/1.0/)).
Check the rights at the linked source before publication. Selected artwork is
stored locally with the book and included in the user's library backup.

## Local additions

- 28 December 2026 · Added a per-tab reference page in `reader/pdf/js/reference.js`
  and a spread map in `reader/pdf/js/ui-book.js`, with controls, styles, help,
  shortcuts, preview readiness and offline caching in the PDF reader shell.
  [Bookworm](https://github.com/resarytrew/bookworm) inspired these interactions.
  They use this reader's PDF rendering queue, ink, page order and navigation.
- `reader/pdf/js/he-spine.js` — right-hand spine and cover orientation for Hebrew books
- `reader/js/format-router.js` — document and book format detection, format chooser state, IndexedDB handoff between `/reader/` and `/reader/pdf/`, read-only saved PDFs listing for `/reader/`
- `reader/pdf/js/he-rtl.js` — per-book direction detection (ViewerPreferences `/Direction /R2L`, document language, Hebrew/Arabic script ratio, scanned-PDF default), physical/logical spread duality helpers
- `reader/pdf/js/he-text.js` — Hebrew text normalization helpers, visual-order query variants, logical-order copy restoration
- `reader/pdf/js/he-strings.js` — Hebrew UI localization dictionary
- `reader/pdf/js/fallback-2d.js` — plain 2D canvas/HTML PDF reader fallback when WebGL is unavailable
- `reader/pdf/js/sounds.js` — optional background audio while reading. Rain, waves, pink noise, brown noise and the soft tone are synthesised in the browser. The eight separate recordings in `assets/music/` (east, night, window, sea, hall, desert, mind, forest) are unmodified M4A files from [otzara.co.il](https://otzara.co.il/bk/sound/). The code license does not grant rights to these recordings.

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
