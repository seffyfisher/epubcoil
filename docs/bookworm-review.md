# Bookworm features for EPUBCoil’s 3D reader

28 December 2026 · [Bookworm efe02a8](https://github.com/resarytrew/bookworm/tree/efe02a8145188ab3f31b27e6a355f8b5c69f97eb) compared with [EPUBCoil 24a1b26](https://github.com/seffyfisher/epubcoil/tree/24a1b26c3e66340453e7a0769141da89be396560/reader/pdf). The [site manifest](https://github.com/seffyfisher/epubcoil/blob/47073455d6f8e1185e8eb90b946c5f00669a6a48/deploy.json) names this reader revision. The comparison uses source, tests and documented behavior. Browser verification covers the local EPUBCoil changes.

## What to keep

Our Folio-based engine already bends sheets, catches moving pages, and transfers a stack during a long jump. It supports Hebrew text selection and search, physical right-to-left page turns, drawing, highlights, named colored bookmarks, zoom, adjustable light, ambient audio, offline reading and annotated PDF export. Our importer also handles Word, Markdown, HTML, ODT and RTF. Keep the renderer, Hebrew layout and stored reading positions. The biggest improvements come from what a reader can do with those pages.

See [turning](../reader/pdf/js/turning.js), [gestures](../reader/pdf/js/gestures.js), [text](../reader/pdf/js/he-text.js), [bookmarks](../reader/pdf/js/markers.js), [ink](../reader/pdf/js/ink.js) and [imports and export](../reader/pdf/js/library.js).

## Implemented locally

| Reader task | Existing behavior | Change in this branch |
| --- | --- | --- |
| Check a map, chart or glossary while reading | A return point remembers the origin of a jump. A bookmark belongs to a spread. | A temporary [pin](../reader/pdf/js/reference.js) holds one exact page per book in this tab. Tap the numbered pin or hold Q. Preview zoom and scroll are separate, and the saved ink appears on the page. Only the explicit jump action navigates. |
| Find a page by appearance | The Pages panel displayed individual thumbnails three across. | The [book map](../reader/pdf/js/ui-book.js) groups actual facing pages, including partial spreads and covers. Page order follows the book. Readers can filter to spreads with annotations or bookmarks and pin either page without jumping. |

Use **Shift+B** to pin, **Q** to peek and **Shift+M** for the map. On touchscreens, tap the page counter and then the grid. **F** and **M** keep their existing fullscreen and magnifier actions. The map uses the existing thumbnail cache and the preview uses a separate canvas in the PDF render queue. No change to the backup schema. The preview displays the fixed-layout page without the 3D paper effects. The pin is temporary, excluded from backups and limited to the 3D reader.

These are original adaptations of [Bookworm’s reference interaction](https://github.com/resarytrew/bookworm/tree/efe02a8145188ab3f31b27e6a355f8b5c69f97eb#hold-a-page-with-a-virtual-finger) and [spread map](https://github.com/resarytrew/bookworm/blob/efe02a8145188ab3f31b27e6a355f8b5c69f97eb/src/lib/client/bookMap.ts). No Bookworm source or assets were copied.

## Recommended next work

| Order | Opportunity | Why it matters here | First implementation and acceptance check |
| --- | --- | --- | --- |
| 1 | [Typed margin notes and edge tabs](https://github.com/resarytrew/bookworm/tree/efe02a8145188ab3f31b27e6a355f8b5c69f97eb#note-tabs) | Our flags represent bookmarks. A reader cannot yet attach searchable Hebrew text to a specific spot. | Store text, color, page and normalized coordinates. Place tabs on the correct fore-edge in both directions. Test mixed Hebrew and English, overlapping notes, navigation, deletion and backup restoration. |
| 2 | [Column and illustration zoom](https://github.com/resarytrew/bookworm/blob/efe02a8145188ab3f31b27e6a355f8b5c69f97eb/src/lib/client/smartZoom.ts) | Our automatic portrait view and double-tap zoom help ordinary pages. A dense two-column spread still takes manual panning. | Use existing PDF word boxes to choose the column under the tap. Keep outer-margin turns and pinch zoom. Test both columns, RTL order, tables and blank pages before adding raster detection. |
| 3 | [Instant turns and adjustable tilt](https://github.com/resarytrew/bookworm/blob/efe02a8145188ab3f31b27e6a355f8b5c69f97eb/src/lib/client/settings.ts) | We accelerate animation under reduced motion and adjust pitch with zoom. Readers cannot explicitly disable the page motion or choose the resting angle. | First add an instant path that preserves direction, visible side and saved progress. Then vary the pitch and check that the pointer still lands on the correct word and ink coordinates. |
| 4 | [Scan contrast](https://github.com/resarytrew/bookworm/blob/efe02a8145188ab3f31b27e6a355f8b5c69f97eb/src/lib/client/scans.ts) and [local OCR](https://github.com/resarytrew/bookworm/tree/efe02a8145188ab3f31b27e6a355f8b5c69f97eb#reading-scans) | Image-only PDFs lack searchable text. Our paper and lighting controls cannot recover missing text. | Start with reversible contrast and paper-color adjustment before drawing ink. Pilot OCR on visible scanned pages only. Bookworm bundles English and Russian. Hebrew needs a separate model and measurement of vocalization, line order, numbers and mixed scripts. |
| 5 | [Page and pen audio](https://github.com/resarytrew/bookworm/blob/efe02a8145188ab3f31b27e6a355f8b5c69f97eb/src/lib/client/settings.ts) | Current audio is ambient. A quiet rustle can confirm a completed turn, especially on touch. | Add optional page and pen effects with separate levels and a master mute. Trigger a rustle once on commit, skip cancelled turns and preserve the existing ambient volume. Test on physical devices. |
| 6 | [Single-page focus and text view](https://github.com/resarytrew/bookworm/tree/efe02a8145188ab3f31b27e6a355f8b5c69f97eb#focus-mode) | Our portrait camera already centers a page. Desktop readers could request one page explicitly. The regular reader keeps separate positions and annotations. | Offer manual single-page focus first. A later switch to reflowable text needs stable source anchors so positions and marks survive repagination. |

Library sync, catalog connections and versioned note history would add storage and account work. Prioritize them separately from the 3D reading controls.

## Reproduce the focused check

Start the project server with `npm run serve`. In another terminal at the reader checkout, use a fresh Chrome touch session with WebGL and the default server port.

```sh
playwright-cli -s=reference open http://127.0.0.1:4174/reader/pdf/ --browser=chrome --mobile
playwright-cli -s=reference run-code --filename=tests/reference.cli.js
playwright-cli -s=reference close
```

The [touch check](../tests/reference.cli.js) uses the included Hebrew PDF. It checks spread order, bookmark and ink indicators, filtering, preview isolation, offline reload, direction switching and removal. The existing document and PDF checks run with `npm test -- --project=desktop --project=mobile tests/documents-3d.spec.mjs tests/pdf-upgrade.spec.mjs`.
