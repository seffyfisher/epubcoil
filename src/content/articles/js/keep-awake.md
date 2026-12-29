---
title: "ספר בישול שמחזיק את המסך ער בזמן הלישה"
description: "ידיים מקומחות ומסך שנכבה הם סיבה טובה לנסות Screen Wake Lock. בונים מתג לדף מתכון שיודע להסביר גם מתי המכשיר ביטל את הבקשה."
section: "js"
level: "מתקדמים"
order: 120
answer: "בקשו להשאיר את המסך דולק רק אחרי בחירה מפורשת, הציגו חיווי כשהיא פעילה ותנו לקורא לשחרר אותה. המערכת רשאית לסרב או לבטל את הבקשה בעצמה."
published: "2026-12-29"
updated: "2026-12-29"
featured: true
sources: [{"title": "MDN · Screen Wake Lock API", "url": "https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API"}]
related: ["accessibility/lists-instructions", "design/recipe-on-screen"]
---

השלב הבא במתכון מצריך שתי ידיים פנויות. זה בדיוק הזמן לתת לטלפון משימה אחת קטנה. השאירו את ההוראות גלויות גם במכשירים שלא מסכימים להישאר ערים.

## מתג שמודה כשאין לו שליטה

בדף HTTPS שימו `<button id="stay">השאירו מסך דולק</button>` ואחריו את הקוד הבא.

```js
const button = document.querySelector('#stay');
let lock;
button.hidden = !navigator.wakeLock;
button.onclick = async () => {
  button.disabled = true;
  try {
    if (lock && !lock.released) {
      await lock.release();
    } else {
      lock = await navigator.wakeLock.request('screen');
      button.textContent = 'אפשר לכבות את המסך';
      lock.addEventListener('release', () => {
        button.textContent = 'השאירו מסך דולק';
      }, { once: true });
    }
  } catch {
    button.textContent = 'לא התאפשר כרגע, נסו שוב';
  } finally {
    button.disabled = false;
  }
};
```

## קפצו לרשימת הקניות

עברו ללשונית אחרת וחזרו. אם המערכת שחררה את הנעילה, הכפתור צריך להציע שוב הפעלה. בדוגמה בחרנו להמתין לבקשה נוספת כדי שמסך המתכון לא יישאר דולק בהפתעה.

נסו גם שחרור ידני. הוא מחזיר את השליטה למכשיר ולתזמון הרגיל שלו. בסיום המתכון שחררו כל נעילה שנותרה והרחיקו את הטלפון מהבצק.
