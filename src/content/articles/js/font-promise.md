---
title: "למה מספר העמודים קופץ שנייה אחרי שפותחים פרק?"
description: "הקורא חישב גובה, הגופן העברי הגיע באיחור ושורה גלשה לעמוד חדש. מודדים את ההפרש בדפדפן ומפרידים בין מיקום בספר למיקום על המסך."
section: "js"
level: "ביניים"
order: 110
answer: "מדדו את הפרק שוב אחרי document.fonts.ready ושמרו עוגן בטקסט לפני העימוד. הבטחה שהסתיימה לא מבטיחה שהגופן שרציתם אכן זמין."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · fonts", "url": "https://developer.mozilla.org/en-US/docs/Web/API/Document/fonts"}]
related: ["hebrew/hebrew-fonts", "workshop/pandoc-embedded-font", "js/intersection-not-reading"]
---

עברתם לעמוד האחרון. לשבריר שנייה כתוב למטה ״18 מתוך 18״ ואז פתאום ״18 מתוך 20״. בואו נחפש חשוד שאפשר למדוד.

## שתי תמונות מצב

קחו דף עם כמה פסקאות בעברית וגופן רשת שהוגדר ב־CSS. הניחו את הקוד בסוף גוף הדף. בדוגמה משתמשים בגובה פרק בגלילה בתור סימן לשינוי בפריסה.

```js
const chapter = document.querySelector('article');
const before = chapter.scrollHeight;
document.fonts.ready.then(() => {
  const after = chapter.scrollHeight;
  console.table({ before, after, difference: after - before });
});
```

נסו טעינה ראשונה בחיבור מואט באמצעות כלי הפיתוח, ואז טענו שוב מהמטמון. אם מתקבל אפס בשתי הפעמים, בדקו איזה גופן מצייר בפועל את האותיות העבריות. ייתכן שהטקסט כבר הוצג בגופן הסופי או שלשני הגופנים אותו גובה כולל.

## מה עושים עם עמוד 18

לפני החלפת גופן שמרו את מזהה הפסקה שבתחילת המסך. אחרי המדידה מצאו את העמוד שמכיל אותה. לתמונות מאוחרות ולשינוי רוחב יש מחזור חיים משלהם. הוסיפו [מעקב אחר גודל הטור](/js/resize-margins/) אם אתם צריכים להגיב גם להם.
