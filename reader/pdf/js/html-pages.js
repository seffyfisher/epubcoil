// Each browser CSS column is a physical leaf. Paint the *same* XHTML into
// the PDF and place a searchable text layer at its measured positions.
import { FONT_DEFINITIONS, getIframeFontFacesCSS } from '../../js/settings.js';
import { Pdf } from './type/pdf.js';
import { openFace } from './type/faces.js';
import { dataURL, htmlSource } from './html-source.js';
import { fontFor } from './reading-options.js';

const W = 520, H = 800, SCALE = 2.5;
const unit = 72 / 96;
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

async function embeddedCSS(family) {
  const fonts = FONT_DEFINITIONS.filter(f => family.includes(f.family));
  const rules = getIframeFontFacesCSS().split('@font-face').slice(1)
    .filter(rule => fonts.some(f => rule.includes('"' + f.family + '"')));
  const inline = await Promise.all(rules.map(async rule => {
    const url = rule.match(/url\("([^"]+)"\)/)[1];
    const response = await fetch(url);
    if (!response.ok) throw new Error('Missing book font');
    return '@font-face' + rule.replace(url, await dataURL(await response.blob()));
  }));
  return inline.join('\n');
}

// Keep print styling local, even when a document contains an @import,
// animation, fixed-position overlay or a remote background/font.
function printCSS(styles, root, options) {
  function allowed(style) {
    const out = [];
    for (const key of style) {
      const value = style.getPropertyValue(key);
      if (/^(?:position|inset|transform|translate|scale|rotate|z-index|animation|transition|column|overflow|content|cursor|filter|--)/.test(key)) continue;
      if (/url\s*\(|image-set|expression|var\s*\(|[\\<>]/i.test(value)) continue;
      if (key === 'font-size' && /^(?:\d+(?:\.\d+)?)(?:px|pt|rem)$/.test(value)) {
        out.push(key + ':' + parseFloat(value) * options.fontSize / 100 + value.match(/[a-z]+$/)[0]);
      } else out.push(key + ':' + value);
    }
    return out.join(';');
  }
  for (const el of root.querySelectorAll('[style]')) el.style.cssText = allowed(el.style);
  if (!styles.length) return '';
  const css = new CSSStyleSheet();
  css.replaceSync(styles.join('\n'));
  const out = [];
  for (const rule of css.cssRules) {
    if (!rule.selectorText || !rule.style) continue;
    const selectors = rule.selectorText.split(',').map(s => {
      const child = s.trim().replace(/^(?:html|:root)\s*/, '').replace(/^body\b/, '[data-print-body]');
      return '.sheet' + (child ? ' ' + child : '');
    });
    out.push(selectors.join(',') + '{' + allowed(rule.style) + '}');
  }
  return out.join('\n');
}

function sheetCSS(o, width, height) {
  return `
    .sheet { width:${width}px!important; height:${height}px!important; column-width:${width}px;
      column-fill:auto;column-gap:0; margin:0!important;padding:0!important; box-sizing:border-box;
      color:#151515; font:${18 * o.fontSize / 100}px/${o.lineHeight} ${fontFor(o)};
      overflow-wrap:anywhere; text-align:start; text-size-adjust:none; -webkit-text-size-adjust:none;
      word-spacing:${o.wordSpacing}em;letter-spacing:${o.letterSpacing}em; }
    .sheet p { margin:0 0 ${o.paragraphSpacing}em; }
    .sheet :is(p,li,blockquote,dd) { text-align:${o.justify ? 'justify' : 'start'}; }
    .sheet :is(h1,h2,h3,h4,h5,h6) { break-after:avoid; line-height:1.25; }
    .sheet :is(pre,code) { direction:ltr; unicode-bidi:isolate; }
    .sheet :is(.plain,pre) { white-space:pre-wrap; }
    .sheet table { border-collapse:collapse; max-width:100%; }
    .sheet :is(td,th) { border:1px solid currentColor; padding:.25em .45em; }
    .sheet tr { break-inside:avoid; }
    .sheet img { max-width:100%!important; max-height:${height - 50}px!important; object-fit:contain; }
    .sheet > :first-child, .sheet > div:first-child > :first-child { margin-top:0; }
    .sheet, .sheet * { box-sizing:border-box; max-width:100%; }
    .sheet { direction:inherit!important; }
    .sheet, .sheet :not(code,pre,kbd,samp) {
      ${o.font !== 'default' ? 'font-family:' + fontFor(o) + '!important;' : ''}
    }
    .sheet p {
      ${o.paragraphSpacing !== .7 ? 'margin-block:0 ' + o.paragraphSpacing + 'em!important;' : ''}
    }
    .sheet :is(p,li,blockquote,dd,div) {
      ${o.justify ? 'text-align:justify!important;' : ''}
      ${o.wordSpacing ? 'word-spacing:' + o.wordSpacing + 'em!important;' : ''}
      ${o.letterSpacing ? 'letter-spacing:' + o.letterSpacing + 'em!important;' : ''}
      line-height:${o.lineHeight}!important;
      -webkit-hyphens:${o.hyphenate ? 'auto' : 'manual'}; hyphens:${o.hyphenate ? 'auto' : 'manual'};
    }`;
}

async function printFrame() {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;border:0;width:520px;height:800px;pointer-events:none';
  const ready = new Promise(resolve => frame.onload = resolve);
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'"><body style="margin:0;overflow:hidden">`;
  document.body.append(frame);
  await ready;
  return frame;
}

// Preserve logical order. Only split words which actually wrap onto another line.
function measure(root, width, rtl, headings) {
  const doc = root.ownerDocument, view = doc.defaultView;
  const start = root.getBoundingClientRect();
  const column = r => Math.max(0, Math.floor((rtl ? start.right - r.right : r.left - start.left) / width + 0.001));
  const pages = [], outline = [], offsets = [];
  const range = doc.createRange();
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let offset = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.nodeType === 1) {
      if (node.localName === 'img') {
        const r = node.getClientRects()[0];
        if (r) offsets[column(r)] ??= offset;
        offset++;
      }
      continue;
    }
    const size = parseFloat(view.getComputedStyle(node.parentElement).fontSize);
    function word(a, b) {
      range.setStart(node, a);
      range.setEnd(node, b);
      const rects = range.getClientRects();
      const r = rects[0];
      if (!r || !r.width || !r.height) return;
      if (rects.length > 1 && b > a + 1) {
        const mid = (a + b) >> 1;
        word(a, mid);
        word(mid, b);
        return;
      }
      const index = column(r);
      const x = r.left - start.left + (rtl ? index : -index) * width;
      const y = r.top - start.top + (r.height - size) / 2 + size * .8;
      offsets[index] ??= offset + a;
      (pages[index] ||= []).push({ x, y, w: r.width, size, text: node.data.slice(a, b) });
    }
    for (const m of node.data.matchAll(/\S+/gu)) word(m.index, m.index + m[0].length);
    offset += node.length;
  }
  // A book can use ordinary paragraphs for chapter titles. Prefer its
  // declared EPUB 2/3 navigation, resolving anchors in the new layout.
  for (const { title, depth, node } of headings) {
    const target = node.id ? doc.getElementById(node.id) : root;
    const rect = target?.getClientRects()[0];
    if (rect) outline.push({ title, depth, page: column(rect) });
  }
  if (!outline.length) for (const h of root.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
    const r = h.getClientRects()[0];
    if (r && h.textContent.trim()) outline.push({ title: h.textContent.trim(), page: column(r), depth: Number(h.localName[1]) - 1 });
  }
  // Use actual content bounds, not scrollWidth. A long unbreakable table
  // can overflow a column by a few pixels without adding another page.
  return { pages, outline, length: offset, offsets };
}

async function snapshot(canvas, xml, x, y, left, width, height) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${W} ${H}"><foreignObject width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:absolute;left:${left}px;top:${y}px;width:${width}px;height:${height}px;overflow:hidden"><div style="position:relative;left:${x}px">${xml}</div></div></foreignObject></svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  // Lossless text, compact even for long chapters. Keep full colour for pictures.
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const grey = new Uint8Array(pixels.length / 4);
  for (let p = 0; p < pixels.length; p += 4) {
    const value = pixels[p];
    if (pixels[p + 1] !== value || pixels[p + 2] !== value) {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .93));
      return { jpeg: new Uint8Array(await blob.arrayBuffer()) };
    }
    grey[p / 4] = value;
  }
  // Do not replace a saved book if the browser silently skipped foreignObject.
  if (grey.every(value => value === 255)) return null;
  const stream = new Blob([grey]).stream().pipeThrough(new CompressionStream('deflate'));
  return { flateGrey: new Uint8Array(await new Response(stream).arrayBuffer()) };
}

async function searchFace() {
  return openFace('source-r', async name => {
    const res = await fetch(new URL('../assets/type/' + name + '.bin', import.meta.url));
    return new Uint8Array(await res.arrayBuffer());
  });
}

// Invisible, mapped glyphs use the browser's word bounds, independent of
// the displayed font (including system fonts which cannot be embedded).
function textLayer(pdf, face, words, left, top) {
  pdf.textBegin();
  pdf.at.ops.push('3 Tr');
  for (const { x, y, w, size, text } of words) {
    const chars = Array.from(text);
    if (/[\u0590-\u08ff]/.test(text)) chars.reverse();
    const glyphs = chars.map(c => face.map.get(c.codePointAt(0)) ?? face.map.get(120));
    let advance = 0;
    const positions = glyphs.map(g => { const at = advance; advance += face.adv[g]; return at; });
    if (!advance || !size) continue;
    pdf.run(face, size * unit, (x + left) * unit, (y + top) * unit, glyphs,
      positions.map(p => p * w * unit / advance), chars, w * face.upem / (size * advance));
  }
  pdf.at.ops.push('0 Tr');
  pdf.textEnd();
}

// Keep a long single-file document from being decoded in full for every leaf.
// Break between top-level blocks only, leaving lists, tables and figures intact.
async function* batches(sections, signal) {
  for (let i = 0; i < sections.length; i++) {
    signal?.throwIfAborted();
    const { fragment, styles = [], headings = [] } = await sections[i]();
    let container = fragment;
    while (container.children.length === 1 && container.firstElementChild.matches('div,section,article,main') &&
      [...container.childNodes].every(n => n.nodeType === 1 || !n.textContent.trim())) {
      container = container.firstElementChild;
    }
    const ranges = [];
    for (const node of container.childNodes) {
      const group = ranges.at(-1);
      const block = node.nodeType === 1 && node.matches('div,p,h1,h2,h3,section,article,ul,ol,table,blockquote,figure,pre');
      if (!group || (block && group.length >= 24000)) ranges.push({ nodes: [], length: 0 });
      ranges.at(-1).nodes.push(node);
      ranges.at(-1).length += node.textContent.length;
    }
    for (const [j, range] of ranges.entries()) {
      let part = fragment;
      if (ranges.length > 1) {
        part = document.createDocumentFragment();
        let parent = part;
        for (const el of ancestors(container)) parent = parent.appendChild(el.cloneNode(false));
        for (const node of range.nodes) parent.append(node);
      }
      yield { fragment: part, styles, headings: j ? headings.filter(h => h.node.id) : headings, start: (i + j / ranges.length) / sections.length, size: 1 / ranges.length / sections.length };
    }
  }
}

function ancestors(element) {
  const chain = [];
  for (let n = element; n?.nodeType === 1; n = n.parentElement) chain.unshift(n);
  return chain;
}

export async function printBook(file, format, layout, progress = () => {}, signal) {
  progress('הכנת הספר', 0);
  const source = await htmlSource(file, format);
  const frame = await printFrame();
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  try {
    const { title, author, lang, rtl, cover, sections } = source;
    const pdf = new Pdf({ w: W * unit, h: H * unit, title, author, lang });
    const [fontCSS, face] = await Promise.all([embeddedCSS(fontFor(layout)), searchFace()]);
    const width = Math.round(Math.min(W - 40 - layout.margins * 2, layout.maxWidth * .6));
    const left = (W - width) / 2, top = 34 + Math.round(layout.margins / 2);
    const height = H - top * 2;
    const doc = frame.contentDocument;
    const starts = [];
    let base = 0, painted = false;
    for await (const { fragment, styles, headings, start, size } of batches(sections, signal)) {
      if (!fragment.textContent.trim() && !fragment.querySelector('img')) continue;
      const style = doc.createElement('style');
      const root = doc.createElement('div');
      root.className = 'sheet';
      root.dir = rtl ? 'rtl' : 'ltr';
      root.lang = lang || 'en';
      root.append(fragment);
      style.textContent = fontCSS + sheetCSS(layout, width, height) + printCSS(styles, root, layout);
      const wrap = doc.createElement('div');
      wrap.style.width = width + 'px';
      wrap.dir = root.dir;
      wrap.append(style, root);
      doc.body.replaceChildren(wrap);
      await Promise.all(Array.from(root.querySelectorAll('img'), image => image.decode().catch(() => image.replaceWith(image.alt || ''))));
      void root.offsetWidth;
      await doc.fonts.ready;
      const { pages, outline, length, offsets } = measure(root, width, rtl, headings);
      const count = offsets.length;
      const xml = new XMLSerializer().serializeToString(wrap);
      for (const h of outline) {
        if (h.page < count) pdf.outline.push({ ...h, page: h.page + pdf.pages.length });
      }
      for (let n = 0; n < count; n++) {
        signal?.throwIfAborted();
        progress('עימוד הספר · עמוד ' + (pdf.pages.length + 1), .95 * (start + size * n / count));
        const picture = await snapshot(canvas, xml, (rtl ? n : -n) * width, top, left, width, height);
        const words = pages[n] || [];
        starts.push(offsets[n] == null ? starts.at(-1) ?? base : base + offsets[n]);
        pdf.page();
        if (picture) {
          pdf.image({ key: pdf.pages.length, ...picture, w: canvas.width, h: canvas.height }, 0, 0, pdf.w, pdf.h);
          painted = true;
        }
        textLayer(pdf, face, words, left, top);
        if (n % 3 === 2) await tick();
      }
      base += length + 1;
    }
    if (!painted) throw new Error('No readable content');
    signal?.throwIfAborted();
    progress('שמירת העמודים', .96);
    return { pdf: await pdf.save(), title, author, rtl, cover, layout, starts };
  } finally {
    canvas.width = canvas.height = 1;
    frame.remove();
    source.destroy?.();
  }
}
