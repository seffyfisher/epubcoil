---
title: "דף קריאה לקובץ טקסט שנשאר אצלכם"
description: "בונים תצוגה מקדימה לכתב יד עברי ישירות בדפדפן. בוחרים קובץ קטן, קוראים אותו כ־UTF-8 ובודקים מה יקרה כשבתוכו מופיעות תגיות HTML."
section: "js"
level: "ביניים"
order: 170
answer: "תנו למשתמש לבחור קובץ TXT וקראו אותו באמצעות file.text(). הציגו אותו ב־textContent כדי שתווים שנראים כמו קוד יופיעו כחלק מכתב היד."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · text", "url": "https://developer.mozilla.org/en-US/docs/Web/API/Blob/text"}]
related: ["basics/download-check", "js/security-fallbacks", "hebrew/long-url"]
---

שלחו לכם סיפור על מתכנתת. המשפט הראשון בו הוא ״פגשתי אותו בתוך `<div>`״. אם תדביקו את הפרק לתוך הדף בתור HTML, חלק מהבדיחה עלול להיעלם.

## צרו דף ריק, גם מהרשת

בדף מקומי בלי סקריפטים חיצוניים הוסיפו את הרכיבים הבאים. הקוד קורא את כל הקובץ לזיכרון, ולכן קבענו כאן מגבלת דוגמה של מיליון בתים.

```html
<label>טיוטה <input type="file" accept=".txt"></label>
<article dir="auto" style="white-space:pre-wrap"></article>
```

```js
const picker = document.querySelector('input');
const page = document.querySelector('article');
picker.onchange = async () => {
  const file = picker.files[0];
  if (!file) return;
  if (file.size > 1000000) {
    page.textContent = 'בחרו קטע קצר יותר';
    return;
  }
  try {
    const text = await file.text();
    if (picker.files[0] === file) page.textContent = text;
  } catch {
    page.textContent = 'לא הצלחנו לקרוא את הקובץ';
  }
};
```

## מבחן האותיות

שמרו בקובץ קטן את המשפט עם התגית, שורה ריקה ושורה מנוקדת. נתקו את הרשת ובחרו בקובץ. שלושת הפרטים צריכים להישמר. אם העברית הופכת לסימנים מוזרים, שמרו עותק בקידוד UTF-8. ל־EPUB ארוז צריך [קורא אחר](/reader/). החלפת הסיומת לא תחלץ ממנו פרקים.
