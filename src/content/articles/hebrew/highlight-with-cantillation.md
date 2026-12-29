---
title: "החיפוש מצא את ערב. המרקר נחת על המקף"
description: "נכתוב מנגנון שמוצא מילים בתוך פסוק מנוקד ומוטעם ומחזיר את ההדגשה לתווים המדויקים בטקסט המקורי, כולל הסימנים שמופיעים אחרי האות האחרונה."
section: "hebrew"
level: "מומחים"
hebrewLab: "microscope"
order: 510
answer: "שמרו לכל חלק במפתח החיפוש את תחילת האשכול המקורי ואת סופו. אחרי ההתאמה החזירו את הטווח למקור, כולל הניקוד והטעמים שבקצות המילה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "ספריא · בראשית א׳, י״ג, מקרא על פי המסורה", "url": "https://www.sefaria.org.il/Genesis.1.13"}, {"title": "Unicode · גבולות של אשכולות כתיבה", "url": "https://www.unicode.org/reports/tr29/"}, {"title": "MDN · חלוקת טקסט באמצעות Intl.Segmenter", "url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter/segment"}, {"title": "Unicode · עברית, אותיות, סימנים וטעמים", "url": "https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-9/"}, {"title": "Unicode · צורות נרמול", "url": "https://www.unicode.org/reports/tr15/"}]
related: ["hebrew/search-without-nikud", "js/search-paint"]
---

מערכת החיפוש מצאה את המילה ״ערב״. היא החזירה את המספר ארבע. המפתח לקח שלושה תווים מהמקום הרביעי של הטקסט המנוקד והדגיש אותם. מתחת למרקר הצהוב הופיע חלק מהפועל שקודם למקף. מי טעה בספירה?

שבו עם שני דפים. על הראשון כתבו ״וַֽיְהִי־עֶ֥רֶב״, קטע מ[בראשית א׳, י״ג](https://www.sefaria.org.il/Genesis.1.13) לפי מקרא על פי המסורה. על השני כתבו את אותן אותיות והמקף אחרי הסרת הסימנים. בעותק השני המילה מתחילה בהיסט 4 כשסופרים מאפס. בעותק הראשון גם הפתח והמתג תפסו מקום. צריך מפה בין הדפים.

## משאירים עקבות בזמן הניקוי

נבנה מפתח חיפוש לפסוק יחיד במסוף דפדפן עם `Intl.Segmenter`. נחלק את הטקסט לאשכולות כתיבה, יחידות שכוללות כאן אות עם הסימנים ששייכים לה. לכל יחידת קוד במפתח נרשום מאיזה אשכול הגיעה. ב־JavaScript גם `indexOf` וגם `slice` משתמשים בהיסטים של יחידות UTF־16. לכן הלולאה הפנימית מודדת אורך באותן יחידות.

```js
const segmenter = new Intl.Segmenter("he", { granularity: "grapheme" });
function bare(s) {
  return s.normalize("NFD").replace(
    /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/gu, ""
  );
}
function locate(text, query) {
  const needle = bare(query);
  if (!needle) return null;
  let key = "";
  const source = [];
  for (const {segment, index} of segmenter.segment(text)) {
    const part = bare(segment);
    key += part;
    for (let i = 0; i < part.length; i++)
      source.push([index, index + segment.length]);
  }
  const at = key.indexOf(needle);
  if (at < 0) return null;
  return [source[at][0], source[at + needle.length - 1][1]];
}
const text = "וַֽיְהִי־עֶ֥רֶב";
const hit = locate(text, "ערב");
if (hit) console.log(hit, text.slice(...hit));
```

## בדיקה שבה הסוף חשוב מההתחלה

התוצאה אמורה לכלול את הסגול ואת המרכא של העי״ן. עכשיו חפשו רק ״ע״. האם הסימון נגמר אחרי שני הסימנים שלה? זה המקרה שבו חישוב הסוף באמצעות אורך השאילתה היה משאיר אותם בחוץ. חפשו את המקף לבדו, ואז חפשו רק סגול. המקף יקבל טווח משלו. הסגול ייעלם מהמפתח והפונקציה תחזיר `null`.

## מה נשאר לעשות בקורא אמיתי

בדוגמה מצאנו את ההתאמה הראשונה במחרוזת אחת. בספר, המילה יכולה להתחיל בצומת טקסט אחד ולהסתיים אחרי תגית הדגשה. שמרו לכל חלק בהעתק הפרק גם את צומת המקור ואת ההיסט המקומי. כשאתם מחזירים את הטווח למסמך, בדקו שהטקסט שלו זהה לפרוסה מהמקור. אחר כך אפשר [לצבוע אותו בלי לשנות את המבנה](/js/search-paint/).

הסרת נקודות שי״ן ושי״ן שמאלית מרחיבה את התוצאות. למילון הגייה כדאי להציע חיפוש ששומר אותן. הריצו את הבדיקה מחדש בכל שינוי מדיניות, מפני שגם כמות ההתאמות וגם המפה שלהן עשויות להשתנות.
