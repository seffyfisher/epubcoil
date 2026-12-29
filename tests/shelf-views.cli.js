// Run with playwright-cli run-code --filename=tests/shelf-views.cli.js in a fresh session at /reader/pdf/.
async page => {
  page.setDefaultTimeout(60000);
  const checks = [];
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const check = (ok, name) => {
    if (!ok) throw new Error(name + ': ' + errors.join(', '));
    checks.push(name);
  };
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  const ready = () => page.waitForFunction(() => window.__folioApp?.reader && navigator.serviceWorker.controller);
  await ready();
  check(await page.evaluate(() => !window.__folioApp.metas.length), 'Fresh library');
  await page.locator('#file-input').setInputFiles(['tests/fixtures/pdf/hebrew-rtl.pdf', 'tests/fixtures/pdf/english-ltr.pdf']);
  await page.waitForFunction(() => window.__folioApp.shelf.count === 2 && !window.__folioApp.importing);
  const ids = await page.evaluate(async () => {
    const a = window.__folioApp;
    const { addBook, getFile } = await import('./js/store.js');
    const src = a.shelf.entries[0].meta;
    const file = await getFile(src.id);
    for (let i = 0; i < 12; i++) {
      const id = 'shelf-fixture-' + i;
      const look = { ...src.look, coverMode: i % 2 ? 'modern' : 'cloth' };
      await addBook({ ...src, id, look, addedAt: Date.now() + i, title: 'ספר ' + i }, file, null);
    }
    await a.loadLibrary(src.id);
    return a.shelf.entries.map(e => e.meta.id);
  });
  const settle = () => page.evaluate(async () => {
    window.__folioApp.advance(2, 1 / 30);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  // One pixel of lettering should occupy the same distance across and along
  // the spine, even when the slot makes a thin book easier to tap.
  const checkSpines = async label => check(await page.evaluate(() => {
    const books = window.__folioApp.shelf.entries.filter(e => e.model);
    return books.length > 1 && books.every(({ d, slot, mats }) => {
      const { art, artRepeat } = mats.spine.uniforms;
      const { width, height } = art.value.image;
      const across = d.arc * slot.scale.z / width;
      const along = d.Hc * slot.scale.y / height;
      return artRepeat.value.x === 1 && Math.abs(across / along - 1) < 0.01;
    });
  }), label + ' preserves spine lettering proportions');
  const choose = async view => {
    await page.locator('#sort-btn').click();
    const label = page.locator('#ap-view label').filter({ has: page.locator('[value="' + view + '"]') });
    if (touch) await label.tap();
    else await label.click();
    await page.locator('#arrange-pop').waitFor({ state: 'hidden' });
    await settle();
    await checkSpines(view);
    check(await page.evaluate(() => window.__folioApp.titles.group.visible) === (view === 'classic'), view + ' title visibility');
    check(await page.evaluate(v => window.__folioApp.shelf.view === v && localStorage.getItem('folio.shelfView') === v, view), view + ' preference');
  };
  const faces = () => page.evaluate(() => window.__folioApp.shelf.entries.filter(e => Math.abs(e.yaw) < 0.04).map(e => e.meta.id));
  const hit = async i => {
    const [x, y] = await page.evaluate(i => {
      const a = window.__folioApp;
      // Aim at the visible surface. The centre of a long, narrow book projects behind its neighbour.
      const e = a.shelf.entries[i];
      const offset = e.yaw > 1 ? (e.meta.rtl ? 1 : -1) * e.d.closedW / 2 : 0;
      const p = e.slot.localToWorld(e.d.center.clone().set(offset, 0, offset ? 0 : e.d.T / 2)).project(a.camera);
      return [(1 + p.x) * a.width / 2, (1 - p.y) * a.height / 2];
    }, i);
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await settle();
  };
  await settle();
  check((await faces()).length === 1, 'One automatic cover in classic view');
  await page.locator('#light-btn').click();
  for (const material of ['glass', 'oak', 'painted', 'none']) {
    const sample = page.locator('[data-board="' + material + '"]');
    await sample.locator('.board-sample').click();
    const matches = await page.evaluate(key => {
      const s = window.__folioApp.shelf;
      return s.plankStyle === key && localStorage.getItem('folio.plank') === key &&
        Boolean(s.row.deco.plank) === (key !== 'none');
    }, material);
    check(matches && await sample.getAttribute('aria-checked') === 'true', material + ' material');
  }
  await page.keyboard.press('Escape');
  await choose('spines');
  await page.keyboard.press('ArrowRight');
  await settle();
  check(!(await faces()).length, 'Navigation shows only spines');
  await hit(1);
  check((await faces()).join() === ids[1], 'Only the tapped spine turns');
  await page.keyboard.press('Escape');
  await settle();
  check(!(await faces()).length, 'Escape puts the book back');
  await choose('stack');
  check(await page.evaluate(() => {
    const [a,b] = window.__folioApp.shelf.entries;
    return a.flat && b.flat && a.x === b.x && a.y > b.y;
  }), 'Aligned stack in reading order');
  await hit(0);
  check((await faces()).join() === ids[0], 'First tap stands up the chosen book');
  await checkSpines('Raised book');
  check(await page.evaluate(() => !window.__folioApp.titles.group.visible), 'A raised stack book has no title above it');
  await hit(0);
  await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading');
  check(await page.evaluate(id => window.__folioApp.reader.meta.id === id, ids[0]), 'Second tap opens the same book');
  await page.evaluate(() => window.__folioApp.ui.pokeChrome(20000));
  await page.locator('#rb-close').click();
  await page.waitForFunction(() => !window.__folioApp.reader.isOpen);
  await settle();
  check(!(await faces()).length, 'Closing restores the stack');
  await checkSpines('Restored stack');
  await choose('tower');
  const shape = () => page.evaluate(() => window.__folioApp.shelf.entries.map(e => [e.x, e.shape.length, e.shape.turn]));
  const original = await shape();
  const spineIds = () => page.evaluate(() => window.__folioApp.shelf.entries.map(e => e.tex?.spine.id));
  const beforeScroll = await spineIds();
  check(new Set(original.map(x => x[0])).size > 10, 'Staggered tower');
  const { width, height } = page.viewportSize();
  if (touch) {
    const session = await page.context().newCDPSession(page);
    const swipe = (type, y) => session.send('Input.dispatchTouchEvent', {
      type, touchPoints: y ? [{ x: width / 2, y: height * y }] : [],
    });
    await swipe('touchStart', 0.72);
    await swipe('touchMove', 0.56);
    await swipe('touchMove', 0.4);
    await swipe('touchEnd');
    await session.detach();
  } else {
    await page.mouse.move(width / 2, height * 0.6);
    await page.mouse.wheel(0, 350);
  }
  await page.waitForFunction(() => window.__folioApp.shelf.pTarget > 0);
  await settle();
  check(!(await faces()).length && JSON.stringify(await shape()) === JSON.stringify(original), 'Scroll moves the tower without changing the pile');
  check(JSON.stringify(await spineIds()) === JSON.stringify(beforeScroll), 'Scrolling reuses spine textures');
  await page.context().setOffline(true);
  try {
    await page.reload();
    await ready();
    await page.waitForFunction(n => window.__folioApp.shelf.count === n, ids.length);
    check(await page.evaluate(() => window.__folioApp.shelf.tower) && JSON.stringify(await shape()) === JSON.stringify(original), 'Offline reload preserves the tower');
  } finally {
    await page.context().setOffline(false);
  }
  await choose('classic');
  await choose('covers');
  check(JSON.stringify(await faces()) === JSON.stringify(ids), 'All covers face forward, preserving order');
  await hit(1);
  await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading');
  check(await page.evaluate(id => window.__folioApp.reader.meta.id === id, ids[1]), 'Tap a neighbouring cover to read it');
  check(!errors.length, 'No browser errors');
  return checks;
}
