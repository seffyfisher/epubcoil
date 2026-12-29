---
title: "איך אוספים ציטוט מהמסך בלי להעתיק את התפריט"
description: "בונים כרטיס ציטוט לקורא בדפדפן. בודקים ששני קצות הבחירה בתוך הפרק, מטפלים בבחירה הפוכה ומשאירים את ההחלטה לשתף בידי הקורא."
section: "js"
level: "ביניים"
order: 70
answer: "קראו את הבחירה דרך getSelection ובדקו את שני הקצוות מול רכיב הפרק. הציגו את התוצאה כטקסט והפרידו בין בחירה לבין שמירה או שיתוף."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · getSelection", "url": "https://developer.mozilla.org/en-US/docs/Web/API/Window/getSelection"}]
related: ["js/share-paragraph", "reading/bookmarks-as-questions", "hebrew/grapheme-preview"]
---

התחלתם לסמן משפט מהסוף להתחלה, גררתם קצת רחוק מדי ופתאום השם של כפתור החיפוש נהיה חלק מהשיר. הנה ניסוי קצר בדפדפן שמסרב בנימוס לבחירה כזאת.

## תנו לציטוט מקום מחוץ לפרק

הכניסו לדף את הדוגמה והוסיפו את קטע הקוד אחריה בתוך תגית `script`.

```html
<article>כשהגיע הבוקר, <em>החלון</em> כבר היה פתוח.</article>
<p>הפרק הבא</p>
<output></output>
```

```js
const chapter = document.querySelector('article');
const card = document.querySelector('output');
document.addEventListener('selectionchange', () => {
  const s = window.getSelection();
  const inside = s && !s.isCollapsed &&
    chapter.contains(s.anchorNode) && chapter.contains(s.focusNode);
  card.textContent = inside ? s.toString().trim() : '';
});
```

## נסו שלוש גרירות

התחילו במילה המודגשת וצאו ממנה אל ״כבר״. הפכו כיוון ונסו שוב. בשני המקרים הכרטיס צריך להכיל את המילים בסדר הקריאה. עכשיו המשיכו עד ״הפרק הבא״. הכרטיס אמור להתרוקן.

הדוגמה מניחה שהפרק נמצא במסמך הנוכחי. אם אתם מציגים אותו במסגרת נפרדת, מקמו את ההאזנה במסמך הפרק הנגיש לכם. בדקו גם בחירה ממושכת בטלפון לפני שתבנו תפריט שצף מעל הידיות.
