/**
 * Hebrew text normalization, visual-order PDF search fallback, and logical-order copy helpers.
 *
 * Handles:
 * - Niqqud & cantillation marks (U+0591-U+05C7, stripped via NFKD + \p{M})
 * - Hebrew presentation forms (U+FB1D-U+FB4F, decomposed via NFKD)
 * - Geresh (׳ / '), Gershayim (״ / "), Maqaf (־ / -), soft hyphen & line-break hyphenation
 * - Visual-order Hebrew PDFs where pdf.js extracts characters in reversed left-to-right order
 */

const HEBREW_RE = /[\u0590-\u05FF]/;
const HEBREW_RUN_RE = /[\u0590-\u05FF]+/g;
const HEBREW_PHRASE_RE = /[\u0590-\u05FF][\u0590-\u05FF\s]*[\u0590-\u05FF]|[\u0590-\u05FF]/g;
const FINAL_LETTERS = new Set(['ך', 'ם', 'ן', 'ף', 'ץ']);
const NON_FINAL_LETTERS = new Set(['כ', 'מ', 'נ', 'פ', 'צ']);

export function hasHebrew(s) {
  return Boolean(s && HEBREW_RE.test(s));
}

/** Reverse a single string by code points. */
function rev(s) {
  return [...s].reverse().join('');
}

/**
 * Produce visual-order query variants for a folded Hebrew query string:
 *  - Whole Hebrew phrase reversed (e.g. "שלום עולם" -> "םלוע םולש")
 *  - Each Hebrew word reversed individually in place (e.g. "שלום עולם" -> "םולש םלוע")
 */
export function hebrewVisualQueryVariants(foldedQuery) {
  if (!hasHebrew(foldedQuery)) return [];
  const out = new Set();
  const whole = foldedQuery.replace(HEBREW_PHRASE_RE, (m) => rev(m));
  if (whole !== foldedQuery) out.add(whole);
  const perWord = foldedQuery.replace(HEBREW_RUN_RE, (m) => rev(m));
  if (perWord !== foldedQuery) out.add(perWord);
  return [...out];
}

/**
 * Detect whether a copied Hebrew string appears to be in visual (reversed) order,
 * e.g. final letters (ך ם ן ף ץ) appearing at the start of words rather than the end,
 * and convert it back to logical reading order.
 */
export function toLogicalHebrew(str) {
  if (!hasHebrew(str)) return str;
  const words = str.match(/[\u05D0-\u05EA]{2,}/g) || [];
  if (!words.length) return str;
  let visualSignals = 0;
  let logicalSignals = 0;
  for (const w of words) {
    const first = w[0];
    const last = w[w.length - 1];
    if (FINAL_LETTERS.has(first)) visualSignals += 2;
    if (FINAL_LETTERS.has(last)) logicalSignals += 2;
    if (NON_FINAL_LETTERS.has(last) && FINAL_LETTERS.has(first)) visualSignals += 1;
  }
  if (visualSignals > logicalSignals) {
    return str.replace(HEBREW_PHRASE_RE, (m) => rev(m));
  }
  return str;
}
