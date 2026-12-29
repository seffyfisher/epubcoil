// Run after the Astro build. Drafts must stay out of the public catalog and feeds.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import yaml from 'js-yaml';
import JSZip from 'jszip';

const read = file => readFileSync(file, 'utf8');
const html = read('dist/articles/index.html');
const rss = read('dist/rss.xml');
const sitemap = read('dist/sitemap-0.xml');
const titles = new Set();
const bodies = new Set();
const levels = {};
const course = read('dist/course/index.html');
const lessons = new Map();
const lab = read('dist/tools/hebrew/index.html');
const byLevel = new Map();
const rank = ['מתחילים', 'ביניים', 'מתקדמים', 'מומחים'];
let drafts = 0;
const base = 'src/content/articles';
for (const entry of readdirSync(base, {recursive: true})) {
  if (!/^[a-z-]+\/[a-z0-9-]+\.md$/.test(entry)) continue;
  const file = base + '/' + entry;
  const [, header, body] = read(file).split(/^---\s*$/m, 3);
  const data = yaml.load(header);
  const path = file.slice('src/content/articles'.length, -3) + '/';
  assert(path.startsWith('/' + data.section + '/'), path);
  const page = 'dist' + path + 'index.html';
  assert.equal(existsSync(page), !data.draft, page);
  assert.equal(html.includes('href="' + path + '"'), !data.draft, path);
  for (const feed of [rss, sitemap]) {
    assert.equal(feed.includes('https://epub.co.il' + path + '<'), !data.draft, path);
  }
  if (data.draft) { drafts++; continue; }
  assert(!titles.has(data.title), data.title);
  titles.add(data.title);
  const text = body.trim().replace(/\s+/g, ' ');
  assert(text && !bodies.has(text), path);
  bodies.add(text);
  assert(data.level && data.sources.length, path);
  assert(read(page).includes('data-rank="' + (rank.indexOf(data.level) + 1) + '"'), path);
  if (data.hebrewLab) {
    assert.equal(data.section, 'hebrew');
    assert(lab.includes('id="' + data.hebrewLab + '"'), path);
    assert(lab.includes('href="' + path + '"'), path);
    assert(read(page).includes('href="/tools/hebrew/#' + data.hebrewLab + '"'), path);
    byLevel.set(data.level, (byLevel.get(data.level) ?? 0) + 1);
  }
  if (data.courseStep) {
    const step = data.courseStep;
    assert(!lessons.has(step), path);
    assert.equal(data.level, rank[Math.floor((step - 1) / 10)], path);
    assert(course.includes('href="' + path + '"'), path);
    lessons.set(step, path);
  }
  levels[data.level] = (levels[data.level] || 0) + 1;
  for (const slug of data.related || []) {
    assert(existsSync('dist/' + slug + '/index.html'), path + ' → ' + slug);
  }
}
const review = JSON.parse(read('dist/_review.json'));
assert.deepEqual(review.missingInternalLinks, []);
assert.deepEqual(review.descriptionOutsideRange, []);
assert.equal(lessons.size, 40);
for (const level of rank) assert(byLevel.get(level) >= 3, level);
for (const asset of ['SILEOT.woff', 'SILEOTSR.woff', 'Licenses.txt']) {
  assert(existsSync('dist/fonts/ezra/' + asset), asset);
}
async function openBook(name) {
  const bytes = readFileSync('dist/course/' + name + '.epub');
  assert.equal(bytes.readUInt16LE(8), 0, 'mimetype must be uncompressed');
  assert.equal(bytes.readUInt16LE(28), 0, 'mimetype must have no extra field');
  assert.equal(bytes.subarray(30, 58).toString(), 'mimetypeapplication/epub+zip');
  return JSZip.loadAsync(bytes);
}
const labPath = '/tools/hebrew/hebrew-lab.epub';
assert(lab.includes('href="' + labPath + '"'));
const hebrewBook = await JSZip.loadAsync(readFileSync('dist' + labPath));
const labToc = await hebrewBook.file('EPUB/nav.xhtml').async('text');
assert.equal((labToc.match(/<li>/g) || []).length, 15);
assert(!(await hebrewBook.file('EPUB/start.xhtml').async('text')).includes('תצוגה מקדימה'));
const book = await openBook('epub-course');
const toc = await book.file('EPUB/nav.xhtml').async('text');
const opf = await book.file('EPUB/package.opf').async('text');
for (let n = 1; n <= lessons.size; n++) {
  const id = 'lesson-' + String(n).padStart(2, '0');
  assert(toc.includes('href="' + id + '.xhtml"'), id);
  assert(opf.includes('idref="' + id + '"'), id);
  const chapter = await book.file('EPUB/' + id + '.xhtml').async('text');
  assert(chapter.includes('https://epub.co.il' + lessons.get(n) + '"'), id);
  assert(!/<code[^>]*>\s*<\/code>/.test(chapter), id);
}
const sample = await openBook('harbor');
const source = await JSZip.loadAsync(readFileSync('dist/course/harbor-source.zip'));
assert.deepEqual(Object.keys(source.files), Object.keys(sample.files).map(key => 'harbor/' + key));
for (const [key, file] of Object.entries(sample.files)) {
  assert.deepEqual(await file.async('nodebuffer'), await source.file('harbor/' + key).async('nodebuffer'), key);
}
console.log({ articles: titles.size, levels, drafts, course: lessons.size });
