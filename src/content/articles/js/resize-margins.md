---
title: "כשהמילון נפתח, כמה מקום נשאר לסיפור?"
description: "קורא רשת בדסקטופ יכול להפוך לטור צר ברגע שנפתחת חלונית הערות. כך מודדים את רוחב הטקסט עצמו ומחליפים תווית ארוכה בסימן קצר."
section: "js"
level: "ביניים"
order: 100
answer: "הצמידו ResizeObserver לטור הקריאה. שנו את הפקדים שמחוץ לו לפי הרוחב שנמדד והימנעו מלשנות שוב ושוב את גודל הרכיב הנצפה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · ResizeObserver", "url": "https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver"}]
related: ["css/line-height", "css/box-sizing", "js/font-promise"]
---

פתחו ספר בדפדפן רחב. עכשיו פתחו לצדו מילון, רשימת פרקים וחלונית סימונים. החלון כולו עדיין ענק. הפסקה המסכנה קיבלה פחות מקום ממה שיש לה בטלפון.

## ניסוי בלי מילון

צרו בדף טור שאפשר לגרור את הקצה שלו. שימו את מד הרוחב מעליו כדי שהשינוי בתווית לא יזיז את הטור.

```html
<output>רוחב טור הקריאה</output>
<article style="resize:horizontal;overflow:auto;width:80%">
  הים נעלם כשהמילון נפתח בערך ״אופק״.
</article>
```

```js
const meter = document.querySelector('output');
const column = document.querySelector('article');
if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width);
    meter.textContent = width < 400 ? width + 'px' :
      'רוחב טור הקריאה בפיקסלים ' + width;
  });
  observer.observe(column);
}
```

## כמה פעמים השתנה הרוחב

גררו את ידית הטור בדפדפן שולחני תומך. הסף 400 נבחר להדגמה. כדי לקבוע סף אמיתי, חפשו את הרגע שבו הכפתור הארוך נשבר לשורה שנייה. אם התווית עצמה גוזלת רוחב מהטור, ייתכן שתקבלו הבהוב בין המצבים. הקצו לפקדים שטח נפרד, ובפירוק המסך הפסיקו את התצפית באמצעות `disconnect()`.
