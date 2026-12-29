// Run with playwright-cli run-code --filename=tests/cover-color.cli.js in a fresh session at /reader/pdf/.
async page => {
  await page.waitForFunction(() => window.__folioApp?.reader);
  if (await page.evaluate(() => window.__folioApp.metas.length)) throw new Error('Use a fresh test library');
  await page.locator('#file-input').setInputFiles('tests/fixtures/pdf/hebrew-rtl.pdf');
  const ready = () => page.waitForFunction(() => window.__folioApp?.shelf?.entries[0]?.coverState === 'ready');
  await ready();
  const choose = patch => page.evaluate(patch => {
    const app = window.__folioApp;
    return app.setLook(app.metas[0], patch);
  }, patch);
  const red = '#7c1d25';
  const blue = { coverMode: 'modern', coverStyle: 'letter', coverPalette: 2 };
  await choose({ coverMode: 'cloth', cloth: red });
  await choose(blue);
  await page.reload();
  await ready();
  await page.evaluate(() => {
    const app = window.__folioApp;
    app.openBookById(app.metas[0].id, 3);
  });
  await page.waitForFunction(() => window.__folioApp.reader.phase === 'reading', null, { timeout: 120000 });

  const check = async (name, channel) => {
    await ready();
    const { edge, shelf, saved } = await page.evaluate(() => {
      const r = window.__folioApp.reader;
      const edge = r.model.mats.cloth.uniforms.color.value.getHexString();
      return { edge, shelf: r.entry.mats.cloth.color.getHexString(), saved: r.meta.look.cloth };
    });
    const rgb = edge.match(/../g).map(x => parseInt(x, 16));
    const matches = channel == null ? '#' + edge === red : rgb[channel] === Math.max(...rgb) && rgb[channel] > rgb[0] + 50;
    if (edge !== shelf || saved !== red || !matches) throw new Error(name + ': ' + JSON.stringify({ edge, shelf, saved }));
    return name + ' #' + edge;
  };

  const checks = [await check('Blue jacket after reload', 2)];
  await choose({ ...blue, coverPalette: 3 });
  await page.evaluate(() => window.__folioApp.reader.applyPaper());
  checks.push(await check('Turquoise jacket after paper refresh', 1));
  await choose({ cloth: red });
  checks.push(await check('Manual override'));
  await page.evaluate(async () => {
    const { putOwnCover } = await import('./js/store.js');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#279347';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await putOwnCover(window.__folioApp.metas[0].id, await new Promise(resolve => canvas.toBlob(resolve)));
  });
  await choose({ coverMode: 'own' });
  checks.push(await check('Uploaded artwork after async decode', 1));
  await choose({ coverMode: 'cloth' });
  checks.push(await check('Original classic cloth'));
  return checks;
}
