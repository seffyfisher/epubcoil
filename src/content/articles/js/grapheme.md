---
title: "אפקט מכונת כתיבה ששומר על הניקוד"
description: "מה קורה כשחושפים את המילה שָׁלוֹם תו אחרי תו? ניסוי ב־Intl.Segmenter משווה בין יחידות הקוד למה שהעין מזהה כאות מנוקדת אחת."
section: "js"
level: "ביניים"
order: 190
answer: "חלקו את המילה לאשכולות גרפמיים עם Intl.Segmenter. בכל לחיצה חשפו אשכול שלם. אם אין תמיכה, הציגו מיד את המילה במלואה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · Segmenter", "url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter"}]
related: ["hebrew/unicode-normalization", "hebrew/grapheme-preview"]
---

בתחילת סיפור לילדים מופיעה המילה ״שָׁלוֹם״. לרגע קצר, לפני שמגיעים הקמץ והנקודה, הילדה כבר קראה את השי״ן אחרת. זה קורה כשמגלים את המחרוזת לפי המונה הלא נכון.

## קודם הטבלה ואז הקסם

בדף דפדפן עם כפתור ואלמנט `<output></output>` הריצו את הקוד. הוא משתמש בלחיצות כדי שאפשר יהיה לעצור בין האותיות.

```js
const text = 'שָׁלוֹם';
const letters = globalThis.Intl?.Segmenter
  ? Array.from(new Intl.Segmenter('he', {
      granularity: 'grapheme'
    }).segment(text), part => part.segment)
  : [text];
console.table(letters);
const show = document.querySelector('output');
const next = document.querySelector('button');
next.onclick = () => {
  show.textContent += letters.shift() ?? '';
  next.disabled = letters.length === 0;
};
if (letters.length === 1) next.click();
```

## תחרות בין שתי ספירות

השוו בקונסולה בין `text.length` למספר השורות בטבלה בדפדפן תומך. הראשון מונה יחידות UTF-16. בשני תראו ארבע קבוצות, ובכל קבוצה האות והסימנים שלה נשארים יחד. נסו גם שם עם דגל או אימוג׳י משפחתי.

בסיפור ארוך השאירו אפשרות לחשוף את כל השורה בבת אחת. משחק לשוני של ארבע לחיצות עלול להפוך למטלה מתישה עד סוף הפסקה.
