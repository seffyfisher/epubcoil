import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pdfDir = path.join(__dirname, 'fixtures/pdf');
const IDS = ['rain', 'waves', 'pink', 'brown', 'hum'];
const MUSIC = ['east', 'night', 'window', 'sea', 'hall', 'desert', 'mind', 'forest'];
const BOOK = 'long-320.pdf'; // 320 pages, so a turn always has pages left

async function ready(page) {
  await page.waitForFunction(() => Boolean(window.__folioApp && window.__folioApp.reader && window.__folioSound), { timeout: 20000 });
}
async function addBook(page) {
  await page.goto('/reader/pdf/');
  await ready(page);
  await page.locator('#file-input').setInputFiles(path.join(pdfDir, BOOK));
  await page.waitForFunction(() => window.__folioApp.metas.length >= 1, { timeout: 15000 });
}
async function openBook(page) {
  await page.evaluate(() => window.__folioApp.openBookById(window.__folioApp.metas[0].id));
  await page.waitForFunction(() => window.__folioApp.reader.active && window.__folioApp.reader.phase === 'reading', { timeout: 25000 });
}
const sound = (page) =>
  page.evaluate(() => {
    const s = window.__folioSound;
    return {
      pref: s.pref,
      mode: document.body.dataset.mode,
      ctx: s.ctx ? s.ctx.state : null,
      voice: s.voice ? s.voice.id : null,
      unlocked: s.unlocked,
      failed: s.failed,
    };
  });
// a page forward, the way a reader on a phone or a keyboard does it: the arrow key (long-320.pdf is left to right, so ArrowRight).
// On screens up to 640px wide the tray's #rb-next is display:none by design, so a button click cannot stand for a reader there.
async function turnNext(page) {
  const before = await page.evaluate(() => window.__folioApp.reader.s);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction((b) => window.__folioApp.reader.s !== b && window.__folioApp.reader.flights.length === 0, before, { timeout: 45000 });
  return [before, await page.evaluate(() => window.__folioApp.reader.s)];
}
// WebKit on this machine cannot open an audio device ("Failed to start the audio device"), so its context stays suspended.
async function audioDeviceWorks(page) {
  return page.evaluate(async () => {
    const c = window.__folioSound.ctx;
    if (!c) return true;
    if (c.state === 'running') return true;
    try {
      await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 1500))]);
    } catch {
      /* no device */
    }
    return c.state === 'running';
  });
}
async function choose(page, id) {
  await page.evaluate(() => window.__folioApp.ui.pokeChrome(60000));
  await page.locator('#settings-btn').click();
  await page.locator(`[data-sound="${id}"]`).click();
}

test.describe('PDF reader background sound', () => {
  test.setTimeout(150000);
  test('Settings: off by default, choose a sound while reading, volume, remembered', async ({ page }) => {
    await page.addInitScript(() => {
      const o = AudioParam.prototype.setTargetAtTime;
      window.__gainTargets = [];
      AudioParam.prototype.setTargetAtTime = function (v, t, c) {
        window.__gainTargets.push(v);
        return o.call(this, v, t, c);
      };
    });
    await addBook(page);
    await openBook(page);
    await page.evaluate(() => window.__folioApp.ui.pokeChrome(60000));
    await page.locator('#settings-btn').click();
    const chips = page.locator('#st-sound [data-sound]');
    await expect(chips).toHaveText([
      'כבוי', 'גשם', 'גלים', 'רעש ורוד', 'רעש חום', 'צליל רך',
      'מזרח', 'לילה', 'חלון', 'ים', 'אולם', 'מדבר', 'מחשבות', 'יער',
    ]);
    await expect(page.locator('[data-sound="off"]')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#st-sound-vol')).toBeHidden();
    expect((await sound(page)).voice).toBeNull();
    expect((await sound(page)).ctx).toBeNull();

    await page.locator('[data-sound="waves"]').click();
    await expect(page.locator('[data-sound="waves"]')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#st-sound-vol')).toBeVisible();
    await expect.poll(async () => (await sound(page)).voice).toBe('waves');
    if (await audioDeviceWorks(page)) await expect.poll(async () => (await sound(page)).ctx).toBe('running');
    else console.log('audio device unavailable in this browser: context stays suspended');
    // fade in reaches full level
    await expect.poll(() => page.evaluate(() => window.__folioSound.voice.gain.gain.value), { timeout: 5000 }).toBeGreaterThan(0.98);

    const vol = page.locator('#st-sound-vol input');
    await vol.evaluate((el) => {
      el.value = '0.2';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    // the volume is kept, and the master gain is told to go to it
    expect(await page.evaluate(() => window.__folioSound.pref.volume)).toBe(0.2);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('folio.pdf.sound.v1')).volume)).toBe(0.2);
    const gainTargets = await page.evaluate(() => window.__gainTargets);
    expect(gainTargets.at(-1)).toBe(0.2);
    if (await audioDeviceWorks(page)) {
      // while the audio clock runs, the gain itself arrives there
      await expect.poll(() => page.evaluate(() => window.__folioSound.master.gain.value)).toBeCloseTo(0.2, 1);
    } else {
      // no audio device (WebKit here): the clock stays at 0, so the gain value cannot move yet; the target above is what it will go to
      expect(await page.evaluate(() => window.__folioSound.ctx.currentTime)).toBe(0);
      console.log('audio device unavailable: master gain stays at', await page.evaluate(() => window.__folioSound.master.gain.value), 'until the clock runs; target', gainTargets.at(-1));
    }

    // Music shares the volume and selection with the generated sounds. Load only the chosen track.
    expect(await page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.endsWith('.m4a')))).toBe(false);
    for (const id of MUSIC) {
      const chip = page.locator(`[data-sound="${id}"]`);
      await chip.click();
      await expect(chip).toHaveAttribute('aria-checked', 'true');
      await expect(chips.and(page.locator('[aria-checked="true"]'))).toHaveCount(1);
      await page.waitForFunction((id) => {
        const { voice, pref } = window.__folioSound;
        const media = voice?.media;
        return pref.volume === 0.2 && voice?.id === id && media?.loop && media.currentSrc.endsWith('/' + id + '.m4a')
          && !media.paused && media.currentTime > 0 && Math.abs(media.duration - 200) < 0.1;
      }, id, { timeout: 10000 });
    }
    const oldTrack = await page.evaluateHandle(() => window.__folioSound.voice.media);
    await page.locator('[data-sound="brown"]').click();
    await expect.poll(async () => (await sound(page)).voice).toBe('brown');
    await page.waitForFunction((media) => media.paused && !media.hasAttribute('src'), oldTrack);
    await oldTrack.dispose();

    await page.reload();
    await ready(page);
    // the shelf lists the saved books from storage a moment after the app starts (slower for the 320-page book)
    await page.waitForFunction(() => window.__folioApp.metas.length >= 1, null, { timeout: 30000 });
    const after = await sound(page);
    expect(after.pref).toEqual({ id: 'brown', volume: 0.2 });
    // back on the shelf after reload: nothing plays, no audio context
    expect(after.mode).toBe('shelf');
    expect(after.voice).toBeNull();
    expect(after.ctx).toBeNull();

    // open the book with a tap: the remembered sound comes back
    const opened = await page.evaluate(() => window.__folioApp.metas[0].id);
    await page.evaluate((id) => window.__folioApp.openBookById(id), opened);
    await page.waitForFunction(() => window.__folioApp.reader.active && window.__folioApp.reader.phase === 'reading', { timeout: 25000 });
    await page.mouse.click(195, 420);
    await expect.poll(async () => (await sound(page)).voice).toBe('brown');

    // off stops it
    await choose(page, 'off');
    await expect.poll(async () => (await sound(page)).voice).toBeNull();
  });

  test('never plays on the shelf; stops when the book is closed; pauses while hidden', async ({ page }) => {
    await addBook(page);
    await page.locator('#settings-btn').click();
    await page.locator('[data-sound="rain"]').click();
    await page.waitForTimeout(500);
    let s = await sound(page);
    expect(s.mode).toBe('shelf');
    expect(s.voice).toBeNull();
    await page.locator('#panel-close').click();

    await openBook(page);
    await page.mouse.click(195, 420);
    await expect.poll(async () => (await sound(page)).voice).toBe('rain');

    // hidden (another tab, or the phone locked)
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hidden === true });
      window.__hidden = true;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(async () => (await sound(page)).voice).toBeNull();
    await expect.poll(async () => (await sound(page)).ctx, { timeout: 5000 }).toBe('suspended');
    await page.evaluate(() => {
      window.__hidden = false;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(async () => (await sound(page)).voice).toBe('rain');
    if (await audioDeviceWorks(page)) await expect.poll(async () => (await sound(page)).ctx).toBe('running');
    else console.log('audio device unavailable in this browser: context stays suspended');

    // closing the book stops it
    await page.evaluate(() => window.__folioApp.reader.close());
    await expect.poll(async () => (await sound(page)).voice).toBeNull();
    await page.waitForFunction(() => !window.__folioApp.reader.active, null, { timeout: 90000 });
    expect((await sound(page)).mode).toBe('shelf');
    expect((await sound(page)).voice).toBeNull();
  });

  test('after reload, a book opened without a gesture waits for the first tap', async ({ page }) => {
    await addBook(page);
    await page.evaluate(() => localStorage.setItem('folio.pdf.sound.v1', JSON.stringify({ id: 'pink', volume: 0.35 })));
    await page.reload();
    await ready(page);
    await page.waitForFunction(() => window.__folioApp.metas.length >= 1, null, { timeout: 15000 });
    await openBook(page); // programmatically: no touch, no key
    await page.waitForTimeout(800);
    let s = await sound(page);
    expect(s.unlocked).toBe(false);
    expect(s.voice).toBeNull();
    await page.keyboard.press('Shift');
    await expect.poll(async () => (await sound(page)).voice).toBe('pink');
  });

  test('the book still opens and turns when Web Audio is unavailable', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'AudioContext', { configurable: true, get: () => undefined });
      Object.defineProperty(window, 'webkitAudioContext', { configurable: true, get: () => undefined });
    });
    await addBook(page);
    await openBook(page);
    await choose(page, 'rain');
    await page.waitForTimeout(400);
    const s = await sound(page);
    expect(s.failed).toBe(true);
    expect(s.voice).toBeNull();
    await page.locator('#panel-close').click();
    const [from, to] = await turnNext(page);
    expect(to).not.toBe(from);
    expect(await page.evaluate(() => window.__folioApp.reader.phase)).toBe('reading');
  });

  test('turning pages still works while a sound plays, and closing returns to a shelf without a credit banner', async ({ page }) => {
    await addBook(page);
    await openBook(page);
    await choose(page, 'hum');
    await expect.poll(async () => (await sound(page)).voice).toBe('hum');
    await page.locator('#panel-close').click();
    const [from, to] = await turnNext(page);
    expect(to).not.toBe(from);
    expect((await sound(page)).voice).toBe('hum');

    // on a wide screen the tray's next-page button is shown with the bars: a normal click (no force) turns the page
    const wide = await page.evaluate(() => getComputedStyle(document.querySelector('#rb-next')).display !== 'none');
    if (wide) {
      await page.evaluate(() => window.__folioApp.ui.pokeChrome(60000));
      const before = await page.evaluate(() => window.__folioApp.reader.s);
      await page.locator('#rb-next').click({ timeout: 15000 });
      await page.waitForFunction((b) => window.__folioApp.reader.s !== b && window.__folioApp.reader.flights.length === 0, before, { timeout: 45000 });
      expect((await sound(page)).voice).toBe('hum');
    }
    await page.evaluate(() => window.__folioApp.reader.close());
    await page.waitForFunction(() => !window.__folioApp.reader.active, null, { timeout: 90000 });
    await expect(page.locator('#folio-credit')).toHaveCount(0);
    await expect(page.getByText(/proclus381/)).not.toBeVisible();
    const text = await page.locator('#panel').textContent();
    expect(text).not.toContain('\u00ab');
  });

  test('measured: levels matched, no clipping, loop seam no bigger than the sound itself', async ({ page }) => {
    await page.goto('/reader/pdf/');
    await ready(page);
    const m = await page.evaluate((ids) => {
      const S = window.__folioSound;
      const out = {};
      for (const id of ids) {
        const x = S.samples(id, 48000);
        const n = x.length;
        let s = 0;
        let peak = 0;
        const steps = [];
        for (let i = 0; i < n; i++) {
          s += x[i] * x[i];
          peak = Math.max(peak, Math.abs(x[i]));
          if (i) steps.push(Math.abs(x[i] - x[i - 1]));
        }
        steps.sort((a, b) => a - b);
        const seam = Math.abs(x[0] - x[n - 1]);
        out[id] = { rmsDb: 20 * Math.log10(Math.sqrt(s / n)), peak, seam, maxStep: steps[steps.length - 1], finite: x.every(Number.isFinite) };
      }
      return out;
    }, IDS);
    const levels = Object.values(m).map((v) => v.rmsDb);
    for (const [id, v] of Object.entries(m)) {
      expect(v.finite, id).toBe(true);
      expect(v.peak, `${id} peak`).toBeLessThan(0.9);
      expect(v.seam, `${id} seam`).toBeLessThanOrEqual(v.maxStep);
    }
    expect(Math.max(...levels) - Math.min(...levels), 'level spread dB').toBeLessThan(1);
    console.log(JSON.stringify(m));
  });

  test('offline: the worker keeps the sound module and serves ranges of selected tracks', async ({ page, context }) => {
    await page.goto('/reader/pdf/');
    await ready(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(async () => {
      const keys = await caches.keys();
      for (const k of keys) if (await (await caches.open(k)).match('./js/sounds.js', { ignoreSearch: true })) return true;
      return false;
    }, null, { timeout: 20000 });
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    const cached = await page.evaluate(async () => {
      const url = './assets/music/night.m4a';
      if (await caches.match(url)) return 'precached';
      const first = await fetch(url, { headers: { Range: 'bytes=0-1' } });
      return [first.status, (await first.arrayBuffer()).byteLength, (await caches.match(url))?.status];
    });
    expect(cached).toEqual([206, 2, 200]);
    await context.setOffline(true);
    const res = await page.evaluate(async () => (await fetch('./js/sounds.js')).status);
    expect(res).toBe(200);
    const bytes = await page.evaluate(async () => {
      const part = await fetch('./assets/music/night.m4a', { headers: { Range: 'bytes=4-10' } });
      return [part.status, await part.text()];
    });
    expect(bytes).toEqual([206, 'ftypM4A']);
    await context.setOffline(false);
  });
});
