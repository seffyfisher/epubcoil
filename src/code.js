import { esc } from "./model";
export function highlight(source) {
  return source
    .split(/(<[^>]*>|[{}]|\/\*[\s\S]*?\*\/)/g)
    .map((token, i) => (i % 2 ? "<b>" + esc(token) + "</b>" : esc(token)))
    .join("");
}
// Only local, flat declaration rules are supported in the custom book sheet.
export function validCSS(source) {
  if (source.length > 65536 || /[@\\<>]|url\s*\(|image-set\s*\(/i.test(source))
    return false;
  const css = source.replace(/\/\*[\s\S]*?\*\//g, "").trim();
  if (!css) return true;
  const rules = css.matchAll(/([^{}]+)\{([^{}]*)\}/g);
  let end = 0;
  for (const match of rules) {
    if (match.index !== end || !match[1].trim()) return false;
    try {
      document.querySelector(match[1].trim());
    } catch {
      return false;
    }
    for (const declaration of match[2].split(";").filter((d) => d.trim())) {
      const colon = declaration.indexOf(":");
      if (
        colon < 1 ||
        !CSS.supports(
          declaration.slice(0, colon).trim(),
          declaration.slice(colon + 1).trim(),
        )
      )
        return false;
    }
    end = match.index + match[0].length;
  }
  return end === css.length;
}
export async function codePanel({ book, zip, show, mark, proof }) {
  const files = Object.keys(zip.files)
    .filter((name) => /\.(xhtml|css|opf)$/.test(name))
    .sort();
  show(
    "תצוגת קוד",
    '<label>קובץ בספר<select id="source-file" dir="ltr">' +
      files.map((f) => "<option>" + esc(f) + "</option>").join("") +
      '</select></label><pre dir="ltr" id="source-code"></pre><label>גיליון סגנון אישי<textarea id="custom-css" dir="ltr" spellcheck="false"></textarea></label><small role="status" id="css-result"></small><section class="proof"><div class="bookpage" inert></div></section>',
  );
  const select = document.querySelector("#source-file"),
    pre = document.querySelector("#source-code"),
    input = document.querySelector("#custom-css");
  const sources = new Map(
    await Promise.all(
      files.map(async (f) => [f, await zip.file(f).async("string")]),
    ),
  );
  const cssFile = files.find((f) => f.endsWith(".css"));
  const base = (sources.get(cssFile) || "").slice(
    0,
    book.customCSS ? -(book.customCSS.length + 1) : undefined,
  );
  function paint() {
    pre.innerHTML = highlight(sources.get(select.value));
  }
  select.onchange = paint;
  paint();
  input.value = book.customCSS || "";
  proof();
  input.oninput = () => {
    const valid = validCSS(input.value);
    document.querySelector("#css-result").textContent = valid
      ? "הסגנון נשמר"
      : "כלל CSS אינו תקין או מפנה למשאב חיצוני";
    input.setAttribute("aria-invalid", String(!valid));
    if (valid) {
      book.customCSS = input.value;
      mark();
      sources.set(cssFile, base + "\n" + input.value);
      paint();
      proof();
    }
  };
}
