// Share the regular reader's document parsers and sanitization. Only text,
// structure and embedded pictures are passed to Folio's local PDF typesetter.
import { ReaderError, validateEpubFile } from '../../js/errors.js';
import { detectFileFormat } from '../../js/format-router.js';

function appendSection(story, body) {
  const { blocks, images } = story;
  let runs = [];
  function flush(heading = 0) {
    if (runs.some(r => r.t.trim())) {
      const depth = Math.max(0, heading - 1);
      blocks.push(heading
        ? { k: 'h', tag: heading, lvl: depth, depth, open: !depth, runs }
        : { k: 'p', runs });
    }
    runs = [];
  }

  function visit(node, style = 0, literal = false) {
    if (node.nodeType === Node.TEXT_NODE) {
      const lines = literal ? node.data.split('\n') : [node.data.replace(/\s+/g, ' ')];
      lines.forEach((t, i) => {
        if (i) flush();
        if (t) runs.push({ t, s: style });
      });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.localName;
    if (['script', 'style', 'title'].includes(tag)) return;
    if (tag === 'br' || tag === 'hr') return flush();
    if (tag === 'img') {
      const match = /^data:image\/(?:png|jpe?g|gif|webp);base64,([\s\S]+)$/i.exec(node.getAttribute('src') || '');
      if (match) {
        flush();
        const key = 'img-' + images.size;
        images.set(key, Uint8Array.from(atob(match[1]), c => c.charCodeAt(0)));
        blocks.push({ k: 'img', key, alt: node.alt || '' });
      } else if (node.alt) runs.push({ t: node.alt, s: style });
      return;
    }
    if (tag === 'table' && node.rows && !node.querySelector('img,table,caption')) {
      const rows = Array.from(node.rows, row => Array.from(row.cells, cell => ({
        runs: [{ t: cell.textContent.trim(), s: 0 }], head: cell.localName === 'th',
      })));
      if (rows.length && rows.every(row => row.length >= 2 && row.length <= 12 && row.every(c => c.runs[0].t.length <= 420))) {
        flush();
        blocks.push({ k: 'table', rows });
        return;
      }
    }
    const heading = /^h[1-6]$/.test(tag) ? Number(tag[1]) : 0;
    const block = heading || /^(p|div|aside|section|article|li|dt|dd|main|header|footer|pre|blockquote|td|th|caption|figure|figcaption)$/.test(tag);
    if (block) flush();
    if (tag === 'li') {
      const list = node.parentNode;
      const prefix = list.localName === 'ol' ? (list.start || 1) + Array.prototype.indexOf.call(list.children, node) + '. ' : '• ';
      runs.push({ t: prefix, s: style });
    }
    if (tag === 'strong' || tag === 'b') style |= 2;
    if (tag === 'em' || tag === 'i') style |= 1;
    const preserve = literal || tag === 'pre' || node.classList.contains('plain');
    for (const child of node.childNodes) visit(child, style, preserve);
    if (block) flush(heading);
  }
  visit(body);
  flush();
}

async function readDocument(file, format) {
  const book = format === 'fb2'
    ? await (await import('../../vendor/foliate-js/fb2.js')).makeFB2(file)
    : await (await import('../../js/documents.js')).openDocument(file, format, new URL('./document-worker.js', import.meta.url));
  try {
    const { title, language, author } = book.metadata;
    const story = {
      title, lang: language || 'und', blocks: [], notes: new Map(), images: new Map(),
      author: Array.isArray(author) ? author.map(a => a.name || a).join(', ') : author || '',
    };
    for (const section of book.sections) {
      const doc = await section.createDocument();
      appendSection(story, doc.body || doc.querySelector('body'));
    }
    return story;
  } finally {
    book.destroy?.();
  }
}

async function typeset(file, format) {
  if (format === 'epub') await validateEpubFile(file);
  const story = ['epub', 'cbz'].includes(format) ? null : await readDocument(file, format);
  const title = file.name.replace(/\.[^.]+$/, '') || file.name;
  const worker = new Worker(new URL('./type/worker.js', import.meta.url), { type: 'module' });
  let timer;
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new ReaderError('slow-document')), 90000);
    worker.onerror = event => reject(new ReaderError('invalid-document', event.message));
    worker.onmessage = ({ data }) => data.error
      ? reject(new ReaderError('invalid-document', data.error))
      : resolve(data);
    worker.postMessage({ file, title, format, story });
  }).finally(() => {
    clearTimeout(timer);
    worker.terminate();
  });
}

export async function prepareFile(file, format) {
  format ||= await detectFileFormat(file);
  if (format === 'pdf') return { pdf: await file.arrayBuffer() };
  if (format === 'unknown') throw new ReaderError('unsupported-file');
  if (format === 'locked-document') throw new ReaderError(format);
  if (/\.pdf$/i.test(file.name)) throw new ReaderError(format === 'epub' ? 'wrong-kind-epub' : 'not-pdf');
  const made = await typeset(file, format);
  return { ...made, sourceFormat: format };
}
