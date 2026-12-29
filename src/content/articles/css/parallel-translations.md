---
title: "מקור ותרגום זה לצד זה כשרוחב המסך מאפשר"
description: "מהדורה דו־לשונית מבקשת להשוות בין שני נוסחים בלי לכווץ כל אחד מהם לטור של שלוש מילים. נסו פריסה שמתקפלת לזוג פסקאות במסך צר."
section: "css"
level: "מתקדמים"
order: 190
answer: "סדרו במקור כל קטע לצד התרגום שלו. הוסיפו בעזרת Flexbox אפשרות לתצוגה מקבילה כשהרוחב מספיק, עם אפשרות לחזור לטור אחד."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · flex-wrap", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/flex-wrap"}, {"title": "MDN · flex", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/flex"}, {"title": "MDN · @supports", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@supports"}, {"title": "W3C · EPUB Accessibility Techniques 1.1", "url": "https://www.w3.org/TR/epub-a11y-tech-11/"}, {"title": "W3C · Declaring language in HTML", "url": "https://www.w3.org/International/questions/qa-html-language-declarations"}]
related: ["accessibility/lists-instructions", "accessibility/two-column-story"]
---

## מתחילים מהגרסה הצרה

בשני מסמכים נפרדים קשה להשוות את המשפט השישי בכל פעם מחדש. קבצו את המקור ואת התרגום בזוגות קטנים. לכל קטע תנו שפה וכיוון כתיבה, והשאירו את סדר הקריאה עקבי לאורך כל הפרק.

```html
<div class="pair">
  <p lang="he" xml:lang="he" dir="rtl">בלילה הגיע הים עד החלון.</p>
  <p lang="en" xml:lang="en" dir="ltr">At night the sea reached the window.</p>
</div>
```

```css
@supports (display: flex) and (flex-wrap: wrap) {
  .pair { display: flex; flex-wrap: wrap; }
  .pair > p { flex: 1 1 15em; margin: .5em; }
}
```

הרוחב ההתחלתי של כל פסקה הוא `15em`. יחד עם השוליים הוא משפיע על הרגע שבו הפסקה השנייה תעבור לשורה משלה. בלי הכללים נשארות שתי פסקאות רצופות.

## כשהתרגום כפול באורכו

החליפו את המשפט בשתי גרסאות ארוכות שאחת מהן כוללת הסבר. בדקו את הזוג הראשון, את האחרון ואת זה שחוצה בין עמודים. `@supports` בודק אם מנוע מכיר הצהרה מסוימת. הוא אינו מבטיח שפריסה מקבילה תתפצל היטב במעבר דף. אם אחד הנוסחים נחתך, השאירו את הפסקאות בטור אחד.
