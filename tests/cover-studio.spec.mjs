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
  await expect(page.locator('#styles button:visible')).toHaveCount(77);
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
  await page.locator('#groups').getByText('טבע', { exact: true }).click();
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

test('classic dies, material, all sides and reading direction work in an offline print export', async ({ page, context }, info) => {
  test.setTimeout(90000);
  const path = info.outputPath('case.html');
  execFileSync(process.execPath, ['tools/build-cover-studio.mjs', path]);
  await context.setOffline(true);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(pathToFileURL(path).href + '#style=classic-rings&direction=rtl');
  await expect(page.locator('#download')).toBeEnabled();
  await expect(page.locator('#styles button:visible')).toHaveCount(5);
  await expect(page.locator('#cloths button')).toHaveCount(16);
  await expect(page.locator('#apply')).toBeHidden();
  const pixels = () => page.locator('#cover').evaluate(c => {
    const x = c.getContext('2d');
    const sample = (left, width) => new Uint32Array(x.getImageData(left, 0, width, c.height).data.buffer)
      .reduce((sum, n) => Math.imul(n ^ sum, 16777619), 0);
    const board = Math.min(c.width, 800);
    return [sample(0, board), sample(c.width - board, board), c.width];
  });
  const dies = new Set();
  for (const b of await page.locator('#styles button:visible').all()) {
    await b.click();
    dies.add((await pixels())[0]);
  }
  expect(dies.size).toBe(5);
  const cloth = await pixels();
  await page.locator('#material').selectOption('leather');
  expect(await pixels()).not.toEqual(cloth);
  await page.locator('#font').selectOption('heebo');
  await page.locator('#foil').selectOption('#e2c48a');
  await page.locator('[data-cloth="#7c1d25"]').click();
  const front = (await pixels())[0];
  await page.locator('[data-side="back"]').click();
  await page.locator('#back').selectOption('full');
  const back = (await pixels())[0];
  expect(front).not.toEqual(back);
  await page.locator('[data-side="spine"]').click();
  const thin = await pixels();
  await page.locator('#pages').fill('560');
  const thick = await pixels();
  expect(thick[2]).toBeGreaterThan(thin[2]);
  await page.locator('#spine').selectOption('mono');
  expect((await pixels())[0]).not.toBe(thick[0]);
  await page.locator('[data-side="wrap"]').click();
  expect(await pixels()).toEqual([front, back, 1600 + thick[2]]);
  await page.locator('#direction').selectOption('ltr');
  expect(await pixels()).toEqual([back, front, 1600 + thick[2]]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const side of ['wrap', 'back', 'spine']) {
    await page.locator('[data-side="' + side + '"]').click();
    await page.locator('#resolution').selectOption(side === 'wrap' ? '3000' : '1500');
    const size = await page.locator('#resolution option:checked').textContent();
    const pending = page.waitForEvent('download');
    await page.locator('#download').click();
    const file = await pending;
    const bytes = await readFile(await file.path());
    expect(file.suggestedFilename()).toContain('-' + side + '.png');
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)].join(' × ')).toBe(size);
  }
  expect(errors).toEqual([]);
});
