// Run with playwright-cli run-code --filename=tests/typography.cli.js in a fresh session at /reader/pdf/.
async page => {
  const checks = [];
  function check(ok, name) {
    if (!ok) throw new Error(name);
    checks.push(name);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => window.__folioApp?.reader && navigator.serviceWorker.controller?.scriptURL.endsWith('/pdf/sw.js'));
  check(await page.evaluate(() => !window.__folioApp.metas.length), 'Fresh test library');
  const printed = await page.evaluate(async () => {
    const { prepareFile } = await import('./js/typeset.js');
    const { openPdf, renderPageToCanvas } = await import('./js/pdfdoc.js');
    async function render(html) {
      const book = await prepareFile(new File([html], 'sample.html'));
      const pdf = await openPdf(book.pdf);
      const canvas = await renderPageToCanvas(pdf, 1, 520, 800);
      const pixels = canvas.getContext('2d').getImageData(0, 0, 520, 800).data;
      const items = (await (await pdf.getPage(1)).getTextContent()).items;
      await pdf.destroy();
      return { text: items.map(x => x.str).join(''), ink: pixels.reduce((n, c) => n + (255 - c), 0) };
    }
    const word = 'מילים מודגשות';
    const normal = await render('<p>' + word + '</p>');
    const bold = await render('<p><strong>' + word + '</strong></p>');
    const stars = await render('<p>**' + word + '**</p>');
    const css = await render('<style>body .title {font-weight:700}</style><body><p class="title">' + word + '</p></body>');
    return { normal, bold, stars, css };
  });
  // Allow for subpixel font rasterisation differences across runs.
  const matchesBold = sample => sample.text === printed.bold.text && Math.abs(sample.ink / printed.bold.ink - 1) < .05;
  check(printed.bold.ink > printed.normal.ink * 1.1, 'Bold is heavier on the printed page');
  check(matchesBold(printed.stars) && !printed.stars.text.includes('*'), 'Emphasis markers print as bold');
  check(matchesBold(printed.css), 'Embedded CSS is applied');

  await page.locator('#file-input').setInputFiles('tests/fixtures/fixed-layout.epub');
  await page.waitForFunction(() => window.__folioApp.metas.length === 1 && !window.__folioApp.importing);
  await page.evaluate(() => window.__folioApp.openSelected());
  const ready = () => page.waitForFunction(() => {
    const r = window.__folioApp.reader;
    return r.phase === 'reading' && r.text?.ready && !r.fan;
  });
  await ready();
  const original = await page.evaluate(() => {
    const { reader, ui } = window.__folioApp;
    reader.toggleBookmark();
    ui.reference.pin(3);
    ui.openSettings();
    return { id: reader.meta.id, pages: reader.meta.pages, font: reader.meta.layout.font };
  });
  await page.locator('#reading-font').selectOption('heebo');
  await page.locator('[data-k="fontSize"]').fill('160');
  await page.locator('[data-k="lineHeight"]').fill('2.4');
  await page.evaluate(() => {
    document.querySelector('#type-apply').click();
    document.querySelector('#typesetting button').click();
  });
  await page.waitForFunction(() => !document.querySelector('#typesetting').open);
  check(await page.evaluate(font => window.__folioApp.reader.meta.layout.font === font, original.font), 'Cancelled changes are discarded');
  await page.context().setOffline(true);
  try {
    await page.locator('#type-apply').click();
    await page.waitForFunction(() => window.__folioApp.reader.meta?.layout.font === 'heebo');
    await ready();
    const state = await page.evaluate(async () => {
      const { reader: r, ui } = window.__folioApp;
      const { getFile } = await import('./js/store.js');
      return { id: r.meta.id, pages: r.meta.pages, source: (await getFile(r.meta.id + '|source')).size,
        size: r.meta.size, pin: ui.reference.page, flags: r.meta.bookmarks, hits: r.text.find('פרק 3').map(x => x.n) };
    });
    check(state.id === original.id && state.source === state.size, 'Original EPUB preserved');
    check(state.pages > original.pages, 'Book repaginated offline');
    check(state.flags.includes(0) && state.pin > 3 && state.hits.includes(state.pin), 'Bookmark, reference page and search follow the new layout');
  } finally {
    await page.context().setOffline(false);
  }
  return checks;
}
