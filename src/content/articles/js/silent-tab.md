---
title: "עברתם ללשונית אחרת. למה הים עדיין רועש?"
description: "פס קול שמלווה פרק באתר עלול להמשיך לנגן בזמן שעונים להודעה. כך משתמשים ב־Page Visibility כדי לעצור אותו ומשאירים לקורא את בחירת החזרה."
section: "js"
level: "ביניים"
order: 150
answer: "האזינו לאירוע visibilitychange במסמך ועצרו את נגן האווירה כשהמסמך מוסתר. בחזרה לעמוד חכו לבחירה מפורשת של הקורא לפני שתשמיעו שוב את הים."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · Page Visibility API", "url": "https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API"}]
related: ["js/audio-cues", "js/voice-casting"]
---

בדממה שבין שתי פסקאות שומעים גלים ושחפים. נהדר, עד שמתחילה שיחת עבודה. אם הוספתם אווירה קולית לסיפור רשת, תנו לה נימוסים של אורחת.

## מי החליט על השקט

שימו קובץ קול משלכם לצד הדף. תנו לנגן פקדים גלויים, בלי הפעלה אוטומטית. מתחתיו אפשר להסביר למה הושתק.

```html
<audio id="sea" controls src="sea.mp3"></audio>
<p id="notice" role="status"></p>
```

```js
const sea = document.querySelector('#sea');
const note = document.querySelector('#notice');
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !sea.paused) {
    sea.pause();
    note.textContent = 'הגלים נעצרו. אפשר להמשיך בנגן.';
  }
});
sea.addEventListener('play', () => { note.textContent = ''; });
```

## שלוש כניסות לאותו חוף

עברו ללשונית אחרת בזמן נגינה וחזרו. אחר כך עצרו ידנית וצאו שוב. בפעם השלישית פתחו את העמוד בלי ללחוץ על ניגון. רק במקרה הראשון צריכה להופיע הודעת העצירה.

אין כאן חיווי על תשומת לב אנושית. חלון שנשאר גלוי בזמן שיחה עשוי להמשיך לנגן. השאירו את פקדי השמע בהישג יד. בספר שמע שהמאזינים בחרו לנגן ברקע דווקא כדאי לברר מה הם מצפים שיקרה.
