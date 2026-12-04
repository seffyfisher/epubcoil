import {presetFor} from "./presets";
import { esc } from "./model";

export function renderChapter(body,preset) {
  const notes = [];
  function render(n) {
    if (n.nodeType === 3)
      return esc(n.nodeValue).replaceAll("\u00a0", "&#160;");
    if (n.nodeType !== 1) return "";
    if (n.hasAttribute("data-note")) {
      const j = notes.push(n.dataset.note);
      return `<a epub:type="noteref" href="#fn${j}" id="fnref${j}">${j}</a>`;
    }
    const tag = n.localName,
      inner = Array.from(n.childNodes, render).join("");
    if (tag === "hr") return `<p class="scene">${presetFor(preset).ornament}</p>`;
    if (tag === "br") return "<br/>";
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
    ].includes(tag)
      ? "<" + tag + ">" + inner + "</" + tag + ">"
      : inner;
  }
  return { html: render(body), notes };
}
