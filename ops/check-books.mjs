// Run on dist and on the assembled site, where the reader branch supplies /reader/.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parse } from 'parse5';
import JSZip from 'jszip';

const root = process.argv[2] ?? 'dist';
const read = path => readFileSync(root + path);
const base = '/reader/samples/';
const books = JSON.parse(read(base + 'catalog.json'));
const bundle = base + 'ben-yehuda-epub.zip';
const archive = await JSZip.loadAsync(read(bundle), { checkCRC32: true });
const downloads = [];
function collect(node) {
  if (node.tagName === 'a' && node.attrs.some(a => a.name === 'download')) {
    downloads.push(node.attrs.find(a => a.name === 'href').value);
  }
  node.childNodes?.forEach(collect);
}
collect(parse(read('/books/index.html').toString()));
assert(books.length && new Set(books.map(b => b.id)).size === books.length);
assert.deepEqual(downloads, [bundle, ...books.map(b => base + 'books/' + b.id + '.epub')]);
for (const { id, bytes, sha256 } of books) {
  const path = 'books/' + id + '.epub';
  const file = read(base + path);
  assert.equal(file.length, bytes, path);
  assert.equal(createHash('sha256').update(file).digest('hex'), sha256, path);
  assert.deepEqual(file, await archive.file(path).async('nodebuffer'), path);
  assert.deepEqual(read(base + 'covers/' + id + '.png'), await archive.file('covers/' + id + '.png').async('nodebuffer'));
}
assert(read('/sitemap-0.xml').includes('https://epub.co.il/books/'));
for (const path of ['/index.html', '/tools/index.html']) assert(read(path).includes('href="/books/"'));
console.log(books.length, 'EPUBs, covers, download links and ZIP verified in', root);
