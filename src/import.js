import { chapter, esc } from "./model";
export function mapped(html, id) {
  const doc = new DOMParser().parseFromString(html, "text/html"),
    notes = new Map();
  for (const li of doc.querySelectorAll("li[id]")) {
    if (!/^(footnote|endnote)-/.test(li.id)) continue;
    li.querySelectorAll('a[href^="#"]').forEach((a) => a.remove());
    notes.set(li.id, li.textContent.trim());
    const list = li.parentNode;
    li.remove();
    if (!list.children.length) list.remove();
  }
  for (const a of doc.querySelectorAll('a[href^="#"]')) {
    const note = notes.get(a.hash.slice(1));
    if (note !== undefined) {
      const span = doc.createElement("span");
      span.dataset.note = note;
      (a.parentElement.tagName === "SUP" ? a.parentElement : a).replaceWith(
        span,
      );
    }
  }
  const chapters = [];
  let current;
  for (const el of doc.body.children) {
    if (el.tagName === "H1") {
      current = chapter(id, el.textContent, "");
      chapters.push(current);
    } else {
      if (!current) {
        current = chapter(id, "פרק ראשון", "");
        chapters.push(current);
      }
      current.html += el.outerHTML;
    }
  }
  return chapters.length ? chapters : [chapter(id)];
}
export async function importFile(file, id) {
  if (/\.docx$/i.test(file.name)) {
    const mammoth = (await import("mammoth/mammoth.browser")).default;
    return mapped(
      (
        await mammoth.convertToHtml(
          { arrayBuffer: await file.arrayBuffer() },
          { styleMap: ["p[style-name='Title'] => h1:fresh"] },
        )
      ).value,
      id,
    );
  }
  return mapped(
    (await file.text())
      .split(/\r?\n/)
      .map((line) =>
        /^#\s/.test(line)
          ? "<h1>" + esc(line.slice(2)) + "</h1>"
          : "<p>" + esc(line) + "</p>",
      )
      .join(""),
    id,
  );
}
