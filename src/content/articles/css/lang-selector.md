---
title: "איך מחליפים את הגופן רק במכתבים שבצרפתית?"
description: "שלוש שפות, שני כיווני כתיבה ועשרות מכתבים. השתמשו בסימון השפה שכבר קיים בספר כדי לבחור אילו פסקאות יקבלו גופן משלהן, בלי לסמן כל שורה."
section: "css"
level: "ביניים"
order: 270
answer: "השתמשו בבורר `:lang(fr)` על הפסקאות הרלוונטיות. הוא בוחן את השפה של הרכיב, כולל שפה שירש מהמכל, ויכול להתאים גם לגרסאות אזוריות שלה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · :lang()", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:lang"}, {"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/"}, {"title": "W3C · EPUB Reading Systems 3.3", "url": "https://www.w3.org/TR/epub-rs-33/"}, {"title": "W3C · Declaring language in HTML", "url": "https://www.w3.org/International/questions/qa-html-language-declarations"}]
related: ["basics/book-dictionary", "hebrew/voice-switch"]
---

## הגלויה ממונטריאול

סמנו את המכתב כולו כצרפתית של קנדה. בגוף המכתב מופיעה גם הערת מתרגמת בעברית. תנו לה שפה וכיוון משלה. כך תוכלו לבחור את הפסקאות הצרפתיות באמצעות כלל אחד גם כשהן מתרבות לאורך הספר.

```html
<div class="mail" lang="fr-CA" xml:lang="fr-CA" dir="ltr">
  <p>La neige arrive demain.</p>
  <p lang="he" xml:lang="he" dir="rtl">הערת המתרגמת. זהו השלג הראשון באותה שנה.</p>
</div>
```

```css
.mail p:lang(fr) { font-family: serif; }
.mail p:lang(he) { font-family: sans-serif; }
```

הפסקה הראשונה יורשת את השפה מהמעטפת. בורר כמו `p[lang="fr"]` יחפש מאפיין מפורש עם ערך מדויק על הפסקה ולכן יחמיץ אותה כאן.

## כשהשם בעברית מתחבא בתוך שורה צרפתית

הוסיפו לפסקה הראשונה `span` עם שם עברי וסימון שפה מתאים. שני הכללים שלנו בוחרים רק פסקאות. כדי לתת גם לשם משפחה טיפוגרפית אחרת הוסיפו בורר ממוקד עבור אותו רכיב.

החליפו גופן בקורא. גם אם שתי השפות מוצגות עכשיו באותה משפחה, הכיוון, סימון השפה והכיתוב ״הערת המתרגמת״ עדיין עושים את עבודתם.
