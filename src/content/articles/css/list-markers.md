---
title: "סעיף 10 מתחיל בשוליים ונגמר מחוץ לספר"
description: "רשימה של שלושה פריטים עברה את התצוגה המקדימה, ובסעיף מאה נחתכה ספרה. מצאו איזון בין מקום למספור לבין רוחב קריאה סביר בגופן מוגדל."
section: "css"
level: "מתחילים"
order: 180
answer: "שמרו מקום למספרים בצד ההתחלה של הרשימה ובדקו את המספר הארוך ביותר. השוו בין מיקום הסימן מחוץ לתיבת הטקסט לבין שילובו בשורה הראשונה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · list-style-position", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/list-style-position"}, {"title": "MDN · padding-inline-start", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/padding-inline-start"}, {"title": "WHATWG · Grouping content", "url": "https://html.spec.whatwg.org/multipage/grouping-content.html"}]
related: ["accessibility/two-column-story", "accessibility/lists-instructions"]
---

## קיצור דרך אל סעיף מאה

אפשר להגיע למעבר בין מספר דו־ספרתי לתלת־ספרתי בלי להקליד ספר הוראות שלם. התחילו את הרשימה ב־99 והאריכו את הסעיף הבא כדי שיגלוש לשורה שנייה.

```html
<ol class="steps" start="99">
  <li>פתחו את דלת המחסן.</li>
  <li>הוציאו את המזוודה הכחולה מתחת למעילי החורף.</li>
</ol>
```

```css
.steps {
  list-style-position: outside;
  padding-inline-start: 3em;
}
```

כשהסמן בחוץ, השורה השנייה אמורה להתחיל מתחת לטקסט של הראשונה. הריפוד מקצה מקום למספר. את הערך `3em` כדאי להתאים לצורת הספרות בגופן שלכם.

## ומה קורה כשהמספר נכנס?

החליפו את `outside` ב־`inside` וצמצמו את הריפוד. המספר משתלב בתחילת השורה הראשונה. שורת ההמשך יכולה כעת להתחיל מתחתיו. קראו את הרשימה ממרחק נוח והחליטו באיזו גרסה קל יותר למצוא את סעיף מאה.

חזרו על התרגיל ברשימה מקוננת. אם בכל רמה אובד חלק גדול מרוחב הקריאה, נסו להפוך את הרשימה הפנימית לקבוצת פעולות נפרדת עם כותרת קצרה.
