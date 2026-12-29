// Original book jackets for the 3D shelf and its previews. See pdf/NOTICE.md for design references.
// Work in print coordinates so even a thumbnail gets the same line breaks and pattern.
import { hash01, rng } from './random.js';

import { displayFont } from './cover-fonts.js';
import { ABSTRACT } from './cover-abstract.js';
import { ATELIER, paintPlate } from './cover-atelier.js';
import { illustrate } from './cover-illustrations.js';

// Each row describes a plate, its label, title placement and default typeface.
export const COVER_GROUPS = [
  ['גרפיקה', [
    ['mosaic', 'פסיפס', 'bottom', 'assistant'],
    ['letter', 'אות דפוס', 'top', 'heebo'],
    ['waves', 'גלים', 'band', 'assistant'],
    ['orbit', 'מסלולים', 'frame', 'frank-ruhl-libre'],
    ['balance', 'שיווי משקל', 'bottom', 'secularone'],
    ['dots', 'רשת נקודות', 'label', 'miriamlibre'],
    ['shards', 'רסיסים', 'top', 'karantina'],
    ['weave', 'שתי וערב', 'label', 'suezone'],
  ]],
  ['נופים', [
    ['summits', 'פסגות', 'sky', 'suezone'],
    ['tide', 'שעת שקיעה', 'sky', 'david-libre'],
    ['forest', 'יער', 'sky', 'secularone'],
    ['dunes', 'דיונות', 'night', 'bellefair'],
    ['city', 'עיר בלילה', 'night', 'karantina'],
    ['sunrise', 'זריחה', 'bottom', 'heebo'],
    ['saturn', 'שבתאי', 'frame', 'rubiklines'],
    ['beacon', 'מגדלור', 'night', 'frank-ruhl-libre'],
  ]],
  ['טבע', [
    ['sprig', 'ענף', 'center', 'gveretlevin'],
    ['blossom', 'פריחה', 'night', 'fredoka'],
    ['citrus', 'הדרים', 'top', 'solitreo'],
    ['bird', 'טוקן', 'center', 'fredoka'],
    ['seeds', 'חמנייה', 'frame', 'noto-serif-hebrew'],
    ['cat', 'חתול', 'center', 'rubikbubbles'],
    ['butterfly', 'פרפר', 'center', 'amaticsc'],
    ['fish', 'להקה', 'night', 'miriamlibre'],
  ]],
  ['דפוסים', [
    ['fan', 'מניפות', 'label', 'noto-serif-hebrew'],
    ['maze', 'מבוך', 'band', 'secularone'],
    ['op', 'אשליה', 'label', 'karantina'],
    ['arcade', 'קשתות', 'sky', 'bellefair'],
    ['contour', 'קווי גובה', 'label', 'heebo'],
    ['marble', 'שיש', 'label', 'david-libre'],
    ['record', 'תקליט', 'bottom', 'miriamlibre'],
    ['signal', 'תדר', 'frame', 'rubiklines'],
  ]],
  ...ATELIER,
  ...ABSTRACT,
];
export const MODERN_STYLES = COVER_GROUPS.flatMap(([, styles]) => styles);

// Paper, dark ink and two spot colours. The original eight also pair with bindings.
export const PALETTES = [
  { name: 'דפוס', cloth: ['#7c1d25', '#b23a2e'], inks: ['#fff1d6', '#201c26', '#ef4026', '#2d51bd'] },
  { name: 'פטל', cloth: ['#571f30', '#4a3560'], inks: ['#f8dfcf', '#38172c', '#cf2355', '#f39732'] },
  { name: 'אוקיינוס', cloth: ['#1d2f52', '#2d5a8a'], inks: ['#f4edda', '#112448', '#224dc3', '#ff5937'] },
  { name: 'טורקיז', cloth: ['#567a8c', '#1f4a3d'], inks: ['#f4f4da', '#102f34', '#018579', '#ff6243'] },
  { name: 'חורש', cloth: ['#5f6b3a', '#93a08c'], inks: ['#f3edcf', '#192d24', '#49804a', '#f5aa29'] },
  { name: 'מנגו', cloth: ['#c79b3b', '#b68a5c'], inks: ['#fff3d5', '#30203a', '#ec6028', '#ffbd24'] },
  { name: 'חמרה', cloth: ['#6a4530', '#d8cfbc'], inks: ['#f7e9d6', '#342127', '#bd402f', '#26948b'] },
  { name: 'אינדיגו', cloth: ['#8b8780', '#29292c'], inks: ['#fcf4dd', '#181a23', '#3633a7', '#fb635a'] },
  { name: 'סחלב', inks: ['#fceaff', '#301646', '#a849cc', '#f881a9'] },
  { name: 'מנטה', inks: ['#defbe8', '#0a3939', '#11ad8b', '#f29332'] },
  { name: 'קפה', inks: ['#f8e6ca', '#331d13', '#965437', '#d69957'] },
  { name: 'לימון', inks: ['#fffbd6', '#101d20', '#f5be00', '#16a59f'] },
  { name: 'שזיף', inks: ['#f4e5f6', '#401631', '#883568', '#f49c69'] },
  { name: 'דובדבן', inks: ['#ffdfdd', '#3a0d1f', '#e52240', '#eb8964'] },
  { name: 'קרחון', inks: ['#e4f4ff', '#112433', '#3382db', '#7dd7e2'] },
  { name: 'דיו', inks: ['#faf8f4', '#151515', '#686868', '#b8b7b0'] },
  { name: 'אגם', inks: ['#e1f4f3', '#122042', '#20747f', '#e59c58'] },
  { name: 'ניאון', inks: ['#faf4ff', '#211536', '#f23587', '#bbe727'] },
  { name: 'מנדרינה', inks: ['#fff0df', '#1e2029', '#ff6320', '#7871e0'] },
  { name: 'אזוב', inks: ['#eeefd2', '#29331b', '#789c34', '#b77538'] },
  { name: 'לוונדר', inks: ['#ede9ff', '#2c1f5b', '#6652ca', '#f2a940'] },
  { name: 'ורד', inks: ['#ffe7ec', '#4a1929', '#bf2543', '#419579'] },
  { name: 'אלמוג', inks: ['#fff2e2', '#192745', '#ef5850', '#26bec4'] },
  { name: 'חצות', inks: ['#fff9e7', '#131f36', '#3466a4', '#d7a856'] },
];
const clean = value => String(value || '').slice(0, 1024).replace(/[_\s]+/g, ' ').trim().normalize();
const rtl = text => /[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(text.match(/\p{L}/u)?.[0] || '');
const TAU = Math.PI * 2;

export function modernStyle(meta, look = meta.look) {
  if (MODERN_STYLES.some(([key]) => look?.coverStyle === key)) return look.coverStyle;
  const author = clean(meta.author).split(',')[0].split(' ').at(-1);
  const series = (author || clean(meta.title)).toLowerCase();
  // Automatic looks saved before the catalog grew had no explicit style key.
  const size = look?.coverMode !== 'modern' || look.coverCatalog >= 3
    ? MODERN_STYLES.length : look.coverCatalog === 2 ? 72 : 32;
  return MODERN_STYLES[Math.floor(hash01(series, 31) * size)][0];
}

function disk(x, cx, cy, radius, colour) {
  x.fillStyle = colour;
  x.beginPath();
  x.arc(cx, cy, radius, 0, TAU);
  x.fill();
}

// A modular print. Two tiles can meet at a diagonal or form a single roundel.
function mosaic(x, w, h, inks, random) {
  const cols = 3 + Math.floor(random() * 3);
  const rows = Math.max(2, Math.round(cols * h / w));
  const cell = Math.max(w / cols, h / rows);
  x.translate((w - cols * cell) / 2, (h - rows * cell) / 2);
  x.scale(cell, cell);
  for (let y = 0; y < rows; y++) for (let col = 0; col < cols; col++) {
    const bg = Math.floor(random() * 4);
    const fg = (bg + 1 + Math.floor(random() * 3)) % 4;
    x.save();
    x.translate(col + 0.5, y + 0.5);
    x.rotate(Math.floor(random() * 4) * TAU / 4);
    x.fillStyle = inks[bg];
    x.fillRect(-0.505, -0.505, 1.01, 1.01);
    x.fillStyle = inks[fg];
    const shape = random();
    if (shape < 0.25) {
      disk(x, 0, 0, 0.39, inks[fg]);
      if (random() < 0.5) disk(x, 0, 0, 0.17, inks[bg]);
    } else if (shape < 0.55) {
      x.beginPath();
      x.moveTo(-0.5, -0.5);
      x.lineTo(0.5, -0.5);
      if (shape > 0.38) x.arc(-0.5, -0.5, 1, 0, TAU / 4);
      x.lineTo(-0.5, 0.5);
      x.fill();
    } else if (shape < 0.76) {
      for (let i = 0; i < 4; i++) x.fillRect(-0.5, i / 4 - 0.5, 1, 0.125);
    } else {
      x.rotate(TAU / 8);
      x.fillRect(-0.35, -0.35, 0.7, 0.7);
      disk(x, 0, 0, 0.15, inks[bg]);
    }
    x.restore();
  }
}

// A large initial printed in two passes with a displaced, screened second plate.
function letter(x, w, h, [paper, ink, spot, second], random, title, pages, font) {
  const glyph = (title.match(/[\p{L}\p{N}]/u)?.[0] || '✳').toUpperCase();
  x.fillStyle = spot;
  x.fillRect(0, 0, w, h);
  x.save();
  x.font = font;
  x.textAlign = 'left';
  const m = x.measureText(glyph);
  const scale = Math.min(w * 0.77 / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight || 70),
    h * 0.82 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 70));
  x.translate(w / 2, h / 2);
  x.rotate((random() - 0.5) * 0.36);
  x.scale(scale, scale);
  const left = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2;
  const base = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  x.fillStyle = second;
  x.fillText(glyph, left + 7, base + 3);
  x.fillStyle = paper;
  x.fillText(glyph, left - 5, base - 3);
  x.fillStyle = ink;
  x.beginPath();
  for (let y = -100; y < 100; y += 2.8) x.rect(-100, y, 200, 1.55);
  x.clip();
  x.fillText(glyph, left + 1, base);
  x.restore();
}

// A continuous field above and below the title band. The book's extent sets its rhythm.
function waves(x, w, h, [paper, ink, spot, second], random, title, pages) {
  const step = w / (23 + pages % 11);
  const phase = random() * TAU;
  const freq = 4 + random() * 5;
  x.fillStyle = ink;
  x.fillRect(0, 0, w, h);
  for (let row = -8; row < h / step + 8; row++) {
    x.strokeStyle = row % 8 === 0 ? second : row % 8 === 1 ? spot : paper;
    x.lineWidth = step * (0.42 + 0.18 * Math.sin(row * 0.32));
    x.beginPath();
    for (let i = 0; i <= 96; i++) {
      const t = i / 96;
      const swell = 3 * Math.sin(freq * t + phase + row * 0.19) + 1.5 * Math.sin(13 * t - row * 0.17);
      x.lineTo(t * w, step * (row + swell));
    }
    x.stroke();
  }
}

// Two interleaved sets of ellipses, like the engraved guilloché on a binding.
function orbit(x, w, h, [paper, ink, spot, second], random) {
  const r = Math.min(w, h) * 0.4;
  const n = 15 + Math.floor(random() * 15);
  x.translate(w / 2, h / 2);
  x.rotate(random() * TAU);
  for (const [colour, radius, depth] of [[paper, 1, 0.31], [second, 0.82, 0.48]]) {
    x.strokeStyle = colour;
    x.lineWidth = r * 0.009;
    for (let i = 0; i < n; i++) {
      x.beginPath();
      x.ellipse(0, 0, r * radius, r * depth, Math.PI * i / n, 0, TAU);
      x.stroke();
    }
  }
  disk(x, 0, 0, r * 0.22, second);
  disk(x, 0, 0, r * 0.12, ink);
  disk(x, 0, 0, r * 0.054, paper);
}

// Shape complete lines, including Hebrew marks and mixed numerals, in their own base direction.
// Shrink to fit before shortening exceptional metadata. Measurements are independent of output DPI.
function fit(x, text, font, width, height, maxSize, limit) {
  x.font = font;
  x.direction = rtl(text) ? 'rtl' : 'ltr';
  const measure = s => x.measureText(s).width / 100;
  const words = text.split(' ');
  const wrap = room => {
    const lines = [];
    let line = '';
    for (const word of words) {
      const next = line ? line + ' ' + word : word;
      if (line && measure(next) > room) {
        lines.push(line);
        line = word;
        if (lines.length === limit) break;
      } else line = next;
    }
    lines.push(line);
    return lines;
  };

  let size = maxSize;
  while (size > maxSize * 0.43) {
    const room = width / size;
    let lines = wrap(room);
    if (lines.length <= limit && lines.length * size * 1.12 <= height && lines.every(l => measure(l) <= room)) {
      // Balance short final lines without adding another one.
      if (lines.length > 1) {
        for (let fraction = 0.95; fraction >= 0.6; fraction -= 0.05) {
          const tighter = wrap(room * fraction);
          if (tighter.length > lines.length) break;
          lines = tighter;
        }
      }
      return { lines, size, font };
    }
    size *= 0.94;
  }

  const count = Math.max(1, Math.min(limit, Math.floor(height / (size * 1.12))));
  const all = wrap(width / size);
  const lines = all.slice(0, count).map((line, i) => {
    if (i === count - 1 && all.length > count) line += '…';
    if (measure(line) * size <= width) return line;
    // Binary search avoids repeatedly measuring a whole filename with no spaces.
    const chars = Array.from(line);
    let lo = 0, hi = chars.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (measure(chars.slice(0, mid).join('') + '…') * size <= width) lo = mid;
      else hi = mid;
    }
    return chars.slice(0, lo).join('') + '…';
  });
  return { lines, size, font };
}

export const TEXT_LAYOUTS = [
  ['', 'לפי הסגנון'], ['fade', 'כותרת על התמונה'], ['dawn', 'כותרת בראש התמונה'],
  ['top', 'שער עליון'], ['bottom', 'שער תחתון'], ['poster', 'כרזה כהה'],
  ['label', 'תווית בהירה'], ['plaque', 'תווית כהה'], ['band', 'רצועת אמצע'],
  ['frame', 'מסגרת דקה'], ['folio', 'פספרטו'],
];

function photo(x, w, h, look) {
  const image = look.artImage;
  if (!image) return;
  const { cropX = 50, cropY = 50, zoom = 100 } = look;
  const scale = Math.max(w / image.width, h / image.height) * zoom / 100;
  const width = image.width * scale, height = image.height * scale;
  x.imageSmoothingQuality = 'high';
  x.drawImage(image, (w - width) * cropX / 100, (h - height) * cropY / 100, width, height);
}

const designs = { mosaic, letter, waves, orbit };
function jacket(meta, look) {
  const title = clean(meta.title) || clean(meta.fileName) || 'Untitled';
  const author = clean(meta.author);
  const museum = look?.coverStyle === 'museum' && look.coverArt;
  const style = museum ? 'museum' : modernStyle(meta, look);
  const [, , original, defaultFont, draw, mode] = museum
    ? [style, '', 'fade', 'frank-ruhl-libre'] : MODERN_STYLES.find(([key]) => key === style);
  const layout = look?.coverLayout || original;
  const font = displayFont(look?.coverFont || defaultFont);
  const version = Number.isSafeInteger(look?.coverVariant) && look.coverVariant > 0 ? look.coverVariant : 0;
  const seed = title + '|' + author + (version ? '|' + version : '');
  const random = rng(hash01(seed, meta.pages || 0));
  const manual = Number.isInteger(look?.coverPalette) && PALETTES[look.coverPalette];
  const binding = !version && designs[style] && PALETTES.find(p => p.cloth?.includes(look?.cloth));
  const { inks } = manual || (museum && { inks: museum.inks }) || binding || PALETTES[Math.floor(hash01(seed + style) * PALETTES.length)];
  const [paper, ink] = inks;
  const dark = ['frame', 'night', 'poster', 'plaque', 'fade', 'dawn'].includes(layout);
  const plate = (x, artW, artH) => {
    x.save();
    x.beginPath();
    x.rect(0, 0, artW, artH);
    x.clip();
    if (museum) photo(x, artW, artH, look);
    else if (designs[style]) designs[style](x, artW, artH, inks, random, title, meta.pages || 0, font);
    else if (draw) paintPlate(x, artW, artH, inks, random, draw, mode);
    else illustrate(x, artW, artH, inks, random, style);
    x.restore();
  };
  return { title, author, font, version, layout, dark, plate, inks, base: dark ? ink : paper, text: dark ? paper : ink };
}

export function drawModernCover(canvas, meta, look = meta.look) {
  const { title, author, font, version, layout, dark, plate, inks: [paper, ink] } = jacket(meta, look);
  const overlay = layout === 'fade' || layout === 'dawn';
  const band = ['band', 'label', 'plaque'].includes(layout);
  const above = ['top', 'sky', 'night', 'dawn'].includes(layout) || (layout === 'center' && version % 2);
  const centered = look?.coverAlign === 'center' || (!look?.coverAlign &&
    (dark || ['sky', 'center', 'label', 'folio'].includes(layout) || version % 3 === 1));
  const x = canvas.getContext('2d', { willReadFrequently: true });
  const w = 600, h = w * canvas.height / canvas.width;
  const wide = w > h * 1.05;
  const unit = wide ? Math.min(w * 0.55, h) : w;
  const margin = unit * (dark ? 0.1 : 0.077);
  const label = !wide && ['label', 'plaque'].includes(layout);
  const panelW = wide ? w * 0.54 : label ? w * 0.8 : w;
  const room = panelW - 2 * margin;
  const reverse = look?.coverAlign === 'right' || (!look?.coverAlign && rtl(title));
  x.save();
  x.scale(canvas.width / w, canvas.height / h);
  x.fillStyle = dark ? ink : paper;
  x.fillRect(0, 0, w, h);
  const by = author && fit(x, author, displayFont(look?.coverAuthorFont), room, unit * 0.14, unit * 0.056, 2);
  const byH = by ? (by.lines.length * by.size * 1.12 + unit * 0.068) : 0;
  const main = fit(x, title, font, room,
    (wide ? h : h * 0.61) - margin * 2 - byH, unit * (dark ? 0.121 : 0.145), 5);
  const textH = main.size * main.lines.length * 1.12 + byH;
  const panelH = wide ? h : Math.max(textH + 2 * margin, Math.min(0.38 * h, 0.57 * w));
  const left = wide && reverse ? w - panelW : label ? (w - panelW) / 2 : 0;
  const top = wide || above ? 0 : band ? (h - panelH) * (layout === 'plaque' ? 0.68 : 0.5) : h - panelH;
  const artH = wide || band ? h : h - panelH;
  const artW = wide ? w - panelW : w;
  x.save();
  if (overlay) plate(x, w, h);
  else {
    x.translate(wide && !reverse ? panelW : 0, !wide && above ? panelH : 0);
    const inset = layout === 'folio' ? Math.min(margin, artH * 0.13) : 0;
    x.translate(inset, inset);
    plate(x, artW - inset * 2, artH - inset * (wide ? 2 : 1));
  }
  x.restore();

  if (overlay) {
    const edge = above ? 0 : h, extent = panelH * 1.32;
    const shade = wide
      ? x.createLinearGradient(reverse ? w : 0, 0, reverse ? w - panelW * 1.3 : panelW * 1.3, 0)
      : x.createLinearGradient(0, edge, 0, edge + (above ? extent : -extent));
    shade.addColorStop(0, ink + 'f7');
    shade.addColorStop(0.55, ink + 'bf');
    shade.addColorStop(1, ink + '00');
    x.fillStyle = shade;
    x.fillRect(0, 0, w, h);
  } else {
    x.fillStyle = dark ? ink : paper;
    x.fillRect(left, top, panelW, panelH);
  }
  x.fillStyle = dark ? paper : ink;
  if (label) {
    const d = unit * 0.017;
    x.strokeStyle = dark ? paper : ink;
    x.lineWidth = unit * 0.004;
    x.strokeRect(left + d, top + d, panelW - 2 * d, panelH - 2 * d);
  }
  if (layout === 'frame') {
    x.strokeStyle = paper;
    x.lineWidth = unit * 0.003;
    const d = unit * 0.045;
    x.strokeRect(d, d, w - 2 * d, h - 2 * d);
  }
  let y = top + (panelH - textH) / 2;
  const put = ({ lines, size, font }, text) => {
    x.font = font;
    x.direction = rtl(text) ? 'rtl' : 'ltr';
    x.textAlign = centered ? 'center' : reverse ? 'right' : 'left';
    const anchor = left + (centered ? panelW / 2 : reverse ? panelW - margin : margin);
    for (const line of lines) {
      x.save();
      x.translate(anchor, y + size * 0.9);
      x.scale(size / 100, size / 100);
      x.fillText(line, 0, 0);
      x.restore();
      y += size * 1.12;
    }
  };
  put(main, title);
  if (by) {
    const rule = centered ? unit * 0.12 : room;
    x.fillRect(left + (panelW - rule) / 2, y + unit * 0.034, rule, unit * 0.004);
    y += unit * 0.068;
    put(by, author);
  }
  x.restore();
  return canvas;
}

// Paint a separate back plate with the same seed, printing inks and proportions.
// The central device and smaller tailpiece leave the rest of the board quiet.
export function drawModernBack(canvas, meta, look = meta.look) {
  const { plate, base, text, inks, layout } = jacket(meta, look);
  const x = canvas.getContext('2d', { willReadFrequently: true });
  const w = 600, h = w * canvas.height / canvas.width, u = Math.min(w, h);
  x.save();
  x.scale(canvas.width / w, canvas.height / h);
  x.fillStyle = base;
  x.fillRect(0, 0, w, h);
  if (look?.backStyle === 'full') {
    // Extend the crop instead of stretching portraits and other square artwork.
    if (look?.coverStyle === 'museum' || ['frame', 'label', 'plaque', 'band'].includes(layout)) plate(x, w, h);
    else {
      const size = Math.max(w, h);
      x.translate((w - size) / 2, (h - size) / 2);
      plate(x, size, size);
    }
  } else {
    const low = look?.backStyle === 'foot';
    const framed = ['frame', 'label', 'plaque', 'band'].includes(layout);
    const r = u * (low ? 0.123 : 0.294);
    const cy = h * (low ? 0.75 : 0.5);
    x.strokeStyle = text;
    x.lineWidth = u * 0.003;
    if (framed) {
      const d = u * 0.045;
      x.strokeRect(d, d, w - 2 * d, h - 2 * d);
    }
    x.translate(w / 2, cy);
    x.beginPath();
    if (framed) x.rect(-r, -r, 2 * r, 2 * r);
    else x.arc(0, 0, r, 0, TAU);
    x.save();
    x.clip();
    x.translate(-r, -r);
    plate(x, 2 * r, 2 * r);
    x.restore();
    x.beginPath();
    if (framed) x.rect(-r, -r, 2 * r, 2 * r);
    else x.arc(0, 0, r, 0, TAU);
    x.stroke();
    if (!low) {
      for (const side of [-1, 1]) {
        const y = side * (r + u * 0.099);
        disk(x, 0, y, u * 0.012, inks[2]);
        x.fillStyle = text;
        for (const sign of [-1, 1]) x.fillRect(sign * u * 0.04, y, sign * u * 0.085, u * 0.0025);
      }
    }
  }
  x.restore();
  return canvas;
}

// Work along the arc of the case. Keep lettering on the flat part between the hinges.
export function drawModernSpine(canvas, meta, look = meta.look, faceRatio = 0.76) {
  const { title, author, font, base, text, inks, plate } = jacket(meta, look);
  const x = canvas.getContext('2d', { willReadFrequently: true });
  const h = 1000, w = h * canvas.width / canvas.height;
  const flat = Math.min(170, w * Math.min(1, faceRatio));
  const label = look?.spineStyle === 'mono', divided = look?.spineStyle === 'sans';
  x.save();
  x.scale(canvas.width / w, canvas.height / h);
  x.fillStyle = base;
  x.fillRect(0, 0, w, h);
  const height = Math.min(145, Math.max(83, w));
  x.save();
  x.beginPath();
  x.rect(0, 0, w, height);
  x.clip();
  const size = Math.max(w, height);
  x.translate((w - size) / 2, (height - size) / 2);
  plate(x, size, size);
  x.restore();
  x.fillStyle = inks[2];
  x.fillRect(0, height, w, 7);
  x.fillRect(0, h - 24, w, 24);
  x.fillStyle = inks[3];
  x.fillRect(0, h - 36, w, 12);
  const start = height + 40, end = h - 70;
  const split = start + (end - start) * (author ? 0.66 : 1);
  if (label) {
    x.fillStyle = text;
    x.fillRect(0, start, w, split - start);
  }
  if (divided) {
    x.fillStyle = text;
    for (const y of author ? [start, split, end] : [start, end]) {
      x.fillRect(0, y, w, 2);
      x.fillRect(0, y + 6, w, 2);
    }
  } else if (author && !label) disk(x, w / 2, split, Math.min(flat * 0.075, 8), inks[2]);
  x.translate(w / 2, 0);
  x.rotate(Math.PI / 2);
  const run = (value, type, a, b, max, color) => {
    const { lines, size } = fit(x, value, type, b - a - 38, flat * 0.93, max, flat > 85 ? 2 : 1);
    x.save();
    x.translate((a + b) / 2, 0);
    x.scale(size / 100, size / 100);
    x.fillStyle = color;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (const [i, line] of lines.entries()) x.fillText(line, 0, (i - (lines.length - 1) / 2) * 112);
    x.restore();
  };
  run(title, font, start, split, Math.min(72, flat * 0.72), label ? base : text);
  if (author) run(author, displayFont(look?.coverAuthorFont), split, end, Math.min(37, flat * 0.48), text);
  x.restore();
  return canvas;
}
