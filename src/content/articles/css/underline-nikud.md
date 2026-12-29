---
title: "הקו שמתחת לקישור עובר בדיוק דרך החיריק"
description: "בקישור מנוקד מרחק קטן מהאותיות יכול להפוך את הניקוד לקריא יותר. השוו בין שלוש הגדרות של קו תחתון ובחנו מה קורה כשהקישור נשבר לשתיים."
section: "css"
level: "ביניים"
order: 160
answer: "הזיזו את הקו התחתון בעזרת `text-underline-offset` ביחידות יחסיות לגופן. בדקו גם את השורה שמתחתיו כדי שלא תפתרו התנגשות אחת במחיר אחרת."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · text-underline-offset", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/text-underline-offset"}, {"title": "W3C WAI · Use of Color", "url": "https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html"}, {"title": "MDN · line-height", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/line-height"}]
related: ["hebrew/grapheme-preview", "hebrew/nikud"]
---

## חפשו את השיר

בחרו בקישור שיש בו כמה סוגי תנועות. כדאי להקיף אותו בטקסט מנוקד נוסף כדי לגלות מה קורה כשגם האותיות בשורה הבאה נושאות סימנים מעליהן.

```html
<a class="poem" href="songs.xhtml">שִׁירִים לְלֵילוֹת קַיִץ</a>
```

```css
.poem {
  text-decoration: underline;
  text-underline-offset: .22em;
}
```

הכינו גרסה נוספת עם `.1em` ושלישית עם `auto`. המספרים הם נקודות פתיחה לניסוי. קראו את המילה ״שִׁירִים״ בגופן הספר ובגופן חלופי. האם אפשר למנות את הנקודות מתחת לאותיות בלי שהקו יבלע אותן?

## השוליים של השורה הבאה

הצרו את הטור עד שהמילים ״לְלֵילוֹת קַיִץ״ עוברות לשורה משלהן. אם הקו מתקרב לראשי האותיות שמתחתיו, הקטינו את ההיסט של הקו התחתון במדרגות קטנות או נסו ריווח שורות נדיב יותר בפסקה.

השאירו זיהוי של קישורים גם כשצבעי הקריאה מוחלפים. אם קורא מסוים מתעלם מההיסט והקישור קשה לפענוח, אפשר להעביר את הקישור אל כותרת לא מנוקדת נפרדת ולשמור על נוסח השיר.
