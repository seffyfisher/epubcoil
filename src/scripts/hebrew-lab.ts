import { layerText, charName, readings, samples, verse } from "../lib/hebrew-lab";

for (const lab of document.querySelectorAll<HTMLElement>("[data-experiment]")) {
  const get = <T extends HTMLElement = HTMLElement>(query:string) => lab.querySelector<T>(query)!;
  const input = (name:string) => get<HTMLInputElement>(`[name="${name}"]`);
  const status = get('[role="status"]');
  const custom = lab.querySelector<HTMLDetailsElement>("[data-custom]");
  const segmenter = custom && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("he", { granularity: "grapheme" }) : null;
  if (custom && segmenter) custom.hidden = false;
  function render() {
    switch (lab.dataset.experiment) {
      case "opening": {
        const mode = get<HTMLInputElement>(":checked[type=radio]").value;
        const p = get(".opener");
        p.dataset.mode = mode;
        const text = get<HTMLTextAreaElement>("textarea").value.trim();
        let sample = samples[get<HTMLSelectElement>("select").selectedIndex];
        if (text && segmenter) {
          if (!/^[א-ת]/u.test(text)) {
            p.dataset.mode = "plain";
            [...p.children].forEach((span,i) => { span.textContent = i === 2 ? text : ""; });
            status.textContent = "התחילו באות עברית כדי להפעיל את העיצוב. אפשר להסיר מירכאות או מספר בתחילת הפסקה.";
            return;
          }
          const first = segmenter.segment(text)[Symbol.iterator]().next().value!.segment;
          const rest = text.slice(first.length);
          const tail = rest.match(/^[א-ת\p{M}]*/u)![0];
          sample = [first, tail, rest.slice(tail.length)];
        }
        p.dataset.head = sample[0][0];
        [...p.children].forEach((span,i) => { span.textContent = sample[i]; });
        status.textContent = mode === "drop"
          ? CSS.supports("initial-letter", "3")
            ? "הדפדפן מזהה initial-letter. בדקו אם הניקוד נוגע בשורה הרביעית."
            : "הדפדפן לא מזהה initial-letter. האות מוגדלת בתוך השורה."
          : {word:"כל המילה הראשונה מודגשת.",letter:"האות וסימניה גדלים יחד בתוך השורה.",plain:"כך נראית הפסקה בלי הדגשה."}[mode]!;
        break;
      }
      case "readings": {
        const i = Number(get<HTMLInputElement>("input:checked[type=radio]").value);
        const hint = get<HTMLInputElement>("input[type=checkbox]");
        hint.disabled = i === 0;
        const [,word,clue] = readings[i];
        get(".large span").textContent = hint.checked && i ? ["", "רכבֶת", "רכבתָ", "רכבתְ"][i] : word;
        get(".clue").textContent = clue;
        break;
      }
      case "layers": {
        const original = get<HTMLTextAreaElement>("textarea").value;
        const result = layerText(original,input("accents").checked,input("meteg").checked,input("points").checked);
        get(".large").textContent = result;
        const count = original.length - result.length;
        status.textContent = !original ? "הדביקו טקסט מנוקד כדי להתחיל." : count
          ? (count === 1 ? "הוסתר סימן אחד" : `הוסתרו ${count} סימנים`) + " · הפיסוק והמקפים נשמרו."
          : "כל סימני המקור מוצגים.";
        break;
      }
      case "microscope": {
        const value = get<HTMLInputElement>("input").value;
        lab.querySelectorAll(".face").forEach(face => { face.textContent = value; });
        status.textContent = value ? `מספר נקודות הקוד ברצף המקורי · ${Array.from(value).length}` : "בחרו דוגמה או הקלידו מילה.";
        get(".codes").replaceChildren(...Array.from(value, char => {
          const li = document.createElement("li");
          const hex = document.createElement("bdi");
          hex.dir = "ltr";
          hex.textContent = "U+" + char.codePointAt(0)!.toString(16).toUpperCase().padStart(4,"0");
          li.append(charName(char), hex);
          return li;
        }));
      }
    }
  }
  lab.addEventListener("input", event => {
    if (custom && event.target instanceof HTMLSelectElement) get<HTMLTextAreaElement>("textarea").value = "";
    render();
  });
  lab.querySelectorAll("button").forEach(button => button.addEventListener("click", () => {
    if (button.dataset.sample) get<HTMLInputElement>("input").value = button.dataset.sample;
    else if (custom) get<HTMLTextAreaElement>("textarea").value = "";
    else {
      get<HTMLTextAreaElement>("textarea").value = verse;
      lab.querySelectorAll<HTMLInputElement>("[type=checkbox]").forEach(box=>box.checked=true);
    }
    render();
  }));
  lab.querySelectorAll<HTMLElement>(".controls").forEach(el=>el.hidden=false);
  render();
}
