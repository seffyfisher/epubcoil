export const FONTS = {
  caps: '"Folio Caps", "Folio Serif", "Frank Ruhl Libre", Georgia, serif',
  serif: '"Folio Serif", "Frank Ruhl Libre", "Iowan Old Style", Georgia, serif',
};

// Binding cloths, sampled from the kinds of colours seen on the reference shelf.
export const CLOTH_NAMES = {
  '#7c1d25': 'אדום מרוקו',
  '#b23a2e': 'אדום ורמיליון',
  '#571f30': 'בורדו',
  '#4a3560': 'חציל',
  '#1d2f52': 'כחול נייבי',
  '#2d5a8a': 'כחול קובלט',
  '#567a8c': 'כחול צפחה',
  '#1f4a3d': 'ירוק בקבוק',
  '#5f6b3a': 'ירוק טחב',
  '#93a08c': 'ירוק מרווה',
  '#c79b3b': 'אוכרה',
  '#b68a5c': 'חום בהיר',
  '#6a4530': 'חום ערמונים',
  '#d8cfbc': 'פשתן',
  '#8b8780': 'אפור',
  '#29292c': 'שחור',
};
export const CLOTHS = Object.keys(CLOTH_NAMES);

// ---------------------------------------------------------------- colour helpers
export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const BACK_STYLES = [['seal', 'עיטור מרכזי'], ['full', 'איור גדול'], ['foot', 'עיטור תחתון']];
export const FOILS = [['', 'אוטומטי'], ['#d9ab5f', 'זהב'], ['#e2c48a', 'זהב בהיר'], ['#f0ece2', 'שנהב'],
  ['#1d1b19', 'דיו שחור'], ['#7a1f2b', 'דיו ארגמן'], ['#1f3b7a', 'דיו כחול']];
