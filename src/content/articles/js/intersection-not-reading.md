---
title: "הפסקה הגיעה למסך. האם מישהו קרא אותה?"
description: "בדפדפן אפשר להפעיל איור כשרמז נכנס למסך. בונים דוגמה עם IntersectionObserver ומגלים למה אותו קוד עלול להיכשל דווקא בפסקה הכי ארוכה."
section: "js"
level: "ביניים"
order: 90
answer: "עקבו אחרי אלמנט קטן בתחילת הסצנה והגיבו כשהוא חוצה סף נראות. השתמשו באירוע כדי לתזמן תצוגה. הוא לא יכול לספר אם מישהו קרא את המילים."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · IntersectionObserver", "url": "https://developer.mozilla.org/en-US/docs/Web/API/IntersectionObserver"}]
related: ["experiments/svg-animation", "js/font-promise"]
---

הספינה צריכה להופיע רק כשמגיעים למילה ״יבשה״. אפשר להקשיב לכל תזוזת גלילה. אפשר גם לבקש מהדפדפן להודיע כשמילת המפתח נכנסת לתמונה.

## גרמו למילה להדליק אות

שתלו בפרק ארוך `<span id="shore">יבשה</span>`. אחרי הפסקה הוסיפו `<p id="flag">מפרש באופק</p>`. בדפדפן התומך בממשק נוסיף לפסקה מסגרת כשחצי מהמילה מופיע במסך.

```js
if ('IntersectionObserver' in window) {
  const flag = document.querySelector('#flag');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= 0.5) {
        flag.style.borderInlineStart = '0.3em solid currentColor';
        observer.disconnect();
        break;
      }
    }
  }, { threshold: 0.5 });
  observer.observe(document.querySelector('#shore'));
}
```

## המלכודת של הענק

העבירו את המזהה לפרק שגובהו שלושה מסכים. עכשיו גם כשאתם קוראים באמצעו, חצי מהפרק לעולם לא ייכנס למסך בבת אחת. החזירו את המזהה למילה וגללו מהר. אפשר בהחלט להדליק את האות גם בלי לעצור. לכן החלטה כמו ״סיימתם את הפרק״ כדאי להשאיר בידי הקורא.
