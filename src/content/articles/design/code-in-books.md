---
title: "איך מכניסים שורת קוד ארוכה לכיס?"
description: "מדריך תכנות דיגיטלי נבחן ברגע שבו קוראים מנסים להעתיק דוגמה מהטלפון. הפרידו בין קלט לפלט ושמרו את ההזחות גם כשהשורה נאלצת להתקפל."
section: "design"
level: "ביניים"
order: 240
answer: "חלקו שורות בנקודות חוקיות בשפת התכנות והפרידו את התוצאה לדוגמה מהקוד שמעתיקים. הריצו את הגרסה שהועתקה מתוך הספר בסביבה מתאימה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "WHATWG · Grouping content", "url": "https://html.spec.whatwg.org/multipage/grouping-content.html"}, {"title": "WHATWG · Text-level semantics", "url": "https://html.spec.whatwg.org/multipage/text-level-semantics.html"}, {"title": "MDN · white-space", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/white-space"}, {"title": "MDN · Preformatted text", "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/pre"}]
related: ["js/local-preview", "css/code-wrap"]
---

## שורה אחת הופכת לשלוש

לפני שסוגרים את הפרק, העתיקו ממנו את הדוגמה הארוכה ביותר למסמך ריק. לפעמים מקבלים בונוס. מספרי שורות, סימן ההמתנה של המסוף ואפילו את התוצאה שאמורה להופיע רק אחרי ההרצה.

התחילו בדוגמה קצרה שמחזירה ברכה. בפייתון אפשר לפרוס קריאה לפונקציה על כמה שורות בין הסוגריים. כך אפשר לשמור כל חלק קצר עוד לפני שהעיצוב נכנס לתמונה.

```html
<pre dir="ltr"><code>print(
    "Hello,",
    "Maya"
)</code></pre>
<p>התוצאה הצפויה היא <samp dir="ltr">Hello, Maya</samp>.</p>
```

## שתי בדיקות שחוסכות תסכול

בדקו קודם שההזחה שלפני המירכאות נשמרה ושהמירכאות נשארו ישרות. אם אחת הוחלפה אוטומטית בסימן טיפוגרפי, כבו את ההחלפה בעורך עבור קטעי קוד וחפשו מופעים דומים בפרקים אחרים.

אחר כך צמצמו את העמוד. אם אפילו תו אחד בקצה השמאלי או הימני של הדוגמה נעלם, נסו את המתכון ל[גלישה של דוגמאות קוד](/css/code-wrap/). בקטעים שבהם לרווח יש משמעות, השוו את הטקסט המועתק למקור תו אחר תו.
