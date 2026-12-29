---
title: "רכבת זעירה שזזה לאורך המשפט האחרון"
description: "סוף פרק יכול להכיל תנועה שנמשכת רגע ומסתיימת. ניסוי SVG קצר בדפדפן מראה איך מתכננים מראש גם את התמונה שתישאר כשהתנועה כבויה."
section: "experiments"
level: "ביניים"
order: 110
answer: "ציירו את הרכבת בתחנת היעד, והניעו אותה בלחיצה אחת מתחנת המוצא. במצב הפחתת תנועה השאירו את איור הסיום והמשפט שמסביר מה קרה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · animate", "url": "https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/animate"}, {"title": "MDN · prefers-reduced-motion", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion"}]
related: ["experiments/quiet-edition", "accessibility/stop-the-tide", "js/resize-margins"]
---

״כשהרכבת הגיעה, כבר לא נשאר על הרציף מי שיזכור למה חיכה לה.״ אפשר להשאיר את המשפט לבדו. אפשר גם לבקש מהקוראים להחליט מתי הרכבת תגיע.

<div class="rail-demo">
<svg viewBox="0 0 300 62" aria-hidden="true">
  <path d="M5 49H295M5 53H295M14 47V18H48V47M9 18L31 6L53 18Z" fill="none" stroke="currentColor" />
  <circle cx="31" cy="15" r="3" fill="currentColor"/>
  <g fill="currentColor">
    <path d="M8 45V29Q8 25 13 25H48V45ZM50 45V25H90V45Z" fill="var(--accent)"/>
    <path d="M14 30h7v7h-7zm11 0h7v7h-7zm11 0h7v7h-7zm20 0h7v7h-7zm11 0h7v7h-7zm11 0h7v7h-7z" fill="var(--paper)"/>
    <circle cx="17" cy="46" r="3"/><circle cx="40" cy="46" r="3"/>
    <circle cx="58" cy="46" r="3"/><circle cx="82" cy="46" r="3"/>
    <animateTransform id="ride" attributeName="transform" type="translate" from="200 0" to="0 0" begin="indefinite" dur="2s"/>
  </g>
</svg>
<button type="button" hidden>להסיע את הרכבת</button>
</div>

## התחילו דווקא בקצה השמאלי

בדוגמה אפשר להפעיל את הנסיעה מתחת למשפט. אם ביקשתם במערכת להפחית תנועה, תראו את הרכבת אחרי שהגיעה. כך בונים את הקרון הראשון ב־SVG ומניעים אותו בדף רשת.

```html
<svg viewBox="0 0 300 50" aria-hidden="true">
  <path d="M5 42H295" stroke="currentColor"/>
  <rect x="10" y="20" width="42" height="20" fill="currentColor">
    <animate id="trip" attributeName="x" from="245" to="10"
      begin="indefinite" dur="2s"/>
  </rect>
</svg>
```

חברו לכפתור את הקריאה `document.querySelector('#trip').beginElement()` רק אם הפעולה זמינה ו־`matchMedia('(prefers-reduced-motion: reduce)').matches` מחזיר שקר.

## שנו את הקצב, השאירו את המילים

השוו בין שנייה אחת לארבע. מתי אתם מספיקים לקרוא את הסוף לפני שהקרון נעצר? נסו לבסוף להסתיר את האיור כולו. אם חסרה עובדה להבנת העלילה, החזירו אותה למשפט. את התמיכה בתנועה בתוך EPUB בדקו בנפרד בכל קורא.
