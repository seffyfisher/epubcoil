/**
 * Per-book RTL/LTR direction detection and spread-coordinate helpers.
 *
 * Strategy: side-aware physical-index duality (no scene mirroring).
 * - Folio's 3D book always indexes physical leaves k in [0 .. L-1] from left stack to right stack,
 *   and physical spread s in [0 .. L] = number of leaves currently on the left stack.
 * - For an LTR book: logical spread ls === s, leaf k = logical leaf k, next turns right->left (dir = +1).
 * - For an RTL book: logical spread ls === L - s, physical leaf k corresponds to logical leaf j = L - 1 - k,
 *   page 1 sits on the left stack (s = L), next turns left->right (dir = -1).
 * - Because the 3D scene is never mirrored, page UVs, normals, lightfields, shine-through,
 *   mid-turn backs, loupe, ink coordinates, and text hit-testing are never inverted.
 */

const RTL_CHAR_RE = /[\u0590-\u05FF\uFB1D-\uFB4F\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g;
const LTR_CHAR_RE = /[A-Za-z]/g;
const RTL_LANG_RE = /^(he|iw|ar|fa|ur|yi|ps|sd|ug)\b/i;
const LTR_LANG_RE = /^(en|fr|de|es|it|pt|ru|nl|pl|sv|da|no|fi|cs|el|tr|uk|ro|hu)\b/i;

export function countDirectionalChars(text) {
  if (!text) return { rtl: 0, ltr: 0 };
  const rtl = (text.match(RTL_CHAR_RE) || []).length;
  const ltr = (text.match(LTR_CHAR_RE) || []).length;
  return { rtl, ltr };
}

/**
 * Detect reading direction for a PDF document.
 * Priority:
 *   1. PDF Catalog ViewerPreferences /Direction (R2L / L2R)
 *   2. Sampled text script ratio across up to 5 pages (Hebrew/Arabic vs Latin)
 *   3. Document metadata Language (dc:language / info.Language)
 *   4. Title / filename Hebrew/Arabic characters
 *   5. Scanned PDFs with no extractable text: default RTL on epub.co.il (manual toggle always available)
 */
export async function detectPdfDirection(doc, meta = {}) {
  // 1. ViewerPreferences /Direction
  try {
    const vp = typeof doc.getViewerPreferences === 'function' ? await doc.getViewerPreferences() : null;
    if (vp && typeof vp.Direction === 'string') {
      if (vp.Direction === 'R2L') return { rtl: true, source: 'viewer-prefs' };
      if (vp.Direction === 'L2R') return { rtl: false, source: 'viewer-prefs' };
    }
  } catch {}

  // Read metadata language hint
  let langHint = null;
  try {
    const md = await doc.getMetadata();
    const rawLang =
      (md && md.info && md.info.Language) ||
      (md && md.metadata && md.metadata.get && md.metadata.get('dc:language')) ||
      '';
    const lang = String(Array.isArray(rawLang) ? rawLang[0] : rawLang || '').trim();
    if (RTL_LANG_RE.test(lang)) langHint = true;
    else if (LTR_LANG_RE.test(lang)) langHint = false;
  } catch {}

  // 2. Sample text across up to 5 pages
  let rtlCount = 0;
  let ltrCount = 0;
  const totalPages = doc.numPages || 1;
  const samplePages = [...new Set([1, 2, 3, Math.ceil(totalPages / 2), totalPages].filter((p) => p >= 1 && p <= totalPages))].slice(0, 5);
  for (const p of samplePages) {
    try {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const str = (tc.items || []).map((it) => it.str || '').join(' ');
      const c = countDirectionalChars(str);
      rtlCount += c.rtl;
      ltrCount += c.ltr;
    } catch {}
  }

  const totalLetters = rtlCount + ltrCount;
  if (totalLetters >= 12) {
    const rtlRatio = rtlCount / totalLetters;
    if (rtlRatio >= 0.35) return { rtl: true, source: 'text-script' };
    if (rtlRatio <= 0.15) return { rtl: false, source: 'text-script' };
    // Mixed: use language hint if present, else RTL if Hebrew is substantial
    return { rtl: langHint != null ? langHint : rtlRatio >= 0.25, source: 'text-mixed' };
  }

  // 3. Metadata language hint
  if (langHint !== null) {
    return { rtl: langHint, source: 'lang' };
  }

  // 4. Title / filename heuristic
  const titleCounts = countDirectionalChars((meta.title || '') + ' ' + (meta.fileName || ''));
  if (titleCounts.rtl > 0 && titleCounts.rtl >= titleCounts.ltr) {
    return { rtl: true, source: 'filename' };
  }
  if (titleCounts.ltr >= 4 && titleCounts.rtl === 0 && totalLetters === 0) {
    // Scanned PDF with pure English filename still defaults to RTL on Hebrew site unless user toggles,
    // per spec: "Scanned PDFs without text need a sensible default (RTL) and the switch."
    return { rtl: true, source: 'scanned-default' };
  }

  // 5. Scanned PDF default: RTL
  return { rtl: true, source: 'scanned-default' };
}

export function isBookRtl(meta) {
  return Boolean(meta && meta.rtl);
}

/** Convert logical spread (0 = start of book .. L = end) to physical left-stack count (0..L). */
export function physSpread(ls, leaves, rtl) {
  return rtl ? Math.max(0, Math.min(leaves, leaves - ls)) : Math.max(0, Math.min(leaves, ls));
}

/** Convert physical left-stack count (0..L) to logical spread (0 = start of book .. L = end). */
export function logSpread(s, leaves, rtl) {
  return rtl ? Math.max(0, Math.min(leaves, leaves - s)) : Math.max(0, Math.min(leaves, s));
}

/** Inspect magic bytes of a dropped/picked File inside /reader/pdf/ to catch misnamed EPUBs. */
export async function sniffPdfOrEpub(file) {
  if (!file || typeof file.slice !== 'function') return 'unknown';
  try {
    const buf = await file.slice(0, 4096).arrayBuffer();
    const bytes = new Uint8Array(buf);
    const limit = Math.min(bytes.length - 4, 1024);
    for (let i = 0; i <= limit; i++) {
      if (bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 && bytes[i + 3] === 0x46 && bytes[i + 4] === 0x2d) {
        return 'pdf';
      }
    }
    if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      const ascii = new TextDecoder('latin1').decode(bytes);
      if (ascii.includes('application/epub+zip') || ascii.includes('META-INF/container.xml') || ascii.includes('mimetype')) {
        return 'epub';
      }
    }
  } catch {}
  return 'unknown';
}
