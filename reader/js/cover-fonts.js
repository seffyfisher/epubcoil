// Hebrew display faces. Isolate these names from the interface and reading preferences.
export const COVER_FONTS = [
  ['assistant', 'אסיסטנט', 700],
  ['frank-ruhl-libre', 'פרנק ריהל', 700],
  ['david-libre', 'דוד ליברה', 700],
  ['noto-serif-hebrew', 'נוטו סריף', 700],
  ['heebo', 'היבו', 700],
  ['suezone', 'סואץ', 400],
  ['karantina', 'קרנטינה', 700],
  ['gveretlevin', 'גברת לוין', 400],
  ['secularone', 'סקולר', 400],
  ['fredoka', 'פרדוקה', 700],
  ['bellefair', 'בלפייר', 400],
  ['solitreo', 'סוליטריאו', 400],
  ['miriamlibre', 'מרים ליברה', 700],
  ['amaticsc', 'אמטיק', 700],
  ['rubiklines', 'רוביק קווים', 400],
  ['rubikbubbles', 'רוביק בועות', 400],
];

export function displayFont(id) {
  const face = COVER_FONTS.find(([key]) => key === id) || COVER_FONTS[0];
  return `${face[2]} 100px "Jacket-${face[0]}", Arial, sans-serif`;
}

let ready;
export function loadCoverFonts(embedded = null) {
  // The portable designer embeds these same files as data URLs.
  const load = async (name, file, weight, unicodeRange) => {
    const url = embedded ? embedded[file] : new URL('../fonts/' + file + '.woff2', import.meta.url);
    const face = new FontFace('Jacket-' + name, `url("${url}")`, { weight: String(weight), unicodeRange });
    document.fonts.add(face);
    await face.load();
  };
  ready ??= Promise.allSettled(COVER_FONTS.flatMap(([name, , weight]) => {
    if (!['assistant', 'frank-ruhl-libre', 'david-libre', 'noto-serif-hebrew', 'heebo'].includes(name)) {
      return [load(name, name, weight, 'U+0-10FFFF')];
    }
    return [
      load(name, name + '-hebrew-700-normal', weight, 'U+0590-05FF, U+FB1D-FB4F'),
      load(name, name + '-latin-700-normal', weight, 'U+0000-00FF, U+2000-206F'),
    ];
  }));
  return ready;
}
