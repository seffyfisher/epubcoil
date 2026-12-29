---
title: "לאן ברח המינוס בסכום של 12 שקלים וחצי?"
description: "בתצוגת חשבון מתוך רומן, סימן אחד מבדיל בין זיכוי לחוב. כך מעצבים סכום בשקלים בדפדפן ובודקים מה קורה לסימן, לרווח ולסמל המטבע בתוך עברית."
section: "hebrew"
level: "מתקדמים"
order: 220
answer: "עצבו את הסכום המלא באמצעות `Intl.NumberFormat` עם הגדרות אזוריות לישראל. בדקו את חלקי התצוגה ואת הסימן לפני שאתם מחליטים להסיר רווחים או תווים בלתי נראים."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat", "title": "MDN — Intl.NumberFormat"}, {"url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/formatToParts", "title": "MDN — NumberFormat.formatToParts"}, {"url": "https://www.unicode.org/reports/tr9/", "title": "Unicode — האלגוריתם הדו־כיווני UAX #9"}]
related: ["css/tabular-digits", "hebrew/bidi-numbers-latin"]
---

ברשימת ההוצאות של הגיבורה יש שתי שורות כמעט זהות. באחת נכנס כסף ובשנייה יצא. אם מצמידים ידנית סימן מינוס ומטבע משני הצדדים, קל להתבלבל בין סדר ההקלדה לסדר שמוצג בפסקה עברית.

## פרקו את המחיר לחלקיו

```js
const shekels = new Intl.NumberFormat("he-IL", {
  style: "currency", currency: "ILS"
});
for (const value of [-12.5, 12.5]) {
  console.log(shekels.format(value));
  console.table(shekels.formatToParts(value));
}
```

חפשו שורה מסוג `minusSign` במספר השלילי. לצד הספרות, החלק העשרוני והמטבע עשויים להופיע רכיבי `literal` שכוללים רווחים וסימני כיווניות. הפלט המילולי יכול להשתנות בין סביבות. שמרו את המספר המקורי לצורך חישובים ואת התוצאה המעוצבת לתצוגה בלבד.

## חזרו לשורה המלאה

הציגו את התוצאה אחרי המילים "יתרת החשבון" ולפני תאריך. נסו את שני הסכומים, כולל העתקה והגדלת הכתב. אם יתרת החוב היא רמז בסיפור, אפשר להוסיף גם את המילה "חוב" במפורש. כך הפרט נשאר מובן כשהמשפט מוקרא בקול.

אם מעתיקים את הסכום לטבלת עבודה, בדקו שהעמודה אכן מאפשרת חיבור וחיסור. מחיר מעוצב עם סמל מטבע עלול להיקלט כטקסט.
