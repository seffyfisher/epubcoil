---
title: "מרקר שמאיר מילה בלי לפרק את המשפט"
description: "עם CSS Custom Highlight API אפשר לצבוע תוצאות חיפוש גם בתוך משפט מעוצב. דוגמה קטנה מראה איך מציירים על הטקסט ואיך מנקים אחרינו."
section: "js"
level: "מתקדמים"
order: 80
answer: "צרו Range סביב המילה, רשמו אותו ב־CSS.highlights ועצבו את ההדגשה ב־CSS. שמרו את רשימת תוצאות החיפוש פעילה גם כשהצביעה אינה נתמכת."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · CSS Custom Highlight API", "url": "https://developer.mozilla.org/en-US/docs/Web/API/CSS_Custom_Highlight_API"}, {"title": "MDN · surroundContents", "url": "https://developer.mozilla.org/en-US/docs/Web/API/Range/surroundContents"}]
related: ["js/quote-selection", "hebrew/grapheme-preview"]
---

חיפוש בספר מעוצב יכול להפוך מהר מאוד לניתוח עדין. מה קורה אם הביטוי מתחיל מחוץ להדגשה נטויה ומסתיים באמצע שלה? ניסיון לעטוף טווח כזה ב־`surroundContents()` עלול לזרוק שגיאה. בדפדפן תומך אפשר לצייר מעל האותיות בלי לשנות את מבנה הפסקה.

## צובעים את הים הראשון

```html
<p id="line">הים שקט. הים שומע.</p>
```

```css
::highlight(found) { background: #ffda68; color: #191610; }
```

```js
const node = document.querySelector('#line').firstChild;
const start = node.data.indexOf('הים');
if (start >= 0 && CSS.highlights && window.Highlight) {
  const range = new Range();
  range.setStart(node, start);
  range.setEnd(node, start + 'הים'.length);
  CSS.highlights.set('found', new Highlight(range));
}
```

הדגמה זו מחפשת בצומת טקסט יחיד. לביטוי שחוצה רכיבים צריך למפות את שני הקצוות לצמתים המתאימים. אפשר גם למסור כמה טווחים לאותו `Highlight`.

## המבחן השקוף

כשסוגרים את החיפוש קראו ל־`CSS.highlights?.delete('found')`. סמנו את המשפט כולו והעתיקו לעורך טקסט. שתי ההופעות של הים צריכות להישאר שם. אם אין תמיכה, הציגו לצד כל תוצאה קטע מהפסקה וקישור אליה. מרקר לבדו גם לא יספר למי שמאזינים כמה תוצאות נמצאו.
