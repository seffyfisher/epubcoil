---
title: "כשהקריין לוחש, השורה מתחלפת"
description: "מצמידים שורות קצרות להקלטה בדפדפן בעזרת timeupdate. דילוג לאחור באמצע משפט מגלה למה כדאי לחשב מחדש את השורה הפעילה בכל עדכון."
section: "js"
level: "מתקדמים"
order: 200
answer: "החזיקו רשימת זמני התחלה ממוינת. בכל עדכון זמן מצאו את השורה האחרונה שכבר התחילה, גם אם המאזין גרר את הנגן עשרים שניות לאחור."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · timeupdate event", "url": "https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/timeupdate_event"}]
related: ["basics/audiobooks-media-overlays", "accessibility/missing-narration", "reading/reading-ritual"]
---

שלושה משפטים בסיפור, שלושה זמנים בהקלטה. נשמע כאילו מספיק להוסיף אחד למונה בכל פעם שמגיעים לסוף שורה. ואז מישהו רוצה לשמוע שוב את הלחישה.

## הקליטו עדות קצרה

הקליטו את השורות שלהלן, מדדו את תחילת כל משפט בשניות ועדכנו את המספרים. בדף שימו נגן `<audio controls src="story.mp3"></audio>` ורכיב `<p id="cue"></p>`.

```js
const player = document.querySelector('audio');
const cue = document.querySelector('#cue');
const lines = [
  [0, 'לא היה איש בבית.'],
  [2.4, 'כך לפחות חשבתי.'],
  [5.1, 'ואז מישהו לחש את שמי.']
];
function sync() {
  const active = lines.filter(([t]) => t <= player.currentTime).pop();
  cue.textContent = active?.[1] ?? '';
}
player.addEventListener('timeupdate', sync);
player.addEventListener('seeked', sync);
sync();
```

## נסו לדלג ישר לסוף

גררו את המחוון לסוף ואז להתחלה. השורה אמורה להשתנות בשני הכיוונים. תדירות האירועים תלויה בעומס ובדפדפן, לכן השוואה כמו `currentTime === 2.4` תחמיץ בקלות את הרגע המבוקש.

זה ניסוי תצוגה קצר. לצד הנגן הציעו תמליל מלא, ובספר EPUB עם הקראה מסונכרנת הכירו גם את [Media Overlays](/basics/audiobooks-media-overlays/).
