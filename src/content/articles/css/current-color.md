---
title: "איך קו דק יודע מה צבע האותיות בלילה?"
description: "מסגרת שחורה סביב מכתב עלולה להיעלם בערכה כהה. בעזרת מילת מפתח אחת אפשר לגרום למסגרת, לקו ההפרדה ולכותרת להחליף צבע באותו רגע."
section: "css"
level: "מתחילים"
order: 150
answer: "השתמשו ב־`currentColor` כצבע המסגרת. הערך מתייחס לצבע הטקסט המחושב של הרכיב, כך שהקו יכול להשתנות יחד איתו בתצוגות שונות."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · currentColor", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value"}, {"title": "MDN · prefers-color-scheme", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-color-scheme"}, {"title": "W3C · CSS Cascading and Inheritance", "url": "https://www.w3.org/TR/css-cascade-5/"}]
related: ["accessibility/pale-caption", "css/media-queries-dark-mode"]
---

## מגירה אחת, שלוש מעטפות

הכניסו לכל פרק מכתב קצר והוסיפו לקו העליון תפקיד קבוע. בכל פעם שקו כפול מופיע, מתחלף כותב המכתב. ודאו ששמו עדיין מופיע בטקסט למקרה שהקו אינו מוצג.

```css
.letter {
  border-top: .25em double currentColor;
  padding-top: .8em;
}
.letter h2 {
  color: inherit;
}
```

כדי לראות את המנגנון גם בעורך, הגדירו זמנית `color: purple` על המכל שעוטף את המכתבים. הקו אמור להצטרף לטקסט הסגול. אחר כך מחקו את הצבע הזמני ועברו לערכה כהה בקורא.

## כשהכותרת לבנה והקו נשאר שחור

`currentColor` שואב את הצבע של הרכיב שעליו הוגדרה המסגרת. אם האפליקציה החליפה רק את צבע הכותרת הפנימית, לצבע של מעטפת המכתב יכולה להישאר הגדרה אחרת לגמרי.

העבירו בעותק ניסוי את `border-top` מהמעטפת אל הכותרת והשוו בין הערכות. אם הקו נצבע כמו שצריך אך התרחק משאר המכתב, בדקו גם את המרווח החיצוני של הכותרת. הוא זז יחד עם האחריות לקו.
