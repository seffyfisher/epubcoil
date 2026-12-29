---
title: "שתי מילים נראות זהות והחיפוש מוצא רק אחת"
description: "אות עברית עם שני סימנים יכולה להישמר בשני סדרים שונים של תווי Unicode. דוגמה קטנה לבדיקת שוויון ולבניית מפתח חיפוש שלא משנה את הספר."
section: "hebrew"
level: "מתקדמים"
order: 100
answer: "נרמלו גם את השאילתה וגם את הטקסט שמשמש להשוואה באותה צורת נרמול, למשל NFC. שמרו בנפרד את הכתיב המקורי לתצוגה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize", "title": "MDN — String.normalize"}, {"url": "https://www.unicode.org/reports/tr15/", "title": "Unicode — צורות נרמול UAX #15"}, {"url": "https://www.unicode.org/versions/Unicode16.0.0/core-spec/chapter-9/", "title": "Unicode — פרק 9, כתבי המזרח התיכון"}]
related: ["hebrew/nikud", "js/grapheme", "reading/lost-sentence"]
---

עורכת מדביקה שי״ן ימנית מנוקדת בקמץ מתוך הקובץ, והמפתח מתעקש שאין התאמה. עורכת אחרת מקלידה את האות בעצמה ומקבלת תוצאה. כדי לשחזר את התקלה במסוף הדפדפן נשתמש בקודי התווים, כך שסדר ההקלדה יהיה גלוי לעין.

## איזו נקודה הגיעה קודם

```js
const first = "\u05E9\u05C1\u05B8";
const second = "\u05E9\u05B8\u05C1";
console.log(first, second);
console.log(first === second);
console.log(first.normalize("NFC") === second.normalize("NFC"));
```

אחרי השי״ן מופיעים נקודת שי״ן וקמץ, ובגרסה השנייה אותם סימנים בסדר הפוך. ההשוואה הישירה מחזירה `false`. נרמול NFC מסדר את הסימנים בדוגמה בסדר קנוני משותף, ולכן ההשוואה האחרונה מחזירה `true`.

## היכן זה כבר לא יספיק

נסו להשוות את התוצאה לאות שׁ בלי הקמץ. הפעם יש הבדל ממשי בתוכן. נרמול קנוני אינו מסיר ניקוד ואינו מתקן כתיב. אם היישום מציע חיפוש שמתעלם מניקוד, הציעו אותו כאפשרות נוספת. לפני שמחזירים סימון לספר המקורי ודאו שהמיקום עדיין מתאים, כי נרמול עשוי לשנות את מספר התווים ברצפים אחרים.
