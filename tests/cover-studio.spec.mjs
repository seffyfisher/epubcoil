import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

test('portable studio renders offline and exports the selected cover at print size', async ({ page, context }, info) => {
  const path = info.outputPath('studio.html');
  execFileSync(process.execPath, ['tools/build-cover-studio.mjs', path]);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const requested = [];
  page.on('request', req => { if (req.url().startsWith('http')) requested.push(req.url()); });
  await context.setOffline(true);
  await page.goto(pathToFileURL(path).href);
  const output = page.locator('#download');
  await expect(output).toBeEnabled();
  await expect(page.locator('#message')).toBeEmpty();
  await expect(page.locator('#styles button:visible')).toHaveCount(72);
  await page.locator('#groups').getByText('חדשים').click();
  await expect(page.locator('#styles button:visible')).toHaveCount(40);
  await expect(page.locator('#styles')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('#inks button')).toHaveCount(25);
  await expect(page.locator('#font option')).toHaveCount(17);
  await expect(page.locator('#byline option')).toHaveCount(17);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const pixels = () => page.locator('#cover').evaluate(c => c.toDataURL());
  await page.locator('#title').fill('בין גלים ועננים');
  await page.locator('#author').fill('דנה לב');
  await page.locator('#groups').getByText('טבע').click();
  await expect(page.locator('#styles button:visible')).toHaveCount(8);
  await page.locator('[data-style="bird"]').click();
  await page.getByRole('button', { name: 'סחלב', exact: true }).click();
  const automatic = await pixels();
  await page.locator('#font').selectOption('gveretlevin');
  const custom = await pixels();
  expect(custom === automatic).toBe(false);
  await page.locator('#byline').selectOption('karantina');
  const before = await pixels();
  expect(before === custom).toBe(false);
  await page.locator('#next').click();
  expect(await pixels() === before).toBe(false);
  await page.locator('#previous').click();
  expect(await pixels() === before).toBe(true);
  await expect(page.locator('#resolution')).toHaveValue('1500');
  for (const height of [1500, 2400, 3000]) {
    await page.locator('#resolution').selectOption(String(height));
    const pending = page.waitForEvent('download');
    await output.click();
    const file = await pending;
    expect(file.suggestedFilename()).toBe('בין גלים ועננים-bird-1.png');
    const bytes = await readFile(await file.path());
    expect(bytes.subarray(1, 4).toString()).toBe('PNG');
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([height * 2 / 3, height]);
  }
  expect(requested).toEqual([]);
  expect(errors).toEqual([]);
});

test('studio opens offline at both the reader link and the public URL after a 308 redirect', async ({ page, context }) => {
  await page.goto('/reader/pdf/cover-studio.html');
  await expect(page).toHaveURL(/\/cover-studio$/);
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  for (const path of ['cover-studio.html', 'cover-studio']) {
    await page.goto('/reader/pdf/' + path + '#style=bird&font=solitreo');
    await expect(page.locator('#download')).toBeEnabled({ timeout: 20000 });
    await expect(page.locator('#font')).toHaveValue('solitreo');
    await expect(page.locator('#name')).toHaveText('טוקן');
    await expect(page.locator('#message')).toBeEmpty();
  }
});
