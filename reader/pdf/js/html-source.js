// Only inert, sanitised fragments reach the print frame. EPUB paths resolve
// inside the archive, never relative to the site's URL.
import { cleanContent, openDocument } from '../../js/documents.js';
import { openEpub, join, contents } from './type/epub.js';
import { one, all } from './type/markup.js';

export const dataURL = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(reader.error);
  reader.onload = () => resolve(reader.result);
  reader.readAsDataURL(blob);
});

// Some editors leave Markdown in ordinary paragraphs. Never reparse markup,
// code examples, escaped delimiters, standalone separators or multiplication.
function emphasis(fragment) {
  const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (/[*_]/.test(n.data) && !n.parentElement?.closest('pre,code,kbd,samp')) nodes.push(n);
  }
  for (const n of nodes) {
    const pattern = /(?<![\\*_\p{L}\d])(\*{1,3}|__)(?![*_\s])([^*\n]+?)(?<![\s*_])\1(?![*_\p{L}\d])/gu;
    const parts = [];
    let start = 0;
    for (const match of n.data.matchAll(pattern)) {
      const [, mark, content] = match;
      parts.push(n.data.slice(start, match.index));
      const tag = document.createElement(mark.length > 1 ? 'strong' : 'em');
      if (mark.length === 3) tag.appendChild(document.createElement('em')).textContent = content;
      else tag.textContent = content;
      parts.push(tag);
      start = match.index + match[0].length;
    }
    if (start) n.replaceWith(...parts, n.data.slice(start));
  }
}

function direction(content, language = '') {
  const letters = content.textContent.slice(0, 20000).match(/\p{L}/gu) || [];
  const rtl = /^(he|ar|fa|ur|yi)\b/i.test(language) ||
    letters.filter(c => /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/.test(c)).length > letters.length / 3;
  return { rtl, lang: language || (rtl ? 'he' : 'en') };
}

async function chapter(zip, href, toc) {
  const template = document.createElement('template');
  const html = await zip.text(href) || '';
  template.innerHTML = html.replace(/<body(?=\s|>)/i, '<div data-print-body=""').replace(/<\/body\s*>/i, '</div>');
  for (const link of template.content.querySelectorAll('link[rel~="stylesheet"][href]')) {
    const css = await zip.text(join(href, link.getAttribute('href'))[0]);
    if (css) {
      const style = document.createElement('style');
      style.textContent = css;
      link.replaceWith(style);
    }
  }
  for (const image of template.content.querySelectorAll('img, svg image')) {
    const src = image.getAttribute('src') || image.getAttribute('href') || image.getAttribute('xlink:href');
    if (!src || src.startsWith('data:')) continue;
    const path = join(href, src)[0];
    const type = /\.(png|jpe?g|webp|gif)$/i.exec(path)?.[1].toLowerCase();
    const bytes = type && await zip.read(path);
    if (!bytes) continue;
    const img = document.createElement('img');
    img.src = await dataURL(new Blob([bytes], { type: 'image/' + (type === 'jpg' ? 'jpeg' : type) }));
    if (image.localName === 'img') image.setAttribute('src', img.src);
    else image.closest('svg').replaceWith(img);
  }
  const content = cleanContent({ html: template.innerHTML }, 'epub', true);
  emphasis(content.fragment);
  content.headings = toc.filter(entry => entry.node.file === href);
  return content;
}

export async function htmlSource(file, format) {
  const fallback = file.name.replace(/\.[^.]+$/, '') || file.name;
  if (format === 'epub') {
    const { zip, opf, items, meta } = await openEpub(new Uint8Array(await file.arrayBuffer()));
    const spine = one(opf, 'spine');
    const pages = all(spine || opf, 'itemref').filter(n => n.a.linear !== 'no')
      .map(n => items.get(n.a.idref)).filter(it => it && /html|xml/.test(it.type) && !/\bnav\b/.test(it.props));
    const toc = await contents(zip, opf, items, (file, id) => ({ file, id }));
    const cover = meta.cover?.bytes ? new Blob([meta.cover.bytes], { type: meta.cover.type }) : null;
    const rtl = spine?.a['page-progression-direction'] === 'rtl' || /^(he|ar|fa|ur|yi)\b/.test(meta.lang);
    return { title: meta.title || fallback, author: meta.author, cover, rtl, lang: meta.lang || (rtl ? 'he' : 'en'),
      sections: pages.map(it => () => chapter(zip, it.href, toc)) };
  }
  if (format === 'fb2') {
    const book = await (await import('../../vendor/foliate-js/fb2.js')).makeFB2(file);
    const { title, language, author } = book.metadata;
    return { title: title || fallback, lang: language, rtl: /^(he|ar|fa|ur|yi)\b/.test(language),
      author: Array.isArray(author) ? author.map(a => a.name || a).join(', ') : author || '',
      sections: book.sections.map(section => async () => {
        const doc = await section.createDocument();
        return cleanContent({ html: (doc.body || doc.querySelector('body')).innerHTML }, format, true);
      }), destroy: () => book.destroy?.() };
  }
  const content = await openDocument(file, format, new URL('./document-worker.js', import.meta.url), true);
  // Markdown went through marked already. Respect its literal/escaped syntax.
  if (format !== 'md') emphasis(content.fragment);
  const info = direction(content.fragment, content.language);
  if (content.dir === 'rtl' || content.dir === 'ltr') info.rtl = content.dir === 'rtl';
  return { title: content.title || fallback, ...info, sections: [() => content] };
}
