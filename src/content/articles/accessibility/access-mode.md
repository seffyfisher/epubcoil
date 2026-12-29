---
title: "האם אפשר לקרוא אטלס בלי לראות את המפות?"
description: "שני שדות קטנים במטא־דאטה של EPUB עונים על שאלות שונות. איך מבדילים בין אמצעי התוכן שבספר לבין מה שבאמת דרוש כדי להבין אותו במלואו."
section: "accessibility"
level: "מתקדמים"
order: 240
answer: "מפו את אופני הגישה המקוריים ב־`accessMode`. אחרי בדיקת החלופות ציינו ב־`accessModeSufficient` כל צירוף שמספיק להבנת התוכן ללא אובדן משמעותי."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"url": "https://www.w3.org/TR/epub-a11y-11/", "title": "W3C — EPUB Accessibility 1.1"}, {"url": "https://www.w3.org/TR/epub-a11y-tech-11/", "title": "W3C — EPUB Accessibility Techniques 1.1"}]
related: ["accessibility/accessibility-summary", "production/sample-edition", "accessibility/hazard-metadata"]
---

באטלס הדמיוני "איי הרוח" מופיעים טקסטים ומפות. לכל מפה יש תיאור שמפרט מרחקים, גבהים וגבולות. האם אפשר ללמוד את מסלולי הנדידה באמצעות הטקסט בלבד? התשובה משפיעה על הדרך שבה אפשר לחפש את הספר בקטלוג.

## קוד לאטלס שבו החלופות מלאות

הכניסו את השדות הבאים לתוך `metadata` בקובץ ה־[OPF](/glossary/opf/) אם זו אכן התוצאה שהתקבלה בבדיקה שלכם.

```xml
<meta property="schema:accessMode">textual</meta>
<meta property="schema:accessMode">visual</meta>
<meta property="schema:accessModeSufficient">textual,visual</meta>
<meta property="schema:accessModeSufficient">textual</meta>
```

הפסיק מחבר שני אופני גישה באותו צירוף. חזרה על שדה המספיקות בשורה נפרדת מציעה דרך נוספת לצרוך את הספר. אפשר להסתמך רק על טקסט, או לקרוא תוך עיון במפות.

## נסו להפריך את ההצהרה

בחרו תרגיל שמבקש לזהות את המעבר הצר ביותר בין האיים. אם התשובה מופיעה רק באיור, עצם קיומו של תיאור מילולי אינו מספיק. השלימו את התיאור או הסירו את שורת המספיקות שמבטיחה קריאה באמצעות טקסט בלבד. עברו גם על הנספחים, משום שההצהרה מתייחסת לספר בשלמותו.
