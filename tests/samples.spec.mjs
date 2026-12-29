import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const sample = name => readFile(new URL('../reader/samples/' + name, import.meta.url));
const catalog = JSON.parse(await sample('catalog.json'));

test.use({ reducedMotion: 'reduce' });

test('classic sample shelf supports keyboard, filters, downloads and the regular saved library', async ({ page }) => {
  await page.goto('/reader/?format=epub');
  const trigger = page.locator('#sample-shelf');
  const shelf = page.locator('dialog.by-shelf');
  await trigger.click();
  await expect(shelf.locator('article')).toHaveCount(catalog.length);
  await page.keyboard.press('Escape');
  await expect(shelf).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await shelf.getByRole('button', { name: 'עברית', exact: true }).click();
  await expect(shelf.locator('article:visible')).toHaveCount(catalog.filter(b => b.category === 'עברית').length);
  await expect(shelf.locator('[data-sample="swing"]')).toBeHidden();
  expect(await shelf.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  for (const name of ['books/mirror.epub', 'ben-yehuda-epub.zip']) {
    const wait = page.waitForEvent('download');
    await shelf.locator('a[download][href$="' + name + '"]').click();
    const download = await wait;
    expect(download.suggestedFilename()).toBe(name.split('/').at(-1));
    expect((await readFile(await download.path())).equals(await sample(name))).toBe(true);
  }
  await shelf.locator('[data-sample="mirror"] button').click();
  await expect(shelf).toHaveCount(0);
  await expect(page.locator('#book-title')).toContainText('אני מאמין');
  await expect(page.locator('#loading')).toBeHidden();
  await page.locator('#back').click();
  await page.reload();
  await expect(page.locator('[data-book-id]')).toHaveCount(1);
});

test('3D shelf imports a sample, then the menu can reopen the shelf', async ({ page }) => {
  await page.goto('/reader/pdf/');
  await page.locator('#empty-samples').click();
  const shelf = page.locator('dialog.by-shelf');
  await expect(shelf.locator('article')).toHaveCount(catalog.length);
  expect(await shelf.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await shelf.locator('[data-sample="east"] button').click();
  await expect(shelf).toHaveCount(0);
  await page.waitForFunction(() => window.__folioApp?.metas?.length === 1);
  await page.reload();
  await page.waitForFunction(() => window.__folioApp?.metas?.length === 1);
  await page.locator('#add-btn').click();
  await page.locator('#add-samples').click();
  await expect(shelf.locator('article')).toHaveCount(catalog.length);
  await shelf.locator('.by-bar button').click();
  await expect(page.locator('#add-btn')).toBeFocused();
});

test('a failed sample transfer stays retryable and never imports an incomplete book', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, serviceWorkers: 'block' });
  try {
    await page.route('**/samples/books/swing.epub', route => route.fulfill({ body: 'incomplete' }), { times: 1 });
    await page.goto('/reader/?format=epub&samples=1');
    const action = page.locator('[data-sample="swing"] button');
    await action.click();
    await expect(page.locator('.by-bar [role=alert]')).toContainText('נכשלה');
    expect(new URL(page.url()).searchParams.has('samples')).toBe(false);
    await action.click();
    await expect(page.locator('#book-title')).toContainText('נדנדה');
  } finally {
    await page.context().close();
  }
});
