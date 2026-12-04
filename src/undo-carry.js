// Per-chapter undo that survives switching chapters.
//
// Each chapter switch mounts a new TipTap editor, and every editor builds its own
// schema. A previous editor's EditorState can therefore not be reused as is: its
// nodes and history steps belong to the old schema, and applying them threw
// "Applying a mismatched transaction". Instead we keep the old state and rebuild
// it for the new editor: the document and every history step are re-created in
// the new schema from JSON, and the new editor's own plugins are used.
import { EditorState, Selection } from "@tiptap/pm/state";
import { Step } from "@tiptap/pm/transform";

const KEEP = 24; // chapters whose history we keep (most recent first)
const saved = new Map();

const isHistory = (plugin) => plugin.key.startsWith("history$");

export function keepHistory(id, html, state) {
  saved.delete(id);
  saved.set(id, { html, state });
  while (saved.size > KEEP) saved.delete(saved.keys().next().value);
}
export function forgetHistory(id) {
  if (id === undefined) saved.clear();
  else saved.delete(id);
}

function rebuildBranch(branch, schema) {
  if (!branch.items.length) return branch;
  const Item = branch.items.get(0).constructor;
  const items = branch.items.map((item) =>
    new Item(
      item.map,
      item.step && Step.fromJSON(schema, item.step.toJSON()),
      item.selection,
      item.mirrorOffset,
    ),
  );
  // map() gives an array; append() on an empty rope turns it back into one.
  return new branch.constructor(branch.items.slice(0, 0).append(items), branch.eventCount);
}

// Returns a state for `fresh` (the new editor's state) carrying the chapter's
// document, selection and undo/redo history, or null when there is nothing
// usable (no saved state, the chapter changed elsewhere, or conversion failed).
export function restoreHistory(id, html, fresh) {
  const entry = saved.get(id);
  if (!entry || entry.html !== html) return null;
  const { state: old } = entry;
  const schema = fresh.schema;
  try {
    const doc = schema.nodeFromJSON(old.doc.toJSON());
    const state = EditorState.create({
      schema,
      doc,
      plugins: fresh.plugins,
      selection: Selection.fromJSON(doc, old.selection.toJSON()),
    });
    const oldPlugin = old.plugins.find(isHistory),
      newPlugin = fresh.plugins.find(isHistory);
    const history = oldPlugin?.getState(old);
    if (!history || !newPlugin) return state;
    // Plugin fields live on the state under the plugin's key; there is no public
    // setter for a field after creation.
    state[newPlugin.key] = new history.constructor(
      rebuildBranch(history.done, schema),
      rebuildBranch(history.undone, schema),
      null,
      0, // the next edit opens a new undo group
      -1,
    );
    return state;
  } catch (e) {
    console.warn("undo history not restored", e);
    saved.delete(id);
    return null;
  }
}
