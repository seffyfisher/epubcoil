import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pdfDir = path.join(__dirname, 'fixtures/pdf');

async function waitForFolioReady(page) {
  await page.waitForFunction(() => Boolean(window.__folioApp && window.__folioApp.reader), { timeout: 20000 });
}

async function waitForBookReading(page) {
  await page.waitForFunction(
    () => Boolean(window.__folioApp?.reader?.active && window.__folioApp.reader.phase === 'reading'),
    { timeout: 25000 },
  );
  // Let initial pages render
  await page.waitForTimeout(800);
}

test.describe('PDF Reader & Format Chooser', () => {
  test.use({ reducedMotion: 'reduce' });
  test('1) בורר הפורמט ב-/reader: אפס טעינת נכסי PDF במסלול EPUB וזיהוי magic bytes', async ({ page }) => {
    const requestedUrls = [];
    page.on('request', (req) => requestedUrls.push(req.url()));

    await page.goto('/reader/');
    await expect(page.locator('#format-tab-epub')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#format-tab-pdf')).toHaveAttribute('aria-selected', 'false');
    await expect(page.locator('#epub-panel')).toBeVisible();
    await expect(page.locator('#pdf-panel')).toBeHidden();

    // No /reader/pdf/ requests on EPUB path, and no external requests
    expect(requestedUrls.filter((u) => u.includes('/reader/pdf/'))).toEqual([]);
    expect(requestedUrls.filter((u) => !u.startsWith('http://127.0.0.1:'))).toEqual([]);

    // Picking a real PDF via EPUB picker gives a helpful Hebrew message
    await page.locator('#file-input').setInputFiles(path.join(pdfDir, 'hebrew-rtl.pdf'));
    await expect(page.locator('#error-banner')).toBeVisible();
    await expect(page.locator('#error-text')).toContainText('PDF');
    await expect(page.locator('#error-retry-btn')).toContainText('פתיחה בקורא PDF');
    await page.locator('#error-back-btn').click();

    // Switch to PDF tab and pick an EPUB renamed to .pdf -> magic-byte detection catches it!
    await page.locator('#format-tab-pdf').click();
    await expect(page.locator('#pdf-panel')).toBeVisible();
    await page.locator('#pdf-file-input').setInputFiles(path.join(pdfDir, 'epub-as-pdf.pdf'));
    await expect(page.locator('#error-banner')).toBeVisible();
    await expect(page.locator('#error-text')).toContainText('EPUB');
    await expect(page.locator('#error-retry-btn')).toContainText('פתיחה בקורא EPUB');
  });

  test('2) ניתוב PDF מ-/reader ל-/reader/pdf, זיהוי RTL, דפדוף מימין לשמאל והחלפת כיוון', async ({ page }) => {
    const externalReqs = [];
    page.on('request', (req) => {
      const u = req.url();
      if (!u.startsWith('http://127.0.0.1:') && !u.startsWith('blob:') && !u.startsWith('data:')) externalReqs.push(u);
    });

    await page.goto('/reader/');
    await page.locator('#format-tab-pdf').click();
    await page.locator('#pdf-file-input').setInputFiles(path.join(pdfDir, 'hebrew-rtl.pdf'));

    await page.waitForURL(/\/reader\/pdf\//, { timeout: 15000 });
    await waitForFolioReady(page);
    await waitForBookReading(page);

    // HTML dir & lang
    await expect(page.locator('html')).toHaveAttribute('lang', 'he');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    // Detected as RTL, starts on page 1 (on the LEFT stack: s === leaves, left === 1)
    const state1 = await page.evaluate(() => {
      const r = window.__folioApp.reader;
      return {
        rtl: r.rtl,
        source: r.meta.rtlSource,
        s: r.s,
        leaves: r.d.leaves,
        pages: r.spreadPages(),
        solo: r.solo,
        pageHere: r.pageHere(),
      };
    });
    expect(state1.rtl).toBe(true);
    expect(state1.s).toBe(state1.leaves);
    expect(state1.pages.left).toBe(1);
    expect(state1.pageHere).toBe(1);

    // Turn to next page using ArrowLeft -> physical s decreases (left->right turn!)
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(
      (target) => window.__folioApp.reader.s === target && window.__folioApp.reader.flights.length === 0,
      state1.leaves - 1,
      { timeout: 15000 },
    );
    const state2 = await page.evaluate(() => {
      const r = window.__folioApp.reader;
      return { s: r.s, leaves: r.d.leaves, pages: r.spreadPages(), pageHere: r.pageHere() };
    });
    expect(state2.s).toBe(state1.leaves - 1);
    expect(state2.pages.right).toBe(2);
    expect(state2.pages.left).toBe(3);

    // Manual direction toggle (#rb-dir) switches to LTR while staying on same page & persists.
    // Keep the bars up for a minute: on a slow software-WebGL run Playwright can spend > 3.2 s waiting for the
    // button to be "stable", and the bars' normal auto-hide would then put the canvas over it.
    await page.evaluate(() => window.__folioApp.ui.pokeChrome(60000));
    await page.locator('#rb-dir').click();
    await page.waitForTimeout(200);
    const stateLtr = await page.evaluate(() => {
      const r = window.__folioApp.reader;
      return { rtl: r.rtl, source: r.meta.rtlSource, pageHere: r.pageHere(), pages: r.spreadPages() };
    });
    expect(stateLtr.rtl).toBe(false);
    expect(stateLtr.source).toBe('manual');
    // Toggle back to RTL
    await page.evaluate(() => window.__folioApp.ui.pokeChrome(60000));
    await page.locator('#rb-dir').click();
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.__folioApp.reader.rtl)).toBe(true);

    // Navigate back to /reader/ and verify saved PDF appears in PDF tab
    await page.evaluate(() => window.__folioApp.ui.pokeChrome(60000));
    await page.locator('#rb-close').click();
    await page.waitForFunction(() => !window.__folioApp.reader.active, { timeout: 20000 });
    await page.locator('#back-to-reader').click();
    await page.waitForURL(/\/reader\/$/, { timeout: 10000 });
    await page.locator('#format-tab-pdf').click();
    await expect(page.locator('#pdf-book-list .book-card')).toHaveCount(1);
    await expect(page.locator('#pdf-book-list')).toContainText('ימין לשמאל');

    expect(externalReqs).toEqual([]);
  });

  test('3) ספר אנגלית LTR, סריקה ללא טקסט (ברירת מחדל RTL), לרוחב, 320 עמודים, מוצפן ופגום', async ({ page }) => {
    await page.goto('/reader/pdf/');
    await waitForFolioReady(page);

    // English LTR -> auto-detected as LTR
    await page.locator('#file-input').setInputFiles(path.join(pdfDir, 'english-ltr.pdf'));
    await page.waitForFunction(() => window.__folioApp.metas.length >= 1, { timeout: 15000 });
    const ltrMeta = await page.evaluate(() => window.__folioApp.metas.find((m) => m.fileName.includes('english-ltr')));
    expect(ltrMeta.rtl).toBe(false);

    // Open English LTR and verify page 1 is on the RIGHT (s === 0) and ArrowRight turns forward
    await page.evaluate((id) => window.__folioApp.openBookById(id), ltrMeta.id);
    await waitForBookReading(page);
    const ltrOpen = await page.evaluate(() => {
      const r = window.__folioApp.reader;
      return { rtl: r.rtl, s: r.s, pages: r.spreadPages() };
    });
    expect(ltrOpen.rtl).toBe(false);
    expect(ltrOpen.s).toBe(0);
    expect(ltrOpen.pages.right).toBe(1);
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(
      () => window.__folioApp.reader.s === 1 && window.__folioApp.reader.flights.length === 0,
      { timeout: 15000 },
    );
    const ltrNext = await page.evaluate(() => window.__folioApp.reader.spreadPages());
    expect(ltrNext.left).toBe(2);
    expect(ltrNext.right).toBe(3);

    await page.evaluate(() => window.__folioApp.reader.close());
    await page.waitForFunction(() => !window.__folioApp.reader.active, { timeout: 20000 });

    // Scanned PDF without text -> defaults to RTL
    await page.locator('#file-input').setInputFiles(path.join(pdfDir, 'scanned-no-text.pdf'));
    await page.waitForFunction(() => window.__folioApp.metas.some((m) => m.fileName.includes('scanned-no-text')), { timeout: 15000 });
    const scanMeta = await page.evaluate(() => window.__folioApp.metas.find((m) => m.fileName.includes('scanned-no-text')));
    expect(scanMeta.rtl).toBe(true);
    expect(scanMeta.rtlSource).toBe('scanned-default');

    // Landscape Hebrew PDF -> detected RTL
    await page.locator('#file-input').setInputFiles(path.join(pdfDir, 'landscape.pdf'));
    await page.waitForFunction(() => window.__folioApp.metas.some((m) => m.fileName.includes('landscape')), { timeout: 15000 });
    const landMeta = await page.evaluate(() => window.__folioApp.metas.find((m) => m.fileName.includes('landscape')));
    expect(landMeta.rtl).toBe(true);

    // 320-page PDF -> imports quickly & opens non-blocking
    const t0 = Date.now();
    await page.locator('#file-input').setInputFiles(path.join(pdfDir, 'long-320.pdf'));
    await page.waitForFunction(() => window.__folioApp.metas.some((m) => m.fileName.includes('long-320')), { timeout: 20000 });
    const longMeta = await page.evaluate(() => window.__folioApp.metas.find((m) => m.fileName.includes('long-320')));
    expect(longMeta.pages).toBe(320);
    expect(Date.now() - t0).toBeLessThan(15000);

    // Encrypted, corrupt, and EPUB-as-PDF -> rejected gracefully without crashing
    const countBefore = await page.evaluate(() => window.__folioApp.metas.length);
    for (const bad of ['encrypted.pdf', 'corrupt.pdf', 'epub-as-pdf.pdf']) {
      await page.locator('#file-input').setInputFiles(path.join(pdfDir, bad));
      await page.waitForTimeout(700);
    }
    const countAfter = await page.evaluate(() => window.__folioApp.metas.length);
    expect(countAfter).toBe(countBefore);
  });

  test('4) חיפוש עברי (ניקוד, גרשיים, מקף, visual-order) והעתקה בסדר לוגי', async ({ page }) => {
    await page.goto('/reader/pdf/');
    await waitForFolioReady(page);
    await page.locator('#file-input').setInputFiles(path.join(pdfDir, 'hebrew-rtl.pdf'));
    await page.waitForFunction(() => window.__folioApp.metas.length >= 1, { timeout: 15000 });
    const id = await page.evaluate(() => window.__folioApp.metas[0].id);
    await page.evaluate((bid) => window.__folioApp.openBookById(bid), id);
    await waitForBookReading(page);

    // Hurry text extraction & verify Hebrew search variants
    const searchRes = await page.evaluate(async () => {
      const r = window.__folioApp.reader;
      r.text.hurry();
      const deadline = Date.now() + 10000;
      while (!r.text.ready && Date.now() < deadline) await new Promise((res) => setTimeout(res, 100));
      const heText = await import('./js/he-text.js');
      return {
        ready: r.text.ready,
        niqqudHits: r.text.find('בראשית').length,
        gershayimHits: r.text.find('דר').length,
        tanachHits: r.text.find('תנך').length,
        maqafHits: r.text.find('תל אביב').length,
        visualVariants: heText.hebrewVisualQueryVariants('שלום עולם'),
        logicalRestored: heText.toLogicalHebrew('םלוע םולש'),
      };
    });
    expect(searchRes.ready).toBe(true);
    expect(searchRes.niqqudHits).toBeGreaterThanOrEqual(1);
    expect(searchRes.gershayimHits).toBeGreaterThanOrEqual(1);
    expect(searchRes.tanachHits).toBeGreaterThanOrEqual(1);
    expect(searchRes.maqafHits).toBeGreaterThanOrEqual(1);
    expect(searchRes.visualVariants).toContain('םלוע םולש');
    expect(searchRes.logicalRestored).toBe('שלום עולם');
  });

  test('5) חלופת 2D כאשר WebGL אינו זמין (ללא מסך ריק)', async ({ page }) => {
    await page.addInitScript(() => {
      window.__FORCE_NO_WEBGL = true;
    });
    await page.goto('/reader/pdf/');
    await expect(page.locator('#fallback-2d')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#fb-notice')).toContainText('WebGL');
    await page.locator('#fb-file').setInputFiles(path.join(pdfDir, 'hebrew-rtl.pdf'));
    await expect(page.locator('#fb-canvas')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#fb-counter')).toContainText('עמוד 1 מתוך 6');
    await page.locator('#fb-next').click();
    await expect(page.locator('#fb-counter')).toContainText('עמוד 2 מתוך 6');
    // The page canvas must stay LTR inside the RTL document, or pdf.js draws every Hebrew glyph shifted sideways
    expect(await page.evaluate(() => document.querySelector('#fb-canvas').getContext('2d').direction)).toBe('ltr');
    expect(await page.locator('#fb-canvas').evaluate((e) => getComputedStyle(e).direction)).toBe('ltr');
  });
});

test.describe('PDF Reader: a tap that reveals the hidden bars only reveals them', () => {
  for (const vp of [
    { width: 390, height: 844 },
    { width: 360, height: 740 },
  ]) {
    test(`ghost tap on every top-bar and tray button, ${vp.width}x${vp.height}`, async ({ page, browserName }, testInfo) => {
      test.skip(!testInfo.project.name.includes('mobile'), 'touch behaviour: mobile projects only');
      test.setTimeout(600000);
      await page.setViewportSize(vp);
      await page.goto('/reader/pdf/');
      await page.waitForFunction(() => Boolean(window.__folioApp && window.__folioApp.reader), null, { timeout: 60000 });
      await page.locator('#file-input').setInputFiles(path.join(pdfDir, 'hebrew-rtl.pdf'));
      await page.waitForFunction(() => window.__folioApp.metas.length >= 1, null, { timeout: 60000 });
      const openBook = async () => {
        await page.waitForFunction(() => !window.__folioApp.reader.active || window.__folioApp.reader.phase === 'reading', null, { timeout: 180000 });
        if (await page.evaluate(() => window.__folioApp.reader.phase === 'reading' && window.__folioApp.reader.isOpen)) return;
        await page.evaluate(() => window.__folioApp.openBookById(window.__folioApp.metas[0].id));
        await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading', null, { timeout: 180000 });
      };
      await openBook();
      const state = () =>
        page.evaluate(() => {
          const a = window.__folioApp;
          const r = a.reader;
          const ui = a.ui;
          return {
            mode: document.body.dataset.mode,
            chrome: document.body.dataset.chrome || 'shown',
            rtl: r.rtl,
            panel: ui.panelMode || null,
            tool: r.tool || null,
            pop: ui.popped ? ui.popped.id : null,
            page: r.isOpen ? r.pageHere() : null,
            s: r.s,
            marked: document.getElementById('rb-bookmark').getAttribute('aria-pressed'),
          };
        });
      const sig = (s) => JSON.stringify([s.mode, s.rtl, s.panel, s.tool, s.pop, s.page, s.s, s.marked]);
      const reset = async () => {
        await openBook();
        await page.evaluate(() => {
          const a = window.__folioApp;
          const ui = a.ui;
          if (ui.panelMode) ui.closePanel();
          if (ui.closePopovers) ui.closePopovers();
          if (a.reader.tool && a.reader.setTool) a.reader.setTool(null);
          if (!a.reader.rtl) a.reader.setRtl(true);
          if ((a.reader.meta.bookmarks || []).length) a.reader.toggleBookmark();
        });
        await page.waitForFunction(() => !window.__folioApp.ui.panelMode, null, { timeout: 20000 }).catch(() => {});
      };
      await page.evaluate(() => window.__folioApp.ui.pokeChrome(60000));
      await page.waitForTimeout(500);
      const buttons = await page.evaluate(() =>
        [...document.querySelectorAll('#bar button, #bar a, #tray button')]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width && r.height && getComputedStyle(e).visibility !== 'hidden' && !e.disabled;
          })
          .map((e) => {
            const r = e.getBoundingClientRect();
            return { id: e.id || e.dataset.tool, x: r.x + r.width / 2, y: r.y + r.height / 2 };
          }),
      );
      expect(buttons.length).toBeGreaterThanOrEqual(12);
      for (const btn of buttons) {
        await reset();
        await page.evaluate(() => window.__folioApp.ui.setChrome(false));
        await page.waitForFunction(() => document.body.dataset.chrome === 'hidden', null, { timeout: 20000 });
        const before = await state();
        await page.touchscreen.tap(btn.x, btn.y);
        await page
          .waitForFunction(() => document.body.dataset.chrome !== 'hidden', null, { timeout: 5000 })
          .catch(() => {});
        await page.waitForTimeout(500);
        const after1 = await state();
        expect(after1.chrome, `${btn.id}: the first tap reveals the bars`).toBe('shown');
        expect(sig(after1), `${btn.id}: the first tap only reveals (${JSON.stringify(before)} -> ${JSON.stringify(after1)})`).toBe(sig(before));
        // second, separate tap: activates the button
        await page.touchscreen.tap(btn.x, btn.y);
        await expect
          .poll(async () => sig(await state()), { timeout: 8000, message: `${btn.id}: the second tap activates the button` })
          .not.toBe(sig(after1));
      }
    });
  }
});

// Hebrew stamped on the 3D cover and spine must keep its letter order (it used to be drawn letter by letter, left to right).
test.describe('PDF Reader: Hebrew letter order on the cover and spine', () => {
  test('cover and spine art read right to left, also with digits and Latin', async ({ page }, testInfo) => {
    test.setTimeout(180000);
    const { execFileSync } = await import('node:child_process');
    const fs = await import('node:fs');
    const os = await import('node:os');
    await page.goto('/reader/pdf/');
    await page.waitForFunction(() => Boolean(window.__folioApp), null, { timeout: 90000 });
    const arts = await page.evaluate(async () => {
      const S = await import('/reader/pdf/js/stamping.js');
      const T = await import('/reader/pdf/js/textures.js');
      const dump = (t) => {
        const w = t.image.width, h = t.image.height;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        const id = g.createImageData(w, h);
        id.data.set(t.image.data);
        g.putImageData(id, 0, 0);
        return c.toDataURL();
      };
      const books = [
        { title: 'מסע אל תום האלף', author: 'א. ב. יהושע' },
        { title: 'סיפור פשוט (1945) ABC', author: 'ש"י עגנון' },
      ];
      return books.map((b) => {
        const look = T.chooseLook('t-' + b.title, b.title, {});
        return { cover: dump(S.coverArt(b, look, 15.5, 22, 1, 60)), spine: dump(S.spineArt(b, look, 3.2, 22, 2.6, 1, 60)) };
      });
    });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-art-'));
    const save = (url, name) => {
      const f = path.join(dir, name);
      fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
      return f;
    };
    // the texture is stored bottom-up; spines are drawn turned, so turn them back
    const prep = (file, spine, crop) => {
      const out = file.replace(/\.png$/, '-ocr.png');
      execFileSync('python3', ['-c', `
from PIL import Image, ImageOps
import sys
im = ImageOps.flip(Image.open(sys.argv[1]).convert('RGB'))
im = ImageOps.autocontrast(ImageOps.grayscale(im))
if sys.argv[3] == '1': im = im.rotate(90, expand=True)
if sys.argv[4] == '1':
    w, h = im.size
    im = im.crop((int(w*0.12), int(h*0.08), int(w*0.88), int(h*0.32)))
im.resize((im.width*2, im.height*2)).save(sys.argv[2])
`, file, out, spine ? '1' : '0', crop ? '1' : '0']);
      return out;
    };
    const ocr = (file, psm) => execFileSync('tesseract', [file, '-', '-l', 'heb+eng', '--psm', psm], { encoding: 'utf8' }).replace(/\s+/g, ' ');
    const plain = arts[0], mixed = arts[1];
    const spineText = ocr(prep(save(plain.spine, 'spine.png'), true, false), '7');
    expect(spineText, 'spine letters in reading order').toContain('מסע אל תום האלף');
    // (tesseract reads the small spine author as Latin sometimes, so only the reversed form is ruled out)
    expect(spineText, 'spine author not reversed').not.toContain('עשוהי');
    expect(spineText).not.toMatch(/ףלאה|עסמ/);
    const coverText = ocr(prep(save(plain.cover, 'cover.png'), false, true), '6');
    expect(coverText, 'cover title in reading order').toMatch(/מסע אל/);
    expect(coverText, 'cover title end in reading order').toMatch(/האלף/);
    expect(coverText).not.toMatch(/ףלאה|מות|עסמ/);
    const mixedSpine = ocr(prep(save(mixed.spine, 'mspine.png'), true, false), '7');
    expect(mixedSpine, 'mixed spine keeps Hebrew order').toContain('סיפור פשוט');
    // (tesseract often misreads the small Latin and digits on the narrow spine; the mixed cover check covers them)
    const mixedCover = ocr(prep(save(mixed.cover, 'mcover.png'), false, true), '6');
    expect(mixedCover, 'mixed cover keeps Hebrew order').toMatch(/פשוט/);
    expect(mixedCover, 'mixed cover not reversed').not.toMatch(/רופיס|טושפ/);
    expect(mixedCover).toMatch(/1945/);
    fs.rmSync(dir, { recursive: true, force: true });
    testInfo.annotations.push({ type: 'ocr', description: [spineText, coverText, mixedSpine, mixedCover].join(' || ') });
  });
});

test.describe('Format chooser: no horizontal overflow', () => {
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 740 }]) {
    test(`chooser fits ${vp.width}x${vp.height} with saved PDF books`, async ({ page }) => {
      test.setTimeout(240000);
      await page.setViewportSize(vp);
      await page.goto('/reader/pdf/');
      await page.waitForFunction(() => Boolean(window.__folioApp && window.__folioApp.metas), null, { timeout: 90000 });
      await page.locator('#file-input').setInputFiles(['hebrew-rtl.pdf', 'english-ltr.pdf', 'long-320.pdf'].map((f) => path.join(pdfDir, f)));
      await page.waitForFunction(() => window.__folioApp.metas.length >= 3, null, { timeout: 120000 });
      await page.goto('/reader/');
      const fits = () => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bw: document.body.scrollWidth }));
      let m = await fits();
      expect(m.sw, 'EPUB tab').toBeLessThanOrEqual(m.cw);
      await page.locator('#format-tab-pdf').click();
      await expect(page.locator('#pdf-book-list').locator('a, li, article').first()).toBeVisible({ timeout: 30000 });
      await page.waitForTimeout(1500);
      m = await fits();
      expect(m.sw, 'PDF tab with saved books').toBeLessThanOrEqual(m.cw);
      expect(m.bw, 'PDF tab body').toBeLessThanOrEqual(m.cw);
    });
  }
});
