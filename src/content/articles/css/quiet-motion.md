---
title: "אנימציית פתיחה שאפשר לוותר עליה בשקט"
description: "מילה שנעה מעט בשער הפרק יכולה להוסיף קצב. בנו פתיחה שנשארת שלמה במנוחה ובדקו אותה גם כשמפעילים העדפה להפחתת תנועה במכשיר."
section: "css"
level: "ביניים"
order: 210
answer: "עצבו קודם את מצב הסיום הסטטי. הוסיפו תנועה קצרה רק בתוך שאילתה של `prefers-reduced-motion: no-preference`, בלי להסתיר מידע חיוני."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · prefers-reduced-motion", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion"}, {"title": "MDN · animation", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/animation"}, {"title": "W3C · EPUB Reading Systems 3.3", "url": "https://www.w3.org/TR/epub-rs-33/"}]
related: ["accessibility/stop-the-tide", "experiments/quiet-edition"]
---

## הכותרת כבר כאן

בפרק ששמו ״עלייה״ המילה הראשונה יכולה להתרומם קלות למקומה. התחילו בכותרת רגילה וקריאה. בגרסת הניסוי היא תתחיל מעט נמוך יותר ותסיים בדיוק במקום שהוקצה לה בטקסט.

```css
@keyframes rise {
  from { transform: translateY(.25em); }
  to { transform: translateY(0); }
}

@media (prefers-reduced-motion: no-preference) {
  .ascent { animation: rise 450ms ease-out 1; }
}
```

המספר האחרון מבקש מחזור אחד. גם מנוע שמתעלם מכל האנימציה יכול להציג את הכותרת במקומה. בדקו שהמילה עדיין קריאה כשהכותרת מתחלקת לשתי שורות וששום תיבה סמוכה אינה מסתירה אותה במהלך התזוזה.

## שלוש כניסות לאותו פרק

פתחו את הפרק מתוכן העניינים, עברו לפרק הבא וחזרו. אחר כך הפעילו הפחתת תנועה במערכת ופתחו את הספר מחדש. רשמו מתי האנימציה מופיעה והאם התנועה באמת נעלמת.

קורא ספרים יכול להתנהג אחרת מהדפדפן שבו הכנתם את הדוגמה. אם האפליקציה אינה משקפת את העדפת המכשיר כמצופה, השאירו את הכותרת במנוחה במהדורה שמיועדת לה.
