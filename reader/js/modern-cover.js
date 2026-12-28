// Original book jackets for the 3D shelf and its previews. See pdf/NOTICE.md for design references.
// Work in print coordinates so even a thumbnail gets the same line breaks and pattern.
import { hash01, rng } from './random.js';

export const MODERN_STYLES = [
  ['mosaic', 'פסיפס'],
  ['letter', 'אותיות דפוס'],
  ['waves', 'גלים'],
  ['orbit', 'מסלולים'],
];

// Paper, dark ink, spot colour and second ink. Each row pairs with two of the shelf's bindings.
const PALETTES = [
  { cloth: ['#7c1d25', '#b23a2e'], inks: ['#fff1d6', '#201c26', '#ef4026', '#2d51bd'] },
  { cloth: ['#571f30', '#4a3560'], inks: ['#f8dfcf', '#38172c', '#cf2355', '#f39732'] },
  { cloth: ['#1d2f52', '#2d5a8a'], inks: ['#f4edda', '#112448', '#224dc3', '#ff5937'] },
  { cloth: ['#567a8c', '#1f4a3d'], inks: ['#f4f4da', '#102f34', '#018579', '#ff6243'] },
  { cloth: ['#5f6b3a', '#93a08c'], inks: ['#f3edcf', '#192d24', '#49804a', '#f5aa29'] },
  { cloth: ['#c79b3b', '#b68a5c'], inks: ['#fff3d5', '#30203a', '#ec6028', '#ffbd24'] },
  { cloth: ['#6a4530', '#d8cfbc'], inks: ['#f7e9d6', '#342127', '#bd402f', '#26948b'] },
  { cloth: ['#8b8780', '#29292c'], inks: ['#fcf4dd', '#181a23', '#3633a7', '#fb635a'] },
];
const clean = value => String(value || '').slice(0, 1024).replace(/[_\s]+/g, ' ').trim().normalize();
const rtl = text => /[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(text.match(/\p{L}/u)?.[0] || '');
const TAU = Math.PI * 2;
const SANS = '700 100px "Assistant", Arial, sans-serif';
const SERIF = '700 100px "Frank Ruhl Libre", Georgia, serif';

export function modernStyle(meta, look = meta.look) {
  if (MODERN_STYLES.some(([key]) => look?.coverStyle === key)) return look.coverStyle;
  const author = clean(meta.author).split(',')[0].split(' ').at(-1);
  const series = (author || clean(meta.title)).toLowerCase();
  return MODERN_STYLES[Math.floor(hash01(series, 31) * MODERN_STYLES.length)][0];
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
function letter(x, w, h, [paper, ink, spot, second], random, title) {
  const glyph = (title.match(/[\p{L}\p{N}]/u)?.[0] || '✳').toUpperCase();
  x.fillStyle = spot;
  x.fillRect(0, 0, w, h);
  x.save();
  x.font = SANS;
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

const designs = { mosaic, letter, waves, orbit };
export function drawModernCover(canvas, meta, look = meta.look) {
  const title = clean(meta.title) || clean(meta.fileName) || 'Untitled';
  const author = clean(meta.author);
  const style = modernStyle(meta, look);
  const random = rng(hash01(title + '|' + author, meta.pages || 0));
  const palette = PALETTES.find(p => p.cloth.includes(look?.cloth)) || PALETTES[Math.floor(hash01(title) * PALETTES.length)];
  const inks = palette.inks;
  const [paper, ink] = inks;
  const dark = style === 'orbit';
  const band = style === 'waves';
  const x = canvas.getContext('2d', { willReadFrequently: true });
  const w = 600, h = w * canvas.height / canvas.width;
  const wide = w > h * 1.05;
  const unit = wide ? Math.min(w * 0.55, h) : w;
  const margin = unit * (dark ? 0.1 : 0.077);
  const panelW = wide ? w * 0.54 : w;
  const room = panelW - 2 * margin;
  const reverse = rtl(title);
  x.save();
  x.scale(canvas.width / w, canvas.height / h);
  x.fillStyle = dark ? ink : paper;
  x.fillRect(0, 0, w, h);
  const by = author && fit(x, author, SANS, room, unit * 0.14, unit * 0.056, 2);
  const byH = by ? (by.lines.length * by.size * 1.12 + unit * 0.068) : 0;
  const main = fit(x, title, dark ? SERIF : SANS, room,
    (wide ? h : h * 0.61) - margin * 2 - byH, unit * (dark ? 0.121 : 0.145), 5);
  const textH = main.size * main.lines.length * 1.12 + byH;
  const panelH = wide ? h : Math.max(textH + 2 * margin, Math.min(0.38 * h, 0.57 * w));
  const left = wide && reverse ? w - panelW : 0;
  const top = wide || style === 'letter' ? 0 : band ? (h - panelH) / 2 : h - panelH;
  const artH = wide || band ? h : h - panelH;
  const artW = wide ? w - panelW : w;
  x.save();
  x.translate(wide && !reverse ? panelW : 0, !wide && style === 'letter' ? panelH : 0);
  x.beginPath();
  x.rect(0, 0, artW, artH);
  x.clip();
  designs[style](x, artW, artH, inks, random, title, meta.pages || 0);
  x.restore();

  x.fillStyle = dark ? ink : paper;
  x.fillRect(left, top, panelW, panelH);
  x.fillStyle = dark ? paper : ink;
  if (dark) {
    x.strokeStyle = paper;
    x.lineWidth = unit * 0.003;
    const d = unit * 0.045;
    x.strokeRect(d, d, w - 2 * d, h - 2 * d);
  }
  let y = top + (panelH - textH) / 2;
  const put = ({ lines, size, font }, text) => {
    x.font = font;
    x.direction = rtl(text) ? 'rtl' : 'ltr';
    x.textAlign = dark ? 'center' : reverse ? 'right' : 'left';
    const anchor = left + (dark ? panelW / 2 : reverse ? panelW - margin : margin);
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
    const rule = dark ? unit * 0.12 : room;
    x.fillRect(left + (panelW - rule) / 2, y + unit * 0.034, rule, unit * 0.004);
    y += unit * 0.068;
    put(by, author);
  }
  x.restore();
  return canvas;
}
