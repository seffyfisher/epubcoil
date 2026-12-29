---
title: "תפריט שני שמוקדש כולו לאיורים"
description: "מדריך להוספת רשימת איורים לספר דיגיטלי עם עשרות מפות ותרשימים. כך יוצרים קיצור דרך מאיור קטן בתפריט אל הכיתוב, התמונה וההסבר שבפרק."
section: "production"
level: "ביניים"
order: 120
answer: "תנו כתובת לקבוצת האיור והכיתוב יחד. צרו רשימה נפרדת עם שמות שמזהים את תוכן האיורים ופתחו אליה גישה גם מתוך הספר."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-nav-def-types-other"}, {"title": "W3C · EPUB 3 Structural Semantics Vocabulary", "url": "https://www.w3.org/TR/epub-ssv-11/"}, {"title": "W3C · EPUB Accessibility Techniques 1.1", "url": "https://www.w3.org/TR/epub-a11y-tech-11/#sec-wcag-descriptions"}]
related: ["design/gallery-captions", "workshop/python-duplicate-ids"]
---

מדריך ציפורים טוב נקרא לפעמים הפוך. הקוראים זוכרים את האיור עם הזנב המפוצל ורוצים להגיע ממנו לשם הציפור. תפריט שמכיל רק ״פרק ד, ציפורי שיר״ משאיר להם די הרבה עבודה.

## רשימה שאפשר לסרוק

בקובץ `birds.xhtml` הצמידו את המזהה `swallow` לרכיב `figure` שעוטף את האיור והכיתוב שלו. תנו לאיור השני מזהה אחר. ב[מסמך הניווט](/glossary/nav-document/) הוסיפו רשימה ייעודית לאיורים, שמסומנת בערך `loi`.

```html
<nav xmlns:epub="http://www.idpf.org/2007/ops"
     epub:type="loi" id="plates">
  <h2>זיהוי לפי צורת הזנב</h2>
  <ol>
    <li><a href="birds.xhtml#swallow">זנב מפוצל של סנונית</a></li>
    <li><a href="birds.xhtml#fan">זנב פרוש כמניפה</a></li>
  </ol>
</nav>
```

הקישור מוביל לכל יחידת המידע. תמונה לבדה עלולה להשאיר את הכיתוב מחוץ להקשר.

## פתחו גם דלת צדדית

אל תניחו שכל אפליקציה תציג לשונית איורים. כללו את מסמך הניווט ב[סדר הקריאה](/glossary/spine/) וקשרו לרשימה הגלויה מתוך המבוא, למשל בכתובת `nav.xhtml#plates`. בקשו ממישהו למצוא את הסנונית בלי לדעת באיזה פרק היא חיה.
