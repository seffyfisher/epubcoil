import "./style.css";
import {writingSprints} from "./sprints";
import {status as cloudStatus, account} from "./sync/engine.js";

import {api} from "./sync/api.js";
import {decryptRecord} from "./sync/crypto.js";
import {presets,presetCSS,presetFor} from "./presets";
import {bookLease} from "./lease";
import {matcher, matches} from "./find";
import {DOMParser as PMParser} from "@tiptap/pm/model";
import {closeHistory} from "@tiptap/pm/history";
import { db, all, get, save, persist, versions, snapshot, removeBook, removeChapter } from "./storage";
import { esc, newBook, chapter, count, day, maqaf } from "./model";
import { renderChapter } from "./chapter-render";
import { Selection } from "@tiptap/pm/state";
import { mountEditor } from "./editor";
import { keepHistory, restoreHistory, forgetHistory } from "./undo-carry";
import Sortable from "sortablejs";
function readSignIn(){
  const token=new URLSearchParams(location.hash.slice(1)).get("signin");
  if(token!==null) history.replaceState(history.state,"",location.pathname+location.search);
  return token;
}
const signIn=readSignIn();
const icons = import.meta.glob("./icons/*.svg", {
  eager: true,
  query: "?raw",
  import: "default",
});
const ic = (n) => icons["./icons/" + n + ".svg"] || "";
const btn = (a, n, t, cl = "") =>
  `<button data-a="${a}" class="${cl}" title="${esc(t)}" aria-label="${esc(t)}">${ic(n)}${cl.includes("label") ? "<span>" + esc(t) + "</span>" : ""}</button>`;
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  panel = $("#panel"),
  READER_URL = "/reader/";
const prefs = Object.assign(
  {
    theme: matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light",
    size: 23,
    font: "דוד",
    goal: 500,
    smart: true,
    quotes: "standard",
    focus: false,
    typewriter: false,
  },
  JSON.parse(localStorage["writer-prefs"] || "{}"),
);
function preferences() {
  localStorage["writer-prefs"] = JSON.stringify(prefs);
  document.body.dataset.theme = prefs.theme;
  document.body.style.setProperty(
    "--writing",
    prefs.font === "דוד" ? "David" : "Frank",
  );
  document.body.style.setProperty("--size", prefs.size + "px");
  document.body.classList.toggle("focusmode", prefs.focus);
}
preferences();
const journalPrefix = "writer-journal:";
let journalKey, journalValue;
let books = await all("books"),
  chapters = await all("chapters"),
  stats = await all("stats"),
  assets = await all("assets"),
  book,
  c,
  ed,
  dirty = false,
  timer,
  zen = false,
  sorter,
  saveQueue = Promise.resolve(),
  notePos,
  urls = new Map(),
  toastTimer;
function refreshCovers(){
  for(const url of urls.values())URL.revokeObjectURL(url);
  urls.clear();
  for(const asset of assets)urls.set(asset.id,URL.createObjectURL(asset.blob));
}
refreshCovers();
const current = () =>
  book.order.map((id) => chapters.find((x) => x.id === id)).filter(Boolean);
const total = (b) =>
  chapters.filter((c) => c.book === b.id).reduce((s, c) => s + count(c), 0);
const sprints=writingSprints({getBook:()=>book,getWords:()=>book?total(book):0,show,close,notify});
const today = () => stats.find((s) => s.id === day())?.value || 0;
function streak() {
  let date = new Date(),
    n = 0;
  if (today() <= 0) date.setDate(date.getDate() - 1);
  while (
    stats.some((s) => s.id === date.toLocaleDateString("sv-SE") && s.value > 0)
  ) {
    n++;
    date.setDate(date.getDate() - 1);
  }
  return n;
}
function notify(text) {
  if (panel.open) {
    let message = panel.querySelector("[data-feedback]");
    if (!message) {
      message = document.createElement("p");
      message.dataset.feedback = "";
      message.setAttribute("role", "status");
      panel.append(message);
    }
    message.textContent = text;
    message.scrollIntoView({ block: "nearest" });
    return;
  }
  const el = $("#toast");
  el.textContent = text;
  el.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("visible"), 2300);
}
let writable=true;
// Focus synchronously: TipTap's focus command defers view.focus() to the next
// frame, which stole focus from the chapter title if it was clicked right away.
function focusStart() {
  ed.commands.setTextSelection(1);
  ed.view.focus();
}
function applyRole(value) {
  writable=value;
  if(!ed)return;
  ed.setEditable(value,false);
  $("#chaptertitle").readOnly=!value;
  $("#lease-banner").hidden=value;
  sorter?.option("disabled",!value);
  if(!value && panel.open)close();
  // The lease resolves after openBook; land keyboard users in the text
  // instead of leaving focus on <body>.
  if(value && (!document.activeElement || document.activeElement===document.body))focusStart();
}
async function refreshBook(id,cloud=false) {
  const [bs,cs,ss,as]=await Promise.all(["books","chapters","stats","assets"].map(all));
  if(book && (id!==book.id || (writable && !cloud) || dirty))return;
  books=bs;chapters=cs;stats=ss;assets=as;
  refreshCovers();
  const b=book && books.find(x=>x.id===id);
  if(b && !chapters.some(x=>x.book===b.id))return;
  if(b)openBook(b,chapters.find(x=>x.id===c.id)||chapters.find(x=>x.book===b.id),cloud);
  else library();
}
let remoteTimer;
addEventListener("writer-before-remote",({detail})=>{if(book?.id===detail.book)detail.saves.push(flush())});
// The status icon follows the words: backed up, working, or not connected/offline/error.
const cloudIcon=()=>cloudStatus==="מגובה"?"cloud-check":/מסנכרן|ממתין/.test(cloudStatus)?"refresh-cw":/לא מחובר|לא מקוון|שגיאה/.test(cloudStatus)?"cloud-off":"cloud";
addEventListener("writer-status",()=>{if($("#cloud-status")){$("#cloud-status").textContent=cloudStatus;const b=$("#cloud-status").closest(".cloud-status");b.querySelector("svg")?.remove();b.insertAdjacentHTML("afterbegin",ic(cloudIcon()));b.dataset.state=cloudIcon()}});
addEventListener("writer-remote",({detail:id})=>{if(book&&book.id!==id)return;clearTimeout(remoteTimer);remoteTimer=setTimeout(()=>refreshBook(id,true),300)});
addEventListener("writer-conflict",({detail})=>{
  notify("נשמר עותק מתנגש");
  const button=document.createElement("button");button.textContent="הצג";
  button.onclick=async()=>{
    await flush();
    const [target,ch]=await Promise.all([get("books",detail.book),get("chapters",detail.chapter)]);
    if(!target||!ch)return;
    books=await all("books");chapters=await all("chapters");
    openBook(books.find(item=>item.id===target.id),chapters.find(item=>item.id===ch.id),true);
    await historyPanel(detail.version);
  };
  (panel.open?panel.querySelector("[data-feedback]"):$("#toast")).append(button);
});
const lease=bookLease(applyRole,flush,refreshBook);
let pendingWork = null, pendingTimer = 0;
function runPending() {
  clearTimeout(pendingTimer);
  pendingTimer = 0;
  const work = pendingWork;
  pendingWork = null;
  work?.();
}
function flush() {
  runPending();
  clearTimeout(timer);
  timer = 0;
  if (!dirty || !book) return saveQueue;
  dirty = false;
  const key = journalKey,
    value = journalValue,
    snapshot = JSON.parse(value);
  saveQueue = saveQueue
    .catch(() => {})
    .then(() => persist(...snapshot))
    .then(() => {
      lease.changed(snapshot[0].id);
      if (localStorage.getItem(key) === value) localStorage.removeItem(key);
      if (!dirty && $("#saved")) $("#saved").innerHTML = ic("check") + "נשמר";
    })
    .catch(() => {
      notify("השמירה נכשלה. עותק השחזור נשמר במכשיר");
    });
  return saveQueue;
}
function mark(ch = c) {
  dirty = true;
  book.updated = Date.now();
  journalKey = journalPrefix + ch.id;
  journalValue = JSON.stringify([
    book,
    [ch],
    stats.find((s) => s.id === day()),
  ]);
  try {
    localStorage.setItem(journalKey, journalValue);
  } catch {
    flush();
    return;
  }
  if ($("#saved")) $("#saved").textContent = "שומר…";
  // A fixed 400 ms cadence, not a debounce: a writer who never pauses still
  // reaches IndexedDB every 400 ms. The localStorage journal is not durable
  // when the browser is killed (it is flushed lazily), so it can't be the only copy.
  if (!timer) timer = setTimeout(flush, 400);
}
const recovery = Object.keys(localStorage)
  .filter((key) => key.startsWith(journalPrefix))
  .map((key) => ({ key, data: JSON.parse(localStorage.getItem(key)) }))
  .sort((a, b) => a.data[0].updated - b.data[0].updated);
if (recovery.length) {
  for (const { key, data } of recovery) {
    await persist(...data);
    localStorage.removeItem(key);
  }
  books = await all("books");
  chapters = await all("chapters");
  stats = await all("stats");
}
addEventListener("pagehide", flush);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) flush();
});
const brand =
  '<div class="brand"><i>' +
  ic("feather") +
  "</i><b>דיו</b><span>מרחב כתיבה</span></div>";
const offline = () =>
  navigator.onLine
    ? ""
    : '<span class="offline">לא מקוון — הכול נשמר במכשיר</span>';
function shell(actions) {
  return (
    "<header>" +
    brand +
    '<div class="tools">' +
    '<button class="cloud-status" data-a="account" data-state="'+cloudIcon()+'">'+ic(cloudIcon())+'<span id="cloud-status">'+esc(cloudStatus)+'</span></button>'+actions +
    '<span id="network">' +
    offline() +
    "</span></div></header>"
  );
}
document.addEventListener("pointerover",async e=>{
  const button=e.target.closest?.(".cloud-status");
  if(button && cloudStatus==="מגובה"){
    const last=await db.get("cloud","last");
    if(last)button.title="גיבוי אחרון "+new Intl.RelativeTimeFormat("he",{numeric:"auto"}).format(-Math.floor((Date.now()-last)/60000),"minute");
  }
});
for (const ev of ["online", "offline"])
  addEventListener(ev, () => {
    if ($("#network")) $("#network").innerHTML = offline();
  });
function cover(b, index = 0) {
  return `<div class="cover ink${index % 4}" ${urls.has(b.id) ? 'style="background-image:url(' + urls.get(b.id) + ')"' : ""}>${urls.has(b.id) ? "" : '<div class="coverlines"></div><i>' + ic("feather") + "</i><strong>" + esc(b.title) + "</strong><small>" + esc(b.author || "כתב יד") + "</small>"}</div>`;
}
function library() {
  lease.release();writable=true;
  flush();
  forgetHistory();
  ed?.destroy();
  ed = null;
  sorter?.destroy();
  sorter = null;
  book = c = null;
  localStorage.removeItem("writer-active");
  zen = false;
  document.body.classList.remove("zen", "typing", "sheet");
  app.innerHTML =
    shell(
      btn("appearance", "palette", "מראה") + btn("help", "circle-help", "עזרה"),
    ) +
    `<section class="library"><div class="eyebrow"><em></em> המרחב האישי</div><div class="libhead"><div><h1>הספרייה שלי</h1><p>כתבי היד שלך, במקום אחד.</p></div><div class="actions">${btn("new", "plus", "ספר חדש", "primary label")}${btn("import", "upload", "ייבוא קובץ", "label bordered")}</div></div><div class="sectiontitle">${ic("library-big")} כתבי יד <small>${books.length}</small></div><div class="grid">${[
      ...books,
    ]
      .sort((a, b) => b.updated - a.updated)
      .map(
        (b, i) =>
          `<article><button class="bookcard" data-open="${b.id}">${cover(b, i)}<h3>${esc(b.title)}</h3><span>${total(b).toLocaleString("he")} מילים · ${new Date(b.updated).toLocaleDateString("he-IL")}</span></button><button class="deletebook" data-delete="${b.id}" aria-label="מחיקת ספר">${ic("trash-2")}</button></article>`,
      )
      .join(
        "",
      )}<button class="addcard" data-a="new"><i>${ic("notebook-pen")}</i><strong>${books.length ? "כתב יד חדש" : "הסיפור מתחיל כאן"}</strong><span>פתיחת מחברת חדשה ${ic("arrow-left")}</span></button></div></section>`;
}
async function create(file) {
  const b = newBook(file ? file.name.replace(/\.[^.]+$/, "") : undefined),
    cs = file
      ? await (await import("./import")).importFile(file, b.id)
      : [chapter(b.id)];
  if (cs.bookTitle) b.title = cs.bookTitle;
  b.order = cs.map((x) => x.id);
  await persist(b, cs);
  if(file) await Promise.all(cs.map(ch=>snapshot(ch,"import")));
  lease.changed(b.id);
  books.push(b);
  chapters.push(...cs);
  navigator.storage?.persist?.().catch(() => {});
  openBook(b, cs[0]);
}
const numerals = ["א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט", "י"];
const ordinal = (i) => numerals[i] || String(i + 1);
function side() {
  const s = $("#chapterlist");
  sorter?.destroy();
  s.innerHTML = current()
    .map(
      (x, i) =>
        `<button class="chapter ${x === c ? "active" : ""}" data-ch="${x.id}"><span class="num">${String(i + 1).padStart(2, "0")}</span><span>${esc(x.title)}</span><i class="handle">${ic("grip-vertical")}</i></button>`,
    )
    .join("");
  sorter = Sortable.create(s, {
    animation: 180,
    handle: ".handle",
    onEnd() {
      book.order = [...s.children].map((el) => el.dataset.ch);
      mark();
      side();
      metrics();
    },
  });
}
function metrics() {
  if (!ed) return;
  $("#metrics").textContent =
    count(c) + " מילים בפרק · " + total(book) + " בספר";
  $("#goalcount").textContent = today() + " מתוך " + prefs.goal + " מילים";
  $("#ring").style.setProperty(
    "--progress",
    Math.min(100, Math.max(0, (today() / prefs.goal) * 100)) + "%",
  );
  $("#streak").textContent = streak() + " ימי רצף";
  $("#chapterlabel").textContent = "פרק " + ordinal(book.order.indexOf(c.id));
}
function openBook(b, ch, remote=false) {
  if(!ch&&!b.order.some(id=>chapters.some(item=>item.id===id))){
    notify("הפרקים עדיין מסתנכרנים");return;
  }
  flush();
  if (ed && c && book?.id === b.id) keepHistory(c.id, c.html, ed.state);
  ed?.destroy();
  ed = null;
  if (book?.id !== b.id) forgetHistory();
  if (book !== b)
    document.body.classList.toggle(
      "collapsed",
      sessionStorage["writer-binder"] !== "open",
    );
  const changing=book?.id!==b.id;
  book = b;
  c = ch || current()[0];
  localStorage["writer-active"] = JSON.stringify([b.id, c.id]);
  document.body.classList.remove("sheet", "typing");
  app.innerHTML =
    shell(
      btn("library", "library-big", "הספרייה שלי", "label") +
        '<i class="divider"></i>' +
        btn("appearance", "sliders-horizontal", "העדפות כתיבה") +
        btn("zen", "maximize", "מצב שקט") +
        btn("publish", "book-open", "פרסום", "primary label"),
    ) +
    `<div class="workspace"><aside class="sidebar"><div class="sidebook"><div class="tinycover">${ic("feather")}</div><div><small>כתב היד שלי</small><h3>${esc(b.title)}</h3></div>${btn("settings", "settings", "הגדרות הספר")}</div><div class="sectiontitle">פרקים ${btn("add", "plus", "הוספת פרק")}</div><nav id="chapterlist"></nav><button class="goal" data-a="sprint"><i id="ring">${ic("pen-line")}</i><span><b>יעד הכתיבה היומי</b><small id="goalcount"></small><small id="streak"></small></span></button></aside><div class="sheetback" data-a="sidebar"></div><section class="desk"><h1 class="visually-hidden">${esc(b.title)}</h1><div id="lease-banner" hidden>הספר פתוח לעריכה בלשונית אחרת <button data-a="take">ערוך כאן</button></div><div class="desknav">${btn("sidebar", "panel-right", "רשימת פרקים")}<span>${esc(b.title)}</span>${ic("chevron-left")}<span>עריכה</span><div class="righttools"><span id="saved">${ic("check")}נשמר</span>${btn("settings", "settings", "הגדרות הספר")}</div></div><div class="scroll"><div class="paper"><div class="eyebrow"><em></em><span id="chapterlabel"></span></div><textarea rows="1" id="chaptertitle" aria-label="כותרת הפרק">${esc(c.title)}</textarea><div class="orn"><span></span>✦<span></span></div><div id="editor"></div></div></div><footer><div class="format">${btn("bold", "bold", "מודגש")}${btn("italic", "italic", "נטוי")}${btn("formats", "type", "סגנון פסקה")}${btn("note", "square-pen", "הערת שוליים")}${btn("link", "link", "קישור")}</div><span id="metrics"></span></footer></section></div><button class="leavezen" data-a="zen">${ic("minimize")} יציאה ממצב שקט</button>`;
  ed = mountEditor($("#editor"), c.html, prefs, {
    note: () => action("note"),
    update: ({ editor }) => {
      // Serialising, counting and journaling are O(chapter size). Long chapters
      // coalesce them to one pass per 150 ms so typing stays immediate; flush()
      // runs any pending pass first, so saves and crash journals never lag.
      pendingWork = () => afterEdit(editor);
      if (editor.state.doc.content.size < 40000) return runPending();
      if (!pendingTimer) pendingTimer = setTimeout(runPending, 150);
    },
  });
  function afterEdit(editor) {
      const old = count(c);
      c.html = editor.getHTML();
      snapshot(c,"auto");
      let s = stats.find((x) => x.id === day());
      if (!s) {
        s = { id: day(), value: 0 };
        stats.push(s);
      }
      if(cloudStatus==="לא מחובר" && stats.reduce((sum,entry)=>sum+(entry.value||0),0)+count(c)-old>=300 && !localStorage["writer-nudge-dismissed"] && !$("#cloud-nudge")){
        const line=document.createElement("div");line.id="cloud-nudge";line.innerHTML='<button data-a="account">רוצה גיבוי מוצפן בענן? זה לוקח דקה.</button><button aria-label="סגירה">×</button>';
        line.lastElementChild.onclick=()=>{localStorage["writer-nudge-dismissed"]="1";line.remove()};$(".desk").prepend(line);
      }
      const prev = s.value;
      s.value += count(c) - old;
      if (prev < prefs.goal && s.value >= prefs.goal)
        notify("הגעת ליעד היומי ✦");
      mark();
      metrics();sprints.tick();
      if (prefs.typewriter) {
        const sc = $(".scroll");
        sc.scrollBy({
          top:
            editor.view.coordsAtPos(editor.state.selection.from).top -
            sc.getBoundingClientRect().top -
            sc.clientHeight * 0.45,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        });
      }
  }
  // Bring back this chapter's undo/redo history, rebuilt in this editor's schema
  // (see undo-carry.js for why the old state can't be reused directly).
  if (!remote && writable) {
    const restored = restoreHistory(c.id, c.html, ed.state);
    if (restored) ed.view.updateState(restored);
  }
  $(".desk").insertAdjacentHTML(
    "beforeend",
    '<div class="selection-pill" role="toolbar" aria-label="עיצוב הבחירה">' +
      [
        ["bold", "bold", "מודגש"],
        ["italic", "italic", "נטוי"],
        ["h2", "heading-2", "כותרת משנה"],
        ["quote", "quote", "ציטוט"],
        ["link", "link", "קישור"],
        ["note", "square-pen", "הערת שוליים"],
      ]
        .map((row) => btn(...row))
        .join("") +
      "</div>",
  );
  $(".selection-pill").onmousedown = (e) => e.preventDefault();
  $(".paper").oninput = () => document.body.classList.add("typing");
  side();
  metrics();
  badge([...(b.author.trim()?[]:[1]),...(urls.has(b.id)?[]:[1]),...current().filter(ch=>!count(ch))]);
  if(changing)lease.claim(b.id); else applyRole(writable);
  if(writable)focusStart();
  $("#chaptertitle").oninput = (e) => {
    c.title = e.target.value;
    side();
    mark();
  };
}
function placePill() {
  const pill = $(".selection-pill");
  if (!pill) return;
  const selection = getSelection();
  const active =
    !panel.open &&
    selection.rangeCount &&
    !selection.isCollapsed &&
    ed?.view.dom.contains(selection.anchorNode) &&
    ed.view.dom.contains(selection.focusNode);
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft || 0,
    top = viewport?.offsetTop || 0;
  const right = left + (viewport?.width || innerWidth),
    bottom = top + (viewport?.height || innerHeight);
  const bounds = $(".scroll").getBoundingClientRect();
  const rect =
    active &&
    Array.from(selection.getRangeAt(0).getClientRects()).find(
      (r) =>
        r.width &&
        r.bottom > Math.max(bounds.top, top) &&
        r.top < Math.min(bounds.bottom, bottom),
    );
  pill.classList.toggle("visible", !!rect);
  if (!rect) return;
  pill.style.left =
    Math.max(
      left + 6,
      Math.min(
        right - pill.offsetWidth - 6,
        (rect.left + rect.right - pill.offsetWidth) / 2,
      ),
    ) + "px";
  pill.style.top =
    Math.min(
      bottom - pill.offsetHeight - 6,
      Math.max(top + 6, rect.top - pill.offsetHeight - 8),
    ) + "px";
}
document.addEventListener("selectionchange", placePill);
document.addEventListener("scroll", placePill, true);
addEventListener("resize", placePill);
window.visualViewport?.addEventListener("resize", placePill);
window.visualViewport?.addEventListener("scroll", placePill);
function show(title, html, kind = "drawer") {
  panel.className = kind;
  panel.setAttribute("aria-label", title);
  panel.innerHTML =
    '<div class="panelhead"><h2>' +
    title +
    "</h2>" +
    btn("close", "x", "סגירה") +
    "</div>" +
    html;
  if (!panel.open) panel.showModal();
  placePill();
}
const options = (list, val) =>
  list
    .map(
      (x) =>
        "<option " + (x === val ? "selected" : "") + ">" + esc(x) + "</option>",
    )
    .join("");
function typographyFields() {
  return (
    '<label>סגנון הספר<select data-field="preset">' +
    options(Object.keys(presets), book.preset==="רומן"?"רומן קלאסי":book.preset) +
    '</select></label><label>גופן לייצוא<select data-field="font">' +
    options(["מערכת", "דוד", "פרנק ריהל"], book.font) +
    "</select></label>"
  );
}
function settings() {
  show(
    "הגדרות הספר",
    `<div class="eyebrow"><em></em> פרטי כתב היד</div><div class="coveredit">${cover(book)}<div><b>כריכת הספר</b><p>תמונת כריכה בפורמט JPG או PNG</p>${btn("cover", "upload", "בחירת תמונה", "label bordered")}</div></div>` +
      [
        ["title", "שם הספר"],
        ["subtitle", "כותרת משנה"],
        ["author", "שם המחבר או המחברת"],
        ["publisher", "הוצאה לאור"],
        ["description", "תקציר"],
        ["language", "שפת הספר"],
        ["isbn", "מסת״ב"],
        ["date", "תאריך"],
      ]
        .map(
          ([k, t]) =>
            `<label>${t}${k === "description" ? '<textarea data-field="description">' + esc(book[k]) + "</textarea>" : '<input data-field="' + k + '" value="' + esc(book[k]) + '" ' + (k === "date" ? 'type="date"' : "") + ">"}</label>`,
        )
        .join("") +
      typographyFields(),
  );
}
function appearance() {
  show(
    "העדפות כתיבה",
    '<h3>מראה המרחב</h3><div class="themes">' +
      [
        ["light", "נייר"],
        ["sepia", "קלף"],
        ["dark", "לילה"],
      ]
        .map(
          ([k, t]) =>
            `<button data-theme-choice="${k}" aria-pressed="${prefs.theme === k}"><i class="${k}"></i>${t}</button>`,
        )
        .join("") +
      '</div><label>גופן כתיבה<select data-pref="font">' +
      options(["דוד", "פרנק ריהל"], prefs.font) +
      '</select></label><label>גודל הכתב<input data-pref="size" type="range" min="17" max="34" value="' +
      prefs.size +
      '"></label><label>יעד מילים יומי<input type="number" min="1" data-pref="goal" value="' +
      prefs.goal +
      '"></label><label>סגנון מירכאות<select data-pref="quotes"><option value="standard">רגיל “ ”</option><option value="low-high" ' +
      (prefs.quotes === "low-high" ? "selected" : "") +
      ">נמוך־גבוה „ ”</option></select></label>" +
      [
        ["smart", "טיפוגרפיה חכמה"],
        ["focus", "מיקוד בפסקה הנוכחית"],
        ["typewriter", "גלילת מכונת כתיבה"],
      ]
        .map(
          ([k, t]) =>
            '<label class="switch">' +
            t +
            '<input type="checkbox" data-pref="' +
            k +
            '" ' +
            (prefs[k] ? "checked" : "") +
            "></label>",
        )
        .join(""),
  );
}
function picker(accept, cb) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  input.onchange = () =>
    cb(input.files[0]).catch(() => notify("לא הצלחנו לקרוא את הקובץ"));
  input.click();
}
// The dialog hands focus back to the editor but leaves the DOM selection
// inside the closed panel, so typing went nowhere. Put the caret back.
function restoreCaret() {
  const active = document.activeElement;
  if (ed && writable && (!active || active === document.body || ed.view.dom.contains(active)))
    ed.view.focus();
}
function close() {
  panel.close();
  restoreCaret();
}
function publish() {
  const ordered = current();
  const docs = ordered.map(
    (ch) => new DOMParser().parseFromString(ch.html, "text/html").body,
  );
  const notes = docs.flatMap((doc) => [...doc.querySelectorAll("[data-note]")]);
  const checks = [
    ["שם הספר", book.title.trim(), "חסר"],
    ["מחבר", book.author.trim(), "חסר"],
    ["כריכה", urls.has(book.id), "ברירת מחדל"],
    [
      "תוכן בכל הפרקים",
      ordered.length && ordered.every((ch) => count(ch)),
      "יש פרק ריק",
    ],
    [
      "הערות שוליים",
      notes.every((el) => el.dataset.note.trim()),
      "חסר תוכן",
      notes.length ? "מקושרות" : "ללא הערות",
    ],
  ];
  const sample = docs.length ? renderChapter(docs[0]).html : "";
  show(
    "פרסום הספר",
    `<div class="edition"><section class="proof"><div class="bookpage" inert><h1>${esc(ordered[0]?.title)}</h1><div class="fleur">✦</div>${sample}</div></section><section class="edition-controls"><h3>${esc(book.title)}</h3><small>${ordered.length} פרקים · ${total(book)} מילים</small><div class="typography">${typographyFields()}</div><ul class="report">${checks.map(([name, ok, missing, ready]) => `<li class="${ok ? "ready" : "pending"}">${ic(ok ? "check" : "minus")}<span>${name}</span><small>${ok ? ready || "תקין" : missing}</small></li>`).join("")}</ul>${btn("validation","check","דוח בדיקה מלא","label wide")}${btn("code","file-text","תצוגת קוד","label wide")}${btn("export", "download", "הורדת EPUB", "primary label wide")}${btn("preview", "eye", "תצוגה מקדימה בקורא", "bordered label wide")}${btn("settings", "settings", "הגדרות הספר", "label wide")}</section></div>`,
    "drawer publication",
  );
  updateProof();
  const download=panel.querySelector('[data-a="export"]'), selected=book;
  packageCurrent().then(report).then(issues=>{
    if(selected!==book)return;
    badge(issues);
    if(issues.some(i=>i.level==="error"))download.querySelector("span").textContent="הורדת EPUB עם שגיאות";
  });
}
function updateProof() {
  const page = $(".bookpage");
  if (!page) return;
  const sample=current()[0];
  const rendered=renderChapter(new DOMParser().parseFromString(sample?.html||"","text/html").body,book.preset);
  page.innerHTML=`<h1>${esc(sample?.title)}</h1><div class="fleur">${presetFor(book.preset).ornament}</div>${rendered.html}${rendered.notes.map((n,i)=>`<aside>${i+1} · ${esc(n)}</aside>`).join("")}`;
  const style=document.createElement("style");style.textContent="@scope (.bookpage) {"+presetCSS(book.preset)+(book.customCSS||"")+"}";page.append(style);
  page.style.fontFamily =
    book.font === "דוד"
      ? "David"
      : book.font === "פרנק ריהל"
        ? "Frank"
        : book.preset === "עיון"
          ? "sans-serif"
          : "serif";
  page.style.setProperty(
    "--paragraph-gap",
    presetFor(book.preset).gap,
  );
}
async function packageCurrent(){
  const font =
    book.font === "מערכת"
      ? null
      : await (
          await fetch(
            "/writer/fonts/" +
              (book.font === "דוד" ? "david-libre" : "frank-ruhl-libre") +
              "-hebrew-400-normal.woff2",
          )
        ).arrayBuffer();
  const license = font
    ? await (
        await fetch(
          "/writer/fonts/LICENSE-" +
            (book.font === "דוד" ? "david-libre" : "frank-ruhl-libre"),
        )
      ).text()
    : null;
  return await (
    await import("./epub")
  ).packageBook(
    book,
    current(),
    (await get("assets", book.id))?.blob,
    font,
    license,
  );
}
async function report(zip){
  return (await import("./validate")).inspectPackage(zip,book,current(),(await get("assets",book.id))?.blob);
}
function badge(issues){
  const button=$('[data-a="publish"]'); if(!button)return;
  button.dataset.issues=issues.length || "";
}
async function validationPanel(){
  const issues=await report(await packageCurrent());
  badge(issues);
  const levels=["error","warning","tip"], names=["שגיאות","אזהרות","הצעות"];
  const chips=levels.map((level,i)=>`<span>${names[i]} <b>${issues.filter(x=>x.level===level).length}</b></span>`).join("");
  show("דוח בדיקה",`<div class="summary-chips">${chips}</div><section class="issue-list">${issues.map((x,i)=>`<div>${ic(["target","circle-help","feather"][levels.indexOf(x.level)])}<span><b>${esc(current().find(ch=>ch.id===x.chapter)?.title || (x.field?"פרטי הספר":"מבנה הספר"))}</b><small>${esc(x.message)}</small></span><button class="bordered" data-issue="${i}">מעבר</button></div>`).join("") || '<p>✓ הכול תקין</p>'}</section><button class="bordered" id="check-again">בדיקה חוזרת</button>`,"drawer paper-sheet");
  $("#check-again").onclick=validationPanel;
  for(const el of panel.querySelectorAll("[data-issue]"))el.onclick=()=>{
    const issue=issues[el.dataset.issue];
    close();
    if(issue.field){settings();$(`[data-field="${issue.field}"],[data-a="${issue.field}"]`)?.focus();return;}
    const ch=current().find(ch=>ch.id===issue.chapter)||c;
    if(ch!==c)openBook(book,ch);
    let at;
    if(issue.needle)ed.state.doc.descendants((node,pos)=>{if(!at&&node.isText&&node.text.includes(issue.needle))at=pos+node.text.indexOf(issue.needle);});
    ed.chain().focus().setTextSelection(at?{from:at,to:at+issue.needle.length}:1).scrollIntoView().run();
  };
}
async function output(preview) {
  await flush();
  const zip=await packageCurrent(), issues=await report(zip);
  const errors=issues.filter(i=>i.level==="error");
  if(errors.length){notify(errors[0].message);if(!confirm("נמצאו שגיאות. להוריד את הספר בכל זאת?"))return;}
  const bytes=await zip.generateAsync({type:"uint8array",compression:"DEFLATE"});
  const url = URL.createObjectURL(
    new Blob([bytes], { type: "application/epub+zip" }),
  );
  if (preview) {
    try {
      const r = await fetch(READER_URL);
      if (r.ok && !(await r.text()).includes("דיו · מרחב כתיבה")) {
        show("תצוגה מקדימה", '<iframe title="קורא הספר"></iframe>', "preview");
        $("iframe").src =
          READER_URL + "?book=" + encodeURIComponent(url) + "&preview=1";
        panel.addEventListener("close", () => URL.revokeObjectURL(url), {
          once: true,
        });
        return;
      }
    } catch {}
    notify("הקורא אינו זמין. הספר ירד למכשיר");
  }
  const a = document.createElement("a");
  a.href = url;
  a.download = book.title + ".epub";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function findPanel(wholeBook) {
  const field=(id,label,icon)=>`<label for="${id}">${label}</label><div class="find-field">${ic(icon)}<input id="${id}"><button aria-label="ניקוי ${label}" data-clear="${id}">${ic("x")}</button></div>`;
  show("חיפוש והחלפה", `${field("query","חיפוש","search")}${field("replacement","החלפה ב","pen-line")}<label>תחום החיפוש<select id="scope"><option value="chapter">בפרק</option><option value="book">בספר כולו</option></select></label><div class="find-options">${[["regex","ביטוי רגולרי"],["case","התאמת אותיות גדולות"],["word","מילה שלמה"],["nikud","התעלמות מניקוד"]].map(([key,title])=>`<label><input type="checkbox" name="${key}">${title}</label>`).join("")}</div><div class="paper-actions"><button class="primary" id="replace-one">החלפה</button><button class="bordered" id="replace-all">החלפת הכול</button><output id="match-count"></output></div><div id="results"></div>`,"drawer paper-sheet");
  $("#scope").value = wholeBook ? "book" : "chapter";
  const results=$("#results"), origin=c;
  function refresh() {
    results.replaceChildren();
    const query=$("#query").value, opts=Object.fromEntries([...panel.querySelectorAll("[name]")].map(el=>[el.name,el.checked]));
    $("#replace-all").disabled=true;
    $("#replace-one").disabled=true;
    $("#match-count").textContent="";
    $("#query").onkeydown=$("#replacement").onkeydown=null;
    if (!query) return;
    let re;
    try { re=matcher(query,opts); } catch { results.textContent="הביטוי עדיין אינו תקין"; return; }
    const groups=[], replacements=[];
    function replace(ch, rows) {
      if(c!==ch) openBook(book,ch);
      const tr=closeHistory(ed.state.tr), template=$("#replacement").value;
      for(const row of [...rows].reverse()){
        const value=opts.regex ? template.replace(/\$(\$|&|\d{1,2})/g,(raw,k)=> k==="$" ? "$" : k==="&" ? row.groups[0] : k in row.groups ? row.groups[k] || "" : raw) : template;
        tr.insertText(value,row.from,row.to);
      }
      ed.view.dispatch(tr);
      ed.view.dispatch(closeHistory(ed.state.tr));
    }
    for(const ch of $("#scope").value==="book" ? current() : [origin]) {
      const doc=ch===c ? ed.state.doc : PMParser.fromSchema(ed.schema).parse(new DOMParser().parseFromString(ch.html,"text/html").body);
      const rows=[];
      doc.descendants((node,pos)=>{
        if(node.isText) for(const m of matches(node.text,re,opts.nikud)) rows.push({...m,from:pos+m.from,to:pos+m.to,before:node.text.slice(Math.max(0,m.from-22),m.from),hit:node.text.slice(m.from,m.to),after:node.text.slice(m.to,m.to+22)});
      });
      if(!rows.length) continue;
      groups.push([ch,rows]);
      const title=document.createElement("h3"); title.textContent=ch.title; results.append(title);
      for(const row of rows){
        const line=document.createElement("div"), jump=document.createElement("button");
        jump.innerHTML=esc(row.before)+"<mark>"+esc(row.hit)+"</mark>"+esc(row.after);
        jump.onclick=()=>{close(); if(ch!==c) openBook(book,ch); ed.chain().focus().setTextSelection({from:row.from,to:row.to}).scrollIntoView().run();};
        replacements.push(()=>{replace(ch,[row]);refresh();});
        line.append(jump); results.append(line);
      }
    }
    const buttons=[...results.querySelectorAll("button")];
    let index=0;
    function select(delta){
      if(!buttons.length)return;
      buttons[index].removeAttribute("aria-current");
      index=(index+delta+buttons.length)%buttons.length;
      buttons[index].setAttribute("aria-current","true");
      $("#match-count").textContent=(index+1)+" מתוך "+buttons.length;
      if(delta) buttons[index].scrollIntoView({block:"nearest"});
    }
    select(0);
    for(const input of [$("#query"),$("#replacement")])input.onkeydown=e=>{
      if(e.key==="Enter"){e.preventDefault();select(e.shiftKey?-1:1);}
    };
    $("#replace-one").disabled=!buttons.length;
    $("#replace-one").onclick=()=>replacements[index]?.();
    if(!groups.length) results.textContent="לא נמצאו התאמות";
    $("#replace-all").disabled=!groups.length;
    $("#replace-all").onclick=async ()=>{await Promise.all(groups.map(([ch])=>snapshot(ch,"replace")));for(const [ch,rows] of groups) replace(ch,rows); if(c!==origin)openBook(book,origin);refresh();};
  }
  for(const el of panel.querySelectorAll("input:not(#replacement),select")) el.oninput=refresh;
  for(const clear of panel.querySelectorAll("[data-clear]"))clear.onclick=()=>{const input=$("#"+clear.dataset.clear);input.value="";input.focus();refresh();};
  refresh(); $("#query").focus();
}
async function historyPanel(selected,cloud=false,loaded) {
  const {wordDiff}=await import("./history");
  const ac=await account();
  let rows;
  if(loaded)rows=loaded;
  else if(cloud && ac){
    const {records}=await api("history/"+encodeURIComponent(c.id),ac);
    rows=await Promise.all(records.filter(r=>!r.deleted).map(async r=>({...await decryptRecord(ac.key,r.id,r.kind,r),id:String(r.rev),name:"גרסת ענן",time:r.updatedAt})));
  }else rows=(await versions(c.id)).sort((a,b)=>b.time-a.time);
  const v=rows.find(x=>x.id===selected)||rows[0];
  show("גרסאות הפרק",`${ac?'<button id="history-local">במכשיר</button><button id="history-cloud">בענן</button>':""}<label>שם לגרסה (רשות)<input id="version-name"></label><button id="snapshot">שמור גרסה</button><div class="versions">${rows.map(x=>`<button data-version="${x.id}" aria-pressed="${v===x}"><b>${esc(x.name || ({auto:"שמירה אוטומטית",import:"ייבוא",restore:"לפני שחזור",replace:"לפני החלפה",manual:"גרסה שמורה"}[x.reason]))}</b> · ${new Date(x.time).toLocaleString("he-IL")} · ${cloud?esc(new DOMParser().parseFromString(x.html,"text/html").body.textContent.slice(0,40))+" · ":""}${count(x)} מילים · הפרש ${count(c)-count(x)}</button>`).join("")}</div>${v?`<h3>השוואה לנוסח הנוכחי</h3><div class="word-diff" dir="rtl">${wordDiff(v.html,c.html).map(([tag,t])=>`<${tag}>${esc(t)}</${tag}>`).join(" ")}</div><button id="restore">שחזור הגרסה</button>`:"<p>כאן יישמרו גרסאות הפרק</p>"}`);
  if(ac){$("#history-local").onclick=()=>historyPanel();$("#history-cloud").onclick=()=>historyPanel(null,true).catch(e=>notify(e.message))}
  $("#snapshot").onclick=async()=>{await snapshot(c,"manual",$("#version-name").value.trim());historyPanel();};
  for(const el of panel.querySelectorAll("[data-version]")) el.onclick=()=>historyPanel(el.dataset.version,cloud,rows);
  $("#snapshot").disabled=!writable;
  if(v)$("#restore").disabled=!writable;
  if(v) $("#restore").onclick=async()=>{await flush();await snapshot(c,"restore");c.title=v.title;c.html=v.html;mark();await flush();close();openBook(book,c,true);};
}
async function action(a) {
  if(a==="take"){lease.take();return;}
  if(book && !writable && !["library","sidebar","close","appearance","zen","help","palette","account"].includes(a))return;
  switch (a) {
    case "sprint": sprints.panel(); break;
    case "code": await (await import("./code")).codePanel({book,zip:await packageCurrent(),show,mark,proof:updateProof});break;
    case "account": await (await import("./sync/panel.js")).accountPanel(show,notify); break;
    case "history": await historyPanel(); break;
    case "find": case "findbook": findPanel(a==="findbook"); break;
    case "library":
      await flush();
      [books,chapters,assets,stats]=await Promise.all(["books","chapters","assets","stats"].map(all));
      refreshCovers();
      library();
      break;
    case "new":
      await create();
      break;
    case "import":
      picker(".docx,.txt,.md", create);
      break;
    case "add": {
      const ch = chapter(book.id, "פרק " + ordinal(book.order.length));
      chapters.push(ch);
      book.order.push(ch.id);
      flush();
      mark(ch);
      openBook(book, ch);
      break;
    }
    case "sidebar":
      if (innerWidth < 760) document.body.classList.toggle("sheet");
      else
        sessionStorage["writer-binder"] = document.body.classList.toggle(
          "collapsed",
        )
          ? "closed"
          : "open";
      break;
    case "close":
      close();
      break;
    case "settings":
      settings();
      break;
    case "validation": await validationPanel();break;
    case "publish":
      publish();
      break;
    case "appearance":
      appearance();
      break;
    case "cover":
      picker("image/png,image/jpeg", async (blob) => {
        if (!["image/jpeg", "image/png"].includes(blob.type)) return;
        await save("assets", { id: book.id, blob });
        urls.set(book.id, URL.createObjectURL(blob));
        settings();
      });
      break;
    case "zen":
      zen = !zen;
      document.body.classList.toggle("zen", zen);
      if (zen) document.documentElement.requestFullscreen?.().catch(() => {});
      else if (document.fullscreenElement) document.exitFullscreen();
      ed.commands.focus();
      break;
    case "bold":
    case "italic":
      ed.chain().focus()[a === "bold" ? "toggleBold" : "toggleItalic"]().run();
      break;
    case "formats":
      show(
        "סגנון פסקה",
        commands([
          ["p", "pilcrow", "פסקה רגילה"],
          ["h2", "heading-2", "כותרת משנה"],
          ["h3", "heading-3", "כותרת קטנה"],
          ["quote", "quote", "ציטוט"],
          ["ul", "list", "רשימת תבליטים"],
          ["ol", "list-ordered", "רשימה ממוספרת"],
          ["hr", "asterisk", "מעבר סצנה"],
          ["maqaf", "minus", "הוספת מקף עברי"],
          ["delchapter", "trash-2", "מחיקת הפרק"],
        ]),
        "popup",
      );
      break;
    case "opening":case "letter":
      close();ed.chain().focus().setParagraph().updateAttributes("paragraph",{role:a}).run();break;
    case "p":
    case "h2":
    case "h3":
    case "quote":
    case "ul":
    case "ol":
    case "hr":
    case "maqaf": {
      close();
      let chain = ed.chain().focus();
      if (a.startsWith("h") && a !== "hr")
        chain.toggleHeading({ level: Number(a[1]) });
      else if (a === "maqaf") chain.insertContent(maqaf);
      else
        chain[
          {
            p: "setParagraph",
            quote: "toggleBlockquote",
            ul: "toggleBulletList",
            ol: "toggleOrderedList",
            hr: "setHorizontalRule",
          }[a]
        ]();
      chain.run();
      break;
    }
    case "delchapter":
      if (confirm("למחוק את הפרק?")) {
        const old = c;
        book.order = book.order.filter((id) => id !== old.id);
        chapters = chapters.filter((x) => x !== old);
        if (!book.order.length) {
          const fresh = chapter(book.id);
          chapters.push(fresh);
          book.order = [fresh.id];
        }
        mark(current()[0]);
        await flush();
        await removeChapter(old.id);
        close();
        openBook(book);
      }
      break;
    case "note":
      notePos = null;
      noteDialog("");
      break;
    case "link":
      show(
        "קישור",
        '<label>כתובת הקישור<input id="linkurl" dir="ltr" type="url"></label>' +
          btn("applylink", "check", "הוספה", "primary label"),
        "popup",
      );
      break;
    case "applylink": {
      const url = $("#linkurl").value;
      if (/^https?:\/\//i.test(url)) {
        close();
        const chain = ed.chain().focus();
        if (ed.state.selection.empty)
          chain.insertContent({
            type: "text",
            text: url,
            marks: [{ type: "link", attrs: { href: url } }],
          });
        else chain.setLink({ href: url });
        chain.run();
      }
      break;
    }
    case "savenote": {
      const text = $("#notetext").value;
      close();
      if (notePos == null) {
        const end = ed.state.selection.$to;
        const position = Selection.findFrom(end, -1, true)?.to ?? end.pos;
        ed.chain()
          .focus()
          .insertContentAt(position, {
            type: "footnote",
            attrs: { text },
          })
          .run();
      } else
        ed.view.dispatch(
          ed.state.tr.setNodeMarkup(notePos, undefined, { text }),
        );
      break;
    }
    case "export":
    case "preview":
      await output(a === "preview");
      break;
    case "palette":
      openPalette();
      break;
    case "help":
      show(
        "קיצורי מקלדת",
        "<dl>" +
          [
            ["מודגש / נטוי", "Ctrl+B / I"],
            ["שמירה", "Ctrl+S"],
            ["פקודות", "Ctrl+K"],
            ["פרק חדש", "Ctrl+Enter"],
            ["מצב שקט", "Ctrl+Shift+F"],
            ["הערת שוליים", "Ctrl+Alt+F"],
            ["מקף עברי", "Alt+−"],
            ["הזזת פרק", "Alt+↑ / ↓"],
          ]
            .map(([n, k]) => "<dt>" + n + "</dt><dd><kbd>" + k + "</kbd></dd>")
            .join("") +
          "</dl><p>במחשבי מק משתמשים במקש ⌘.</p>",
        "popup",
      );
      break;
  }
}
function openPalette() {
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
  const groups = [
    [
      "כתב היד",
      [
        ["add", "plus", "פרק חדש", mod + "+Enter"],
        ["settings", "settings", "הגדרות הספר"],
        ["account","cloud","גיבוי וסנכרון"],
        ["code","file-text","תצוגת קוד"],
        ["sprint","flame","ספרינט כתיבה · קדימה בלבד"],
        ["publish", "book-open", "פרסום הספר"],
      ],
    ],
    [
      "עריכה",
      [
        ["history","book-copy","היסטוריית גרסאות"],
        ["opening","type","פתיח"],["letter","file-text","מכתב או הקדשה"],["quote","quote","ציטוט"],
        ["find","file-text","חיפוש והחלפה",mod+"+F"],
        ["bold", "bold", "מודגש", mod + "+B"],
        ["italic", "italic", "נטוי", mod + "+I"],
        ["note", "square-pen", "הערת שוליים", mod + "+Alt+F"],
        ["maqaf", "minus", "מקף עברי", "Alt+−"],
      ],
    ],
    [
      "תצוגה",
      [
        ["zen", "maximize", "מצב שקט"],
        ["appearance", "sliders-horizontal", "העדפות כתיבה"],
      ],
    ],
  ];
  show(
    "פקודות כתיבה",
    '<input id="command-search" aria-label="חיפוש פקודה" placeholder="חיפוש פקודה…" role="combobox" aria-expanded="true" aria-controls="command-list"><div id="command-list" role="listbox" aria-label="פקודות"></div>',
    "popup palette",
  );
  const input = $("#command-search"),
    list = $("#command-list");
  let selected = 0;
  function highlight() {
    const items = [...list.querySelectorAll("button")];
    items.forEach((item, i) =>
      item.setAttribute("aria-selected", i === selected),
    );
    if (items[selected]) {
      input.setAttribute("aria-activedescendant", items[selected].id);
      items[selected].scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }
  function filter() {
    const query = input.value.replace(/\s/g, "");
    list.innerHTML =
      groups
        .map(([group, rows]) => {
          const matches = rows.filter(([, , label]) => {
            let i = 0;
            for (const char of label) if (char === query[i]) i++;
            return i === query.length;
          });
          return matches.length
            ? `<div role="group" aria-label="${group}"><h3 aria-hidden="true">${group}</h3>${matches.map(([a, icon, label, key]) => `<button role="option" tabindex="-1" id="cmd-${a}" data-a="${a}">${ic(icon)}${label}<kbd>${key || ""}</kbd></button>`).join("")}</div>`
            : "";
        })
        .join("") || "<p>לא נמצאו פקודות</p>";
    selected = 0;
    highlight();
  }
  input.oninput = filter;
  input.onkeydown = (e) => {
    const items = list.querySelectorAll("button");
    if (e.key === "Enter") {
      e.preventDefault();
      items[selected]?.click();
    }
    if (items.length && ["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      selected =
        (selected + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
        items.length;
      highlight();
    }
  };
  filter();
  input.focus();
}
function commands(rows) {
  return rows.map(([a, i, t]) => btn(a, i, t, "label wide")).join("");
}
function noteDialog(text) {
  show(
    "הערת שוליים",
    '<label>תוכן ההערה<textarea id="notetext">' +
      esc(text) +
      "</textarea></label>" +
      btn("savenote", "check", "שמירת הערה", "label primary"),
    "popup",
  );
  $("#notetext").focus();
}
document.addEventListener(
  "mousedown",
  (e) => {
    const el = e.target.closest(".tiptap [data-note]");
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    notePos = ed.view.posAtDOM(
      el.parentNode,
      Array.prototype.indexOf.call(el.parentNode.childNodes, el),
    );
    noteDialog(el.dataset.note);
  },
  true,
);
document.addEventListener("click", async (e) => {
  const el = e.target.closest("button,[data-note],[data-a]");
  if (!el) return;
  if (el.matches("[data-note]")) {
    if(!writable)return;
    notePos = ed.view.posAtDOM(
      el.parentNode,
      Array.prototype.indexOf.call(el.parentNode.childNodes, el),
    );
    noteDialog(el.dataset.note);
    return;
  }
  if (el.dataset.themeChoice) {
    prefs.theme = el.dataset.themeChoice;
    preferences();
    appearance();
    return;
  }
  if (el.dataset.open) openBook(books.find((x) => x.id === el.dataset.open));
  if (el.dataset.delete && confirm("למחוק את הספר מהמכשיר ומכל המכשירים המסונכרנים?")) {
    await removeBook(books.find((x) => x.id === el.dataset.delete));
    lease.changed(el.dataset.delete);
    books = books.filter((x) => x.id !== el.dataset.delete);
    chapters = chapters.filter((x) => x.book !== el.dataset.delete);
    library();
  }
  if (el.dataset.ch)
    openBook(
      book,
      chapters.find((x) => x.id === el.dataset.ch),
    );
  if (el.dataset.a) {
    if (el.closest("#command-list")) close();
    try {
      await action(el.dataset.a);
    } catch (err) {
      console.error(err);
      notify("הפעולה נכשלה. אפשר לנסות שוב");
    }
  }
});
panel.addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.field) {
    book[el.dataset.field] = el.value;
    updateProof();
    mark();
  }
  if (el.dataset.pref) {
    prefs[el.dataset.pref] =
      el.type === "checkbox"
        ? el.checked
        : ["range", "number"].includes(el.type)
          ? Math.max(1, Number(el.value))
          : el.value;
    preferences();
    metrics();
  }
});
panel.onclose = () => {
  restoreCaret();
  if (book && $(".sidebook h3")) {
    $(".sidebook h3").textContent = book.title;
    $(".desknav>span").textContent = book.title;
  }
};
panel.onclick = (e) => {
  if (e.target === panel && e.clientX > panel.getBoundingClientRect().right)
    close();
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") document.body.classList.remove("typing");
  if (panel.open) return;
  if (e.target.id === "chaptertitle" && e.key === "Enter") {
    e.preventDefault();
    ed.commands.focus("start");
    return;
  }
  if (e.target.matches("[data-note]") && e.key === "Enter") {
    e.target.click();
    return;
  }
  if (!book) return;
  if (writable && e.altKey && ["ArrowUp", "ArrowDown"].includes(e.key)) {
    const i = book.order.indexOf(c.id),
      j = i + (e.key === "ArrowUp" ? -1 : 1);
    if (j >= 0 && j < book.order.length) {
      [book.order[i], book.order[j]] = [book.order[j], book.order[i]];
      mark();
      side();
      metrics();
    }
    e.preventDefault();
    return;
  }
  if (!(e.metaKey || e.ctrlKey)) return;
  const key = e.key.toLowerCase(),
    a =
      key === "s"
        ? "save"
        : key === "k"
          ? "palette"
          : key === "enter"
            ? "add"
            : key === "f" && !e.altKey
              ? (e.shiftKey ? "findbook" : "find")
              : "";
  if (a) {
    e.preventDefault();
    if (a === "save") {
      flush();
      notify("נשמר");
    } else action(a);
  }
});
document.addEventListener("pointermove", () =>
  document.body.classList.remove("typing"),
);
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) {
    zen = false;
    document.body.classList.remove("zen", "typing");
  }
});
document.addEventListener("dragover", (e) => {
  if (e.dataTransfer.types.includes("Files")) e.preventDefault();
});
document.addEventListener("drop", (e) => {
  if (e.dataTransfer.files.length) {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (/\.(docx|txt|md)$/i.test(f.name))
      create(f).catch(() => notify("ייבוא הקובץ נכשל"));
  }
});
const active = JSON.parse(localStorage["writer-active"] || "null"),
  last = books.find((b) => b.id === active?.[0]);
if (last)
  openBook(
    last,
    chapters.find((c) => c.id === active[1]),
  );
else library();
async function openEmailLink(token){
  if(token!==null) await (await import("./sync/panel.js")).accountPanel(show,notify,token).catch(e=>notify(e.message));
}
addEventListener("hashchange",()=>openEmailLink(readSignIn()));
openEmailLink(signIn);
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/writer/sw.js", { scope: "/writer/" })
    .then((reg) => {
      if (!reg) return;
      function available() {
        const t = $("#toast");
        t.innerHTML = "גרסה חדשה זמינה <button>טעינה מחדש</button>";
        t.classList.add("visible");
        t.querySelector("button").onclick = async () => {
          await flush();
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            () => location.reload(),
            { once: true },
          );
          reg.waiting?.postMessage("update");
        };
      }
      if (reg.waiting) available();
      reg.onupdatefound = () => {
        const worker = reg.installing;
        worker.onstatechange = () => {
          if (
            worker.state === "installed" &&
            navigator.serviceWorker.controller
          )
            available();
        };
      };
    })
    // Private windows and some in-app browsers refuse service workers; the
    // editor still works, it just won't open offline.
    .catch(() => {});
}
