---
title: "האם אפשר לשים JavaScript בתוך ספר EPUB?"
description: "פרק עם חידה הוא דרך מצוינת לבדוק מה קורה כשהקורא חוסם סקריפטים. נסמן את הפרק בחבילה ונכין לו מסלול קריאה שלם גם כשהקוד שותק."
section: "js"
level: "ביניים"
order: 40
answer: "EPUB 3 מאפשר סקריפטים. סמנו את מסמך התוכן ב־scripted בתוך ה־manifest, רשמו גם את קובץ הקוד בחבילה והשאירו את כל מה שחיוני לקריאה ב־XHTML."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/"}, {"title": "W3C · EPUB Reading Systems 3.3", "url": "https://www.w3.org/TR/epub-rs-33/"}]
related: ["production/answer-key", "js/interactivity-examples"]
---

החידה הכי מתסכלת בספר היא זו שהפתרון שלה מסתתר מאחורי כפתור שלא עושה כלום. הדרך לבדוק את הרעיון הראשון שלכם לספר אינטראקטיבי היא להתחיל דווקא בגרסה שכולה קישורים.

## שני קבצים, סימון אחד

נניח שהפרק וקובץ הקוד נמצאים לצד מסמך [החבילה](/glossary/opf/). הוסיפו את שתי הרשומות הבאות ל[רשימת המשאבים](/glossary/manifest/).

```xml
<item id="puzzle" href="quiz.xhtml"
      media-type="application/xhtml+xml" properties="scripted"/>
<item id="logic" href="hint.js" media-type="text/javascript"/>
```

הסימון שייך לפרק שמריץ את הקוד. כדי לקרוא אותו ברצף הוסיפו ל[סדר הקריאה](/glossary/spine/) את `<itemref idref="puzzle"/>`. לקראת סוף גוף הפרק אפשר לשלב קישור רגיל וסקריפט.

```html
<a href="#solution">לפתרון המלא</a>
<script src="hint.js"></script>
```

## כבו את הקסם

כתבו את התשובה בהמשך הפרק ברכיב עם `id="solution"`. לקובץ הקוד תנו תפקיד משני, למשל הוספת רמז. נסו תחילה כשהקובץ ריק. אם אפשר לפתור, לדלג ולחזור, יש לכם בסיס לבדיקה בקוראים שונים. אחרי הפעלת הסקריפט בדקו גם את הדפדוף. יש מערכות שמשנות את אופן הצגת הפרק כשהוא אינטראקטיבי.
