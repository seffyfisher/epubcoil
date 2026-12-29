// playwright-cli run-code --filename=tests/studio-3d.cli.js on /cover-studio.
async page => {
  const q = selector => page.locator(selector);
  const check = (value, what) => { if (!value) throw new Error(what); };
  const frame = async () => {
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    return (await q('#book-model').screenshot()).toString('base64');
  };
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await q('#download:enabled').waitFor();
  check(await q('#direction').inputValue() === 'rtl', 'Default direction');
  await q('[data-side="3d"]').click();
  await q('#book-model[aria-busy=false]').waitFor();
  check(await frame() !== await frame(), 'Automatic rotation');
  await q('#reset-view').click();
  const start = await frame();
  check(start === await frame(), 'Paused pose');
  const box = await q('#book-model').boundingBox();
  await page.mouse.move(box.x + 10, box.y + box.height * .6);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .46, box.y + box.height * .5, { steps: 8 });
  await page.mouse.up();
  await page.mouse.move(0, 0);
  const moved = await frame();
  check(start !== moved, 'Dragging');
  await q('#model-pages').fill('540');
  check(await q('#pages').inputValue() === '540', 'Pages');
  const thick = await frame();
  check(moved !== thick, 'Thickness');
  await q('#direction').selectOption('ltr');
  check(thick !== await frame(), 'Left binding');
  await q('#pages').fill('125');
  check(await q('#model-pages').inputValue() === '125', 'Pages in settings');
  await q('#rotate').click();
  check(await q('#rotate').getAttribute('aria-pressed') === 'true', 'Resume spin');
  await q('[data-side=wrap]').click();
  check(!(await q('#book-model').isVisible()), 'Back to flat wrap');
  return 'Spin, drag, pages, direction and flat wrap OK';
}
