export function sprintResult(start, end, initial, current) {
  const words = Math.max(0, current - initial),
    minutes = Math.max(1 / 60, (end - start) / 60000);
  return { words, wpm: Math.round(words / minutes) };
}
export function writingSprints({ getBook, getWords, show, close, notify }) {
  let session = JSON.parse(sessionStorage.getItem("writer-sprint") || "null");
  let finishing = false;
  async function finish() {
    if (!session || finishing) return;
    finishing = true;
    const end = Date.now(),
      result = sprintResult(
        session.start,
        end,
        session.initial,
        session.current,
      );
    const record = { id: "sprint:" + session.id, ...session, end, ...result };
    try {
      await (await import("./storage.js")).save("stats", record);
      session = null;
      sessionStorage.removeItem("writer-sprint");
      document.querySelector("#sprint-clock")?.remove();
      show(
        "סיכום ספרינט",
        "<p>" + result.words + " מילים · " + result.wpm + " מילים בדקה</p>",
        "popup",
      );
    } finally {
      finishing = false;
    }
  }
  function tick() {
    if (!session) return;
    const same = getBook()?.id === session.book;
    if (same) {
      session.current = getWords();
      sessionStorage.setItem("writer-sprint", JSON.stringify(session));
    }
    const seconds = Math.max(0, Math.ceil((session.until - Date.now()) / 1000));
    const progress = session.goal
      ? (session.current - session.initial) / session.goal
      : 1 - (session.until - Date.now()) / (session.until - session.start);
    if (progress >= 1) {
      finish().catch(() => notify("שמירת סיכום הספרינט נכשלה"));
      return;
    }
    let clock = document.querySelector("#sprint-clock");
    if (!same) {
      clock?.remove();
      return;
    }
    if (!clock) {
      clock = document.createElement("button");
      clock.id = "sprint-clock";
      clock.onclick = panel;
      document.querySelector(".desk").append(clock);
    }
    clock.textContent = session.goal
      ? Math.max(0, session.current - session.initial) + " / " + session.goal
      : Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
    clock.style.setProperty(
      "--progress",
      Math.round(Math.max(0, progress) * 100) + "%",
    );
  }
  function panel() {
    if (session) {
      show(
        "ספרינט כתיבה",
        "<p>ספרינט פעיל" +
          (session.forward ? " · קדימה בלבד" : "") +
          '</p><button id="sprint-end">סיום הספרינט</button>',
        "popup",
      );
      document.querySelector("#sprint-end").onclick = finish;
      return;
    }
    show(
      "ספרינט כתיבה",
      '<label>משך או יעד<select id="sprint-mode"><option value="10">10 דקות</option><option value="15">15 דקות</option><option value="25">25 דקות</option><option value="45">45 דקות</option><option value="words">יעד מילים</option></select></label><label hidden id="word-target">מספר מילים<input type="number" min="1" max="100000" value="200"></label><label><input id="forward" type="checkbox"> קדימה בלבד</label><button id="sprint-start">התחלת ספרינט</button>',
      "popup",
    );
    const mode = document.querySelector("#sprint-mode"),
      target = document.querySelector("#word-target");
    mode.onchange = () => (target.hidden = mode.value !== "words");
    document.querySelector("#sprint-start").onclick = () => {
      const goal =
        mode.value === "words"
          ? target.querySelector("input").valueAsNumber
          : 0;
      if (
        mode.value === "words" &&
        (!Number.isSafeInteger(goal) || goal < 1 || goal > 100000)
      )
        return;
      const start = Date.now();
      session = {
        id: crypto.randomUUID(),
        book: getBook().id,
        start,
        until: goal ? null : start + Number(mode.value) * 60000,
        goal,
        initial: getWords(),
        current: getWords(),
        forward: document.querySelector("#forward").checked,
      };
      close();
      tick();
    };
  }
  function guard(event) {
    if (
      session?.forward &&
      session.book === getBook()?.id &&
      event.target.closest(".tiptap") &&
      (event.type === "cut" ||
        event.inputType?.startsWith("delete") ||
        ["Backspace", "Delete"].includes(event.key))
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      notify("קדימה בלבד");
    }
  }
  for (const name of ["keydown", "beforeinput", "cut"])
    document.addEventListener(name, guard, true);
  setInterval(tick, 1000);
  return { panel, tick };
}
