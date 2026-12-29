---
title: "פרק 10 לפני פרק 2 במפתח העברי? אפשר אחרת"
description: "איך מסדרים מפתח של כותרות עבריות עם מספרים בסדר קריא, מה עושים עם שני שמות זהים ולמה לשמור בנפרד את סדר הקריאה המקורי של הספר."
section: "hebrew"
level: "מתקדמים"
order: 130
answer: "השתמשו במיון לשוני לעברית עם האפשרות `numeric` כשמספרים מציינים רצף. מיינו עותק נפרד והחזיקו לכל רשומה מזהה שאינו משתנה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator", "title": "MDN — Intl.Collator"}, {"url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator/Collator", "title": "MDN — הגדרות למיון מקומי"}, {"url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize", "title": "MDN — String.normalize"}]
related: ["design/index-trails", "experiments/secret-index"]
---

ברשימת הסימניות מופיעים "פרק 1", "פרק 10", "פרק 11" ורק אחריהם "פרק 2". זה הגיוני אם משווים את הספרות כתווים, וקצת פחות כשמחפשים את התחנה הבאה במסע.

## תנו למספרים להתנהג כמספרים

נסו את הקטע הבא במסוף דפדפן עם תמיכה במיון עברי.

```js
const titles = ["פרק 10", "פרק 2", "פרק 1"];
const byTitle = new Intl.Collator("he", { numeric: true });
const index = [...titles].sort(byTitle.compare);
console.log(index, titles);
console.log(byTitle.resolvedOptions().locale);
```

ברשימה הראשונה הסדר הצפוי הוא 1, 2, 10. השנייה נשארת בסדר שהגיע מהמקור. השורה האחרונה מאפשרת לבדוק באיזו הגדרת שפה משתמש המנוע בפועל.

## נסו גם כותרות שהעורך יזהה

הוסיפו למפתח "אור", "אוֹר", "האור" ושתי יצירות שנקראות "לילה". החלטות כמו התעלמות מה״א הידיעה או העדפת כרך מסוים הן החלטות מערכת. הגדירו עבורן שדה מיון נפרד או כלל הכרעה לפי מיקום בספר. שמרו את הקישור המקורי לצד הכותרת כדי שגם שני ה"לילה" יובילו למקומות הנכונים.
