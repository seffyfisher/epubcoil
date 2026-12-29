---
title: "למה השי״ן איבדה את הנקודה בתקציר?"
description: "בשורת התצוגה של הסימנייה נכנסו עשרים תווים בדיוק. איך חיתוך מחרוזת ב־JavaScript משאיר את הניקוד בחוץ, ואיך שומרים אות וכל הסימנים שלה ביחד."
section: "hebrew"
level: "מתקדמים"
order: 90
answer: "חתכו את התקציר בגבול של גרפמה, יחידת כתיבה שהקורא תופס כאות אחת. בדפדפן שתומך בכך אפשר למצוא את הגבולות בעזרת Intl.Segmenter."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter", "title": "MDN — Intl.Segmenter"}, {"url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter/segment", "title": "MDN — חלוקה למקטעים עם Intl.Segmenter"}, {"url": "https://www.unicode.org/reports/tr29/", "title": "Unicode — גבולות מקטעי טקסט UAX #29"}, {"url": "https://www.unicode.org/versions/Unicode16.0.0/core-spec/chapter-9/", "title": "Unicode — פרק 9, כתבי המזרח התיכון"}, {"url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/from", "title": "MDN — Array.from"}]
related: ["js/grapheme", "css/underline-nikud", "js/search-paint"]
---

נסו לכתוב `"שָׁלוֹם".slice(0, 1)` במסוף הדפדפן. האות הראשונה חוזרת לבדה. איפה הנקודה והקמץ? הם נשמרים כתווים נוספים. כשהתקציר מסתיים בדיוק שם, המילה המנוקדת מתחילה להיפרד לחלקים.

## חתכו לפי מה שהעין קוראת

הנה פונקציה לשימוש בממשק קריאה ברשת. היא מקבלת מספר שלם חיובי. כשמנגנון החלוקה אינו זמין, היא מחזירה את הטקסט המלא.

```js
function preview(text, limit) {
  if (typeof Intl.Segmenter !== "function") return text;
  const splitter = new Intl.Segmenter("he", { granularity: "grapheme" });
  const parts = [];
  for (const part of splitter.segment(text)) {
    if (parts.length === limit) return parts.join("") + "…";
    parts.push(part.segment);
  }
  return parts.join("");
}
console.log(preview("שָׁלוֹם", 1));
console.log(preview("שָׁלוֹם", 4));
```

## למה לנסות דווקא ארבע?

במילה יש ארבע אותיות. בסביבה תומכת הדוגמה הראשונה מחזירה שי״ן עם שני הסימנים ואחריהם תו של שלוש נקודות, והשנייה את המילה במלואה בלי קיצור. נסו גם את המילה "אוֹר" עם מגבלה של שתיים. הגרפמה שומרת את החולם עם הווי״ו. אם התקציר נדרש להתאים לרוחב פיזי קבוע, בדקו גם את הרוחב בפועל, כי אותיות שונות תופסות מקום שונה.
