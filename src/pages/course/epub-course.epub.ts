import { getCollection } from "astro:content";
import type { APIRoute } from "astro";
import { readFile } from "node:fs/promises";
import { parseFragment, type DefaultTreeAdapterMap } from "parse5";
import JSZip from "jszip";
import { levels, stages, stageFor, stepLabel } from "../../lib/course";
import { articlePath } from "../../lib/links";

const xml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const title = "EPUB מאפס למאה";
const document = (name: string, content: string) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="he" lang="he" dir="rtl">
<head><title>${xml(name)}</title><link rel="stylesheet" type="text/css" href="book.css"/></head>
<body>${content}</body></html>`;

// Convert the actual lesson HTML into well-formed XHTML. Flatten syntax-highlighter
// spans so readers can choose their own colours. Keep the literal code text.
type Node = DefaultTreeAdapterMap["childNode"];
function xhtml(node: Node): string {
  if ("value" in node) return xml(node.value);
  if (!("tagName" in node)) return "";
  const tag = node.tagName;
  const attr = (key: string) => node.attrs.find(a => a.name === key)?.value;
  const children = node.childNodes.map(xhtml).join("");
  if (tag === "span") return children;
  if (tag === "br") return "<br/>";
  if (tag === "a") {
    if (attr("class") === "heading-anchor") return "";
    const href = new URL(attr("href")!, "https://epub.co.il/");
    return `<a href="${xml(href.href)}">${children}</a>`;
  }
  const dir = ["pre", "code"].includes(tag) ? ' dir="ltr"' : "";
  const scope = tag === "th" ? ' scope="col"' : "";
  return `<${tag}${dir}${scope}>${children}</${tag}>`;
}

export const GET: APIRoute = async () => {
  const lessons = (await getCollection("articles", ({data}) => !data.draft && !!data.courseStep))
    .sort((a,b) => a.data.courseStep! - b.data.courseStep!);
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  zip.file("META-INF/container.xml", await readFile("src/course/harbor/META-INF/container.xml"));
  const book = zip.folder("EPUB")!;
  book.file("cover.png", await readFile("src/course/course-cover.png"));
  book.file("book.css", await readFile("src/course/course.css"));
  const list: string[] = [];
  const chapter = (id: string, name: string, body: string) => {
    book.file(id + ".xhtml", document(name, body));
    list.push(id);
  };
  chapter("start", title, `<section epub:type="titlepage"><h1>${title}</h1>
    <p>ארבעים שיעורי עומק · epub.co.il</p>
    <p>בכל שיעור תמצאו משימה שאפשר לנסות. למפגש ראשון עם הסיפור, עברו ל<a href="one.xhtml">״האור בנמל״</a> שבסוף הספר. כדי לבדוק את קובצי התרגול עצמם הורידו את <a href="https://epub.co.il/course/harbor.epub">ספר התרגול הנפרד</a> ואת <a href="https://epub.co.il/course/harbor-source.zip">קובצי המקור שלו</a> לפני היציאה לדרך.</p>
    <p>הפרקים, הקוד והסיפור זמינים לקריאה ללא רשת. קישורי ההורדה והמקורות נפתחים באינטרנט.</p>
    <a href="nav.xhtml">לתוכן העניינים</a></section>`);
  const groups = stages.map(() => [] as string[]);
  for (const lesson of lessons) {
    const {data, rendered} = lesson;
    if (!rendered?.html) throw Error("Missing course text: " + lesson.id);
    const step = data.courseStep!;
    const id = "lesson-" + stepLabel(step);
    const name = step + ". " + data.title;
    const html = parseFragment(rendered.html).childNodes.map(xhtml).join("");
    const refs = data.sources.map(source =>
      `<li><a href="${xml(source.url)}">${xml(source.title)}</a></li>`).join("");
    chapter(id, name, `<section epub:type="chapter"><p class="level">${data.level} · שיעור ${step}</p>
      <h1>${xml(data.title)}</h1><p class="answer">${xml(data.answer).replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>')}</p>
      ${html}<h2>מקורות</h2><ul>${refs}</ul>
      <p><a href="nav.xhtml">תוכן העניינים</a> · <a href="https://epub.co.il${articlePath(lesson)}">השיעור באתר</a></p></section>`);
    groups[stageFor(step)].push(`<li><a href="${id}.xhtml">${xml(name)}</a></li>`);
  }
  const toc = groups.map((items,i) =>
    `<li><span>${levels[i]} · ${stages[i].title}</span><ol>${items.join("")}</ol></li>`).join("");
  for (const id of ["one", "two"]) {
    const story = await readFile("src/course/harbor/EPUB/text/" + id + ".xhtml", "utf8");
    book.file(id + ".xhtml", story.replace("../styles/book.css","book.css"));
    list.push(id);
  }
  book.file("nav.xhtml", document("תוכן העניינים", `<nav epub:type="toc"><h1>תוכן העניינים</h1>
    <ol><li><a href="start.xhtml">איך להשתמש בקורס</a></li>${toc}
    <li><span>ספר התרגול · האור בנמל</span><ol><li><a href="one.xhtml">המפתח</a></li><li><a href="two.xhtml">האור</a></li></ol></li></ol></nav>`));
  const modified = new Date(Math.max(...lessons.map(l=>l.data.updated.getTime()))).toISOString().replace(".000Z","Z");
  book.file("package.opf", `<?xml version="1.0" encoding="UTF-8"?>
    <package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="he" dir="rtl">
    <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
      <dc:identifier id="id">https://epub.co.il/course/epub-course.epub</dc:identifier>
      <dc:title>${title}</dc:title><dc:creator>epub.co.il</dc:creator><dc:language>he</dc:language>
      <meta property="dcterms:modified">${modified}</meta>
    </metadata>
    <manifest>
      <item id="cover" href="cover.png" media-type="image/png" properties="cover-image"/>
      <item id="css" href="book.css" media-type="text/css"/>
      <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
      ${list.map(id=>`<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"/>`).join("\n")}
    </manifest><spine page-progression-direction="rtl">
      <itemref idref="start"/><itemref idref="nav"/>
      ${list.slice(1).map(id=>`<itemref idref="${id}"/>`).join("\n")}
    </spine></package>`);
  // Avoid changing the archive on every unrelated site build.
  zip.forEach((_, file) => { file.date = new Date(modified); });
  return new Response(await zip.generateAsync({type:"arraybuffer",compression:"DEFLATE"}), {
    headers: {"Content-Type":"application/epub+zip", "Content-Disposition":'attachment; filename="epub-course.epub"'},
  });
};
