---
title: "מה עושים עם כתובת אינטרנט ארוכה באמצע פסקה עברית?"
description: "כתובת ארוכה עלולה למתוח את העמוד או להיחתך בדיוק לפני הסיומת החשובה. תנו לקישור שם ברור ולמדו מתי דווקא צריך להציג את הכתובת הגולמית."
section: "css"
level: "ביניים"
order: 240
answer: "כשאפשר, הפכו את שם המקור לקישור. אם צריך להציג את הכתובת עצמה, בידדו את הכיוון שלה והתירו שבירת שורה בתוך רצף ארוך באמצעות `overflow-wrap`."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · overflow-wrap", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overflow-wrap"}, {"title": "W3C WAI · Link Purpose in Context", "url": "https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html"}, {"title": "W3C · CSS Text Level 3", "url": "https://www.w3.org/TR/css-text-3/"}, {"title": "W3C · Structural markup and right-to-left text", "url": "https://www.w3.org/International/questions/qa-html-dir"}]
related: ["css/code-wrap", "hebrew/long-url"]
---

## שני תפקידים לקישור אחד

בספר מסעות הקישור ״מפת השבילים של הכרמל״ נותן לקוראים מושג טוב מה ייפתח. בספר לימוד שמבקש להקליד כתובת במחשב אחר, יש סיבה טובה להציג גם את הכתובת במלואה.

לעמוד הניסוי הכניסו רצף ארוך בכוונה. הכתובת הבאה נועדה להמחשת התצוגה. החליפו אותה במקור שלכם בשני המקומות לפני ההפצה.

```html
<p>כתובת התרגיל
  <a dir="ltr" class="url"
    href="https://example.org/longfilenamewithoutanyspaces123456789">https://example.org/longfilenamewithoutanyspaces123456789</a>.
</p>
```

```css
.url {
  white-space: normal;
  overflow-wrap: break-word;
  overflow-wrap: anywhere;
}
```

## הנקודה שבקצה

הגדילו את הגופן עד שהכתובת נשברת באמצע המילה הארוכה. סמנו אותה והעתיקו לעורך טקסט. חפשו רווחים חדשים, מקפים שנוספו ידנית ונקודה עברית שנבלעה בסוף הקישור. השוו לתוכן המאפיין `href`. כשפותחים את הדוגמה בעורך חזותי, ודאו גם שהנקודה שאחרי הקישור נשארה מחוץ לאזור הלחיץ.

אם בקורא היעד השורה עדיין חורגת, בדקו שהכתובת אינה עטופה ברכיב שמונע גלישה. כשאין צורך בהקלדה ידנית, שם קצר של המקור יקל גם על ההאזנה לרשימת הקישורים.
