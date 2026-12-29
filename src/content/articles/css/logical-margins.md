---
title: "קו צד שעובר אוטומטית בין עברית לאנגלית"
description: "בקובץ אחד מסתתרים יומן עברי ומכתב אנגלי. איך מושכים קו בתחילת כל פסקה בלי ליצור שני סגנונות מקבילים ולתקן ידנית את הכיוונים בכל פרק?"
section: "css"
level: "ביניים"
order: 90
answer: "הגדירו את כיוון הכתיבה במסמך ובקשו מסגרת וריווח בצד `inline-start`. בכתיבה אופקית תחילת השורה נמצאת מימין בעברית ומשמאל באנגלית."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · margin-inline-start", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/margin-inline-start"}, {"title": "MDN · border-inline-start", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/border-inline-start"}, {"title": "MDN · padding-inline-start", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/padding-inline-start"}, {"title": "W3C · Structural markup and right-to-left text", "url": "https://www.w3.org/International/questions/qa-html-dir"}, {"title": "W3C · Declaring language in HTML", "url": "https://www.w3.org/International/questions/qa-html-language-declarations"}]
related: ["css/hanging-indent", "design/margin-stories"]
---

## החליפו מכתב בלי להזיז את הקו

תנו לשני קטעים את אותו שם מחלקה. הסגנון המשותף מייצג דברים שנכתבו בכתב יד. השפה והכיוון שייכים לכל קטע בנפרד. בדוגמה הזאת הנהג השאיר פתק בשתי שפות.

```html
<p class="note" dir="rtl" lang="he" xml:lang="he">השארתי את הדלת פתוחה.</p>
<p class="note" dir="ltr" lang="en" xml:lang="en">I left the door open.</p>
```

```css
.note {
  margin-inline-start: .5em;
  border-inline-start: .2em solid;
  padding-inline-start: .7em;
}
```

השוליים מרחיקים את כל הפתק מהקצה. הקו מופיע בתחילת השורה והריפוד מפריד בינו לבין האותיות. שלוש ההחלטות משתמשות באותו צד לוגי.

## אם הפתק האנגלי עדיין צמוד לימין

בדקו את הערך של `dir` על הפסקה עצמה. שינוי שפת המסמך בלבד אינו קובע כיוון כתיבה. חפשו גם הגדרת יישור ישנה שמוצמדת פיזית לימין.

כעת הציגו את הפסקה בקורא היעד. ייתכן שכללי עיצוב לוגיים מסוימים ייעלמו. אם שני הפתקים צריכים להישאר מזוהים תמיד, הוסיפו להם כותרת קטנה כמו ״מיומנו של הנהג״.
