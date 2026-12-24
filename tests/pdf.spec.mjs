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

    // Manual direction toggle (#rb-dir) switches to LTR while staying on same page & persists
    await page.evaluate(() => window.__folioApp.ui.pokeChrome());
    await page.locator('#rb-dir').click();
    await page.waitForTimeout(200);
    const stateLtr = await page.evaluate(() => {
      const r = window.__folioApp.reader;
      return { rtl: r.rtl, source: r.meta.rtlSource, pageHere: r.pageHere(), pages: r.spreadPages() };
    });
    expect(stateLtr.rtl).toBe(false);
    expect(stateLtr.source).toBe('manual');
    // Toggle back to RTL
    await page.evaluate(() => window.__folioApp.ui.pokeChrome());
    await page.locator('#rb-dir').click();
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.__folioApp.reader.rtl)).toBe(true);

    // Navigate back to /reader/ and verify saved PDF appears in PDF tab
    await page.evaluate(() => window.__folioApp.ui.pokeChrome());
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
  });
});
