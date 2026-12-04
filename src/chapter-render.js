import {presetFor} from "./presets";
import { esc } from "./model";

const imageTypes = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" };
/** Renders manuscript HTML to EPUB XHTML. When `images` is an array, embedded
 * data: pictures are collected into it and referenced as package files. */
export function renderChapter(body,preset,images) {
  const notes = [];
  function render(n) {
    if (n.nodeType === 3)
      return esc(n.nodeValue).replaceAll("\u00a0", "&#160;");
    if (n.nodeType !== 1) return "";
    if (n.hasAttribute("data-note")) {
      const j = notes.push(n.dataset.note);
      return `<a epub:type="noteref" role="doc-noteref" href="#fn${j}" id="fnref${j}">${j}</a>`;
    }
    const tag = n.localName,
      inner = Array.from(n.childNodes, render).join("");
    if (tag === "hr") return `<p class="scene">${presetFor(preset).ornament}</p>`;
    if (tag === "br") return "<br/>";
    if (tag === "img") {
      const src = n.getAttribute("src") || "", alt = esc(n.getAttribute("alt") || "");
      const m = /^data:(image\/[a-z+]+);base64,(.*)$/s.exec(src);
      if (!m || !imageTypes[m[1]]) return "";
      if (!images) return `<img src="${esc(src)}" alt="${alt}"/>`;
      const href = "images/image" + (images.length + 1) + "." + imageTypes[m[1]];
      images.push({ href, type: m[1], data: m[2] });
      return `<img src="${href}" alt="${alt}"/>`;
    }
    if (["td", "th"].includes(tag)) {
      const span = ["colspan", "rowspan"].map((a) => { const v = Number(n.getAttribute(a)); return v > 1 ? ` ${a}="${v}"` : ""; }).join("");
      return "<" + tag + span + ">" + inner + "</" + tag + ">";
    }
    if (tag === "table") return "<table>" + inner + "</table>";
    if (tag === "a" && /^(https?:|mailto:)/i.test(n.getAttribute("href") || ""))
      return '<a href="' + esc(n.getAttribute("href")) + '">' + inner + "</a>";
    if(tag==="p" && ["opening","letter"].includes(n.dataset.role))return `<p class="${n.dataset.role}">${inner}</p>`;
    return [
      "p",
      "h2",
      "h3",
      "ul",
      "ol",
      "li",
      "strong",
      "em",
      "blockquote",
      "b",
      "i",
      "sub",
      "sup",
      "thead",
      "tbody",
      "tr",
    ].includes(tag)
      ? "<" + tag + ">" + inner + "</" + tag + ">"
      : inner;
  }
  return { html: render(body), notes };
}
