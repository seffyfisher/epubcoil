---
title: "סימנייה שמסרבת לנדוד לספר הלא נכון"
description: "קורא רשת זעיר זוכר את הפסקה האחרונה בשני ספרים שונים. מפתח אחסון קצר מדגים למה צריך לחשוב גם על מהדורות ועל דפדפן שמסרב לשמור."
section: "js"
level: "ביניים"
order: 160
answer: "בנו מפתח שכולל מזהה ספר ומהדורה ושמרו בו מזהה פסקה יציב. אם האחסון המקומי נכשל, הציגו לקורא קישור שאפשר לשמור בנפרד."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · localStorage", "url": "https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage"}]
related: ["reading/private-copy", "reading/paper-club"]
---

בסוף ספר אחד הגיבורה פותחת דלת. למחרת פתחתם ספר בישול ומצאתם את עצמכם בפרק 12, באותו מקום בדיוק. בדקו אם שני הספרים חולקים סימנייה בשם `lastPage`.

## תיבת דואר לכל מהדורה

בדוגמת הדפדפן השתמשו בשני דפים מאותו אתר. בכל אחד הוסיפו פסקה עם `id="door"` וכפתור `<button>לזכור כאן</button>`. בדף השני שנו את המפתח ל־`reader:cookbook:v1`.

```js
const key = 'reader:novel:v2';
const save = document.querySelector('button');
save.onclick = () => {
  try {
    localStorage.setItem(key, 'door');
    save.textContent = 'נשמר בדפדפן הזה';
  } catch {
    location.hash = 'door';
    save.textContent = 'השמירה נכשלה. שמרו את הכתובת';
  }
};
try {
  const id = localStorage.getItem(key);
  if (id) document.getElementById(id)?.scrollIntoView();
} catch {
  save.textContent = 'האחסון חסום. לחצו לקבלת קישור';
}
```

## החליפו ספר ואז מהדורה

שמרו בראשון ופתחו את השני בלי עוגן בכתובת. הוא אמור להתחיל בראש העמוד. חזרו לראשון, ואז שנו בו את `v2` ל־`v3`. במהדורה חדשה עדיף להציע התחלה נקייה אם אין מיפוי מהימן בין הפסקאות.

בדקו דרך שרת מקומי. בקובצי `file:` התנהגות האחסון עשויה להשתנות. זכרו שניקוי נתוני האתר יכול למחוק גם סימנייה תקינה.
