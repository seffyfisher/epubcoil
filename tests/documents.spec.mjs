import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const fixture = name => fileURLToPath(new URL('./fixtures/' + name, import.meta.url));
const textFile = (name, str) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(str) });

async function open(page, file) {
  await page.locator('#file-input').setInputFiles(file);
  await expect(page.locator('#reader')).toBeVisible({ timeout: 12000 });
  await expect(page.locator('#loading')).toBeHidden();
  await page.waitForFunction(() => window.__reader?.view?.renderer?.getContents()?.[0]?.doc);
}

async function contents(page) {
  return page.evaluate(() => {
    const view = window.__reader.view;
    const doc = view.renderer.getContents()[0].doc;
    return {
      text: doc.body.textContent,
      dir: view.book.dir,
      headings: view.book.toc?.map(item => item.label),
      bold: doc.querySelector('strong')?.textContent,
      image: doc.images[0]?.getAttribute('src')?.slice(0, 15),
      cells: doc.querySelectorAll('td').length,
      items: doc.querySelectorAll('li').length,
      active: doc.querySelectorAll('script,iframe,object,embed,form,svg,[onclick],[onload],body [style],a[href^="javascript:"]').length,
    };
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/reader/?format=epub');
});

for (const ext of ['docx', 'doc', 'rtf', 'odt']) {
  test('reads Hebrew paragraphs and table in ' + ext, async ({ page }) => {
    await open(page, fixture('documents/demo.' + ext));
    const doc = await contents(page);
    expect(doc.text).toContain('שלום עולם');
    expect(doc.dir).toBe('rtl');
    expect(doc.text).toContain('טבלת מידע');
    expect(doc.cells).toBeGreaterThan(0);
    if (ext === 'docx') {
      expect(doc.image).toBe('data:image/png;');
      expect(doc.bold).toBe('מילים מודגשות');
      expect(doc.headings).toContain('פרק שני');
    }
    await page.locator('#back').click();
    await expect(page.locator('.book-card small')).toContainText(ext.toUpperCase());
    await page.reload();
    await page.locator('.book-title-btn').click();
    await expect(page.locator('#loading')).toBeHidden();
    await expect(page.locator('#reader')).toBeVisible();
    expect((await contents(page)).text).toContain('שלום עולם');
  });
}

test('opens HTML as a book, keeps markup and blocks scripts and remote assets', async ({ page }) => {
  const requests = [];
  await page.route('**/untrusted/**', route => {
    requests.push(route.request.url());
    return route.abort();
  });
  const html = `<!DOCTYPE html><html dir="rtl"><head>
    <title>הספר שלי</title><link rel="stylesheet" href="/untrusted/css">
    <style>body {background: url(/untrusted/pixel)}</style></head>
    <body onload="window.top.ran = true"><main><h1>כותרת</h1>
    <p style="background:url(/untrusted/bg)">תוכן <strong>מודגש</strong></p><ul><li>אחד</li><li>שניים</li></ul>
    <table><tr><td>תא</td></tr></table><h2>עוד כותרת</h2></main>
    <iframe src="/untrusted/frame"></iframe><img src="/untrusted/image" onerror="window.top.ran=true">
    <a href="javascript:alert(1)">קישור</a><script>window.top.ran = true</script></body></html>`;
  await open(page, textFile('example.HTML', html));
  await expect(page.locator('#book-title')).toHaveText('הספר שלי');
  const doc = await contents(page);
  expect(doc).toMatchObject({ active: 0, cells: 1, items: 2, bold: 'מודגש', dir: 'rtl', headings: ['כותרת', 'עוד כותרת'] });
  expect(doc.image).toBeUndefined();
  expect(await page.evaluate(() => window.ran)).toBeUndefined();
  expect(requests).toEqual([]);
});

test('Markdown supports TOC, search, bookmarking, offline resume and drag and drop', async ({ page, context }) => {
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  const text = '# Start\n\n' + 'Words with **emphasis** and a paragraph.\n\n'.repeat(143) +
    '## Second\n\nOnly one needle here.\n\n' + 'Another paragraph for the second chapter.\n\n'.repeat(55);
  try {
    await page.evaluate(str => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File([str], 'Book.markdown'));
      document.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true }));
    }, text);
    await expect(page.locator('#reader')).toBeVisible();
    await expect(page.locator('#loading')).toBeHidden();
    expect(await contents(page)).toMatchObject({ dir: 'ltr', bold: 'emphasis', headings: ['Start', 'Second'] });
    await page.locator('#toc-btn').click();
    await page.locator('#drawer-content [data-href]').nth(1).click();
    await page.waitForFunction(() => window.__reader.getLocation().section.current === 1);
    await page.locator('#bookmark-btn').click();
    await expect(page.locator('#bookmark-btn')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#back').click();
    await expect(page.locator('.book-title-btn')).toBeVisible();
    await page.reload();
    await page.locator('.book-title-btn').click();
    await expect(page.locator('#reader')).toBeVisible();
    await page.waitForFunction(() => window.__reader?.getLocation()?.section?.current === 1);
    await expect(page.locator('#bookmark-btn')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#search-btn').click();
    await page.locator('#search-input').fill('needle');
    await page.locator('#search-submit-btn').click();
    await expect(page.locator('.search-result-item')).toHaveCount(1);
  } finally {
    await context.setOffline(false);
  }
});

test('plain text is literal and Windows Hebrew and UTF-16 are readable', async ({ page }) => {
  await open(page, textFile('file.TXT', 'Hello\n<b>plain</b> & text'));
  expect((await contents(page)).text).toContain('Hello\n<b>plain</b> & text');
  await page.locator('#back').click();
  await open(page, { name: 'hebrew.txt', mimeType: 'text/plain', buffer: Buffer.from([0xf9, 0xec, 0xe5, 0xed]) });
  expect(await contents(page)).toMatchObject({ dir: 'rtl', text: 'שלום' });
  await page.locator('#back').click();
  await open(page, { name: 'utf16.txt', mimeType: 'text/plain', buffer: Buffer.from('\uFEFFטקסט בעברית', 'utf16le') });
  expect((await contents(page)).text).toContain('טקסט בעברית');
});

test('the universal picker rejects damaged files and can still open another book', async ({ page }) => {
  for (const [name, str, msg] of [['empty.md', '', 'ריק'], ['broken.docx', 'bad data', 'לא ניתן לקרוא'],
    ['broken.doc', 'bad data', 'לא ניתן לקרוא'], ['bad.txt', '\x00\x01', 'לא ניתן לקרוא'], ['unsupported.xyz', 'abc', 'אינו נתמך']]) {
    await page.locator('#file-input').setInputFiles(textFile(name, str));
    await expect(page.locator('#error-text')).toContainText(msg);
    await expect(page.locator('#loading')).toBeHidden();
  }
  await open(page, textFile('document.htm', '<h1>Recovered</h1>'));
  expect((await contents(page)).text).toContain('Recovered');
});

test('native FictionBook and comic archive readers', async ({ page }) => {
  await open(page, textFile('book.fb2', `<?xml version="1.0" encoding="UTF-8"?>
    <FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0">
    <description><title-info><book-title>Test book</book-title><lang>en</lang></title-info></description>
    <body><section><title><p>Sample</p></title><p>FictionBook text</p></section></body></FictionBook>`));
  expect((await contents(page)).text).toContain('FictionBook text');
  await page.locator('#back').click();
  await open(page, fixture('documents/book.cbz'));
  expect(await page.evaluate(() => window.__reader.view.book.sections.length)).toBe(2);
});

test('the same picker routes a PDF to the dedicated PDF viewer', async ({ page }) => {
  await page.locator('#file-input').setInputFiles(fixture('pdf/hebrew-rtl.pdf'));
  await page.waitForURL(/\/reader\/pdf\//);
  await page.waitForFunction(() => window.__folioApp?.metas?.some(m => m.rtl));
});

test('2D fallback displays both staged PDF and local HTML on the same page', async ({ page }) => {
  await page.addInitScript(() => { window.__FORCE_NO_WEBGL = true; });
  await page.locator('#file-input').setInputFiles(fixture('pdf/hebrew-rtl.pdf'));
  await page.waitForURL(/\/reader\/pdf\//);
  await page.waitForFunction(() => !!window.__folioFallback?.doc);
  await page.locator('#fb-file').setInputFiles(textFile('paper.html', '<p>Reading HTML here</p>'));
  await expect(page.locator('#fb-title')).toHaveText('paper');
  await expect(page.locator('#fb-canvas')).toBeVisible();
  const text = await page.evaluate(async () => (await (await window.__folioFallback.doc.getPage(1)).getTextContent()).items.map(i => i.str).join(' '));
  expect(text).toContain('Reading HTML here');
  expect(new URL(page.url()).pathname).toBe('/reader/pdf/');
});
