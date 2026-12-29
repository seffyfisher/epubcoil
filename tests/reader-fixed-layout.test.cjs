// With project dependencies installed: npm install --no-save --package-lock=false playwright
// npx playwright install chromium && node --test tests/reader-fixed-layout.test.cjs
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const JSZip = require('jszip');
const { chromium } = require('playwright');

let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});
after(() => browser?.close());

// Cover, two facing pages, then a trailing page. Use a large viewport so
// actual taps go through the scaled section iframe, including SVG children.
async function book(dir, fixed) {
  const zip = new JSZip();
  const pages = [0, 1, 2, 3];
  const lang = dir === 'rtl' ? 'he' : 'en';
  const img = '<img width="800" height="1200" src="art.svg" alt="art"/>';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200" viewBox="0 0 800 1200"><rect width="800" height="1200" fill="teal"/></svg>';
  const html = body => `<html xmlns="http://www.w3.org/1999/xhtml" dir="${dir}" lang="${lang}">
    <head><title>Test</title><meta name="viewport" content="width=800,height=1200"/></head>
    <body style="margin:0">${body}</body></html>`;
  zip.file('mimetype', 'application/epub+zip');
  zip.file('META-INF/container.xml', `<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0">
    <rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  zip.file('book.opf', `<package version="3.0" xmlns="http://www.idpf.org/2007/opf" unique-identifier="id">
    <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
      <dc:identifier id="id">test-${dir}-${fixed}</dc:identifier><dc:title>Test</dc:title><dc:language>${lang}</dc:language>
      <meta property="dcterms:modified">2026-12-29T00:00:00Z</meta>
      <meta property="rendition:layout">${fixed ? 'pre-paginated' : 'reflowable'}</meta>
    </metadata><manifest>
      <item id="art" href="art.svg" media-type="image/svg+xml"/>
      <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
      ${pages.map(i => `<item id="p${i}" href="${i}.xhtml" media-type="application/xhtml+xml"${i === 2 ? ' properties="svg"' : ''}/>`).join('')}
    </manifest><spine page-progression-direction="${dir}">
      ${pages.map(i => `<itemref idref="p${i}"/>`).join('')}
    </spine></package>`);
  zip.file('nav.xhtml', html(`<nav xmlns:epub="http://www.idpf.org/2007/ops" epub:type="toc"><ol>
    ${pages.map(i => `<li><a href="${i}.xhtml">${lang === 'he' ? 'עמוד' : 'Page'} ${i}</a></li>`).join('')}
    </ol></nav>`));
  zip.file('art.svg', svg);
  for (const i of pages) zip.file(`${i}.xhtml`, html(i === 2 ? svg : img));
  return zip.generateAsync({ type: 'nodebuffer' });
}

async function open(t, dir, fixed = true) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.stack));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(10000);
  await page.route('https://reader.test/reader/**', route => {
    const file = new URL(route.request().url()).pathname.slice('/reader/'.length);
    return route.fulfill({ path: path.join(__dirname, '../public/reader', file || 'index.html') });
  });
  await page.goto('https://reader.test/reader/');
  // Isolate the reflowable zoom control from the paginator's cold font-load race.
  if (!fixed) await page.evaluate(async () => {
    await Promise.all([...document.fonts].map(font => font.load()));
    await document.fonts.ready;
  });
  await page.setInputFiles('#file-input', {
    name: 'test.epub', mimeType: 'application/epub+zip', buffer: await book(dir, fixed),
  });
  await page.waitForFunction(() => window.__reader?.view.lastLocation);
  assert.equal(await page.evaluate(() => __reader.view.isFixedLayout), fixed);
  assert.equal(await page.getAttribute('#viewer-wrap', 'dir'), dir);
  return page;
}

async function checkLocation(page, index) {
  const actual = await page.evaluate(async i => {
    const { renderer, lastLocation, book } = __reader.view;
    const { getSettings, getState } = await import('./js/storage.js');
    const saved = getState(getSettings().lastOpen);
    return {
      renderer: renderer.index, view: lastLocation.section.current, saved: saved.sectionIndex,
      viewCfi: lastLocation.cfi, storedCfi: saved.cfi, expectedCfi: book.sections[i].cfi,
    };
  }, index);
  const { expectedCfi, ...location } = actual;
  assert.ok(expectedCfi);
  assert.deepEqual(location, {
    renderer: index, view: index, saved: index, viewCfi: expectedCfi, storedCfi: expectedCfi,
  });
}

async function toc(page, index) {
  await page.tap('#toc-btn');
  await page.locator('.toc-item').nth(index).tap();
  await page.waitForSelector('.toc-item', { state: 'hidden' });
}

for (const dir of ['rtl', 'ltr']) {
  for (const [index, kind] of [[1, 'img'], [2, 'svg']]) {
    test(`${dir} mobile: centre tap on ${kind} restores hidden controls`, async t => {
      const page = await open(t, dir);
      await page.evaluate(i => __reader.view.goTo(i), index);
      await page.waitForSelector('body.chrome-hidden');
      await page.waitForFunction(() => getComputedStyle(document.querySelector('#topbar')).opacity === '0');
      const hit = await page.evaluate(() => {
        const { doc } = __reader.view.renderer.getContents().find(({ doc }) =>
          doc.__hostFrame.getBoundingClientRect().width > 0);
        return doc.elementFromPoint(400, 600)?.closest('img, svg')?.localName;
      });
      assert.equal(hit, kind);
      await page.touchscreen.tap(195, 410);
      assert.equal(await page.locator('body.chrome-hidden').count(), 0);
      assert.equal(await page.evaluate(() => __reader.view.renderer.index), index);
      assert.equal(await page.isHidden('#image-viewer'), true);
      await page.tap('#settings-btn');
      await page.waitForSelector('#drawer-close-btn');
    });
  }

  test(`${dir} mobile: TOC within a spread updates location, bookmark and resume`, async t => {
    const page = await open(t, dir);
    await toc(page, 1);
    await page.evaluate(() => {
      window.moves = [];
      __reader.view.renderer.addEventListener('relocate', e => moves.push(e.detail.index));
    });
    await toc(page, 2);
    await checkLocation(page, 2);
    await page.evaluate(() => __reader.view.goTo(2)); // Same target must not emit twice.
    assert.deepEqual(await page.evaluate(() => moves), [2]);
    await page.tap('#bookmark-btn');
    const bookmark = await page.evaluate(() => __reader.state.bookmarks[0].cfi);
    assert.equal(bookmark, await page.evaluate(() => __reader.getLocation().cfi));
    await page.reload();
    await page.waitForFunction(() => window.__reader?.view.lastLocation);
    await checkLocation(page, 2);
    assert.equal(await page.getAttribute('#bookmark-btn', 'aria-pressed'), 'true');
    await toc(page, 1);
    await checkLocation(page, 1);
    await page.tap('#bookmarks-btn');
    await page.tap('.bm');
    await page.waitForSelector('.bm', { state: 'hidden' });
    await checkLocation(page, 2);
  });

  test(`${dir} mobile: tapping the reading edges turns forward and back`, async t => {
    const page = await open(t, dir);
    await toc(page, 1);
    const next = dir === 'rtl' ? 60 : 330;
    await page.touchscreen.tap(next, 410);
    await page.waitForFunction(() => __reader.view.renderer.index === 2, null, { timeout: 3000 });
    await checkLocation(page, 2);
    // Wait beyond the duplicate-tap guard before the return tap.
    await page.waitForTimeout(100);
    await page.touchscreen.tap(390 - next, 410);
    await page.waitForFunction(() => __reader.view.renderer.index === 1);
    await checkLocation(page, 1);
  });

  test(`${dir} mobile: landscape TOC target remains visible after rotation`, async t => {
    const page = await open(t, dir);
    await page.setViewportSize({ width: 844, height: 390 });
    await toc(page, 1);
    await toc(page, 2);
    await checkLocation(page, 2);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => {
      const visible = __reader.view.renderer.getContents().filter(({ doc }) =>
        doc.__hostFrame.getBoundingClientRect().width > 0);
      return visible.length === 1 && visible[0].doc.querySelector('svg rect') !== null;
    });
    await checkLocation(page, 2);
  });
}

test('reflowable: double tap still opens the image viewer', async t => {
  const page = await open(t, 'rtl', false);
  const frame = page.frames().find(f => f.url().startsWith('blob:'));
  const image = frame.locator('img').first();
  await image.tap();
  assert.equal(await page.isHidden('#image-viewer'), true);
  await image.tap();
  await page.waitForSelector('#image-viewer');
});
