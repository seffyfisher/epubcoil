import { COVER_FONTS, loadCoverFonts } from '../../js/cover-fonts.js';
import { artBrowser, credit } from './art-browser.js';
import { COVER_GROUPS, MODERN_STYLES, PALETTES, TEXT_LAYOUTS } from '../../js/modern-cover.js';

import { CLASSIC_STYLES, classicMotif, SPINES } from '../../js/dies.js';
import { BACK_STYLES, CLOTHS, CLOTH_NAMES, FOILS, luminance } from '../../js/binding-colors.js';
import { jacketSize, loadBindings, paintJacket } from './jacket.js';

const el = id => document.getElementById(id);
const params = new URLSearchParams(location.hash.slice(1));
const title = el('title'), author = el('author'), pages = el('pages'), font = el('font');
const byline = el('byline'), gallery = el('styles'), download = el('download'), cover = el('cover');
const embedded = el('font-data');
const files = embedded ? JSON.parse(embedded.textContent) : null;
const faces = (await Promise.all([loadCoverFonts(files), loadBindings(files)])).flat();
for (const part of ['hebrew', 'latin']) {
  const key = 'assistant-' + part + '-400-normal';
  const url = files ? files[key] : new URL('../../fonts/' + key + '.woff2', import.meta.url);
  document.fonts.add(new FontFace('Studio', 'url("' + url + '")', {
    unicodeRange: part === 'hebrew' ? 'U+0590-05FF' : 'U+0000-00FF',
  }));
}
if (faces.some(f => f.status === 'rejected')) el('message').textContent = 'חלק מהגופנים לא נטענו';

for (const [key, name, weight] of COVER_FONTS) {
  const option = new Option(name, key);
  option.style.fontFamily = 'Jacket-' + key;
  option.style.fontWeight = weight;
  font.add(option);
  byline.add(option.cloneNode(true));
}
for (const { key, label } of SPINES) el('spine').add(new Option(label, key));
for (const [key, label] of BACK_STYLES) el('back').add(new Option(label, key));
for (const [key, label] of FOILS) el('foil').add(new Option(label, key));
const layout = el('layout'), align = el('align');
for (const [key, name] of TEXT_LAYOUTS) layout.add(new Option(name, key));
const settings = [layout, align, title, author, pages, font, byline, ...['spine', 'back', 'material', 'direction', 'foil'].map(el)];
for (const field of settings) {
  if (params.has(field.id)) field.value = params.get(field.id);
  if (field.tagName === 'SELECT' && field.selectedIndex < 0) field.selectedIndex = 0;
}
const isColor = s => /^#[0-9a-f]{6}$/i.test(s);
const binding = isColor(params.get('cloth')) ? params.get('cloth') : null;
let cloth = binding || '#1d2f52';
let side = 'front';
const additions = MODERN_STYLES.slice(72);
const catalog = [...additions, ...CLASSIC_STYLES, ...MODERN_STYLES.slice(0, 72)];
const groups = [['הכול', catalog], ['חדשים', additions], ['הטבעה קלאסית', CLASSIC_STYLES], ...COVER_GROUPS.slice(9), ...COVER_GROUPS.slice(0,9)];
let style = catalog.find(([key]) => key === params.get('style'))?.[0] || 'mobile';
let palette = params.has('palette') && PALETTES[Number(params.get('palette'))] ? Number(params.get('palette')) : -1;
const requestedVariant = Number(params.get('variant'));
let variant = Number.isSafeInteger(requestedVariant) && requestedVariant > 0 ? requestedVariant : 0;
const meta = () => ({
  title: title.value.trim() || 'שם הספר', author: author.value.trim(),
  pages: Math.max(1, Math.min(10000, parseInt(pages.value, 10) || 1)),
  rtl: el('direction').value !== 'ltr', aspect: Number(params.get('aspect')) || 0,
  paper: Math.min(4, Math.max(0.2, Number(params.get('paper')) || 1)),
});
let work;
const useArt = () => style === 'museum';
const browsers = artBrowser(files, (selected, restored) => {
  work = selected;
  style = 'museum';
  credit(work.record);
  if (!restored) resetCrop();
  else for (const key of ['cropX','cropY','zoom']) {
    if (params.has(key)) el(key).value = params.get(key);
  }
  render(false);
  if (matchMedia('(max-width: 900px)').matches) window.scrollTo(0,0);
});
function resetCrop() {
  el('cropX').value = el('cropY').value = 50;
  el('zoom').value = 100;
}
function look(key) {
  const motif = classicMotif(key);
  const shared = { coverFont: font.value, coverAuthorFont: byline.value,
    spineStyle: el('spine').value, backStyle: el('back').value, material: el('material').value };
  if (!motif) {
    const modern = { ...shared, coverMode: 'modern', coverStyle: key, coverPalette: palette,
      coverVariant: variant, cloth: binding, coverLayout: layout.value, coverAlign: align.value };
    if (key === 'museum') Object.assign(modern, { artImage: work.image, coverArt: work.record,
      zoom: +el('zoom').value, cropX: +el('cropX').value, cropY: +el('cropY').value });
    return modern;
  }
  const dark = luminance(cloth) < 0.3;
  const initial = cloth === binding && isColor(params.get('accent'));
  return { ...shared, coverMode: 'cloth', motif, cloth, coverFoil: el('foil').value,
    accent: initial ? params.get('accent') : '#d9ab5f', ink: dark ? '#efebe2' : '#1f1d1a' };
}

function button(parent, label, action) {
  const b = document.createElement('button');
  b.setAttribute('aria-label', label);
  b.title = label;
  b.onclick = action;
  parent.append(b);
  return b;
}

const layouts = TEXT_LAYOUTS.slice(1);
for (const [key,name] of layouts) {
  const b = button(el('layouts'),name,()=>{layout.value = key; render(false);});
  b.dataset.layout = key;
  b.append(document.createElement('canvas'));
}
for (const key of ['cropX','cropY','zoom']) el(key).oninput = () => render(false);
el('reset-art').onclick = () => {resetCrop(); render(false);};
function library(art) {
  el('art-library').hidden = !art;
  el('groups').hidden = gallery.hidden = art;
  el('art-tab').setAttribute('aria-pressed', art);
  el('designs-tab').setAttribute('aria-pressed', !art);
  if (art) {
    cancelAnimationFrame(pending);
    browsers.show();
  } else {
    browsers.cancel();
    render();
  }
}
el('art-tab').onclick = () => library(true);
for (const b of el('browse').children) b.onclick = () => {
  library(b.dataset.tab === 'art');
  el('libraries').scrollIntoView({ block: 'start' });
};
el('designs-tab').onclick = () => library(false);

const modelPages = el('model-pages');
const modelCanvas = el('book-model');
let viewer, viewerLoad;
function preview3D() {
  if (viewer) return viewer.update(meta(), look(style));
  if (viewerLoad) return;
  el('message').textContent = '';
  download.disabled = true;
  modelCanvas.setAttribute('aria-busy', 'true');
  viewerLoad = import('./studio-3d.js').then(({ createPreview }) => {
    viewer = createPreview(modelCanvas, el('rotate'), el('reset-view'));
    if (side === '3d') viewer.update(meta(), look(style));
  }).catch(error => {
    console.warn('3D preview', error);
    viewerLoad = null;
    if (side !== '3d') return;
    side = 'front';
    render(false);
    el('message').textContent = 'התצוגה התלת־ממדית לא נטענה. אפשר לנסות שוב.';
  }).finally(() => {
    download.disabled = false;
    modelCanvas.setAttribute('aria-busy', 'false');
  });
}

let pending;
function render(refreshGallery = true) {
  const book = meta();
  const classic = Boolean(classicMotif(style));
  el('stage').dataset.view = side;
  if (side === '3d') {
    if (document.activeElement !== modelPages) modelPages.value = book.pages;
    const { d } = jacketSize(book, '3d', 1);
    el('orbit-hint').textContent = d.tp === 5.6 ? 'עובי מרבי בהדמיה · גררו לסיבוב ולהטיה' : 'גררו לסיבוב ולהטיה או השתמשו בחיצים';
    preview3D();
  } else {
    viewer?.hide();
    paintJacket(cover, book, look(style), side, 1200);
    cover.parentElement.style.setProperty('--ratio', cover.width / cover.height);
  }
  el('stage').dataset.edge = book.rtl ? 'right' : 'left';
  for (const b of el('sides').children) b.setAttribute('aria-pressed', b.dataset.side === side);
  for (const o of el('resolution').options) {
    const { width } = jacketSize(book, side, Number(o.value));
    o.text = width + ' × ' + o.value;
  }
  const sideLabel = el('sides').querySelector('[aria-pressed=true]').textContent;
  (side === '3d' ? modelCanvas : cover).setAttribute('aria-label', [book.title, book.author, sideLabel].filter(Boolean).join(' · '));
  download.title = side === '3d' ? 'הורדת תמונה של הספר בזווית הנוכחית' : 'הורדת ' + sideLabel + ' כ־PNG';
  const museum = useArt();
  el('type-options').hidden = classic;
  el('art-settings').hidden = !museum;
  el('name').textContent = museum ? work.record.title : catalog.find(([key]) => key === style)[1];
  el('name').title = el('name').textContent;
  el('name').dir = 'auto';
  el('version').textContent = classic ? 'הטבעה קלאסית' : 'גרסה ' + (variant + 1);
  el('previous').disabled = !classic && !variant;
  el('previous').title = museum ? 'פריסה קודמת' : classic ? 'עיטור קודם' : 'גרסה קודמת';
  el('previous').setAttribute('aria-label', el('previous').title);
  el('next').querySelector('span').textContent = classic ? 'עיטור הבא' : 'עוד גרסה';
  if (museum) {
    el('version').textContent = work.record.license;
    el('previous').disabled = false;
    el('next').querySelector('span').textContent = 'פריסה אחרת';
    for (const b of el('layouts').children) {
      const key = b.dataset.layout;
      b.setAttribute('aria-pressed', key === (layout.value || 'fade'));
      paintJacket(b.firstChild, book, { ...look(style), coverLayout: key }, 'front', 146);
    }
  }
  el('binding').hidden = !classic;
  el('modern-inks').hidden = classic;
  el('cloth-name').textContent = CLOTH_NAMES[cloth] || 'מקורי';
  for (const b of el('cloths').children) b.setAttribute('aria-pressed', b.dataset.cloth === cloth);
  el('palette-name').textContent = PALETTES[palette]?.name || (museum ? 'מהתמונה' : 'לפי הסגנון');
  Array.from(el('inks').children).forEach((b, i) => b.setAttribute('aria-pressed', i - 1 === palette));
  for (const b of gallery.children) b.setAttribute('aria-pressed', b.dataset.style === style);
  if (!refreshGallery || gallery.hidden) return;
  // Coalesce typing so the large preview always responds before the grid.
  cancelAnimationFrame(pending);
  const queue = Array.from(gallery.children).filter(b => !b.hidden);
  gallery.setAttribute('aria-busy', 'true');
  function batch() {
    for (const b of queue.splice(0, 6)) paintJacket(b.firstChild, book, look(b.dataset.style), 'front', 360);
    if (queue.length) pending = requestAnimationFrame(batch);
    else gallery.setAttribute('aria-busy', 'false');
  }
  pending = requestAnimationFrame(batch);
}

for (const [i, p] of [null, ...PALETTES].entries()) {
  const swatch = button(el('inks'), p?.name || 'צבעים אוטומטיים', () => {
    palette = i - 1;
    render();
  });
  if (!p) swatch.textContent = 'אוטו׳';
  else for (const color of p.inks) {
    const tile = document.createElement('i');
    tile.style.backgroundColor = color;
    swatch.append(tile);
  }
}
for (const color of new Set([...(binding && !CLOTHS.includes(binding) ? [binding] : []), ...CLOTHS])) {
  const swatch = button(el('cloths'), CLOTH_NAMES[color] || 'מקורי', () => { cloth = color; render(); });
  swatch.dataset.cloth = color;
  swatch.style.background = color;
}
for (const b of el('sides').children) b.onclick = () => { side = b.dataset.side; render(false); };
for (const [key, label] of catalog) {
  const b = button(gallery, label, () => {
    style = key;
    browsers.mark(null);
    render(false);
    if (matchMedia('(max-width: 900px)').matches) window.scrollTo(0, 0);
  });
  b.dataset.style = key;
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 360;
  b.append(canvas, label);
}

let shown;
function filter(i) {
  shown = groups[i][1];
  Array.from(el('groups').children).forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  for (const b of gallery.children) b.hidden = !shown.some(([key]) => b.dataset.style === key);
  gallery.scrollTop = 0;
  el('total').textContent = shown.length;
  render();
}
groups.forEach(([name], i) => {
  button(el('groups'), name, () => filter(i)).textContent = name;
});
for (const field of settings) field.oninput = () => render(!['back', 'spine', 'direction'].includes(field.id));
modelPages.oninput = () => {
  pages.value = modelPages.value;
  pages.oninput();
};
pages.onchange = modelPages.onchange = () => { pages.value = modelPages.value = meta().pages; };
function step(delta) {
  if (useArt()) {
    const i = layouts.findIndex(([key]) => key === (layout.value || 'fade'));
    layout.value = layouts[(i + delta + layouts.length) % layouts.length][0];
  } else if (classicMotif(style)) {
    const i = CLASSIC_STYLES.findIndex(([key]) => style === key);
    style = CLASSIC_STYLES[(i + delta + CLASSIC_STYLES.length) % CLASSIC_STYLES.length][0];
  } else variant += delta;
  render();
}
el('next').onclick = () => step(1);
el('previous').onclick = () => step(-1);
el('shuffle').onclick = () => {
  if (gallery.hidden) return browsers.random();
  browsers.mark(null);
  const other = shown.filter(([key]) => key !== style);
  style = other[Math.floor(Math.random() * other.length)][0];
  variant++;
  render();
  if (matchMedia('(min-width: 901px)').matches) gallery.querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest' });
};

download.onclick = () => {
  const book = meta();
  const image = document.createElement('canvas');
  if (side === '3d' && !viewer) return;
  const height = Number(el('resolution').value);
  if (side === '3d') viewer.snapshot(image, jacketSize(book, side, height).width, height);
  else paintJacket(image, book, look(style), side, height);
  const name = book.title.replace(/[\\/:*?"<>|]/g, '-').slice(0, 80) + '-' + style
    + (classicMotif(style) ? '-' + cloth.slice(1) : '-' + (variant + 1)) + (side === 'front' ? '' : '-' + side);
  download.disabled = true;
  image.toBlob(blob => {
    download.disabled = false;
    if (!blob) {
      el('message').textContent = 'שמירת התמונה נכשלה. אפשר לנסות גודל קטן יותר.';
      return;
    }
    el('message').textContent = '';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name + '.png';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }, 'image/png');
};
// A one-book channel lives only while that book's details are still open.
if (window.BroadcastChannel && crypto.randomUUID && params.get('session')) {
  const channel = new BroadcastChannel('cover-studio-' + params.get('session'));
  const apply = el('apply'), status = el('status');
  el('linked').hidden = false;
  let current, timeout;
  const finish = message => {
    clearTimeout(timeout);
    current = null;
    apply.disabled = false;
    status.textContent = message;
  };
  channel.onmessage = ({ data }) => {
    if (data?.restore && params.get('style') === 'museum' && !work) {
      library(true);
      if (data.blob) browsers.restore(data.restore, data.blob);
      else el('art-status').textContent = 'התמונה השמורה לא זמינה. אפשר לבחור יצירה אחרת.';
      return;
    }
    if (current && data?.request === current && typeof data.saved === 'boolean') {
      finish(data.saved ? 'העיצוב נשמר בספר בקורא' : 'השמירה נכשלה. אפשר לנסות שוב.');
    }
  };
  if (params.get('style') === 'museum') channel.postMessage({ getArtwork: true });
  apply.onclick = () => {
    current = crypto.randomUUID();
    apply.disabled = true;
    status.textContent = 'שומר את העיצוב…';
    const { artImage, ...design } = look(style);
    channel.postMessage({ request: current, design, blob: useArt() ? work.blob : null });
    timeout = setTimeout(() => finish('אין אישור שמירה. פתחו שוב את הסטודיו מהגדרות הספר.'), 6500);
  };
}
filter(classicMotif(style) ? 2 : 0);
document.querySelector('main').removeAttribute('inert');
download.disabled = false;
