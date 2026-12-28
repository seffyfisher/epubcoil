// Run with playwright-cli run-code --filename=tests/reference.cli.js in a fresh touch session at /reader/pdf/.
async (page) => {
  const checks = [];
  function check(condition, name) {
    if (!condition) throw new Error(name);
    checks.push(name);
  }
  const state = () => page.evaluate(() => {
    const { reader: r, ui } = window.__folioApp;
    return {
      page: r.pageHere(), spread: r.s, zoom: r.zoomTarget, strokes: r.ink.count(),
      flags: r.meta.bookmarks, back: r.finger?.s, pin: ui.reference.page,
    };
  });
  const steady = n => page.waitForFunction(n => {
    const r = window.__folioApp?.reader;
    return r?.canTurn() && !r.flights.length && r.doc && r.pageHere() === n;
  }, n, { timeout: 60000 });
  const tap = selector => page.locator(selector).tap();
  const controls = () => page.evaluate(() => window.__folioApp.ui.pokeChrome(30000));
  const open = async n => {
    await page.waitForFunction(() => window.__folioApp?.metas.length === 1);
    await page.evaluate(() => window.__folioApp.openBookById(window.__folioApp.metas[0].id));
    await steady(n);
    await page.evaluate(() => window.__folioApp.reader.referenceReady);
  };

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => window.__folioApp?.reader && navigator.serviceWorker.controller);
  await page.locator('#file-input').setInputFiles('tests/fixtures/pdf/hebrew-rtl.pdf');
  await open(1);
  await page.keyboard.press('Shift+B');
  check((await state()).pin === 1, 'Pin by shortcut');
  await page.keyboard.press('ArrowLeft');
  await steady(2);
  await page.keyboard.press('b');
  await page.evaluate(() => {
    const { ink } = window.__folioApp.reader;
    ink.begin(3, 'yellow', 0.20, 0.31);
    ink.extend(0.8, 0.31);
    ink.end();
  });
  await controls();
  await tap('#rb-pages');
  await tap('#goto-map');
  const map = page.locator('.thumbs');
  check(await map.locator('.flagged').count() === 1 && await map.locator('.marked').count() === 1, 'Bookmark and ink badges');
  const x = await map.locator('[data-page]').evaluateAll(items => items.map(el => el.getBoundingClientRect().x));
  check(x[0] < x[1] && x[1] > x[2], 'Right-to-left physical order');
  await tap('[data-marked]');
  check(await map.locator('.map-spread:visible').count() === 1, 'Marked spread filter');
  await tap('[data-pin="3"]');
  check(await map.locator('[data-pin="3"]').getAttribute('aria-pressed') === 'true', 'Pin a remote page');
  await tap('[data-marked]');
  await tap('.thumbs [data-page="5"]');
  await steady(5);
  const before = await state();
  check(before.pin === 3 && before.back != null && before.flags.length === 1, 'Independent pin and return point');
  await controls();
  await tap('#rb-pin');
  await page.waitForSelector('#reference canvas');
  await tap('#reference-in');
  await page.waitForFunction(() => document.querySelector('#reference canvas').offsetWidth > 450);
  await tap('#reference-close');
  check(JSON.stringify(before) === JSON.stringify(await state()), 'Preview zoom leaves the book alone');
  await page.keyboard.down('q');
  await page.waitForSelector('#reference canvas');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.up('q');
  check(!await page.locator('#reference').isVisible() && JSON.stringify(before) === JSON.stringify(await state()), 'Hold and release');
  await page.evaluate(async () => {
    window.__folioApp.reader.saveSpread();
    await (await import('/reader/pdf/js/store.js')).listBooks();
  });

  await page.context().setOffline(true);
  try {
    await page.reload();
    await open(5);
    const restored = await state();
    check(restored.pin === 3 && restored.strokes === 1 && restored.back === before.back, 'Offline restore with ink');
    await controls();
    await tap('#rb-pin');
    await page.waitForSelector('#reference canvas');
    await tap('#reference-go');
    await steady(3);
    check((await state()).page === 3, 'Jump directly to reference offline');
    await controls();
    await tap('#rb-dir');
    check((await state()).pin === 3, 'Reading direction change');
    await tap('#rb-pin');
    await tap('#reference-clear');
    check((await state()).pin === null, 'Unpin');
  } finally {
    await page.context().setOffline(false);
  }
  return checks;
}
