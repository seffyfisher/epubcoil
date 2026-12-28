import { DEFAULT_SETTINGS, getSettings } from '../../js/storage.js';
import { FONT_STACK_MAP, THEME_PALETTES, resolveEffectiveTheme } from '../../js/settings.js';

export const ranges = {
  fontSize: [75, 160, 5], lineHeight: [1.2, 2.4, 0.1], paragraphSpacing: [0, 2, 0.1],
  wordSpacing: [0, 0.5, 0.05], letterSpacing: [0, 0.12, 0.01],
  margins: [0, 80, 4], maxWidth: [480, 1100, 20],
};
export const defaults = {
  font: 'default', fontSize: 100, lineHeight: 1.7, paragraphSpacing: 0.7, wordSpacing: 0,
  letterSpacing: 0, margins: 32, maxWidth: 720, justify: false, hyphenate: false,
};
const viewDefaults = {
  theme: 'auto', columns: 'auto', wakeLock: false, footerPage: true, footerPercent: true,
  footerChapter: false, footerPagesLeft: true,
};

export function layoutFor(input = {}) {
  const layout = { ...defaults };
  if (Object.hasOwn(FONT_STACK_MAP, input.font)) layout.font = input.font;
  for (const [k, [min, max]] of Object.entries(ranges)) {
    if (Number.isFinite(input[k])) layout[k] = Math.max(min, Math.min(max, input[k]));
  }
  layout.justify = input.justify === true;
  layout.hyphenate = input.hyphenate === true;
  return layout;
}

export function readingOptions() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem('folio.reading')) || getSettings(); }
  catch { saved = DEFAULT_SETTINGS; }
  const opts = layoutFor(saved);
  for (const [k, value] of Object.entries(viewDefaults)) {
    opts[k] = typeof saved[k] === typeof value ? saved[k] : value;
  }
  if (!['auto', '1', '2'].includes(opts.columns)) opts.columns = 'auto';
  if (!['auto', ...Object.keys(THEME_PALETTES)].includes(opts.theme)) opts.theme = 'auto';
  return opts;
}

export const canTypeset = meta => ['epub','md','txt','html','doc','docx','odt','rtf','fb2'].includes(meta?.sourceFormat);
export const themeFor = options => THEME_PALETTES[resolveEffectiveTheme(options.theme)];
export const fontFor = options => FONT_STACK_MAP[options.font] || FONT_STACK_MAP.frank;
