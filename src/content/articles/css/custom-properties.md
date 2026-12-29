---
title: "משתנה CSS אחד לכיוון המרווחים של סדרה שלמה"
description: "עשרה קובצי פרקים חולקים סגנון לתיבות מידע. השתמשו במשתנה כדי לנסות צפיפות שונה בספר החדש וגלו מה קורה כשהערך שמחכה לו חסר או שגוי."
section: "css"
level: "מתקדמים"
order: 200
answer: "הגדירו משתנה בגיליון משותף והשתמשו בו בתוך `var()`. הקדימו להצהרה עם המשתנה ערך פשוט עבור קוראים שאינם מפרשים את הפונקציה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · var()", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/var"}, {"title": "MDN · padding-inline-start", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/padding-inline-start"}, {"title": "W3C · CSS Cascading and Inheritance", "url": "https://www.w3.org/TR/css-cascade-5/"}]
related: ["css/media-queries-dark-mode", "accessibility/pale-caption"]
---

## קצת יותר אוויר במדריך הטיולים

לכל הספרים בסדרה יש תיבות עם הצעות לעצירה. בכרך העירוני יש עשרות כאלה בפרק, ובכרך המדברי מופיעה רק אחת בדרך. נסו לשנות את המרווח בצד ההתחלה בלי לערוך כל תיבה לחוד.

```css
:root { --stop-space: 1em; }
.city { --stop-space: .6em; }
.stop {
  padding-inline-start: .8em;
  padding-inline-start: var(--stop-space, .9em);
}
```

הכניסו תיבה עם המחלקה `stop` לתוך קטע בשם `city` ועוד אחת מחוצה לו. בקורא שתומך בכללים תקבלו שני מרווחים שונים. מחקו את שתי ההגדרות של המשתנה. הערך `.9em` מתוך הפונקציה אמור לתפוס את מקומן. ההצהרה הראשונה עוזרת במנוע שמכיר את הריפוד הלוגי ומדלג על הפונקציה.

## בדיקת תקלה בצבע ירוק

הגדירו את `--stop-space` כ־`green` בעותק ניסוי. המשתנה קיים, אבל הצבע חסר משמעות כריפוד. במקרה הזה גם ערך הגיבוי הפנימי אינו מציל את ההצהרה, וערך קודם לא בהכרח יחזור. בדקו את סוג הערך שמגיע מכל האזורים בגיליון לפני שאתם משנים את כל הסדרה.
