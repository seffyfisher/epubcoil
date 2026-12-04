import { chapter, esc } from "./model";
export function mapped(html, id) {
  const doc = new DOMParser().parseFromString(html, "text/html"),
    notes = new Map();
  for (const img of doc.querySelectorAll("img:not([src]),img[src='']")) img.remove();
  for (const h of doc.querySelectorAll("h1.doc-title")) { h.removeAttribute("class"); h.dataset.title = ""; }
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
  // Empty bookmark anchors (pandoc, Google Docs) are not content.
  for (const a of doc.querySelectorAll("a[id]:not([href])")) if (!a.textContent.trim()) a.remove();
  const blank = (el) => !el.textContent.trim() && !el.querySelector("img,table,hr") && !/^(IMG|TABLE|HR)$/.test(el.tagName);
  let title = "";
  const chapters = [];
  let current;
  for (const el of doc.body.children) {
    if (!current && blank(el)) continue;
    if (el.tagName === "H1" && el.dataset.title !== undefined && !current && !title) {
      title = el.textContent.trim();
      continue;
    }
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
  if (!chapters.length && title) chapters.push(chapter(id, title, ""));
  const result = chapters.length ? chapters : [chapter(id)];
  if (title && chapters[0]?.title !== title) result.bookTitle = title;
  return result;
}
export async function importFile(file, id) {
  if (/\.docx$/i.test(file.name)) {
    const mammoth = (await import("mammoth/mammoth.browser")).default;
    return mapped(
      (
        await mammoth.convertToHtml(
          { arrayBuffer: await file.arrayBuffer() },
          {
            styleMap: ["p[style-name='Title'] => h1.doc-title:fresh"],
            convertImage: mammoth.images.imgElement(shrinkImage),
          },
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

/** Keeps imported pictures small enough to sync (one chapter record is capped
 * at 1.5 MB): anything wider than 1600px or heavier than 400 KB is redrawn
 * as JPEG. */
async function shrinkImage(image) {
  const type = image.contentType;
  const b64 = await image.read("base64");
  const src = "data:" + type + ";base64," + b64;
  if (!/^image\/(png|jpeg|gif|webp)$/.test(type)) return { src: "" };
  if (b64.length * 0.75 < 400000 || typeof createImageBitmap !== "function") return { src };
  try {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type }));
    const scale = Math.min(1, 1600 / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { src: canvas.toDataURL("image/jpeg", 0.82) };
  } catch { return { src }; }
}
