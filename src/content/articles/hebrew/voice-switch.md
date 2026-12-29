---
title: "סמנו לקריינות מתי לעבור מלונדון ליפו"
description: "ציטוט אנגלי בפרק עברי יכול להיראות מצוין ולהישמע משונה. כך מבדילים בין שפת ההגייה לבין כיוון הכתיבה ובודקים מעבר קצר הלוך וחזור."
section: "hebrew"
level: "ביניים"
order: 180
answer: "הגדירו לציטוט את שפתו ואת כיוונו בנפרד. השפה מספקת רמז למנוע ההקראה, והכיוון קובע איך הקטע משתלב בפסקה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"url": "https://www.w3.org/International/questions/qa-html-language-declarations", "title": "W3C Internationalization — הצהרות שפה"}, {"url": "https://www.w3.org/WAI/WCAG22/Understanding/language-of-parts.html", "title": "W3C WCAG 2.2 — language of parts"}, {"url": "https://www.w3.org/International/questions/qa-html-dir", "title": "W3C Internationalization — כיוון טקסט ב־HTML"}]
related: ["css/lang-selector", "experiments/hidden-dialect", "experiments/ruby-whispers"]
---

"על השלט היה כתוב Last train to Jaffa. נשארנו על הרציף." אם בהקראה נשמע כאילו הקריין מנסה לפענח את השלט בעברית, בדקו מה הספר מספר ליישום על השפה של המשפט הזה.

## היכן השלט נגמר

בדוגמה הבאה הנקודה שייכת לשלט האנגלי והמשפט שאחריו חוזר לעברית.

```html
<p lang="he" xml:lang="he" dir="rtl">על השלט היה כתוב
  <span lang="en" xml:lang="en" dir="ltr">Last train to Jaffa.</span>
  נשארנו על הרציף.</p>
```

במסמך XHTML אפשר לשמור את ערכי `lang` ו־`xml:lang` זהים כדי לציין את אותה שפה בהקשרי HTML ו־XML. המאפיין `dir` מטפל בכיוון. עברית וערבית, למשל, חולקות כיוון כתיבה, ועדיין צריך להבחין ביניהן לצורכי הגייה.

## האזינו גם למשפט שאחרי

הכינו הקלטת בדיקה קצרה או רשמו את המילים כפי שנשמעו. בדקו אם התחלפה ההגייה בכניסה לציטוט ואם חזרה לעברית בסופו. התוצאה תלויה גם בשפות הזמינות במערכת ובהגדרות הקול. אם ההחלפה לא מתרחשת, השוו לדוגמה באנגלית בלבד באותו מנוע.
