import { COVER_FONTS, loadCoverFonts } from '../../js/cover-fonts.js';
import { COVER_GROUPS, MODERN_STYLES, PALETTES, drawModernCover } from '../../js/modern-cover.js';

const el = id => document.getElementById(id);
const params = new URLSearchParams(location.hash.slice(1));
const title = el('title'), author = el('author'), pages = el('pages'), font = el('font');
const byline = el('byline'), gallery = el('styles'), download = el('download'), cover = el('cover');
const embedded = el('font-data');
const files = embedded ? JSON.parse(embedded.textContent) : null;
const faces = await loadCoverFonts(files);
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
for (const field of [title, author, pages, font, byline]) {
  if (params.has(field.id)) field.value = params.get(field.id);
}
let style = MODERN_STYLES.find(([key]) => key === params.get('style'))?.[0] || 'profile';
let palette = params.has('palette') && PALETTES[Number(params.get('palette'))] ? Number(params.get('palette')) : -1;
const requestedVariant = Number(params.get('variant'));
let variant = Number.isSafeInteger(requestedVariant) && requestedVariant > 0 ? requestedVariant : 0;
const binding = params.get('cloth');
const meta = () => ({ title: title.value.trim() || 'שם הספר', author: author.value.trim(),
  pages: Math.max(1, Math.min(10000, parseInt(pages.value, 10) || 1)) });
const look = key => ({ coverStyle: key, coverFont: font.value, coverAuthorFont: byline.value, coverPalette: palette, coverVariant: variant, cloth: binding });

function button(parent, label, action) {
  const b = document.createElement('button');
  b.setAttribute('aria-label', label);
  b.title = label;
  b.onclick = action;
  parent.append(b);
  return b;
}

let pending;
function render(refreshGallery = true) {
  const book = meta();
  drawModernCover(cover, book, look(style));
  cover.setAttribute('aria-label', [book.title, book.author].filter(Boolean).join(' · '));
  el('name').textContent = MODERN_STYLES.find(([key]) => key === style)[1];
  el('version').textContent = 'גרסה ' + (variant + 1);
  el('previous').disabled = !variant;
  el('palette-name').textContent = PALETTES[palette]?.name || 'לפי הסגנון';
  Array.from(el('inks').children).forEach((b, i) => b.setAttribute('aria-pressed', i - 1 === palette));
  for (const b of gallery.children) b.setAttribute('aria-pressed', b.dataset.style === style);
  if (!refreshGallery) return;
  // Coalesce typing so the large preview always responds before the grid.
  cancelAnimationFrame(pending);
  const queue = Array.from(gallery.children).filter(b => !b.hidden);
  gallery.setAttribute('aria-busy', 'true');
  function batch() {
    for (const b of queue.splice(0, 6)) drawModernCover(b.firstChild, book, look(b.dataset.style));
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
const additions = MODERN_STYLES.slice(32);
const catalog = [...additions, ...MODERN_STYLES.slice(0, 32)];
const groups = [['הכול', catalog], ['חדשים', additions], ...COVER_GROUPS];
for (const [key, label] of catalog) {
  const b = button(gallery, label, () => {
    style = key;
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
  el('total').textContent = shown.length + ' הצעות';
  render();
}
groups.forEach(([name], i) => {
  button(el('groups'), name, () => filter(i)).textContent = name;
});
for (const field of [title, author, pages, font, byline]) field.oninput = () => render();
el('next').onclick = () => { variant++; render(); };
el('previous').onclick = () => { variant--; render(); };
el('shuffle').onclick = () => {
  const other = shown.filter(([key]) => key !== style);
  style = other[Math.floor(Math.random() * other.length)][0];
  variant++;
  render();
  if (matchMedia('(min-width: 901px)').matches) gallery.querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest' });
};

download.onclick = () => {
  const book = meta();
  const image = document.createElement('canvas');
  image.height = Number(el('resolution').value);
  image.width = image.height * 2 / 3;
  drawModernCover(image, book, look(style));
  const name = book.title.replace(/[\\/:*?"<>|]/g, '-').slice(0, 80) + '-' + style + '-' + (variant + 1);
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
filter(0);
download.disabled = false;
