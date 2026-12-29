// Run after the Astro build. Drafts must stay out of the public catalog and feeds.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import yaml from 'js-yaml';

const read = file => readFileSync(file, 'utf8');
const html = read('dist/articles/index.html');
const rss = read('dist/rss.xml');
const sitemap = read('dist/sitemap-0.xml');
const titles = new Set();
const bodies = new Set();
const levels = {};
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
  levels[data.level] = (levels[data.level] || 0) + 1;
  for (const slug of data.related || []) {
    assert(existsSync('dist/' + slug + '/index.html'), path + ' → ' + slug);
  }
}
const review = JSON.parse(read('dist/_review.json'));
assert.deepEqual(review.missingInternalLinks, []);
assert.deepEqual(review.descriptionOutsideRange, []);
console.log({ articles: titles.size, levels, drafts });
