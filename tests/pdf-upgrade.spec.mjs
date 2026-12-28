import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const hebrew = fileURLToPath(new URL('./fixtures/pdf/hebrew-rtl.pdf', import.meta.url));
const cover = fileURLToPath(new URL('../reader/pdf/icons/icon-192.png', import.meta.url));

test.use({ reducedMotion: 'reduce' });
test.setTimeout(150000);

async function shelf(page) {
  await page.goto('/reader/pdf/');
  await page.waitForFunction(() => window.__folioApp?.reader && !window.__folioApp.reader.active);
}

async function addHebrew(page) {
  await shelf(page);
  await page.locator('#file-input').setInputFiles(hebrew);
  await page.waitForFunction(() => window.__folioApp.metas.length === 1);
}

test('the shelf is clear and the license and source are available in settings', async ({ page }) => {
  await shelf(page);
  await expect(page.getByText(/proclus381/)).not.toBeVisible();
  await page.locator('#settings-btn').click();
  const tab = page.getByRole('tab', { name: 'רישיון' });
  await tab.click();
  const pane = page.getByRole('tabpanel', { name: 'רישיון' });
  await expect(pane).toContainText('Copyright © 2026 proclus381');
  await expect(pane).toContainText('ללא אחריות');
  await expect(pane.locator('a[href="./LICENSE"]')).toHaveAttribute('download', /GPLv3/);
  await expect(pane.getByText(/קוד המקור/)).toHaveAttribute('href', 'https://github.com/seffyfisher/epubcoil/tree/main/reader/pdf');
  for (const [file, match] of [['LICENSE', 'GNU GENERAL PUBLIC LICENSE'], ['COPYRIGHT', 'Copyright (C) 2026 proclus381'], ['NOTICE.md', 'GPL-3.0-only']]) {
    const res = await page.request.get('/reader/pdf/' + file);
    expect(res.ok()).toBeTruthy();
    expect(await res.text()).toContain(match);
  }
  await page.getByRole('tab', { name: 'עזרה' }).click();
  await expect(pane).toBeHidden();
  await page.locator('#panel-close').click();
  await expect(page.getByText(/proclus381/)).not.toBeVisible();
});

test('2D fallback has the same notice and supports fullscreen where available', async ({ page }) => {
  await page.addInitScript(() => { window.__FORCE_NO_WEBGL = true; });
  await page.goto('/reader/pdf/');
  await page.locator('#fallback-2d summary').click();
  await expect(page.locator('.pdf-license')).toContainText('proclus381');
  await page.locator('#fallback-2d summary').click();
  const button = page.locator('#pdf-fullscreen');
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('f');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
  }
});

test('custom PDF cover, undo removal, and a full backup round trip', async ({ page }) => {
  await addHebrew(page);
  await page.locator('#details-btn').click();
  await page.locator('[data-tab="book"]').click();
  const own = page.locator('[data-cover="own"]');
  await expect(own).toBeVisible();
  const file = page.waitForEvent('filechooser');
  await own.click();
  await (await file).setFiles(cover);
  await expect(own).toHaveAttribute('aria-pressed', 'true', { timeout: 20000 });
  await expect(own.locator('canvas')).toBeVisible();
  await page.locator('[data-act="remove"]').click();
  await page.locator('[data-act="remove-yes"]').click();
  await page.waitForFunction(() => !window.__folioApp.metas.length);
  const chooser = () => page.evaluate(async () => (await (await import('/reader/js/format-router.js')).listSavedPdfBooks()).map(b => b.coverBlob?.size));
  expect(await chooser()).toEqual([]);
  await page.getByRole('button', { name: 'ביטול ההסרה' }).click();
  await page.waitForFunction(() => window.__folioApp.metas.length === 1);
  const result = await page.evaluate(async () => {
    const { makeBackup, openBackup, restoreBackup } = await import('/reader/pdf/js/backup.js');
    const store = await import('/reader/pdf/js/store.js');
    const [meta] = await store.listBooks();
    const original = await store.getOwnCover(meta.id);
    const backup = await openBackup(await makeBackup([meta]));
    await store.deleteBook(meta.id);
    const { added } = await restoreBackup(backup, []);
    const restored = await store.getOwnCover(added[0].id);
    return { before: original.size, after: restored.size, rtl: added[0].rtl, mode: added[0].look.coverMode };
  });
  expect(result.before).toBeGreaterThan(0);
  expect(result.after).toBe(result.before);
  expect(result.rtl).toBe(true);
  expect(result.mode).toBe('own');
  expect(await chooser()).toEqual([result.before]);
});

test('RTL bookmarks retain names and colours, and a jump keeps the way back across reload', async ({ page }) => {
  await addHebrew(page);
  const open = async () => {
    await page.waitForFunction(() => window.__folioApp?.metas.length);
    await page.evaluate(() => window.__folioApp.openBookById(window.__folioApp.metas[0].id));
    await page.waitForFunction(() => {
      const r = window.__folioApp.reader;
      return r.phase === 'reading' && !r.fan && !r.flights.length;
    });
  };
  await open();
  await page.evaluate(() => window.__folioApp.reader.goToPage(2));
  await page.waitForFunction(() => window.__folioApp.reader.logS() === 1 && window.__folioApp.reader.canTurn());
  await page.evaluate(() => {
    const a = window.__folioApp;
    a.reader.toggleBookmark();
    a.ui.openBook('notes');
  });
  const name = page.locator('input[data-flag="1"]');
  await name.fill('פרק ראשון');
  await name.blur();
  await page.getByLabel('צבע הסימנייה').selectOption({ label: 'כחול' });
  await page.locator('#panel-close').click();
  await page.evaluate(() => window.__folioApp.reader.goToPage(5));
  await page.waitForFunction(() => window.__folioApp.reader.logS() === 2 && window.__folioApp.reader.canTurn());
  await page.evaluate(async () => {
    window.__folioApp.reader.saveSpread();
    await (await import('/reader/pdf/js/store.js')).listBooks();
  });
  await page.reload();
  await open();
  expect(await page.evaluate(() => {
    const r = window.__folioApp.reader;
    return [r.logS(), r.logS(r.finger.s), r.flags[0].name, r.flags[0].tone];
  })).toEqual([2, 1, 'פרק ראשון', '#086fbd']);
  await page.evaluate(() => window.__folioApp.reader.returnToFinger());
  await page.waitForFunction(() => window.__folioApp.reader.logS() === 1 && !window.__folioApp.reader.flights.length);
  const zoom = await page.evaluate(() => {
    const r = window.__folioApp.reader;
    r.zoomTarget = 3.8;
    r.arrive(1, 1);
    const right = r.panTarget.x;
    r.next();
    return { right, left: r.panTarget.x, spread: r.logS(), near: r.near };
  });
  expect(zoom.near).toBe(true);
  expect(zoom.spread).toBe(1);
  expect(zoom.right).toBeGreaterThan(zoom.left);
});

test('moving the first PDF page inside the cover preserves both reading directions', async ({ page }) => {
  await page.goto('/reader/?format=epub');
  const positions = await page.evaluate(async () => {
    const { relay } = await import('/reader/pdf/js/leaves.js');
    return [true, false].map((rtl) => {
      const side = rtl ? 0 : 1;
      const meta = { rtl, pages: 8, from: 2, spread: 1, side, back: { s: 2, side }, bookmarks: [1], flagColors: { 1: '#086fbd' } };
      relay(meta, 1);
      const inside = [meta.spread, meta.side, meta.back.s, meta.back.side, meta.flagColors[meta.bookmarks[0]]];
      relay(meta, 2);
      return [inside, [meta.spread, meta.side, meta.back.s, meta.back.side]];
    });
  });
  expect(positions).toEqual([
    [[2, 1, 3, 1, '#086fbd'], [1, 0, 2, 0]],
    [[2, 0, 3, 0, '#086fbd'], [1, 1, 2, 1]],
  ]);
});

test('a stale cleanup timer cannot delete a restored PDF or its notes', async ({ page }) => {
  await page.goto('/reader/?format=epub');
  const result = await page.evaluate(async () => {
    const store = await import('/reader/pdf/js/store.js');
    const id = 'restored';
    await store.addBook({ id, gone: 123 }, new Blob(['PDF']));
    await store.putMarks(id, 1, [{ color: 'red' }]);
    await store.putBook({ id });
    await store.deleteBook(id, 123);
    const restored = [(await store.getFile(id)).size, (await store.getMarks(id)).size];
    await store.putBook({ id, gone: 456 });
    await store.deleteBook(id, 456);
    return [restored, await store.getFile(id), (await store.getMarks(id)).size];
  });
  expect(result).toEqual([[3, 1], null, 0]);
});

test('a corrupt cached page and transient render error recover from the PDF', async ({ page }) => {
  await page.addInitScript(() => { window.__FORCE_NO_WEBGL = true; });
  await page.goto('/reader/pdf/');
  const result = await page.evaluate(async () => {
    const { Pages } = await import('/reader/pdf/js/pages.js');
    let attempts = 0;
    return new Promise((resolve) => {
      const reader = Object.assign(new Pages(), {
        d: { from: 1, pages: 2 }, doc: {}, kept: new Map([[1, 100]]), pages: new Map(), texH: 100, visit: 1,
        async keptPage() { throw new Error('bad cache'); },
        async renderPage() {
          if (++attempts === 1) throw new Error('temporary rendering failure');
          return {};
        },
        showPage(n) { resolve([n, attempts, reader.kept.size]); },
      });
      reader.requestPage(1);
    });
  });
  expect(result).toEqual([1, 2, 0]);
});

test('display compatibility redraws the same page, and can be switched off', async ({ page }) => {
  await addHebrew(page);
  await page.evaluate(() => window.__folioApp.openBookById(window.__folioApp.metas[0].id));
  await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading');
  await page.evaluate(() => window.__folioApp.ui.openSettings());
  const option = page.getByRole('switch', { name: 'תאימות תצוגה' });
  await expect(option).toHaveAttribute('aria-checked', 'false');
  for (const safe of [true, false]) {
    await option.click();
    await expect(option).toHaveAttribute('aria-checked', String(safe));
    await page.waitForFunction((safe) => {
      const r = window.__folioApp.reader;
      const tex = r.pages.get(1)?.tex;
      return r.pageHere() === 1 && tex?.generateMipmaps === !safe && (!safe || tex.anisotropy === 1);
    }, safe);
    expect(await page.evaluate(() => localStorage.getItem('folio.safePages'))).toBe(safe ? '1' : '0');
  }
});

test('first offline reload keeps the PDF, license and saved reading library available', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'This test uses Chromium service worker offline emulation');
  await addHebrew(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  try {
    await page.reload();
    await page.waitForFunction(() => window.__folioApp?.metas?.length === 1);
    expect(await page.evaluate(async () => (await fetch('./LICENSE')).text())).toContain('GNU GENERAL PUBLIC LICENSE');
    await page.evaluate(() => window.__folioApp.openBookById(window.__folioApp.metas[0].id));
    await page.waitForFunction(() => {
      const r = window.__folioApp.reader;
      return r.phase === 'reading' && r.rtl && !!r.pages.get(1)?.tex;
    });
  } finally {
    await context.setOffline(false);
  }
});
