const marks = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g;
export function matcher(query, options) {
  if (options.nikud) query = query.replace(marks, "");
  if (!options.regex) query = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (options.word) query = "(?<![\\p{L}\\p{N}\\p{M}])(?:" + query + ")(?![\\p{L}\\p{N}\\p{M}])";
  return new RegExp(query, options.case ? "gu" : "giu");
}
export function matches(text, re, nikud) {
  const offsets = [], plain = nikud ? text.replace(marks, "") : text;
  if (nikud) for (let i=0;i<text.length;i++) {
    if (!text[i].match(marks)) offsets.push(i);
  }
  offsets.push(text.length);
  return [...plain.matchAll(re)].filter(m => m[0].length).map(m => {
    const end = m.index + m[0].length;
    return {from: nikud ? offsets[m.index] : m.index, to: nikud ? offsets[end] : end, groups:m};
  });
}
