import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

test.use({ reducedMotion: 'reduce' });
test.setTimeout(150000);

test('coverless books have 96 repeatable styles with an author series and readable RTL lines', async ({ page }) => {
  await page.goto('/reader/?format=epub');
  const result = await page.evaluate(async () => {
    const { hash01 } = await import('./js/random.js');
    const { drawModernCover, modernStyle, MODERN_STYLES } = await import('./js/modern-cover.js');
    const { loadCoverFonts } = await import('./js/cover-fonts.js');
    const faces = await loadCoverFonts();
    const canvas = document.createElement('canvas');
    const x = canvas.getContext('2d', { willReadFrequently: true });
    const labels = [];
    const write = x.fillText.bind(x);
    x.fillText = (text, ...args) => {
      labels.push([text, x.direction]);
      write(text, ...args);
    };
    const meta = { title: 'סיפור פשוט 1945', author: 'מיכל לוי', pages: 72 };
    const render = (id, coverStyle, coverVariant = 0) => {
      drawModernCover(canvas, { ...meta, id, look: { coverStyle, coverVariant, coverPalette: 0 } });
      const pixels = x.getImageData(0, 0, canvas.width, canvas.height);
      return new Uint32Array(pixels.data.buffer).reduce((sum, n) => Math.imul(sum ^ n, 16777619), 0);
    };
    const legacy = modernStyle({ title: 'legacy', look: { coverMode: 'modern' } });
    let stable = legacy === MODERN_STYLES[Math.floor(hash01('legacy', 31) * 32)][0], varies = true;
    const counts = [];
    for (const [w, h] of [[80, 120], [56, 135], [130, 65]]) {
      canvas.width = w;
      canvas.height = h;
      counts.push(new Set(MODERN_STYLES.map(([style]) => {
        const image = render('old', style);
        stable &&= image === render('new', style);
        varies &&= image !== render('old', style, 1);
        return image;
      })).size);
    }
    return {
      stable, varies, counts, loaded: faces.every(f => f.status === 'fulfilled'),
      sameSeries: modernStyle(meta) === modernStyle({ title: 'Another volume', author: 'לוי, מיכל' }),
      hebrew: labels.some(([s, dir]) => s.includes('סיפור') && dir === 'rtl'),
      numerals: labels.some(([s]) => s.includes('1945')),
    };
  });
  expect(result).toEqual({ stable: true, varies: true, loaded: true, counts: [96, 96, 96], sameSeries: true, hebrew: true, numerals: true });
});

test('the shelf keeps page one, cover preferences and offline artwork across a reload', async ({ page, context }) => {
  await page.goto('/reader/pdf/');
  await page.waitForFunction(() => window.__folioApp?.reader && navigator.serviceWorker.controller?.scriptURL.endsWith('/pdf/sw.js'));
  await context.setOffline(true);
  try {
    await page.locator('#file-input').setInputFiles(fileURLToPath(new URL('./fixtures/fixed-layout.epub', import.meta.url)));
    await page.waitForFunction(() => window.__folioApp.shelf.entries[0]?.coverState === 'ready');
    const look = () => page.evaluate(() => window.__folioApp.metas[0].look);
    expect((await look()).coverMode).toBe('modern');
    // Simulate the automatic cloth record saved by the previous release.
    await page.evaluate(async () => {
      const { putBook } = await import('./js/store.js');
      const meta = window.__folioApp.metas[0];
      await putBook({ ...meta, look: { ...meta.look, coverMode: 'cloth' } });
    });
    await page.reload();
    await page.waitForFunction(() => window.__folioApp?.metas.length);
    expect((await look()).coverMode).toBe('modern');
    await page.locator('#details-btn').click();
    await page.locator('[data-tab="book"]').click();
    const modern = page.locator('#d-modern');
    await expect(modern.locator('button[aria-pressed="true"]')).toHaveCount(1);
    await expect(modern.locator('button canvas')).toHaveCount(8);
    await page.locator('[data-cover="cloth"]').click();
    await expect(page.locator('[data-cover="cloth"]')).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await page.waitForFunction(() => window.__folioApp?.metas.length);
    expect((await look()).coverMode).toBe('cloth');
    await page.locator('#details-btn').click();
    await page.locator('[data-tab="book"]').click();
    await page.locator('#d-family').selectOption('2');
    await expect(modern.locator('[data-style="cat"]')).toBeVisible();
    await page.locator('#d-font').selectOption('karantina');
    await page.locator('#d-palette').selectOption('17');
    await page.locator('#d-next').click();
    expect((await look()).coverMode).toBe('cloth');
    await page.locator('#d-saved').click();
    await expect(page.locator('#d-palette')).toHaveValue('-1');
    await page.locator('#d-family').selectOption('4');
    await page.locator('#d-font').selectOption('solitreo');
    await page.locator('#d-byline').selectOption('bellefair');
    await page.locator('#d-palette').selectOption('0');
    await page.locator('#d-next').click();
    await modern.locator('[data-style="profile"]').click();
    await expect(modern.locator('[data-style="profile"]')).toHaveAttribute('aria-pressed', 'true');
    for (const [side, angle] of [['spine', 0.47], ['back', 0.94], ['front', 0]]) {
      await page.locator('#d-view [data-view="' + side + '"]').click();
      await expect.poll(() => page.evaluate(() => Math.abs(window.__folioApp.shelf.entries[0].slot.rotation.y)))
        .toBeCloseTo(angle * Math.PI, 1);
    }
    await page.locator('#d-display .btn').click();
    await page.locator('[data-spine="sans"]').click();
    await page.locator('#d-backs [data-back="foot"]').click();
    await expect(page.locator('#d-backs [data-back="foot"]')).toHaveAttribute('aria-pressed', 'true');
    const opened = context.waitForEvent('page');
    await page.locator('#d-studio').click();
    const studio = await opened;
    await expect(studio.locator('#download')).toBeEnabled({ timeout: 15000 });
    await expect(studio.locator('#font')).toHaveValue('solitreo');
    await expect(studio.locator('#byline')).toHaveValue('bellefair');
    await expect(studio.locator('#palette-name')).toHaveText('דפוס');
    await expect(studio.locator('#name')).toHaveText('דיוקן קוביסטי');
    await expect(studio.locator('#version')).toHaveText('גרסה 2');
    await expect(studio.locator('#back')).toHaveValue('foot');
    await expect(studio.locator('#spine')).toHaveValue('sans');
    await studio.locator('#back').selectOption('full');
    await studio.locator('#spine').selectOption('mono');
    await studio.locator('#apply').click();
    await expect(studio.locator('#status')).toHaveText('העיצוב נשמר בספר בקורא', { timeout: 10000 });
    await studio.close();
    await page.reload();
    await page.waitForFunction(() => window.__folioApp?.shelf?.entries[0]?.coverState === 'ready');
    expect(await look()).toMatchObject({ coverMode: 'modern', coverStyle: 'profile', coverFont: 'solitreo', coverAuthorFont: 'bellefair', coverPalette: 0, coverVariant: 1 });
    expect(await look()).toMatchObject({ backStyle: 'full', spineStyle: 'mono' });
    const surfaces = () => page.evaluate(() => {
      const e = window.__folioApp.shelf.entries[0];
      return [e.coverTex, e.tex.spine, e.backTex].map((tex, i) => {
        const mat = e.mats[['cover', 'spine', 'back'][i]];
        return [mat.uniforms.art.value === tex, tex.image.data.some((n, i) => i % 4 === 3 && n > 0)];
      });
    });
    expect(await surfaces()).toEqual(Array(3).fill([true, false]));
    expect(await page.evaluate(() => window.__folioApp.shelf.entries[0].d.from)).toBe(1);
    await page.locator('#details-btn').click();
    await page.locator('[data-tab="book"]').click();
    await page.locator('#d-family').selectOption({ label: 'הטבעה קלאסית' });
    await expect(modern.locator('canvas')).toHaveCount(5);
    await page.locator('#d-foil').selectOption('#e2c48a');
    await modern.locator('[data-style="classic-grid"]').click();
    await expect(modern.locator('[data-style="classic-grid"]')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(surfaces).toEqual(Array(3).fill([true, true]));
    const reopened = context.waitForEvent('page');
    await page.locator('#d-studio').click();
    const classic = await reopened;
    await expect(classic.locator('#name')).toHaveText('מפתח יווני');
    await expect(classic.locator('#foil')).toHaveValue('#e2c48a');
    await classic.locator('[data-style="classic-orbit"]').click();
    await classic.locator('#material').selectOption('leather');
    await classic.locator('#apply').click();
    await expect(classic.locator('#status')).toHaveText('העיצוב נשמר בספר בקורא', { timeout: 10000 });
    await classic.close();
    await page.reload();
    await page.waitForFunction(() => window.__folioApp?.shelf?.entries[0]?.coverState === 'ready');
    expect(await look()).toMatchObject({ coverMode: 'cloth', motif: 'orbit', material: 'leather', coverPicked: true });
    expect(await surfaces()).toEqual(Array(3).fill([true, true]));
  } finally {
    await context.setOffline(false);
  }
  await page.goto('/reader/?format=epub');
  await page.locator('#format-tab-pdf').click();
  await expect(page.locator('#pdf-book-list canvas.cover-img')).toBeVisible();
});

test('declared EPUB art wins over generated art, even when absent from the spine', async ({ page }) => {
  await page.addInitScript(() => { window.__FORCE_NO_WEBGL = true; });
  await page.goto('/reader/pdf/');
  const state = await page.evaluate(async () => {
    const { zip, unzip } = await import('./js/zip.js');
    const { importFiles } = await import('./js/library.js');
    const { getCover } = await import('./js/store.js');
    const parts = await unzip(await (await fetch('/tests/fixtures/fixed-layout.epub')).blob());
    const opf = 'OEBPS/content.opf';
    const xml = (await parts.get(opf).text()).replace('<manifest>',
      '<manifest><item id="art" properties="cover-image" href="art.png" media-type="image/png"/>');
    parts.set(opf, new Blob([xml]));
    parts.set('OEBPS/art.png', await (await fetch('./icons/icon-192.png')).blob());
    const make = async () => new File([await zip([...parts].map(([name, blob]) => ({ name, blob })))], 'original.epub');
    const file = await make();
    parts.set('OEBPS/art.png', new Blob(['invalid']));
    const { added } = await importFiles([file, await make()], []);
    const bitmap = await createImageBitmap(await getCover(added[0].id));
    return [added[0].look.coverMode, added[0].cut, bitmap.width, bitmap.height, added[1].look.coverMode];
  });
  expect(state).toEqual(['image', 1, 192, 192, 'modern']);
});

test('a PDF with a printed first page keeps its artwork while text gets a new jacket', async ({ page }) => {
  await page.addInitScript(() => { window.__FORCE_NO_WEBGL = true; });
  await page.goto('/reader/pdf/');
  const state = await page.evaluate(async () => {
    const { importFiles } = await import('./js/library.js');
    const { PDFDocument, rgb } = await import('./vendor/pdf-lib/pdf-lib.esm.min.js');
    const pdf = await PDFDocument.create();
    const front = pdf.addPage([300, 450]);
    front.drawRectangle({ width: 300, height: 450, color: rgb(0.08, 0.18, 0.6) });
    pdf.addPage([300, 450]).drawText('Chapter One', { x: 20, y: 390 });
    const jacket = new File([await pdf.save()], 'art.pdf', { type: 'application/pdf' });
    const text = new File([await (await fetch('/tests/fixtures/pdf/hebrew-rtl.pdf')).blob()], 'text.pdf', { type: 'application/pdf' });
    const { added } = await importFiles([jacket, text], []);
    return added.map(book => book.look.coverMode);
  });
  expect(state).toEqual(['image', 'modern']);
});

test('museum artwork travels with one book through an offline reload and a library backup', async ({ page, context }) => {
  await page.goto('/reader/pdf/');
  await page.waitForFunction(() => window.__folioApp?.reader && navigator.serviceWorker.controller?.scriptURL.endsWith('/pdf/sw.js'));
  await page.locator('#file-input').setInputFiles(fileURLToPath(new URL('./fixtures/fixed-layout.epub', import.meta.url)));
  const ready = () => page.waitForFunction(() => window.__folioApp?.shelf.entries[0]?.coverState === 'ready');
  await ready();
  const edit = async () => {
    await page.locator('#details-btn').click();
    await page.locator('[data-tab="book"]').click();
    const tab = context.waitForEvent('page');
    await page.locator('#d-studio').click();
    const opened = await tab;
    await expect(opened.locator('#download')).toBeEnabled({ timeout: 20000 });
    return opened;
  };
  const studio = await edit();
  await studio.locator('#art-tab').click();
  await studio.locator('[data-work="met-45434"]').click();
  await studio.locator('[data-layout="label"]').click();
  await studio.selectOption('#align', 'right');
  await studio.locator('#zoom').fill('165');
  await studio.locator('#cropX').fill('17');
  await studio.locator('#apply').click();
  await expect(studio.locator('#status')).toHaveText('העיצוב נשמר בספר בקורא', { timeout: 10000 });
  await studio.close();
  await context.setOffline(true);
  await page.reload();
  await ready();
  const result = await page.evaluate(async () => {
    const { makeBackup, openBackup, restoreBackup } = await import('./js/backup.js');
    const store = await import('./js/store.js');
    const e = window.__folioApp.shelf.entries[0];
    const backup = await openBackup(await makeBackup([e.meta]));
    const original = await store.getArtwork(e.meta.id);
    await store.deleteBook(e.meta.id);
    const removed = !(await store.getArtwork(e.meta.id));
    const { added: [restored] } = await restoreBackup(backup, []);
    const art = await store.getArtwork(restored.id);
    return {
      removed, size: original.size, restored: art.size, format: art.type, look: restored.look,
      bound: e.mats.spine.uniforms.art.value === e.tex.spine && e.mats.back.uniforms.art.value === e.backTex,
    };
  });
  expect(result.size).toBeGreaterThan(10000);
  expect(result).toMatchObject({
    removed: true, restored: result.size, format: 'image/webp', bound: true,
    look: { coverArt: { key: 'met-45434' }, coverStyle: 'museum', coverLayout: 'label', zoom: 165, cropX: 17, coverAlign: 'right' },
  });
  const reopened = await edit();
  await expect(reopened.locator('#art-credit')).toContainText('Hokusai');
  await expect(reopened.locator('#zoom')).toHaveValue('165');
  await expect(reopened.locator('#cropX')).toHaveValue('17');
  await expect(reopened.locator('#layout')).toHaveValue('label');
  await reopened.close();
});
