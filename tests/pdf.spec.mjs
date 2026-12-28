import { test, expect } from '@playwright/test';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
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
  test('1) בורר הפורמט בקורא הקלאסי: אפס טעינת נכסי PDF במסלול EPUB וזיהוי magic bytes', async ({ page }) => {
    const requestedUrls = [];
    page.on('request', (req) => requestedUrls.push(req.url()));

    await page.goto('/reader/?format=epub');
    await expect(page.locator('#format-tab-epub')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#format-tab-pdf')).toHaveAttribute('aria-selected', 'false');
    await expect(page.locator('#epub-panel')).toBeVisible();
    await expect(page.locator('#pdf-panel')).toBeHidden();

    // No /reader/pdf/ requests on EPUB path, and no external requests
    expect(requestedUrls.filter((u) => u.includes('/reader/pdf/'))).toEqual([]);
    expect(requestedUrls.filter((u) => !u.startsWith('http://127.0.0.1:'))).toEqual([]);

    // A real PDF with a misleading EPUB extension offers the dedicated PDF reader.
    await page.locator('#file-input').setInputFiles({
      name: 'renamed.epub', mimeType: 'application/epub+zip', buffer: await readFile(path.join(pdfDir, 'hebrew-rtl.pdf')),
    });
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

    await page.goto('/reader', { waitUntil: 'commit' });
    await page.waitForURL(/\/reader\/pdf\/$/);
    await waitForFolioReady(page);
    await page.getByRole('link', { name: 'קורא EPUB קלאסי' }).click();
    await expect(page.locator('#epub-panel')).toBeVisible();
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
    await page.waitForURL(/\/reader\/\?format=epub$/, { timeout: 10000 });
    await expect(page.locator('#epub-panel')).toBeVisible();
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

  test('4b) חיפוש עברי: ניקוד, רווחים תועים, רווח עמום, מקף, גרש וגרשיים', async ({ page }) => {
    await page.goto('/reader/pdf/');
    await waitForFolioReady(page);
    const res = await page.evaluate(async () => {
      const T = await import('/reader/pdf/js/text.js');
      const H = await import('/reader/pdf/js/he-text.js');
      // how many times q is found in a page text, the way BookText.find does it
      const count = (text, q) => {
        const p = T.fold(text);
        const qf = T.fold(q);
        const f = qf.f.trimEnd();
        const hits = new Set();
        for (const fq of [f, ...H.hebrewVisualQueryVariants(f)]) for (const [a] of T.findFolded(p, fq, qf.opt)) hits.add(a);
        return hits.size;
      };
      return {
        // a space the PDF left right before a vowel point is no space
        strayInside: count('ב\u05BC\u05B0 רֵאשִׁית', 'בראשית'),
        // a vocalised word ending in a mark, then a real space, then a word starting with a vocalised letter: ambiguous,
        // so both the spaced query and the glued one find it
        ambigSpaced: count('לְךָ הַטּוֹב', 'לך הטוב'),
        ambigGlued: count('לְךָ הַטּוֹב', 'לךהטוב'), ambigGluedRegularKaf: count('לְךָ הַטּוֹב', 'לכהטוב'),
        ambigSpaced2: count('אֱלֹהֶיךָ הָעֶלְיוֹן', 'אלהיך העליון'),
        ambigSpaced3: count('אַתָּה בְּנִי', 'אתה בני'),
        // two plain words are not glued
        plainNotGlued: count('דָּבָר טוֹב', 'דברטוב'),
        plainSpaced: count('דָּבָר טוֹב', 'דבר טוב'),
        // maqaf is punctuation, the same as a space or a hyphen
        maqafPage: count('מילת מפתח: תל־אביב.', 'תל אביב'),
        maqafQuery: count('מילת מפתח: תל אביב.', 'תל־אביב'),
        hyphenQuery: count('מילת מפתח: תל־אביב.', 'תל-אביב'),
        enDashQuery: count('מילת מפתח: תל־אביב.', 'תל\u2013אביב'),
        hyphenPage: count('מילת מפתח: תל-אביב.', 'תל־אביב'),
        hebrewLineBreak: T.fold('מילה-\nאחרת').f,
        englishHyphen: [T.fold('well-known').f, T.fold('state-\nof').f],
        // geresh and gershayim equal ' and "
        geresh: count('ג׳אז וד״ר כהן', "ג'אז"),
        gershayim: count('ג׳אז וד״ר כהן', 'ד"ר'),
        // folded punctuation of the Hebrew block is not dropped as a mark
        paseq: T.fold('א ׀ ב').f,
        // English unchanged
        english: [T.fold('Keyword for search').f, count('Keyword for search verification', 'keyword'), count('Keyword for search', 'key word')],
        // real books
      };
    });
    expect(res.strayInside).toBe(1);
    expect(res.ambigSpaced).toBe(1);
    expect(res.ambigGlued).toBe(1);
    expect(res.ambigSpaced2).toBe(1);
    expect(res.ambigSpaced3).toBe(1);
    expect(res.plainNotGlued).toBe(0);
    expect(res.plainSpaced).toBe(1);
    expect(res.maqafPage).toBe(1);
    expect(res.maqafQuery).toBe(1);
    expect(res.hyphenQuery).toBe(1);
    expect(res.enDashQuery).toBe(1);
    expect(res.hyphenPage).toBe(1);
    expect(res.hebrewLineBreak).toBe('מילהאחרת');
    expect(res.englishHyphen).toEqual(['wellknown', 'stateof']);
    expect(res.geresh).toBe(1);
    expect(res.gershayim).toBe(1);
    expect(res.paseq).toBe('א ׀ ב');
    expect(res.english).toEqual(['keyword for search', 1, 0]);

    // the fixture book through the reader's own search: the vocalised title on page 1 and page 6, and maqaf both ways
    await page.locator('#file-input').setInputFiles(path.join(pdfDir, 'hebrew-rtl.pdf'));
    await page.waitForFunction(() => window.__folioApp.metas.length >= 1, { timeout: 60000 });
    const id = await page.evaluate(() => window.__folioApp.metas.find((m) => m.fileName.includes('hebrew-rtl')).id);
    await page.evaluate((bid) => window.__folioApp.openBookById(bid), id);
    await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading', null, { timeout: 240000 });
    const book = await page.evaluate(async () => {
      const r = window.__folioApp.reader;
      r.text.hurry();
      const deadline = Date.now() + 60000;
      while (!r.text.ready && Date.now() < deadline) await new Promise((res) => setTimeout(res, 100));
      const pages = (q) => r.text.find(q).map((h) => h.n);
      return { ivri: pages('העברי'), maqafSpace: pages('תל אביב'), maqaf: pages('תל־אביב'), hyphen: pages('תל-אביב'), geresh: pages("ג'אז"), english: pages('epub') };
    });
    expect(book.ivri).toEqual([1, 6]);
    expect(book.maqafSpace).toContain(3);
    expect(book.maqaf).toContain(3);
    expect(book.hyphen).toContain(3);
    expect(book.geresh.length).toBeGreaterThanOrEqual(1);

    // a real vocalised book: "העברי" is on page 1 with nikud and on page 6 without
    await page.evaluate(() => window.__folioApp.reader.close());
    await page.waitForFunction(() => !window.__folioApp.reader.active, null, { timeout: 240000 });
    await page.locator('#file-input').setInputFiles('/workspace/epubcoil-pdf-qa/books/sipur-pashut.pdf');
    await page.waitForFunction(() => window.__folioApp.metas.some((m) => m.fileName.includes('sipur-pashut')), { timeout: 120000 });
    const sid = await page.evaluate(() => window.__folioApp.metas.find((m) => m.fileName.includes('sipur-pashut')).id);
    await page.evaluate((bid) => window.__folioApp.openBookById(bid), sid);
    await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading', null, { timeout: 240000 });
    const sipur = await page.evaluate(async () => {
      const r = window.__folioApp.reader;
      r.text.hurry();
      const deadline = Date.now() + 120000;
      while (!r.text.ready && Date.now() < deadline) await new Promise((res) => setTimeout(res, 200));
      return r.text.find('העברי').map((h) => h.n);
    });
    expect(sipur).toEqual([1, 6]);
  });

  test('5) חלופת 2D כאשר WebGL אינו זמין (ללא מסך ריק)', async ({ page }) => {
    await page.addInitScript(() => {
      window.__FORCE_NO_WEBGL = true;
    });
    await page.goto('/reader/', { waitUntil: 'commit' });
    await page.waitForURL(/\/reader\/pdf\/$/);
    await expect(page.locator('#fallback-2d')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#fb-notice')).toContainText('WebGL');
    await page.locator('#fb-file').setInputFiles(path.join(pdfDir, 'hebrew-rtl.pdf'));
    await expect(page.locator('#fb-canvas')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#fb-counter')).toContainText('עמוד 1 מתוך 6');
    await page.locator('#fb-next').click();
    await expect(page.locator('#fb-counter')).toContainText('עמוד 2 מתוך 6');
    // The page canvas must stay LTR inside the RTL document, or pdf.js draws every Hebrew glyph shifted sideways
    expect(await page.locator('#fb-canvas').evaluate((e) => getComputedStyle(e).direction)).toBe('ltr');
    await page.getByRole('link', { name: 'קורא EPUB קלאסי' }).click();
    await expect(page.locator('#epub-panel')).toBeVisible();
  });
});

test.describe('PDF Reader: a tap that reveals the hidden bars only reveals them', () => {
  for (const vp of [
    { width: 390, height: 844 },
    { width: 360, height: 740 },
  ]) {
    test(`ghost tap on every top-bar and tray button, ${vp.width}x${vp.height}`, async ({ page, browserName }, testInfo) => {
      test.skip(!/mobile|iPhone|Pixel/.test(testInfo.project.name), 'touch behaviour: phone projects only');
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
        // The bars hide again by themselves 3.2 s after they come back. On a slow run that can happen
        // before the second tap, which then only brings the bars back (as a first tap should). Keep them
        // up here so the second tap is checked as a tap on visible bars; both checks above and below stay.
        await page.evaluate(() => window.__folioApp.ui.pokeChrome(60000));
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
      await page.goto('/reader/?format=epub');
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

// Right-to-left books are bound on the right: on the shelf the shut book is mirrored (scale.x = -1) so its spine is on the
// right of the front cover, and in the reader's hands the block hinges on the right. The direction toggle moves the spine too.
test.describe('PDF Reader: spine side follows the reading direction', () => {
  const shelfState = (page, file) =>
    page.evaluate((file) => {
      const e = window.__folioApp.shelf.entries.find((x) => x.meta.fileName && x.meta.fileName.includes(file));
      return e && e.model ? { rtl: Boolean(e.meta.rtl), sx: e.model.group.scale.x, spineFlip: Boolean(e.model.spine.heFlip) } : null;
    }, file);
  const selectBook = async (page, file) => {
    const i = await page.evaluate((file) => window.__folioApp.shelf.entries.findIndex((x) => x.meta.fileName && x.meta.fileName.includes(file)), file);
    await page.evaluate((i) => window.__folioApp.shelf.select(i), i);
  };

  test('Hebrew spine on the right, English on the left, toggle moves it and survives reload', async ({ page }) => {
    test.setTimeout(600000);
    await page.goto('/reader/pdf/');
    await page.waitForFunction(() => Boolean(window.__folioApp && window.__folioApp.metas), null, { timeout: 90000 });
    await page.locator('#file-input').setInputFiles([path.join(pdfDir, 'hebrew-rtl.pdf'), path.join(pdfDir, 'english-ltr.pdf')]);
    await page.waitForFunction(() => window.__folioApp.metas.length >= 2, null, { timeout: 120000 });
    await expect.poll(() => shelfState(page, 'hebrew-rtl'), { timeout: 180000 }).toEqual({ rtl: true, sx: -1, spineFlip: true });
    await expect.poll(() => shelfState(page, 'english-ltr'), { timeout: 180000 }).toEqual({ rtl: false, sx: 1, spineFlip: false });

    // open the Hebrew book: the block hinges on the right, page 1 on the left, the open spread centred
    await page.evaluate(() => window.__folioApp.openBookById(window.__folioApp.metas.find((m) => m.fileName.includes('hebrew-rtl')).id));
    await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading', null, { timeout: 240000 });
    const opened = await page.evaluate(() => {
      const r = window.__folioApp.reader;
      return { hinge: r.d.hingeRight, left: r.spreadPages().left };
    });
    expect(opened).toEqual({ hinge: true, left: 1 });

    // the reading-direction toggle switches the hinge while reading
    await page.evaluate(() => window.__folioApp.reader.setRtl(false));
    expect(await page.evaluate(() => window.__folioApp.reader.d.hingeRight)).toBe(false);
    await page.evaluate(() => window.__folioApp.reader.close());
    await page.waitForFunction(() => !window.__folioApp.reader.active, null, { timeout: 240000 });
    await expect.poll(() => shelfState(page, 'hebrew-rtl'), { timeout: 180000 }).toEqual({ rtl: false, sx: 1, spineFlip: false });

    // the details panel toggle on the shelf moves the English book's spine to the right
    await selectBook(page, 'english-ltr');
    await expect
      .poll(() => page.evaluate(() => (window.__folioApp.currentMeta() || {}).fileName || ''), { timeout: 60000 })
      .toContain('english-ltr');
    await page.locator('#details-btn').click();
    await page.locator('#d-rtl-toggle').evaluate((b) => b.click());
    await expect.poll(() => shelfState(page, 'english-ltr'), { timeout: 180000 }).toEqual({ rtl: true, sx: -1, spineFlip: true });

    // both choices survive a reload
    await page.reload();
    await page.waitForFunction(() => Boolean(window.__folioApp && window.__folioApp.metas.length >= 2), null, { timeout: 120000 });
    await expect.poll(() => shelfState(page, 'hebrew-rtl'), { timeout: 180000 }).toEqual({ rtl: false, sx: 1, spineFlip: false });
    await expect.poll(() => shelfState(page, 'english-ltr'), { timeout: 180000 }).toEqual({ rtl: true, sx: -1, spineFlip: true });
  });
});

test.describe('PDF Reader: search results in reading order', () => {
  test.use({ reducedMotion: 'reduce' });
  test('result snippets read in logical order, with and without nikud, English, numbers, ₪ and a URL', async ({ page }) => {
    test.setTimeout(900000);
    await page.goto('/reader/pdf/');
    await waitForFolioReady(page);
    const openBook = async (file, key) => {
      const before = await page.evaluate(() => window.__folioApp.metas.length);
      await page.locator('#file-input').setInputFiles(file);
      await page.waitForFunction((n) => window.__folioApp.metas.length > n, before, { timeout: 120000 });
      if (await page.evaluate(() => window.__folioApp.reader.active)) {
        await page.evaluate(() => window.__folioApp.reader.close());
        await page.waitForFunction(() => !window.__folioApp.reader.active, null, { timeout: 240000 });
      }
      await page.evaluate((k) => window.__folioApp.openBookById(window.__folioApp.metas.find((m) => m.fileName.includes(k)).id), key);
      await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading', null, { timeout: 300000 });
      await page.evaluate(async () => {
        const r = window.__folioApp.reader;
        r.text.hurry();
        const deadline = Date.now() + 120000;
        while (!r.text.ready && Date.now() < deadline) await new Promise((res) => setTimeout(res, 200));
      });
    };
    // the rows of the results list as the panel shows them: [before, marked, after, page]
    const rowsFor = async (q) => {
      await page.evaluate(() => window.__folioApp.ui.openSearch());
      await page.locator('#f-q').fill(q);
      await expect
        .poll(
          () =>
            page.evaluate((query) => {
              const s = window.__folioApp.reader.search;
              return s && s.q === query ? document.querySelectorAll('#f-finds li button').length : -1;
            }, q),
          { timeout: 60000 },
        )
        .toBeGreaterThan(0);
      // the lines in reading order arrive a moment after the finds; the list is drawn again then
      await page.waitForTimeout(2500);
      return page.evaluate(() =>
        [...document.querySelectorAll('#f-finds li button')].map((b) => {
          const w = b.querySelector('.w');
          const before = w.childNodes[0]?.nodeName === 'B' ? '' : w.childNodes[0]?.textContent || '';
          const marked = w.querySelector('b')?.textContent || '';
          const after = [...w.childNodes].slice([...w.childNodes].findIndex((n) => n.nodeName === 'B') + 1).map((n) => n.textContent).join('');
          return [before.replace(/^… /, ''), marked, after, b.querySelector('.n').textContent || ''];
        }),
      );
    };
    const books = '/workspace/epubcoil-pdf-qa/books/';
    // hatzlacha, masa and shir carry the same text as sipur-pashut
    for (const name of ['sipur-pashut', 'hatzlacha', 'masa', 'shir']) {
      await openBook(books + name + '.pdf', name);
      const cases = [
        // query, before, marked, after (the start of it)
        ['הדגשה', 'עמוד 4 פֶּרֶק רְבִיעִי — ', 'הַדְגָּשָׁה', ' עמוד 4 מציג פסקה נוספת לבדיקת מרקר והעתקת'],
        ['רביעי', 'עמוד 4 פֶּרֶק ', 'רְבִיעִי', ' — הַדְגָּשָׁה עמוד 4 מציג פסקה נוספת לבדיקת'],
        ['דפדוף', 'עמוד 2 פֶּרֶק שֵׁנִי — ', 'דִּפְדּוּף', ' בעמוד 2 רואים את'],
        ['1,234', 'טקסט בסדר לוגי. המחיר הוא ₪', '1,234', ' והאתר הוא https://epub.co.il/reader.'],
        ['https', 'המחיר הוא ₪1,234 והאתר הוא ', 'https', '://epub.co.il/reader. בדיקת כיווניות: שלום'],
        ['ISBN', 'הַשָּׁמַיִם וְאֵת הָאָרֶץ. ', 'ISBN', ' 978-965-000. בדיקת כיווניות: שלום epub.co.il'],
        ['2026', 'כמו epub.co.il ומספרים ', '2026', '. קראו מימין לשמאל: ג׳אז, ד״ר כהן, תנ״ך'],
        ['epub', 'מלא, מילים באנגלית כמו ', 'epub', '.co.il ומספרים 2026. קראו מימין לשמאל: ג׳אז,'],
        ['ג׳אז', '2026. קראו מימין לשמאל: ', 'ג׳אז', ', ד״ר כהן, תנ״ך ובית־ספר. בדיקת כיווניות: שלום'],
        ['תל-אביב', 'וגם בגב העמוד. מילת מפתח: ', 'תל־אביב', '. בדיקת כיווניות: שלום epub.co.il 2026 · ד״ר'],
        ['בראשית', 'הראשונה בספר עברי. המילה ', 'בראשית', ' מופיעה כאן לחיפוש: בְּרֵאשִׁית בָּרָא'],
      ];
      for (const [q, before, marked, after] of cases) {
        const rows = await rowsFor(q);
        const row = rows.find((r) => r[1].normalize('NFC') === marked.normalize('NFC')) || rows[0];
        expect(row[1].normalize('NFC'), `${name}: ${q}: marked word`).toBe(marked.normalize('NFC'));
        expect(row[0].normalize('NFC'), `${name}: ${q}: text before the match`).toBe(before.normalize('NFC'));
        expect(row[2].normalize('NFC').startsWith(after.normalize('NFC')), `${name}: ${q}: text after the match: ${JSON.stringify(row[2])}`).toBe(true);
      }
      // copying a line gives it in reading order, as pickedText() makes it
      const copied = await page.evaluate(async () => {
        const r = window.__folioApp.reader;
        const T = await import('/reader/pdf/js/text.js');
        const out = [];
        for (let n = 1; n <= r.meta.pages; n++) {
          const t = await T.readPage(r.doc, n, 1);
          r.text.words(n);
          const deadline = Date.now() + 10000;
          while (!r.text.snippetLines(n) && Date.now() < deadline) await new Promise((res) => setTimeout(res, 100));
          for (const l of t.lines) {
            r.pick(n, t, l.a, l.b);
            out.push(r.pickedText());
            r.dropPicked();
          }
        }
        return out;
      });
      // (these two expectations used to pin the reversed text, which was the bug)
      expect(copied[19].normalize('NFC'), `${name}: copy of the page 4 heading line`).toBe('פֶּרֶק רְבִיעִי — הַדְגָּשָׁה'.normalize('NFC'));
      expect(copied[0], `${name}: copy of the page 1 header`).toBe('עמוד 1');
    }

    await openBook(path.join(pdfDir, 'english-ltr.pdf'), 'english-ltr');
    const rows = await rowsFor('Keyword');
    expect(rows[0][1]).toBe('Keyword');
    expect(rows[0][0]).toBe('on the left when closed. ');
    expect(rows[0][2].startsWith(' for search verification: folio-ltr-page-1.')).toBe(true);
    const rows2 = await rowsFor('Chapter');
    expect(rows2[0][1]).toBe('Chapter');
    expect(rows2[0][0]).toBe('Page 1 of 6 ');
    expect(rows2[0][2].startsWith(' 1: Left-to-Right Reading This is page 1 of')).toBe(true);
  });
});
test.describe('PDF Reader: search in vocalised text finds the word, and marks just that word', () => {
  test.use({ reducedMotion: 'reduce' });
  test('עולם and the vocalised שלום are found once, marked and highlighted on the word alone', async ({ page }) => {
    test.setTimeout(600000);
    await page.goto('/reader/pdf/');
    await waitForFolioReady(page);
    const openBook = async (file, key) => {
      const before = await page.evaluate(() => window.__folioApp.metas.length);
      await page.locator('#file-input').setInputFiles(file);
      await page.waitForFunction((n) => window.__folioApp.metas.length > n, before, { timeout: 120000 });
      if (await page.evaluate(() => window.__folioApp.reader.active)) {
        await page.evaluate(() => window.__folioApp.reader.close());
        await page.waitForFunction(() => !window.__folioApp.reader.active, null, { timeout: 240000 });
      }
      await page.evaluate((k) => window.__folioApp.openBookById(window.__folioApp.metas.find((m) => m.fileName.includes(k)).id), key);
      await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading', null, { timeout: 300000 });
      await page.evaluate(async () => {
        const r = window.__folioApp.reader;
        r.text.hurry();
        const deadline = Date.now() + 120000;
        while (!r.text.ready && Date.now() < deadline) await new Promise((res) => setTimeout(res, 200));
      });
    };
    // every find of q, as the reader shows it: page, the marked words of its snippet, and the highlight boxes on its page
    const findsOf = async (q) => {
      await page.evaluate((query) => {
        const r = window.__folioApp.reader;
        r.lookFor(query);
      }, q);
      await page.waitForTimeout(3000);
      const count = await page.evaluate(() => window.__folioApp.reader.search.hits.length);
      const out = [];
      for (let i = 0; i < count; i++) {
        await page.evaluate((k) => window.__folioApp.reader.goToFind(k), i);
        await page.waitForTimeout(1500);
        out.push(
          await page.evaluate((k) => {
            const r = window.__folioApp.reader;
            const h = r.search.hits[k];
            const [before, marked, after] = r.text.around(h);
            const boxes = ((r.ink && r.ink.finds.get(h.n)) || []).filter((b) => b.on).map((b) => [b.x0, b.x1, b.y0, b.y1]);
            return { n: h.n, a: h.a, b: h.b, marked, snippet: before + '[' + marked + ']' + after, boxes };
          }, i),
        );
      }
      return out;
    };
    // where the letters of page 1 stand, read from the PDF's own items (pdf units from the left edge)
    const lettersOf = (n) =>
      page.evaluate(async (pn) => {
        const r = window.__folioApp.reader;
        const pg = await r.doc.getPage(pn);
        const { items } = await pg.getTextContent();
        return items.filter((it) => it.str !== undefined).map((it) => ({ s: it.str, x: it.transform[4], w: it.width, y: it.transform[5] }));
      }, n);

    await openBook('/workspace/epubcoil-pdf-qa/books/sipur-pashut.pdf', 'sipur-pashut');
    const L = await lettersOf(1);
    const line = L.filter((it) => Math.abs(it.y - 418.17) < 1);
    const cross = line.find((it) => it.s === 'ם ע');
    const shin = line.find((it) => it.s === 'ׁש');
    const memEnd = line.find((it) => it.s === 'ם');
    expect(cross && shin && memEnd, 'page 1 items of the vocalised line').toBeTruthy();
    const mid = cross.x + cross.w / 2; // "ם ע": ע on its left, ם on its right
    const olam = [memEnd.x, mid]; // עוֹלָם: from the left mem to the middle of "ם ע"
    const shalom = [mid, shin.x + shin.w]; // שָׁלוֹם: from the middle of "ם ע" to the right edge of ש
    const W = 420;
    const near = (v, e, tol) => Math.abs(v - e) <= tol;

    // עולם: the vocalised עוֹלָם on page 1, once
    const olamFinds = await findsOf('עולם');
    expect(olamFinds.map((f) => f.n), 'עולם: pages').toEqual([1]);
    expect(olamFinds[0].marked.normalize('NFC'), 'עולם: marked in the snippet: ' + olamFinds[0].snippet).toBe('עוֹלָם'.normalize('NFC'));
    expect(olamFinds[0].boxes.length, 'עולם: highlight boxes on page 1').toBeGreaterThan(0);
    {
      const x0 = Math.min(...olamFinds[0].boxes.map((b) => b[0])) * W;
      const x1 = Math.max(...olamFinds[0].boxes.map((b) => b[1])) * W;
      expect(near(x0, olam[0], 3) && near(x1, olam[1], 3), 'עולם: highlight covers the word only: ' + JSON.stringify([x0, x1]) + ' expected ' + JSON.stringify(olam)).toBe(true);
    }

    // שלום: the vocalised שָׁלוֹם on page 1, and the plain שלום in the footer of every page
    const shalomFinds = await findsOf('שלום');
    expect(shalomFinds.map((f) => f.n).sort(), 'שלום: pages').toEqual([1, 1, 2, 3, 4, 5, 6]);
    const voc = shalomFinds.filter((f) => f.n === 1 && f.marked.normalize('NFC') !== 'שלום');
    expect(voc.length, 'שלום: the vocalised occurrence on page 1: ' + JSON.stringify(shalomFinds.map((f) => f.n + ' ' + f.snippet))).toBe(1);
    expect(voc[0].marked.normalize('NFC'), 'שלום: marked in the snippet: ' + voc[0].snippet).toBe('שָׁלוֹם'.normalize('NFC'));
    {
      const x0 = Math.min(...voc[0].boxes.map((b) => b[0])) * W;
      const x1 = Math.max(...voc[0].boxes.map((b) => b[1])) * W;
      expect(near(x0, shalom[0], 3) && near(x1, shalom[1], 3), 'שלום: highlight covers the word only: ' + JSON.stringify([x0, x1]) + ' expected ' + JSON.stringify(shalom)).toBe(true);
    }
    for (const f of shalomFinds.filter((f) => f.marked.normalize('NFC') === 'שלום')) expect(f.marked, 'שלום: plain footer marked').toBe('שלום');

    // existing finds keep their marks
    for (const [q, marked, n] of [
      ['הדגשה', 'הַדְגָּשָׁה', 4],
      ['רביעי', 'רְבִיעִי', 4],
      ['ניקוד', 'ניקוד', 1],
      ['דפדוף', 'דִּפְדּוּף', 2],
      ['1,234', '1,234', 4],
      ['ISBN', 'ISBN', 2],
    ]) {
      const fs = await findsOf(q);
      const f = fs.find((x) => x.n === n);
      expect(f && f.marked.normalize('NFC'), q + ': marked').toBe(marked.normalize('NFC'));
      expect(f.boxes.length, q + ': highlighted').toBeGreaterThan(0);
    }
    const dup = (fs) => new Set(fs.map((f) => f.n + ':' + f.a + ':' + f.b)).size === fs.length;
    expect(dup(await findsOf('הדגשה')), 'הדגשה: no duplicate finds').toBe(true);
    expect((await findsOf('הדגשה')).length).toBe(1);
    expect((await findsOf('פרק')).length).toBe(4);
    expect((await findsOf('epub')).length).toBe(8);

    await openBook(path.join(pdfDir, 'english-ltr.pdf'), 'english-ltr');
    const kw = await findsOf('Keyword');
    expect(kw.length).toBe(6);
    expect(kw[0].marked).toBe('Keyword');
  });
});
test.describe('PDF Reader: copied text in reading order', () => {
  test.use({ reducedMotion: 'reduce' });
  test('a picked line, part of a line, and several lines are copied in logical order', async ({ page }) => {
    test.setTimeout(600000);
    await page.goto('/reader/pdf/');
    await waitForFolioReady(page);
    const openBook = async (file, key) => {
      const before = await page.evaluate(() => window.__folioApp.metas.length);
      await page.locator('#file-input').setInputFiles(file);
      await page.waitForFunction((n) => window.__folioApp.metas.length > n, before, { timeout: 120000 });
      if (await page.evaluate(() => window.__folioApp.reader.active)) {
        await page.evaluate(() => window.__folioApp.reader.close());
        await page.waitForFunction(() => !window.__folioApp.reader.active, null, { timeout: 240000 });
      }
      await page.evaluate((k) => window.__folioApp.openBookById(window.__folioApp.metas.find((m) => m.fileName.includes(k)).id), key);
      await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading', null, { timeout: 300000 });
    };
    // the lines of a page as the reader keeps them, and what copying a stored range [a, b) gives, the way pickedText() does
    const linesOf = (n) =>
      page.evaluate(async (pn) => {
        const r = window.__folioApp.reader;
        const T = await import('/reader/pdf/js/text.js');
        const t = await T.readPage(r.doc, pn, 1);
        r.text.words(pn);
        await new Promise((res) => setTimeout(res, 1500));
        return t.lines.map((l) => ({ a: l.a, b: l.b, s: t.str.slice(l.a, l.b) }));
      }, n);
    const copy = (n, a, b) =>
      page.evaluate(
        async ([pn, from, to]) => {
          const r = window.__folioApp.reader;
          const T = await import('/reader/pdf/js/text.js');
          const t = r.text.words(pn) || (await T.readPage(r.doc, pn, 1));
          r.pick(pn, t, from, to);
          // what the copy button and the c key put on the clipboard: they wait for the page's lines in reading order
          // (pickedText() alone answers at once, in the stored order while those lines are still being read)
          const text = await r.pickedTextReady();
          r.dropPicked();
          return text;
        },
        [n, a, b],
      );
    const nfc = (s) => s.normalize('NFC');

    await openBook('/workspace/epubcoil-pdf-qa/books/sipur-pashut.pdf', 'sipur-pashut');
    const p1 = await linesOf(1);
    const p4 = await linesOf(4);
    // whole lines
    expect(nfc(await copy(1, p1[1].a, p1[1].b)), 'page 1 title').toBe(nfc('הַסֵּפֶר הָעִבְרִי'));
    expect(nfc(await copy(1, p1[2].a, p1[2].b)), 'page 1 vocalised line').toBe(nfc('שָׁלוֹם עוֹלָם! זהו עמוד ראשון בספר בדיקה בעברית עם ניקוד'));
    expect(nfc(await copy(4, p4[1].a, p4[1].b)), 'page 4 heading').toBe(nfc('פֶּרֶק רְבִיעִי — הַדְגָּשָׁה'));
    expect(nfc(await copy(4, p4[3].a, p4[3].b)), 'page 4 line with ₪ and a number').toBe(nfc('בסדר לוגי. המחיר הוא ₪1,234 והאתר הוא'));
    expect(nfc(await copy(4, p4[4].a, p4[4].b)), 'page 4 URL line').toBe(nfc('https://epub.co.il/reader.'));
    expect(nfc(await copy(1, p1[5].a, p1[5].b)), 'page 1 footer').toBe(nfc('בדיקת כיווניות: שלום epub.co.il 2026 · ד״ר ג׳ונס · עמוד 1 מתוך 6'));
    expect(await copy(1, p1[0].a, p1[0].b), 'page 1 header').toBe('עמוד 1');
    // part of a line: the stored range of the vocalised הדגשה (stored "הָׁשָּג ְדַה")
    const s4 = p4[1].s;
    const at = s4.indexOf('הָׁשָּג');
    expect(at, 'stored הדגשה').toBeGreaterThanOrEqual(0);
    expect(nfc(await copy(4, p4[1].a + at, p4[1].a + at + 'הָׁשָּג ְדַה'.length)), 'part of the page 4 heading').toBe(nfc('הַדְגָּשָׁה'));
    // part of a plain line: "ניקוד" at the left end of the stored page 1 line is the end of the line in reading order
    const s1 = p1[2].s;
    expect(s1.startsWith('זהו'), 'stored page 1 line starts at its left').toBe(true);
    const k = s1.indexOf('ניקוד');
    expect(nfc(await copy(1, p1[2].a + k, p1[2].a + k + 'ניקוד'.length)), 'part of the page 1 line').toBe('ניקוד');
    // several lines, in line order
    expect(nfc(await copy(4, p4[1].a, p4[2].b)), 'page 4 heading and the line under it').toBe(nfc('פֶּרֶק רְבִיעִי — הַדְגָּשָׁה עמוד 4 מציג פסקה נוספת לבדיקת מרקר והעתקת טקסט'));
    expect(nfc(await copy(1, p1[2].a, p1[4].b)), 'three lines of page 1').toBe(
      nfc('שָׁלוֹם עוֹלָם! זהו עמוד ראשון בספר בדיקה בעברית עם ניקוד מלא, מילים באנגלית כמו epub.co.il ומספרים 2026. קראו מימין לשמאל: ג׳אז, ד״ר כהן, תנ״ך ובית־ספר.'),
    );

    // a Hebrew PDF stored in visual order, with brackets round a Latin word
    await openBook(path.join(pdfDir, 'landscape.pdf'), 'landscape');
    const l1 = await linesOf(1);
    expect(await copy(1, l1[0].a, l1[0].b), 'landscape title').toBe('מצגת רחבה בעברית — שקף 1');
    expect(await copy(1, l1[1].a, l1[1].b), 'landscape line with brackets').toBe('עמוד לרוחב (Landscape) לבדיקת תצוגה ודפדוף מימין לשמאל.');

    // an English PDF stays as it is
    await openBook(path.join(pdfDir, 'english-ltr.pdf'), 'english-ltr');
    const e1 = await linesOf(1);
    expect(await copy(1, e1[1].a, e1[1].b), 'english chapter').toBe('Chapter 1: Left-to-Right Reading');
    expect(await copy(1, e1[2].a, e1[3].b), 'two english lines').toBe('This is page 1 of the English LTR test book. Pages turn from right to left, with page 1 on the right side and the');
  });
});
test.describe('PDF Reader: copying before the lines in reading order are read', () => {
  test.use({ reducedMotion: 'reduce' });
  test('a quick copy right after opening, with the lines not read yet, still gives logical order', async ({ page, context, browserName }) => {
    test.setTimeout(300000);
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/reader/pdf/');
    await waitForFolioReady(page);
    await page.locator('#file-input').setInputFiles('/workspace/epubcoil-pdf-qa/books/sipur-pashut.pdf');
    await page.waitForFunction(() => window.__folioApp.metas.some((m) => m.fileName.includes('sipur-pashut')), { timeout: 120000 });
    await page.evaluate(() => window.__folioApp.openBookById(window.__folioApp.metas.find((m) => m.fileName.includes('sipur-pashut')).id));
    await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading', null, { timeout: 300000 });
    // the lines in reading order of the page are thrown away and kept from being read ahead, as right after opening
    const picked = await page.evaluate(async () => {
      const r = window.__folioApp.reader;
      const T = await import('/reader/pdf/js/text.js');
      const t = await T.readPage(r.doc, 1, 1);
      r.text.snippets.clear();
      // the lines in reading order take a while to be read, longer than the click
      const doc = r.doc;
      const getPage = doc.getPage.bind(doc);
      doc.getPage = async (n) => {
        await new Promise((res) => setTimeout(res, 1500));
        return getPage(n);
      };
      r.text.restoreGetPage = () => delete doc.getPage;
      const l = t.lines[1];
      r.pick(1, t, l.a, l.b);
      r.app.ui.showPicked();
      return { sync: r.pickedText(), button: !document.querySelector('#picked').hidden };
    });
    await page.locator('#picked [data-act="copy"]').click();
    await page.waitForTimeout(3000);
    const clip = browserName === 'chromium' ? await page.evaluate(() => navigator.clipboard.readText()) : null;
    const ready = await page.evaluate(async () => {
      const r = window.__folioApp.reader;
      r.text.restoreGetPage();
      const T = await import('/reader/pdf/js/text.js');
      const t = await T.readPage(r.doc, 1, 1);
      const l = t.lines[1];
      return r.text.copiedReady(1, t.str, l.a, l.b);
    });
    expect(ready.normalize('NFC'), 'copiedReady gives the logical line').toBe('הַסֵּפֶר הָעִבְרִי'.normalize('NFC'));
    if (clip != null) expect(clip.normalize('NFC'), 'clipboard after the copy button (pickedText meanwhile: ' + picked.sync + ')').toBe('הַסֵּפֶר הָעִבְרִי'.normalize('NFC'));
  });
});
test.describe('PDF Reader: a page store that never answers', () => {
  test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });
  test('a second book opens, its pages and its text, even when the kept page pictures never answer', async ({ page, context }) => {
    test.setTimeout(300000);
    // the store of kept page pictures never opens, so nothing asked of it is ever answered
    // (on the prototype: WebKit puts the native indexedDB.open back on the object itself)
    await context.addInitScript(() => {
      const open = IDBFactory.prototype.open;
      IDBFactory.prototype.open = function (name, ...rest) {
        return name === 'folio-pages' ? Object.assign(new EventTarget(), { result: null }) : open.call(this, name, ...rest);
      };
    });
    await page.goto('/reader/pdf/?dev');
    await waitForFolioReady(page);
    const books = '/workspace/epubcoil-pdf-qa/books/';
    const results = [];
    for (const name of ['sipur-pashut', 'hatzlacha', 'masa']) {
      const before = await page.evaluate(() => window.__folioApp.metas.length);
      await page.locator('#file-input').setInputFiles(books + name + '.pdf');
      await page.waitForFunction((n) => window.__folioApp.metas.length > n, before, { timeout: 120000 });
      if (await page.evaluate(() => window.__folioApp.reader.active)) {
        await page.evaluate(() => window.__folioApp.reader.close());
        await page.waitForFunction(() => !window.__folioApp.reader.active, null, { timeout: 60000 });
      }
      await page.evaluate((k) => window.__folioApp.openBookById(window.__folioApp.metas.find((m) => m.fileName.includes(k)).id), name);
      const opened = await page
        .waitForFunction(() => window.__folioApp.reader.phase === 'reading' && window.__folioApp.reader.doc, null, { timeout: 25000 })
        .then(() => true, () => false);
      const st = await page.evaluate(async () => {
        const r = window.__folioApp.reader;
        if (!r.doc) return { doc: false, ready: false, hits: -1, shown: 0 };
        r.text && r.text.hurry();
        const deadline = Date.now() + 20000;
        while (!(r.text && r.text.ready) && Date.now() < deadline) await new Promise((res) => setTimeout(res, 200));
        const d2 = Date.now() + 15000;
        while (![...r.pages.values()].some((rec) => rec.tex) && Date.now() < d2) await new Promise((res) => setTimeout(res, 200));
        const shown = [...r.pages.values()].filter((rec) => rec.tex).length;
        return { doc: true, ready: !!(r.text && r.text.ready), hits: r.text ? r.text.find('שלום').length : -1, shown };
      });
      results.push([name, { opened, ...st }]);
      if (await page.evaluate(() => window.__folioApp.reader.active)) {
        await page.evaluate(() => window.__folioApp.reader.close());
        await page.waitForFunction(() => !window.__folioApp.reader.active, null, { timeout: 60000 }).catch(() => {});
      }
    }
    console.log(JSON.stringify(results));
    for (const [name, st] of results) {
      expect(st.opened && st.doc, name + ': the PDF is open').toBe(true);
      expect(st.ready, name + ': the text is read').toBe(true);
      expect(st.hits, name + ': search finds שלום').toBeGreaterThan(0);
      expect(st.shown, name + ': pages are drawn').toBeGreaterThan(0);
    }
  });
});

test.describe('PDF Reader: a scan whose pages were kept', () => {
  test.use({ serviceWorkers: 'block' });
  test('opens again from its kept pictures, without rendering those pages from the file', async ({ page, context, browserName }) => {
    test.setTimeout(240000);
    await context.route('**/reader/pdf/js/pages.js*', async (route) => {
      const res = await route.fetch();
      const body = (await res.text())
        .replace('const HEAVY = 330;', 'const HEAVY = 0;')
        .replace('await renderPageToCanvas(this.docs[lane] || this.doc, n, Math.round(height * aspect), height);', '(window.__renders = (window.__renders || 0) + 1, await renderPageToCanvas(this.docs[lane] || this.doc, n, Math.round(height * aspect), height));');
      await route.fulfill({ response: res, body });
    });
    await page.goto('/reader/pdf/?dev');
    await waitForFolioReady(page);
    await page.locator('#file-input').setInputFiles(path.join(pdfDir, 'scanned-no-text.pdf'));
    await page.waitForFunction(() => window.__folioApp.metas.some((m) => m.fileName.includes('scanned-no-text')), { timeout: 30000 });
    const openIt = async () => {
      if (await page.evaluate(() => window.__folioApp.reader.active)) {
        await page.evaluate(() => window.__folioApp.reader.close());
        await page.waitForFunction(() => !window.__folioApp.reader.active, null, { timeout: 60000 });
      }
      await page.evaluate(() => {
        window.__renders = 0;
      });
      await page.evaluate(() => window.__folioApp.openBookById(window.__folioApp.metas.find((m) => m.fileName.includes('scanned-no-text')).id));
      await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading', null, { timeout: 120000 });
    };
    await openIt();
    await expect
      .poll(() => page.evaluate(() => (window.__folioApp.reader.kept ? window.__folioApp.reader.kept.size : 0)), { timeout: 60000 })
      .toBeGreaterThan(0);
    await page.waitForTimeout(1500);
    const first = await page.evaluate(() => window.__renders || 0);
    await openIt();
    await page.waitForFunction(() => [...window.__folioApp.reader.pages.values()].some((rec) => rec.tex), null, { timeout: 60000 });
    await page.waitForTimeout(4000);
    const st = await page.evaluate(() => {
      const r = window.__folioApp.reader;
      return {
        renders: window.__renders || 0,
        keptMap: r.kept ? r.kept.size : null,
        fetched: [...r.pages.values()].filter((rec) => rec.fetched).length,
        late: [...r.pages.values()].filter((rec) => rec.keptLate).length,
        shown: [...r.pages.values()].filter((rec) => rec.tex).length,
      };
    });
    console.log(JSON.stringify({ browserName, first, ...st }));
    expect(st.keptMap).toBeGreaterThan(0);
    expect(st.fetched, 'pages taken from the kept pictures').toBeGreaterThan(0);
    expect(st.late, 'no kept picture had to fall back to rendering').toBe(0);
    expect(st.shown).toBeGreaterThan(0);
    expect(st.renders, 'pages rendered from the file on the second opening').toBeLessThan(first);
  });
});

test.describe('PDF Reader: highlights made before the lines in reading order are read', () => {
  test.use({ reducedMotion: 'reduce' });
  test('keep their text in reading order once the lines are read, and copy-notes copies it so', async ({ page, context, browserName }) => {
    test.setTimeout(300000);
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await context.addInitScript(() => {
      window.__clip = [];
      const cb = navigator.clipboard;
      if (!cb) return;
      const wt = cb.writeText && cb.writeText.bind(cb);
      const wr = cb.write && cb.write.bind(cb);
      if (wt) cb.writeText = (t) => {
        window.__clip.push(Promise.resolve(t));
        return wt(t).catch(() => {});
      };
      if (wr)
        cb.write = (items) => {
          for (const it of items) window.__clip.push(it.getType('text/plain').then((bl) => bl.text()));
          return wr(items).catch(() => {});
        };
    });
    await page.goto('/reader/pdf/?dev');
    await waitForFolioReady(page);
    await page.locator('#file-input').setInputFiles('/workspace/epubcoil-pdf-qa/books/sipur-pashut.pdf');
    await page.waitForFunction(() => window.__folioApp.metas.some((m) => m.fileName.includes('sipur-pashut')), { timeout: 120000 });
    const openIt = async () => {
      if (!(await page.evaluate(() => window.__folioApp.reader.active)))
        await page.evaluate(() => window.__folioApp.openBookById(window.__folioApp.metas.find((m) => m.fileName.includes('sipur-pashut')).id));
      await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading', null, { timeout: 300000 });
      await page.waitForTimeout(2500);
    };
    await openIt();
    const made = await page.evaluate(async () => {
      const r = window.__folioApp.reader;
      // the words of both pages, read before the lines in reading order are held back
      r.text.words(4, () => {});
      r.text.words(1, () => {});
      const dl = Date.now() + 60000;
      while (!(r.text.words(4) && r.text.words(1)) && Date.now() < dl) await new Promise((res) => setTimeout(res, 100));
      const doc = r.doc;
      const gp = doc.getPage.bind(doc);
      doc.__gp = gp;
      doc.getPage = async (n) => {
        await new Promise((res) => setTimeout(res, 2500));
        return gp(n);
      };
      // the picked-text bar, page 4 heading
      const t = r.text.words(4);
      r.text.snippets.delete(4);
      const l = t.lines[1];
      r.pick(4, t, l.a, l.b);
      const barBefore = !r.text.snippets.has(4);
      r.markPicked('yellow');
      // the highlighter along page 1's vocalised line
      const t1 = r.text.words(1);
      r.text.snippets.delete(1);
      const l1 = t1.lines[2];
      const v = (l1.y0 + l1.y1) / 2;
      r.tool = 'yellow';
      r.followFrom({ page: 1, u: l1.x1 - 0.005, v });
      r.followTo(l1.x0 + 0.005, v);
      r.followEnd(true);
      r.tool = null;
      const stored = () => [...r.ink.marks.entries()].sort((a, b) => a[0] - b[0]).map(([pg, list]) => [pg, list.map((s) => s.t)]);
      return { barBefore, undo: r.ink.undoStack.length, rightAfter: stored() };
    });
    const stored = () =>
      page.evaluate(() => [...window.__folioApp.reader.ink.marks.entries()].sort((a, b) => a[0] - b[0]).map(([pg, list]) => [pg, list.map((s) => s.t)]));
    await page.waitForTimeout(7000);
    const later = await stored();
    const undoLater = await page.evaluate(() => window.__folioApp.reader.ink.undoStack.length);
    await page.evaluate(() => {
      const doc = window.__folioApp.reader.doc;
      if (doc.__gp) delete doc.getPage;
    });
    // the notes list and copy-notes
    await page.locator('#now-btn').click({ force: true });
    await page.waitForTimeout(500);
    await page.locator('[data-tab="notes"]').click({ force: true });
    await page.waitForTimeout(3000);
    const list = await page.evaluate(() => [...document.querySelectorAll('[data-pane="notes"] mark')].map((m) => m.textContent));
    await page.evaluate(() => {
      window.__clip = [];
    });
    await page.locator('[data-act="copy-notes"]').click({ force: true });
    await page.waitForTimeout(2000);
    const copied = await page.evaluate(async () => Promise.all(window.__clip));
    // reopened: what was saved
    await page.evaluate(() => window.__folioApp.reader.close());
    await page.waitForFunction(() => !window.__folioApp.reader.active, null, { timeout: 120000 });
    await page.waitForTimeout(800);
    await openIt();
    const reopened = await stored();
    const nfc = (x) => JSON.stringify(x).normalize('NFC');
    console.log(JSON.stringify({ made, later, undoLater, list, copied, reopened }));
    const heading = 'פֶּרֶק רְבִיעִי — הַדְגָּשָׁה'.normalize('NFC');
    const line1 = 'שָׁלוֹם עוֹלָם! זהו עמוד ראשון בספר בדיקה בעברית עם ניקוד'.normalize('NFC');
    expect(made.barBefore, 'the lines of page 4 were not read when it was highlighted').toBe(true);
    expect(later.map(([pg, ts]) => [pg, ts.map((s) => (s || '').normalize('NFC'))]), 'stored text of the highlights once the lines are read').toEqual([
      [1, [line1]],
      [4, [heading]],
    ]);
    expect(undoLater, 'no extra undo step').toBe(made.undo);
    expect(list.map((s) => s.normalize('NFC')), 'the notes list').toEqual([line1, heading]);
    expect(copied.length, 'copy-notes wrote to the clipboard').toBeGreaterThan(0);
    expect(nfc(copied[0]), 'copy-notes').toBe(nfc(`ש"י עגנון, סיפור פשוט\n\n${line1} (1)\n\n${heading} (4)`));
    expect(reopened.map(([pg, ts]) => [pg, ts.map((s) => (s || '').normalize('NFC'))]), 'stored text after reopening the book').toEqual([
      [1, [line1]],
      [4, [heading]],
    ]);
  });
});
