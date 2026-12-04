import { Editor, Node, Extension, generateJSON } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { closeHistory } from "@tiptap/pm/history";
import { smart, maqaf } from "./model";
const note = Node.create({
  name: "footnote",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes() {
    return { text: { default: "", parseHTML: (e) => e.dataset.note } };
  },
  parseHTML() {
    return [{ tag: "span[data-note]" }];
  },
  renderHTML({ node }) {
    return [
      "span",
      {
        "data-note": node.attrs.text,
        class: "footnote",
        role: "button",
        tabindex: "0",
        "aria-label": "עריכת הערת שוליים",
      },
      "",
    ];
  },
});
const paragraphRoles = Extension.create({
  name: "paragraphRoles",
  addGlobalAttributes() {
    return [
      {
        // Every text block resolves its own direction (Hebrew paragraph, English
        // quote), rendered straight from the schema.
        types: ["paragraph", "heading"],
        attributes: {
          dir: {
            default: "auto",
            parseHTML: () => "auto",
            renderHTML: () => ({ dir: "auto" }),
          },
        },
      },
      {
        types: ["paragraph"],
        attributes: {
          role: {
            default: null,
            parseHTML: (el) => el.dataset.role || null,
            renderHTML: (attrs) =>
              attrs.role ? { "data-role": attrs.role } : {},
          },
        },
      },
    ];
  },
});
const manuscriptExtensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    link: { openOnClick: false },
  }),
  // Imported manuscripts carry pictures and tables; without these nodes the
  // first edit of such a chapter silently dropped them.
  Image.configure({ allowBase64: true }),
  TableKit.configure({ table: { resizable: false } }),
  note,
  paragraphRoles,
];
export const chapterContentJSON = (html) =>
  generateJSON(html, manuscriptExtensions);
export function mountEditor(element, content, prefs, events) {
  const keyboard = Extension.create({
    name: "writing",
    priority: 200,
    addKeyboardShortcuts() {
      return {
        "Alt--": () => this.editor.commands.insertContent(maqaf),
        "Mod-Alt-f": () => {
          events.note();
          return true;
        },
      };
    },
    addProseMirrorPlugins() {
      let undo = null;
      return [
        new Plugin({
          props: {
            decorations(state) {
              // One decoration only: a set with a node decoration per block made
              // ProseMirror's per-child lookup quadratic (~100 ms per keystroke at
              // 1,200 paragraphs). Bidi direction is a schema attribute instead.
              const active = state.selection.$from;
              if (active.depth < 1) return null;
              const start = active.before(1);
              return DecorationSet.create(state.doc, [
                Decoration.node(start, start + active.node(1).nodeSize, { class: "current" }),
              ]);
            },
            handleTextInput(view, from, to, ch) {
              undo = null;
              if (!prefs.smart) return false;
              const pos = view.state.doc.resolve(from),
                before = pos.parent.textBetween(0, pos.parentOffset),
                after = pos.parent.textBetween(
                  pos.parentOffset,
                  pos.parent.content.size,
                );
              const r = smart(before, ch, after, prefs.quotes);
              if (!r) return false;
              const start = from - r[0];
              view.dispatch(
                closeHistory(view.state.tr).insertText(r[1], start, to),
              );
              undo = {
                doc: view.state.doc,
                start,
                end: start + r[1].length,
                raw:
                  r[1].startsWith("״") && ch !== '"'
                    ? '"' + ch
                    : r[1] === "—"
                      ? "---"
                      : before.slice(before.length - r[0]) + ch,
              };
              return true;
            },
            handleKeyDown(view, e) {
              if (
                (e.ctrlKey || e.metaKey) &&
                e.key.toLowerCase() === "z" &&
                !e.shiftKey &&
                undo?.doc === view.state.doc
              ) {
                view.dispatch(
                  view.state.tr.insertText(undo.raw, undo.start, undo.end),
                );
                undo = null;
                return true;
              }
              return false;
            },
          },
        }),
      ];
    },
  });
  return new Editor({
    element,
    extensions: [...manuscriptExtensions, keyboard],
    content,
    editorProps: {
      attributes: {
        lang: "he",
        spellcheck: "true",
        "aria-label": "תוכן הפרק",
        role: "textbox",
        "aria-multiline": "true",
      },
      transformPastedHTML(html) {
        const doc = new DOMParser().parseFromString(html, "text/html");
        for (const wrapper of doc.querySelectorAll(
          'b[id^="docs-internal-guid"]',
        ))
          if (wrapper.style.fontWeight === "normal")
            wrapper.replaceWith(...wrapper.childNodes);
        for (const el of doc.querySelectorAll("[style]")) {
          if (/bold|[6-9]00/.test(el.style.fontWeight))
            el.innerHTML = "<strong>" + el.innerHTML + "</strong>";
          if (el.style.fontStyle === "italic")
            el.innerHTML = "<em>" + el.innerHTML + "</em>";
          el.removeAttribute("style");
        }
        return doc.body.innerHTML;
      },
    },
    onUpdate: events.update,
  });
}
