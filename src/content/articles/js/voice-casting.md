---
title: "מבחן בד לקול העברי של הספר שלכם"
description: "איך בודקים אילו קולות עבריים זמינים בדפדפן ולמה הרשימה עלולה להיות ריקה בהתחלה? כפתור אחד נותן לכל קול הזדמנות לקרוא את אותה שורה."
section: "js"
level: "ביניים"
order: 140
answer: "בקשו את רשימת הקולות ב־getVoices והאזינו גם לאירוע voiceschanged. תנו לקוראים לבחור קול זמין ולבדוק אותו על משפט לפני הקראת פרק שלם."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · SpeechSynthesis", "url": "https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis"}]
related: ["js/silent-tab", "reading/audiobook-timer", "js/two-windows"]
---

״בשבע יצאנו מבאר שבע עם שבע מזוודות״. במשפט הקטן הזה יש שם מקום, שעה ומספר. הכניסו אותו לאודישן לפני שמפקידים בידי קול ממוחשב ספר שלם.

## במה קטנה לקולות

בדף רשת כתבו `<div id="voices"></div>` והוסיפו אחריו את הקוד. הדוגמה משתמשת במשפט פומבי קצר. שירותי קול עשויים לפעול מרחוק, ולכן השאירו טיוטות פרטיות מחוץ למבחן.

```js
const box = document.querySelector('#voices');
const synth = window.speechSynthesis;
function listVoices() {
  const voices = synth?.getVoices().filter(
    v => /^he(-|$)/i.test(v.lang)
  ) ?? [];
  box.textContent = voices.length ? '' : 'טרם נמצא קול עברי';
  for (const voice of voices) {
    const b = document.createElement('button');
    b.textContent = voice.name;
    b.onclick = () => {
      synth.cancel();
      const line = new SpeechSynthesisUtterance(
        'בשבע יצאנו מבאר שבע עם שבע מזוודות.'
      );
      line.voice = voice;
      line.lang = voice.lang;
      synth.speak(line);
    };
    box.append(b);
  }
}
synth?.addEventListener('voiceschanged', listVoices);
listVoices();
```

## הקשיבו גם לרווחים

שימו פסיק אחרי ״בשבע״ ונסו שוב. מה השתנה בהפסקה ובמשך המשפט? רשמו את שם הקול והמכשיר לצד התוצאה. במכשיר אחר עשוי להופיע הרכב שחקנים אחר לגמרי. אם לא קיבלתם אף כפתור, בדקו אם יש קול עברי זמין במערכת והמשיכו להציג את הטקסט לקריאה שקטה.
