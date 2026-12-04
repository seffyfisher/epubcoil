import { renderChapter } from "./chapter-render";
import {presetCSS} from "./presets";
import JSZip from "jszip";
import { esc } from "./model";
export async function packageBook(book, chapters, cover, fontData, license) {
  const zip = new JSZip(),
    put = (n, s) => zip.file(n, s, { createFolders: false }),
    add = (n, s, o) => zip.file("OEBPS/" + n, s, { createFolders: false, ...o });
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  put(
    "META-INF/container.xml",
    '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  );
  const title = esc(book.title),
    lang = esc(book.language || "he"),
    id = "urn:uuid:" + book.id;
  const page = (t, body) =>
    `<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}" dir="rtl"><head><title>${t}</title><link rel="stylesheet" href="book.css" type="text/css"/></head><body>${body}</body></html>`;
  let manifest = "",
    spine = "";
  function item(id, href, type, prop = "") {
    manifest += `<item id="${id}" href="${href}" media-type="${type}" ${prop ? 'properties="' + prop + '"' : ""}/>`;
  }
  item("css", "book.css", "text/css");
  item("nav", "nav.xhtml", "application/xhtml+xml", "nav");
  item("ncx", "toc.ncx", "application/x-dtbncx+xml");
  if (license) put("META-INF/font-license.txt", license);
  if (fontData) {
    add("font.woff2", fontData);
    item("font", "font.woff2", "font/woff2");
  }
  add(
    "book.css",
    (fontData ? "@font-face{font-family:Writing;src:url(font.woff2)}" : "") +
      `body{font-family:Writing,${book.preset === "עיון" ? "sans-serif" : "serif"};line-height:1.8;margin:5%}p{margin:0 0 ${book.preset === "מינימלי" ? "1em" : ".5em"}}h1{margin-top:12%}img{max-width:100%;height:auto}table{border-collapse:collapse;margin:1em 0;width:100%}td,th{border:1px solid #999;padding:.3em .5em;vertical-align:top}td p,th p{margin:0}.scene{text-align:center}`+presetCSS(book.preset)+(book.customCSS?"\n"+book.customCSS:""),
  );
  let coverBody;
  if (cover) {
    const path = cover.type === "image/png" ? "cover.png" : "cover.jpg";
    add(path, new Uint8Array(await cover.arrayBuffer()));
    item("cover-image", path, cover.type, "cover-image");
    coverBody = '<img src="' + path + '" alt="כריכה"/>';
  } else {
    add(
      "cover.svg",
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="840" viewBox="0 0 600 840"><title>${title}</title><rect width="600" height="840" fill="#345448"/><rect x="22" y="22" width="556" height="796" fill="none" stroke="#c6ad80"/><g text-anchor="middle" direction="rtl" fill="#f3ead7" font-family="serif"><text x="300" y="395" font-size="40">${title}</text><text x="300" y="455" font-size="22">${esc(book.subtitle)}</text></g></svg>`,
    );
    item("cover-image", "cover.svg", "image/svg+xml", "cover-image");
    coverBody = '<img src="cover.svg" alt="' + title + '"/>';
  }
  add("cover.xhtml", page(title, coverBody));
  item("cover", "cover.xhtml", "application/xhtml+xml");
  spine = '<itemref idref="cover"/>';
  let toc = "",
    ncx = "";
  const images = [];
  chapters.forEach((c, i) => {
    const file = "chapter" + (i + 1) + ".xhtml",
      t = esc(c.title || "פרק");
    const before = images.length;
    const { html: body, notes } = renderChapter(
      new DOMParser().parseFromString(c.html, "text/html").body,book.preset,images,
    );
    for (const [k, img] of images.slice(before).entries()) {
      add(img.href, img.data, { base64: true });
      item("img" + (before + k + 1), img.href, img.type);
    }
    add(
      file,
      page(
        t,
        "<h1>" +
          t +
          "</h1>" +
          body +
          notes
            .map(
              (n, k) =>
                `<aside epub:type="footnote" role="doc-footnote" id="fn${k + 1}"><p><a role="doc-backlink" href="#fnref${k + 1}">${k + 1}</a> ${esc(n)}</p></aside>`,
            )
            .join(""),
      ),
    );
    item("ch" + i, file, "application/xhtml+xml");
    spine += '<itemref idref="ch' + i + '"/>';
    toc += '<li><a href="' + file + '">' + t + "</a></li>";
    ncx += `<navPoint id="ch${i}" playOrder="${i + 1}"><navLabel><text>${t}</text></navLabel><content src="${file}"/></navPoint>`;
  });
  add(
    "nav.xhtml",
    page(
      "תוכן העניינים",
      '<nav epub:type="toc" role="doc-toc" aria-label="תוכן העניינים"><h1>תוכן העניינים</h1><ol>' +
        toc +
        '</ol></nav><nav epub:type="landmarks" aria-label="ציוני דרך"><h2>ציוני דרך</h2><ol><li><a epub:type="cover" href="cover.xhtml">כריכה</a></li><li><a epub:type="bodymatter" href="chapter1.xhtml">תחילת הספר</a></li></ol></nav>',
    ),
  );
  add(
    "toc.ncx",
    `<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${id}"/></head><docTitle><text>${title}</text></docTitle><navMap>${ncx}</navMap></ncx>`,
  );
  add(
    "content.opf",
    `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="${lang}" dir="rtl"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${id}</dc:identifier><dc:title id="title">${title}</dc:title>${book.subtitle ? '<meta refines="#title" property="title-type">main</meta><dc:title id="subtitle">' + esc(book.subtitle) + '</dc:title><meta refines="#subtitle" property="title-type">subtitle</meta>' : ""}<dc:language>${lang}</dc:language><dc:creator>${esc(book.author || "ללא שם")}</dc:creator>${["description", "publisher", "date"].map((k) => (book[k] ? "<dc:" + k + ">" + esc(book[k]) + "</dc:" + k + ">" : "")).join("")}${book.isbn ? "<dc:identifier>" + esc(book.isbn) + "</dc:identifier>" : ""}<meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d{3}Z$/, "Z")}</meta><meta name="cover" content="cover-image"/>${a11yMeta(images.length > 0)}</metadata><manifest>${manifest}</manifest><spine toc="ncx" page-progression-direction="rtl">${spine}</spine></package>`,
  );
  return zip;
}
// EPUB Accessibility 1.1 discovery metadata (checked by DAISY Ace).
function a11yMeta(pictures) {
  const m = (p, v) => `<meta property="schema:${p}">${v}</meta>`;
  return (
    m("accessMode", "textual") + (pictures ? m("accessMode", "visual") : "") +
    m("accessModeSufficient", "textual") +
    ["structuralNavigation", "tableOfContents", "readingOrder", "displayTransformability", ...(pictures ? ["alternativeText"] : [])].map((f) => m("accessibilityFeature", f)).join("") +
    m("accessibilityHazard", "none") +
    m("accessibilitySummary", "ספר דיגיטלי בעברית עם תוכן עניינים, ניווט לפי פרקים והערות שוליים מקושרות. הטקסט ניתן להגדלה ולשינוי גופן.")
  );
}
export async function buildEpub(...args){
  const zip=await packageBook(...args);
  return zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    mimeType: "application/epub+zip",
  });
}
