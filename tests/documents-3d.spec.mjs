import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const fixture = name => fileURLToPath(new URL('./fixtures/' + name, import.meta.url));
const textFile = (name, str) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(str) });

test.use({ reducedMotion: 'reduce' });

async function ready(page) {
  await page.waitForFunction(() => window.__folioApp?.reader?.phase === 'reading');
  await page.evaluate(() => window.__folioApp.reader.text.hurry());
  await page.waitForFunction(() => window.__folioApp.reader.text.ready);
}

test('Word opens as searchable 3D pages, with original file and bookmark in the backup', async ({ page }) => {
  await page.goto('/reader/?format=epub');
  await page.locator('#file-input').setInputFiles(fixture('documents/demo.docx'));
  await expect(page.locator('#reader')).toBeVisible();
  await expect(page.locator('#loading')).toBeHidden();
  await page.locator('#back').click();
  await page.locator('.open-3d').click();
  await page.waitForURL(/\/reader\/pdf\//);
  await ready(page);
  const state = await page.evaluate(async () => {
    const reader = window.__folioApp.reader;
    reader.toggleBookmark();
    const { getFile } = await import('./js/store.js');
    const { makeBackup, openBackup } = await import('./js/backup.js');
    const meta = reader.meta;
    const original = await getFile(meta.id + '|source');
    const { parts, lib } = await openBackup(await makeBackup([meta]));
    return {
      rtl: reader.rtl, page: reader.pageHere(), hits: reader.text.find('שלום עולם').length,
      format: meta.sourceFormat, size: meta.size, source: original.size, pages: meta.pages,
      backedUp: parts.get(`sources/${meta.id}.docx`)?.size, flags: lib.books[0].bookmarks,
    };
  });
  expect(state).toMatchObject({ rtl: true, page: 1, pages: 1, hits: 1, format: 'docx', flags: [0] });
  expect(state.source).toBe(state.size);
  expect(state.backedUp).toBe(state.size);
  await page.reload();
  await page.waitForFunction(() => window.__folioApp?.metas?.length === 1);
  expect(await page.evaluate(() => window.__folioApp.metas[0].bookmarks)).toEqual([0]);
});

test('3D EPUB opens at chapter 1 and moves forward in logical RTL order', async ({ page }) => {
  await page.goto('/reader/?format=epub');
  await page.locator('#format-tab-pdf').click();
  await page.locator('#pdf-file-input').setInputFiles(fixture('fixed-layout.epub'));
  await page.waitForURL(/\/reader\/pdf\//);
  await ready(page);
  const state = await page.evaluate(() => {
    const r = window.__folioApp.reader;
    return [r.rtl, r.pageHere(), r.meta.pages, r.text.find('פרק 1').map(x => x.n), r.text.find('פרק 3').map(x => x.n)];
  });
  expect(state.slice(0, 3)).toEqual([true, 1, 3]);
  expect(state[3]).toContain(1);
  expect(state[4]).toContain(3);
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => window.__folioApp.reader.pageHere() > 1);
});

test('mixed document import through the 3D shelf, offline, with no remote HTML content', async ({ page, context }) => {
  test.slow();
  const external = [];
  page.on('request', req => { if (/^https?:/.test(req.url()) && !req.url().startsWith('http://127.0.0.1:')) external.push(req.url()); });
  await page.goto('/reader/pdf/');
  await page.waitForFunction(() => window.__folioApp?.reader && navigator.serviceWorker.controller?.scriptURL.endsWith('/pdf/sw.js'));
  await context.setOffline(true);
  try {
    const input = page.locator('#file-input');
    await input.setInputFiles(['doc', 'docx', 'rtf', 'odt', 'cbz'].map(ext => fixture('documents/' + (ext === 'cbz' ? 'book.' : 'demo.') + ext)));
    await page.evaluate(() => window.__folioApp.imports);
    expect(await page.evaluate(() => window.__folioApp.metas.map(m => m.sourceFormat))).toHaveLength(5);
    await input.setInputFiles([
      textFile('article.html', '<title>Paper</title><h1>מבוא</h1><p>לקריאה</p><script>window.unsafe = true</script><img src="https://example.org/pixel">'),
      textFile('chapter.markdown', '# Chapter One\n\nTry **reading**'),
      textFile('note.txt', 'שלום לקורא'),
      textFile('story.fb2', '<?xml version="1.0" encoding="UTF-8"?><FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0"><description><title-info><book-title>Story</book-title><lang>en</lang></title-info></description><body><section><p>FictionBook text</p></section></body></FictionBook>'),
    ]);
    await page.evaluate(() => window.__folioApp.imports);
    expect(await page.evaluate(() => window.__folioApp.metas.map(m => m.sourceFormat))).toHaveLength(9);
    const saved = await page.evaluate(async () => {
      const { openPdf } = await import('./js/pdfdoc.js');
      const { getFile } = await import('./js/store.js');
      const out = {};
      for (const meta of window.__folioApp.metas) {
        const doc = await openPdf(await (await getFile(meta.id)).arrayBuffer());
        const text = (await (await doc.getPage(1)).getTextContent()).items.map(i => i.str).join(' ');
        out[meta.sourceFormat] = { text, pages: doc.numPages };
        await doc.destroy();
      }
      return out;
    });
    for (const ext of ['doc', 'docx', 'rtf', 'odt']) expect(saved[ext].text).toContain('שלום עולם');
    expect(saved.cbz.pages).toBe(2);
    expect(saved.md.text).toContain('reading');
    expect(saved.txt.text).toContain('שלום לקורא');
    expect(saved.html.text).toContain('לקריאה');
    expect(saved.html.text).not.toContain('unsafe');
    expect(saved.fb2.text).toContain('FictionBook text');
    expect(external).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});

test('restoring a converted book keeps its original bytes and re-import uses the saved copy', async ({ page }) => {
  await page.addInitScript(() => { window.__FORCE_NO_WEBGL = true; });
  await page.goto('/reader/pdf/');
  const result = await page.evaluate(async () => {
    const store = await import('./js/store.js');
    const { importFiles } = await import('./js/library.js');
    const { makeBackup, openBackup, restoreBackup } = await import('./js/backup.js');
    const input = new File(['# מכתב\\n\\nשלום מהספרייה'], 'letter.md');
    const { added } = await importFiles([input], []);
    const id = added[0].id;
    const backup = await openBackup(await makeBackup(added));
    await store.deleteBook(id);
    const deleted = !(await store.getFile(id + '|source'));
    const restored = await restoreBackup(backup, []);
    const duplicate = await importFiles([input], restored.added);
    return {
      deleted, same: duplicate.known[0].meta.id === id,
      original: await (await store.getFile(id + '|source')).text(),
      count: (await store.listBooks()).length,
    };
  });
  expect(result).toEqual({ deleted: true, same: true, original: '# מכתב\\n\\nשלום מהספרייה', count: 1 });
});
