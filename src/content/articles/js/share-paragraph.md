---
title: "לשלוח לחבר את הפסקה, בלי לאבד אותו בדף הבית"
description: "שיתוף ספר בדפדפן יכול להוביל ישר לסצנה הנכונה. בונים כתובת עם עוגן קבוע וכפתור Web Share שמשאיר כתובת להעתקה גם כשאין תפריט שיתוף."
section: "js"
level: "ביניים"
order: 130
answer: "תנו לפסקה מזהה יציב, הוסיפו אותו לכתובת ציבורית נקייה והפעילו navigator.share מתוך לחיצה. כשאין תמיכה, השאירו קישור שאפשר להעתיק."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · share", "url": "https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share"}]
related: ["reading/rescue-notes", "js/quote-selection", "reading/paper-club"]
---

שלחתם לחברה מסה ארוכה עם ההודעה ״את חייבת לקרוא את השורה על הסבא״. היא שלחה בחזרה סימן שאלה. בואו נצמצם את המרחק בין הקישור לבין הסבא.

## קישור לפני כפתור

בדף ציבורי שמזוהה לפי הנתיב שלו תנו לפסקה `id="grandpa"`. הוסיפו את הרכיבים הבאים מחוץ לפסקה.

```html
<a href="#grandpa" id="direct">קישור לפסקה</a>
<button hidden id="share">שיתוף הפסקה</button>
```

```js
const link = document.querySelector('#direct');
const url = new URL(location.pathname, location.origin);
url.hash = link.hash;
link.href = url.href;
const send = document.querySelector('#share');
send.hidden = !navigator.share;
send.onclick = async () => {
  try {
    await navigator.share({ title: document.title, url: url.href });
  } catch (error) {
    if (error.name !== 'AbortError') {
      send.textContent = 'אפשר להעתיק את הקישור שליד הכפתור';
    }
  }
};
```

## בדקו דרך עיניים זרות

פתחו את הקישור בחלון פרטי. אם הגעתם למסך כניסה, כתובת הקורא המקומי שלכם אינה כתובת ציבורית לספר. בפרויקט שמזהה ספר לפי פרמטרים בכתובת, בנו מראש נתיב שיתוף ייעודי. בדקו ב־HTTPS גם ביטול של תפריט השיתוף. התחרטות היא סיום לגיטימי לחלוטין.
