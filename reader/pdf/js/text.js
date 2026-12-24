// The words of a book: read once, page by page, from the PDF (a scan has them if it was put through text recognition),
// kept, and searched the way a reader of old books looks for a word: Greek without its accents and breathings, ς as σ, v
// as u and j as i, a word broken at the line's end as the whole word. For the pages you can see, also where every letter
// stands, so that words can be marked, picked up and highlighted (words.js). And from the numbers printed at the heads
// and feet of the pages, which page is called what.

import { Util } from '../vendor/pdfjs/pdf.min.mjs';
import * as notes from './textstore.js';
import { hebrewVisualQueryVariants, toLogicalHebrew } from './he-text.js';

// ------------------------------------------------------------------ the way words are compared
const LIKE = { ς: 'σ', v: 'u', j: 'i', ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ı: 'i' };
const GONE = /[\p{M}\p{Sk}\u00ad\u2010\u2011\u05F3\u05F4¬\-'’‘ʼʹ′`´"“”„«»]/u;
const folded = new Map();
/** One character as it is compared: '' for what doesn't count. */
function foldChar(c) {
  let f = folded.get(c);
  if (f !== undefined) return f;
  f = '';
  for (const p of c.normalize('NFKD').toLowerCase()) {
    if (/\s/.test(p) || p === '\u05BE') f += ' ';
    else if (!GONE.test(p)) f += LIKE[p] ?? p;
  }
  // (an accent that stands alone comes apart into a space and the accent)
  if (!f.trim() && !/\s/.test(c) && c !== '\u05BE') f = '';
  folded.set(c, f);
  return f;
}

// Nikud and cantillation (U+0591-U+05C7), without the punctuation in that block: maqaf U+05BE, paseq U+05C0,
// sof pasuq U+05C3, nun hafukha U+05C6.
const HEB_MARK = /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/;
const HEB_LETTER = /[\u05D0-\u05EA]/;
/**
 * A space beside a nikud or cantillation mark, as PDF text extraction leaves them inside vocalised words.
 * 'stray': the space stands right before a mark, which never starts a word, so it is no space.
 * 'maybe': a mark, the space, then a Hebrew letter. That is either a stray space inside a word or the space between two
 * words (a vocalised word ending in a mark, the next starting with a vocalised letter), so a search may read it either way.
 */
function markSpace(s, i, len) {
  let j = i + len;
  while (j < s.length && HEB_MARK.test(s[j])) j++;
  if (j > i + len) return 'stray';
  let k = i - 1;
  while (k >= 0 && HEB_MARK.test(s[k])) k--;
  if (k === i - 1 || j >= s.length) return '';
  return HEB_LETTER.test(s[j]) ? 'maybe' : '';
}

const HYPHEN_DASH = /^[-‐‑–]$/;
/** A hyphen or dash at i (len units) with a Hebrew letter before it and one after it, with no line break between. */
function hebrewHyphen(s, i, len) {
  let k = i - 1;
  while (k >= 0 && HEB_MARK.test(s[k])) k--;
  if (k < 0 || !HEB_LETTER.test(s[k])) return false;
  let j = i + len;
  while (j < s.length && HEB_MARK.test(s[j])) j++;
  return j < s.length && HEB_LETTER.test(s[j]);
}

/** A text as it is compared, and for each of its characters where it came from: { f, at }. */
export function fold(s) {
  let f = '';
  const at = [];
  const opt = []; // indexes in f of spaces that may or may not be there (markSpace 'maybe')
  let gap = true; // (no space at the start)
  let broken = false; // the last thing was a hyphen
  for (let i = 0; i < s.length; ) {
    const c = String.fromCodePoint(s.codePointAt(i));
    if (c === '\n' && broken) {
      i += 1; // a word broken at the line's end goes on
      continue;
    }
    let x = foldChar(c);
    // a hyphen (-, U+2010, U+2011) or en dash between two Hebrew letters on one line joins two words, like a maqaf, so it
    // is read as a space, the same as the maqaf. At a line's end it stays the line-break hyphen it was, and between
    // other characters it is dropped as before.
    if (HYPHEN_DASH.test(c) && hebrewHyphen(s, i, c.length)) x = ' ';
    const kind = x === ' ' ? markSpace(s, i, c.length) : '';
    if (kind === 'stray') {
      // a space the PDF put beside a vowel point or cantillation mark, inside a vocalised word: not a space
      i += c.length;
      continue;
    }
    if (x === ' ') {
      if (!gap) {
        if (kind === 'maybe') opt.push(f.length);
        f += ' ';
        at.push(i);
      }
      gap = true;
    } else if (x) {
      for (let k = 0; k < x.length; k++) at.push(i);
      f += x;
      gap = false;
    }
    broken = /[-\u2010\u2011\u05BE¬\u00ad]/.test(c);
    i += c.length;
  }
  return { f, at, opt };
}
export const foldQuery = (q) => fold(q).f.trimEnd();

/**
 * Where `fq` stands in a folded page `p` ({ f, opt }): every start index, like indexOf, except that a space of the page
 * marked optional (`opt`) may be missing from the query, and a space of the query marked optional (`qopt`) may be missing
 * from the page. → [[start, end], …] (end exclusive, in p.f).
 */
export function findFolded(p, fq, qopt = [], most = 2000) {
  const out = [];
  const f = p.f;
  const opt = new Set(p.opt || []);
  const qo = new Set(qopt);
  const isOpt = (i) => f[i] === ' ' && opt.has(i);
  const walk = (i, j) => {
    while (j < fq.length) {
      if (i < f.length && f[i] === fq[j]) {
        i++;
        j++;
      } else if (fq[j] === ' ' && qo.has(j)) j++;
      else if (i < f.length && isOpt(i)) i++;
      else return -1;
    }
    return i;
  };
  for (let s = 0; s < f.length && out.length < most; s++) {
    if (isOpt(s) || f[s] !== fq[0]) continue;
    const e = walk(s, 0);
    if (e > s) out.push([s, e]);
  }
  return out;
}

/** Text as it is copied: a word broken at a line's end whole again, logical Hebrew order restored. */
export const plain = (s) =>
  toLogicalHebrew(
    s
      .replace(/(\p{L})[-\u2010\u00ad\u05BE¬]\n(?=\p{L})/gu, '$1')
      .replace(/\s*\n\s*/g, ' ')
      .replace(/ {2,}/g, ' ')
      .trim(),
  );

// ------------------------------------------------------------------ a page's words
let ruler = null;
const FACE = 100;
/** How far each letter of a run reaches (0 … 1 of the run), measured in a type like its own. */
function reach(str, family) {
  ruler ||= document.createElement('canvas').getContext('2d');
  const font = `${FACE}px ${/mono/.test(family) ? 'monospace' : /sans/.test(family) ? 'sans-serif' : "'Folio Serif', serif"}`;
  if (ruler.font !== font) ruler.font = font;
  const all = ruler.measureText(str).width || 1;
  const out = new Float32Array(str.length + 1);
  for (let i = 1; i < str.length; i++) out[i] = ruler.measureText(str.slice(0, i)).width / all;
  out[str.length] = 1;
  return out;
}

/**
 * A page's text, its lines ending in '\n'. With `place` (the page box's width against its height) also where it stands:
 * for every letter its left and right (xs, xe), and the lines: { a, b (from which letter to which), x0, x1, y0, y1, base,
 * h (the size of its type), pitch (to the next line) }. All in the page box: u from its left edge, v from its head, both
 * 0 … 1, as marks are kept.
 */
export async function readPage(doc, n, place = 0) {
  const page = await doc.getPage(n);
  const { items, styles } = await page.getTextContent();
  const vp = page.getViewport({ scale: 1 });
  let sx = 1 / vp.width;
  let sy = 1 / vp.height;
  let ox = 0;
  let oy = 0;
  if (place) {
    // (the page lies in the box as renderPageToCanvas puts it there)
    const own = vp.width / vp.height;
    if (own > place) {
      sy *= place / own;
      oy = (1 - place / own) / 2;
    } else {
      sx *= own / place;
      ox = (1 - own / place) / 2;
    }
  }
  let str = '';
  const xs = [];
  const xe = [];
  const lines = [];
  let L = null;
  const add = (s, a, b) => {
    for (let i = 0; i < s.length; i++) {
      xs.push(a);
      xe.push(b);
    }
    str += s;
  };
  const close = () => {
    if (!L) return;
    L.b = str.length;
    if (str.slice(L.a).trim()) lines.push(L);
    add('\n', L.x1, L.x1);
    L = null;
  };
  for (const it of items) {
    if (!it.str) {
      if (it.hasEOL) close();
      continue;
    }
    const m = Util.transform(vp.transform, it.transform);
    const h = Math.hypot(m[2], m[3]) || 1;
    const turned = Math.abs(m[1]) > 0.2 * Math.abs(m[0]);
    const x0 = m[4];
    const x1 = turned ? x0 + h : x0 + it.width;
    const base = m[5];
    if (L) {
      const same = Math.abs(base - L.by) < 0.5 * Math.max(h, L.hy) && x0 > L.px - 0.6 * L.hy && x0 < L.px + 2.6 * Math.max(h, L.hy) && !turned && !L.turned;
      if (!same) close();
      else if (x0 - L.px > 0.16 * Math.min(h, L.hy) && !/\s$/.test(str) && !/^\s/.test(it.str)) add(' ', ox + L.px * sx, ox + x0 * sx);
    }
    if (!it.str.trim()) {
      if (L) add(it.str, ox + x0 * sx, ox + x1 * sx);
      if (it.hasEOL) close();
      continue;
    }
    if (!L) L = { a: str.length, b: 0, x0: Infinity, x1: 0, y0: Infinity, y1: 0, base: 0, h: 0, by: base, hy: h, px: x1, turned };
    const st = styles[it.fontName] || {};
    const up = Math.min(0.95, Math.max(0.68, st.ascent || 0.8));
    const down = Math.min(0.34, Math.max(0.16, -(st.descent || -0.2)));
    if (h > L.hy) {
      L.by = base;
      L.hy = h;
    }
    L.px = Math.max(L.px, x1);
    L.x0 = Math.min(L.x0, ox + x0 * sx);
    L.x1 = Math.max(L.x1, ox + x1 * sx);
    L.y0 = Math.min(L.y0, oy + (base - up * h) * sy);
    L.y1 = Math.max(L.y1, oy + (base + down * h) * sy);
    L.base = oy + L.by * sy;
    L.h = L.hy * sy;
    if (place && !turned && it.str.length > 1) {
      const r = reach(it.str, st.fontFamily || '');
      for (let i = 0; i < it.str.length; i++) {
        xs.push(ox + (x0 + r[i] * it.width) * sx);
        xe.push(ox + (x0 + r[i + 1] * it.width) * sx);
      }
      str += it.str;
    } else add(it.str, ox + x0 * sx, ox + x1 * sx);
    if (it.hasEOL) close();
  }
  close();
  page.cleanup();
  if (!place) return { str };
  // from each line to the one under it
  for (const l of lines) {
    let d = Infinity;
    for (const o of lines) if (o !== l && Math.min(o.x1, l.x1) > Math.max(o.x0, l.x0)) d = Math.min(d, Math.abs(o.base - l.base) || Infinity);
    l.pitch = Number.isFinite(d) ? Math.max(d, 0.7 * l.h) : 1.3 * l.h;
  }
  return { str, xs, xe, lines, place };
}

const LETTER = /[\p{L}\p{M}\p{N}\p{Sk}'’ʼ]/u;

/** The letter at a spot of the page: { line, i } (i between a line's a and b), or null further from any line than `slack` line heights. */
export function letterAt(t, u, v, slack = Infinity, keep = null) {
  if (!t || !t.lines.length) return null;
  let best = null;
  let far = Infinity;
  for (const l of t.lines) {
    if (l.turned) continue;
    const mid = (l.y0 + l.y1) / 2;
    const half = (l.y1 - l.y0) / 2;
    const dy = Math.max(0, Math.abs(v - mid) - (l === keep ? 0.72 * l.pitch : Math.min(half, 0.5 * l.pitch))) / l.h;
    const dx = (Math.max(0, l.x0 - u, u - l.x1) * t.place) / l.h;
    const d = dy * 3 + dx;
    if (d < far) {
      far = d;
      best = l;
    }
  }
  if (!best || far > slack) return null;
  // Works for LTR, RTL, and mixed bidi lines alike by picking the glyph whose horizontal span is closest to u
  let bestI = best.a;
  let bestDist = Infinity;
  for (let k = best.a; k < best.b; k++) {
    const lo = Math.min(t.xs[k], t.xe[k]);
    const hi = Math.max(t.xs[k], t.xe[k]);
    const dist = u < lo ? lo - u : u > hi ? u - hi : 0;
    if (dist < bestDist) {
      bestDist = dist;
      bestI = k;
      if (dist === 0) break;
    }
  }
  return { line: best, i: bestI };
}

/** The word around letter i: [from, to), or null between words. */
export function wordAt(t, i) {
  if (!LETTER.test(t.str[i] || '')) {
    if (i > 0 && LETTER.test(t.str[i - 1])) i--;
    else return null;
  }
  let a = i;
  let b = i + 1;
  while (a > 0 && LETTER.test(t.str[a - 1])) a--;
  while (b < t.str.length && LETTER.test(t.str[b])) b++;
  return [a, b];
}

/** Where letters a … b stand: one box a line, { line, x0, x1, y0, y1, a, b }. */
export function boxes(t, a, b) {
  const out = [];
  for (const line of t.lines) {
    let i = Math.max(a, line.a);
    let j = Math.min(b, line.b);
    while (i < j && /\s/.test(t.str[i])) i++;
    while (j > i && /\s/.test(t.str[j - 1])) j--;
    if (i >= j) continue;
    let x0 = Infinity;
    let x1 = -Infinity;
    for (let k = i; k < j; k++) {
      const lo = Math.min(t.xs[k], t.xe[k]);
      const hi = Math.max(t.xs[k], t.xe[k]);
      if (lo < x0) x0 = lo;
      if (hi > x1) x1 = hi;
    }
    if (!Number.isFinite(x0)) {
      x0 = Math.min(t.xs[i], t.xe[j - 1]);
      x1 = Math.max(t.xs[i], t.xe[j - 1]);
    }
    out.push({ line, x0, x1, y0: line.y0, y1: line.y1, a: i, b: j });
  }
  return out;
}

// ------------------------------------------------------------------ the whole book
export class BookText {
  constructor(meta, place) {
    this.meta = meta;
    this.place = place;
    this.pages = null; // every page's text, once read
    this.folds = [];
    this.near = new Map(); // page → its words with their places
    this.asked = new Map();
    this.doc = null;
    this.done = 0; // how many pages have been read
    this.fast = false;
    this.listeners = new Set();
  }

  /** The PDF is open: read on (at once if it was read another time). */
  async start(doc) {
    this.doc = doc;
    const kept = await notes.getText(this.meta.id);
    if (this.over) return;
    if (kept && kept.length === this.meta.pages) {
      this.pages = kept;
      this.done = kept.length;
      this.tell();
      return;
    }
    this.pages = new Array(this.meta.pages);
    for (let n = 1; n <= this.meta.pages; n++) {
      if (!this.fast) await new Promise((r) => setTimeout(r, n === 1 ? 2500 : 25)); // (in the background: what you see comes first)
      if (this.over) return;
      try {
        this.pages[n - 1] = (await readPage(doc, n)).str;
      } catch {
        this.pages[n - 1] = '';
      }
      if (this.over) return;
      this.done = n;
      if (n % 20 === 0) this.tell();
    }
    notes.putText(this.meta.id, this.pages);
    this.tell();
  }

  /** Someone is waiting: read as fast as it goes. */
  hurry() {
    this.fast = true;
  }
  get ready() {
    return !!this.pages && this.done >= this.meta.pages;
  }
  /** Are there words at all? (Known once some pages have been read.) */
  get empty() {
    if (!this.pages || this.done < Math.min(12, this.meta.pages)) return false;
    let n = 0;
    for (const p of this.pages) if (p) n += p.length;
    return n < 12 * this.done;
  }

  onRead(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  tell() {
    for (const f of this.listeners) f(this);
  }

  /** A page's words with their places, if they are at hand; else they are fetched, and `then` called. */
  words(n, then = null) {
    const t = this.near.get(n);
    if (t || !this.doc || n < 1 || n > this.meta.pages) return t || null;
    if (!this.asked.has(n)) {
      this.asked.set(
        n,
        readPage(this.doc, n, this.place)
          .then((p) => {
            this.near.set(n, p);
            if (this.near.size > 24) this.near.delete(this.near.keys().next().value);
            return p;
          })
          .catch(() => null)
          .finally(() => this.asked.delete(n)),
      );
    }
    if (then) this.asked.get(n).then((p) => p && !this.over && then(p));
    return null;
  }

  folded(n) {
    const s = this.pages && this.pages[n - 1];
    if (s == null) return null;
    return (this.folds[n - 1] ||= fold(s));
  }

  /** Every place a word (or several, one after another) stands, page by page: { n, a, b }. Includes Hebrew visual-order fallback. */
  find(q, most = 2000) {
    const qf = fold(q);
    const f = qf.f.trimEnd();
    const out = [];
    if (!f || !this.pages) return out;
    const queries = [f, ...hebrewVisualQueryVariants(f)];
    for (let n = 1; n <= this.done && out.length < most; n++) {
      const p = this.folded(n);
      if (!p) continue;
      const seen = new Set();
      for (const fq of queries) {
        for (const [i, end] of findFolded(p, fq, qf.opt, most)) {
          if (out.length >= most) break;
          const a = p.at[i];
          const last = p.at[end - 1];
          const s = this.pages[n - 1];
          let b = last + String.fromCodePoint(s.codePointAt(last)).length;
          while (b < s.length && /\p{M}/u.test(s[b])) b++;
          const key = a + ':' + b;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ n, a, b });
        }
      }
    }
    return out;
  }

  /** The words round a find: [before, itself, after]. */
  around(hit, room = 46) {
    const s = this.pages[hit.n - 1];
    let a = Math.max(0, hit.a - Math.round(room * 0.6));
    let b = Math.min(s.length, hit.b + room);
    if (a > 0) while (a < hit.a && !/\s/.test(s[a - 1])) a++;
    if (b < s.length) while (b > hit.b && !/\s/.test(s[b])) b--;
    const run = (x, y) => s.slice(x, y).replace(/[-\u00ad¬]\n(?=\p{Ll})/gu, '').replace(/\s+/g, ' ');
    return [run(a, hit.a).trimStart(), run(hit.a, hit.b), run(hit.b, b).trimEnd()];
  }

  close() {
    this.over = true;
    this.listeners.clear();
  }
}

// ------------------------------------------------------------------ which page is called what
/**
 * The page numbers printed in the book, from the numbers that stand at the pages' heads and feet: where they run on evenly
 * (the PDF's page 60 is 46, its 61 is 47 …), that is the numbering; plates bound in shift it, and a preface has none.
 * → [[from page, that many pages ahead of the printed number], …] (null: no number), or null when they can't be told.
 */
export function printedNumbers(pages) {
  const N = pages.length;
  const seen = pages.map((s) => {
    const l = (s || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const out = new Set();
    const take = (x) => {
      const v = parseInt(x, 10);
      if (v > 0 && v < 5000) out.add(v);
    };
    l.forEach((x, i) => {
      if (i > 1 && i < l.length - 2) return; // (further in stand the numbers of chapters, lines and notes)
      if (/^[[(—–\-\s]*\d{1,4}[\])—–\-\s.]*$/.test(x)) take(x.replace(/\D/g, ''));
      else {
        const a = x.match(/^(\d{1,4})(?=\s|$)/);
        const b = x.match(/(?:^|\s)(\d{1,4})$/);
        if (a) take(a[1]);
        if (b) take(b[1]);
      }
    });
    return out;
  });
  const votes = new Map();
  seen.forEach((set, i) => {
    for (const v of set) votes.set(i + 1 - v, (votes.get(i + 1 - v) || 0) + 1);
  });
  const cand = [...votes].filter(([, c]) => c >= 4).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([o]) => o);
  const spoken = seen.filter((s) => s.size).length;
  if (!cand.length || spoken < 5) return null;
  // the numbering that fits the pages best, changing seldom
  const states = [null, ...cand];
  const CHANGE = 6; // (a chapter or a line number that happens to fit a few pages is not a new numbering)
  let score = states.map(() => 0);
  const back = [];
  for (let n = 1; n <= N; n++) {
    const set = seen[n - 1];
    const best = score.indexOf(Math.max(...score));
    const from = [];
    score = states.map((o, k) => {
      const stay = score[k];
      const come = score[best] - CHANGE;
      from[k] = come > stay ? best : k;
      const base = Math.max(stay, come);
      if (o == null) return base;
      if (n - o < 1) return -1e9;
      return base + (set.has(n - o) ? 1 : set.size ? -0.35 : 0.001);
    });
    back.push(from);
  }
  let k = score.indexOf(Math.max(...score));
  const way = new Array(N);
  for (let n = N; n >= 1; n--) {
    way[n - 1] = states[k];
    k = back[n - 1][k];
  }
  const runs = [];
  way.forEach((o, i) => (!runs.length || runs[runs.length - 1][1] !== o) && runs.push([i + 1, o]));
  // a numbering stands on most of its pages: where it fits only now and then, it was chance
  let fits = 0;
  for (let i = 0; i < runs.length; i++) {
    const [from, o] = runs[i];
    if (o == null) continue;
    const to = i + 1 < runs.length ? runs[i + 1][0] : N + 1;
    let is = 0;
    let could = 0;
    for (let n = from; n < to; n++) {
      if (seen[n - 1].size) could++;
      if (seen[n - 1].has(n - o)) is++;
    }
    if (is < 5 || is < 0.2 * (to - from) || is < (is < 25 ? 0.5 : 0.3) * could) return null; // (text recognition misreads many)
    fits += is;
  }
  if (!fits) return null;
  return runs.length === 1 && runs[0][1] === 0 ? [] : runs;
}

/** A book's names for its pages. meta.nums: { runs } from the print, { labels } from the PDF; meta.own: set by hand. */
export class Numbers {
  constructor(meta) {
    this.meta = meta;
    this.N = meta.pages;
  }
  off(n) {
    const { own, nums } = this.meta;
    let o;
    for (const [from, x] of own || []) if (from <= n) o = x;
    if (o !== undefined) return o;
    o = 0;
    for (const [from, x] of (nums && nums.runs) || []) if (from <= n) o = x;
    return o;
  }
  /** What page n is called. One without a number of its own: the PDF's, in brackets. */
  name(n) {
    const { own, nums } = this.meta;
    if (nums && nums.labels && !(own && own.some(([from]) => from <= n))) return nums.labels[n - 1] || `(${n})`;
    const o = this.off(n);
    return o == null || n - o < 1 ? `(${n})` : String(n - o);
  }
  get plain() {
    return this.name(1) === '1' && this.name(this.N) === String(this.N);
  }
  /** The page called that, nearest to `at` if there are several; null when there is none. */
  page(name, at = 1) {
    const s = String(name).trim().toLowerCase();
    let best = null;
    for (let n = 1; n <= this.N; n++) if (this.name(n).toLowerCase() === s && (best == null || Math.abs(n - at) < Math.abs(best - at))) best = n;
    if (best != null) return best;
    const bare = s.match(/^\(?(\d+)\)?$/);
    if (!bare) return null;
    if (s.startsWith('(')) return Math.min(this.N, Math.max(1, +bare[1]));
    // (a number past the last, or one that isn't printed: the nearest there is)
    let far = Infinity;
    for (let n = 1; n <= this.N; n++) {
      const v = parseInt(this.name(n), 10);
      if (Number.isFinite(v) && Math.abs(v - +bare[1]) < far) {
        far = Math.abs(v - +bare[1]);
        best = n;
      }
    }
    return best ?? Math.min(this.N, Math.max(1, +bare[1]));
  }
  /** Page n is printed `v`: from there on they count from that. null: as it was. */
  set(n, v) {
    const own = (this.meta.own || []).filter(([from]) => from !== n);
    if (v != null) own.push([n, n - v]);
    own.sort((a, b) => a[0] - b[0]);
    // (one that says what holds there anyway is not needed)
    this.meta.own = own.length ? own : undefined;
  }
}

/** The PDF's own names for its pages, when they say more than 1, 2, 3 … */
export async function pdfNames(doc) {
  try {
    const l = await doc.getPageLabels();
    if (!l || l.length !== doc.numPages) return null;
    if (l.every((x, i) => x === String(i + 1)) || l.filter(Boolean).length < l.length / 2) return null;
    return l;
  } catch {
    return null;
  }
}
