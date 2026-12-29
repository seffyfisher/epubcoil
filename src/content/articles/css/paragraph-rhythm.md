---
title: "למה הפסקה הראשונה בפרק מתחילה קצת הצדה?"
description: "בפרוזה אפשר להזיח רק את הפסקאות שבאות מיד אחרי פסקה אחרת. הכירו את סימן הפלוס שחוסך סימון ידני של כל פתיחת פרק וכל חזרה מסצנה."
section: "css"
level: "מתחילים"
order: 120
answer: "כתבו כלל בסיס לכל הפסקאות בפרוזה וכלל נוסף עבור `p + p`. הבורר השני פועל כשהפסקה באה מיד אחרי פסקה אחות באותו מכל."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · Next-sibling combinator", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/Next-sibling_combinator"}, {"title": "MDN · text-indent", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/text-indent"}, {"title": "MDN · margin", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/margin"}]
related: ["reading/reading-mode", "reading/books-spacing"]
---

## תרגיל בארבע פסקאות

הקלידו שתי פסקאות, אחריהן מעבר סצנה, ואז עוד שתיים. היינו רוצים שרק הפסקה השנייה והרביעית יקבלו כניסה קטנה בשורה הראשונה. את הראשונה והשלישית קל לזהות לפי מה שמופיע לפניהן.

```html
<section class="story">
  <h2>יום שלישי</h2>
  <p>השעון צלצל.</p>
  <p>איש לא קם.</p>
  <hr />
  <p>שוב יום שלישי.</p>
  <p>הפעם קמנו.</p>
</section>
```

```css
.story > p { margin: 0; text-indent: 0; }
.story > p + p { text-indent: 1.2em; }
```

הסימן `>` מגביל את הכלל לילדים ישירים של קטע הסיפור. כך אפשר לשלב בהמשך ציטוט שיש לו ריווח משלו.

## מי התגנב בין האחיות?

אם פסקה מסוימת מסרבת לזוז, פתחו את קובץ הפרק ובדקו מה קדם לה בקוד. סימון מספר עמוד שהוצב כרכיב נפרד בין שתי פסקאות שובר את רצף האחיות, גם כשהוא בלתי נראה.

השאירו את סימון העמוד הדרוש לניווט. אם הוא קוטע את המקצב במקומות מעטים בלבד, הוסיפו לפסקה שאחריו מחלקת עיצוב ייעודית ובדקו מחדש.
