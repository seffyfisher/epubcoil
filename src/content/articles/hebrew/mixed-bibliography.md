---
title: "רשימת מקורות בשתי שפות בלי מלחמת שוליים"
description: "מקור באנגלית עם כותרת עברית, מקור בעברית עם שם כתב עת באנגלית ומספרי עמודים בסוף. איך מסדרים ביבליוגרפיה שהקוראים יוכלו להעתיק ממנה."
section: "hebrew"
level: "ביניים"
order: 230
answer: "הגדירו את כיוון הרשומה המלאה לפי השפה שמובילה אותה. בודדו בתוכה שמות בשפה השנייה והשאירו את סימני ההפרדה עם הרשומה הראשית."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"url": "https://www.w3.org/International/questions/qa-html-dir", "title": "W3C Internationalization — כיוון טקסט ב־HTML"}, {"url": "https://www.w3.org/International/articles/inline-bidi-markup/", "title": "W3C Internationalization — בידוד רצפים דו־כיווניים"}, {"url": "https://www.w3.org/International/questions/qa-html-language-declarations", "title": "W3C Internationalization — הצהרות שפה"}]
related: ["hebrew/metadata-rtl", "production/creator-roles"]
---

יש נטייה לעצב ביבליוגרפיה כגוש אחד כי היא נראית כמו רשימה אחידה. אבל אצל לביא השנה באה אחרי שם עברי ואצל Hale אחרי שם אנגלי. סימני ההפרדה צריכים למצוא את מקומם בכל שורה מחדש.

## שתי רשומות מומצאות לתרגול

```html
<ul dir="rtl">
  <li><p dir="rtl">לביא, רות (2021). ארכיוני ים.
    <cite dir="ltr" lang="en" xml:lang="en">Port Studies</cite>,
    עמ׳ <bdi dir="ltr">18–24</bdi>.</p></li>
  <li><p dir="ltr" lang="en" xml:lang="en">Hale, A. (2022).
    <cite dir="rtl" lang="he" xml:lang="he">מחברות נמל</cite>. Haifa.</p></li>
</ul>
```

בחרנו פסקה בתוך כל פריט כדי שהרשימה תשמור על מסגרת עקבית. בתוך הפסקה האנגלית הכותרת העברית מקבלת גם כיוון וגם שפה מקומיים. ברשומה העברית טווח העמודים מבודד כרצף אחד.

## מבחן ההעתקה של הסטודנט

העתיקו כל רשומה למסמך אחר ובדקו שהשם, השנה והטווח נשמרו לפי סדר ההקלדה. בהדבקה כטקסט פשוט ייתכן שמידע הכיוון שבתבנית ייעלם. בדקו שוב לאחר שמגדירים במסמך היעד את כיוון הפסקה המתאים. אם רק שם כתב העת זז, בדקו אם הפסיק שמפריד בינו לבין העמודים הוכנס בטעות לתוך התג שלו.
