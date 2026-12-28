// Local documents implement the same section, navigation and search API as Foliate books.
import DOMPurify from '../vendor/documents/purify.js';
import { ReaderError } from './errors.js';
import { escapeHTML } from './he.js';

const MiB = 1024 * 1024;
const office = new Set(['doc', 'docx', 'rtf', 'odt']);

async function checkArchive(file, format) {
  const { ZipReader, BlobReader } = await import('../vendor/foliate-js/vendor/zip.js');
  const reader = new ZipReader(new BlobReader(file));
  try {
    const entries = await reader.getEntries();
    const main = format === 'docx' ? 'word/document.xml' : 'content.xml';
    if (!entries.some(entry => entry.filename === main)) throw new ReaderError('invalid-document');
    if (entries.some(entry => entry.encrypted)) throw new ReaderError('locked-document');
    if (entries.length > 10000 || entries.reduce((sum, e) => sum + e.uncompressedSize, 0) > 192 * MiB) {
      throw new ReaderError('large-document');
    }
  } finally {
    await reader.close();
  }
}

function convert(file, format, workerURL) {
  const worker = new Worker(workerURL, { type: 'module' });
  let timer;
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new ReaderError('slow-document')), 45000);
    worker.onmessage = ({ data }) => data.error ? reject(new ReaderError(data.error)) : resolve(data);
    worker.onerror = () => reject(new ReaderError('invalid-document'));
    worker.postMessage({ file, format });
  }).finally(() => {
    clearTimeout(timer);
    worker.terminate();
  });
}

export function cleanContent({ html, text }, format, print = false) {
  const template = document.createElement('template');
  if (text != null) {
    for (const block of text.split(/\n[ \t]*\n+/)) {
      if (!block.trim()) continue;
      const p = document.createElement('p');
      p.textContent = block;
      p.className = 'plain';
      template.content.append(p);
    }
    return { fragment: template.content };
  }

  // Parse in an inert template so remote images cannot load before sanitization.
  // Parsing as a template drops <body> and its attributes. Retain the
  // original body as a regular block inside the isolated print frame.
  template.innerHTML = print ? html.replace(/<body(?=\s|>)/i, '<div data-print-body=""').replace(/<\/body\s*>/i, '</div>') : html;
  const body = template.content.querySelector('[data-print-body]');
  const dir = body?.getAttribute('dir') || html.match(/<html\b[^>]*\bdir=["'](rtl|ltr)["']/i)?.[1];
  const language = body?.getAttribute('lang') || html.match(/<html\b[^>]*\blang=["']([\w-]+)["']/i)?.[1];
  const title = format === 'html' ? template.content.querySelector('title')?.textContent.trim() : '';
  template.content.querySelector('title')?.remove();
  // The 3D printer only uses this fragment in a sandbox, with a restrictive CSP.
  const styles = print ? Array.from(template.content.querySelectorAll('style'), s => s.textContent) : [];
  for (const style of template.content.querySelectorAll('style')) style.remove();
  const fragment = DOMPurify.sanitize(template.content, {
    RETURN_DOM_FRAGMENT: true,
    ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false,
    ALLOWED_TAGS: [
      'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'div', 'span', 'section',
      'article', 'main', 'header', 'footer', 'aside', 'mark', 'q', 'abbr', 'time', 'kbd', 'samp',
      'strong', 'em', 'b', 'i', 'u', 's', 'del', 'sub', 'sup', 'a', 'img', 'figure',
      'figcaption', 'blockquote', 'code', 'pre', 'ol', 'ul', 'li', 'dl', 'dt', 'dd',
      ...(print ? ['center', 'small', 'big', 'ins', 'cite', 'bdi', 'bdo', 'ruby', 'rt', 'rp', 'address', 'wbr', 'font', 'col', 'colgroup'] : []),
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption',
    ],
    ALLOWED_ATTR: ['dir', 'lang', 'href', 'id', 'src', 'alt', 'colspan', 'rowspan', 'start',
      ...(print ? ['data-print-body', 'class', 'style', 'align', 'width', 'height', 'color', 'size', 'type', 'hidden', 'value'] : [])],
  });
  for (const image of fragment.querySelectorAll('img')) {
    if (!/^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(image.getAttribute('src') || '')) {
      image.replaceWith(image.alt || '');
    }
  }
  for (const link of fragment.querySelectorAll('a[href]')) {
    if (!/^(?:https?:\/\/|mailto:|#)/i.test(link.getAttribute('href'))) link.removeAttribute('href');
  }
  return { fragment, title, styles, dir, language };
}

const style = `
  body { overflow-wrap: anywhere; }
  .plain, pre { white-space: pre-wrap; }
  code, pre { direction: ltr; unicode-bidi: isolate; }
  table { border-collapse: collapse; max-width: 100%; }
  td, th { border: 1px solid currentColor; padding: .3em .5em; }
  img { max-width: 100%; max-height: 80vh; object-fit: contain; }
  h1, h2, h3 { break-after: avoid; line-height: 1.3; }
`;

function makeBook(fragment, title) {
  const sample = fragment.textContent.trim();
  if (!sample && !fragment.querySelector('img')) throw new ReaderError('empty-document');
  const letters = sample.slice(0, 20000).match(/\p{L}/gu) || [];
  const rtl = letters.filter(c => /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/u.test(c)).length;
  const dir = rtl > letters.length / 3 ? 'rtl' : 'ltr';
  const language = dir === 'rtl' ? (/[\u0590-\u05ff]/.test(sample) ? 'he' : 'ar') : 'und';
  const toc = [];
  const sections = [];
  const anchors = new Map();
  const urls = new Set();
  const holder = document.createElement('template');
  let size = 0;
  for (const el of fragment.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6, td, th, blockquote')) {
    if (!el.hasAttribute('dir')) el.dir = 'auto';
  }
  function finishSection() {
    const index = sections.length;
    const id = 'part-' + index;
    for (const heading of holder.content.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
      const label = heading.textContent.trim();
      if (!label) continue;
      if (!heading.id) heading.id = 'heading-' + toc.length;
      toc.push({ label, href: id + '#' + heading.id });
    }
    for (const el of holder.content.querySelectorAll('[id]')) anchors.set(el.id, index);
    const source = `<!doctype html><html dir="${dir}" lang="${language}"><head><meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline' blob:; font-src data: blob: https: http:; base-uri 'none'">
      <title>${escapeHTML(title)}</title><style>${style}</style></head><body>${holder.innerHTML}</body></html>`;
    let url;
    sections.push({
      id, size: Math.max(1, size),
      load() {
        if (!url) {
          url = URL.createObjectURL(new Blob([source], { type: 'text/html' }));
          urls.add(url);
        }
        return url;
      },
      unload() {
        if (url) {
          URL.revokeObjectURL(url);
          urls.delete(url);
          url = null;
        }
      },
      createDocument: () => new DOMParser().parseFromString(source, 'text/html'),
    });
    holder.content.replaceChildren();
    size = 0;
  }
  // Keep layout and full-text search responsive on long books without breaking tables or lists.
  while (fragment.firstChild) {
    const node = fragment.firstChild;
    if (size >= 32000 || (size >= 4000 && node.matches?.('h1, h2'))) finishSection();
    size += node.textContent.length;
    holder.content.append(node);
  }
  if (size || !sections.length || holder.content.querySelector('img')) finishSection();
  if (!toc.length) toc.push({ label: title, href: sections[0].id });
  return {
    metadata: { title, language }, dir, toc, sections,
    splitTOCHref: href => href.split('#'),
    getTOCFragment: (doc, id) => doc.getElementById(id),
    resolveHref(href) {
      const [part, id] = href.split('#');
      const index = part ? sections.findIndex(section => section.id === part) : anchors.get(id);
      if (index == null || index < 0) return null;
      return { index, anchor: id ? doc => doc.getElementById(id) : 0 };
    },
    isExternal: href => /^(?:https?:|mailto:)/i.test(href),
    destroy: () => urls.forEach(url => URL.revokeObjectURL(url)),
  };
}

export async function openDocument(file, format, workerURL = new URL('../vendor/documents/worker.js', import.meta.url), print = false) {
  try {
    if (!file.size) throw new ReaderError('empty-document');
    if (file.size > (office.has(format) ? 64 : 12) * MiB) throw new ReaderError('large-document');
    if (format === 'docx' || format === 'odt') await checkArchive(file, format);
    const content = cleanContent(await convert(file, format, workerURL), format, print);
    if (print) return content;
    const { fragment, title } = content;
    const fallback = file.name.replace(/\.[^.]+$/, '').trim() || file.name;
    return makeBook(fragment, title || fallback);
  } catch (error) {
    if (error instanceof ReaderError) throw error;
    throw new ReaderError('invalid-document', error?.message);
  }
}
