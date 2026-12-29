---
title: "שני חלונות וספר אחד שמדפדף ביניהם"
description: "ערב קריאה מול קהל, מחשב אחד ושני חלונות דפדפן. עם BroadcastChannel אפשר להעביר סימן מהחלון של המנחה לתצוגה של הקהל בלי שרת הודעות."
section: "js"
level: "מתקדמים"
order: 180
answer: "פתחו שני חלונות מאותו אתר ובאותה סביבת דפדפן. שלחו בערוץ משותף רק מזהה של קטע והציגו בחלון השני את הטקסט שכבר נמצא בו."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · BroadcastChannel", "url": "https://developer.mozilla.org/en-US/docs/Web/API/BroadcastChannel"}]
related: ["design/play-scripts", "js/voice-casting"]
---

המנחה רוצה לראות את ההערה ״לעצור כאן ולחכות לצחוק״. הקהל יכול להסתפק בפסקה. במקום לשקף את כל המסך, בואו נשתף בין החלונות רק מילה אחת.

## פתחו שתי לשוניות

הריצו את הדוגמאות כשני דפים מאותו מקור, באותו פרופיל דפדפן עם תמיכה ב־BroadcastChannel ובאותה מחיצת אחסון. בדף הקהל הוסיפו `<p id="screen">ערב טוב</p>` ואת הקוד הבא.

```js
const feed = new BroadcastChannel('reading-room');
const poems = new Map([
  ['moon', 'הלילה שכח את האור דולק.']
]);
feed.onmessage = ({ data }) => {
  if (poems.has(data)) {
    document.querySelector('#screen').textContent = poems.get(data);
  }
};
```

בדף המנחה הוסיפו כפתור רגיל וכתבו אחריו את השורות הבאות.

```js
const cue = new BroadcastChannel('reading-room');
document.querySelector('button').onclick = () => cue.postMessage('moon');
```

## תקלת הבכורה

רעננו את דף הקהל אחרי הלחיצה. הברכה חזרה, כי ההודעה נשלחה לפני שהמאזין החדש הצטרף. להופעה אמיתית הכינו כפתור לשידור חוזר וקיצור ידני לעבור בין הקטעים.

הערוץ אינו פרטי ללשוניות שבחרתם. דפים נוספים באותו מקור יכולים להאזין לו. השאירו את הערות הבימוי אצל המנחה וסגרו את הערוצים עם `close()` בתום המופע.
