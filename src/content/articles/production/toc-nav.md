---
title: "תוכן עניינים שמוביל ישר לסצנה, גם באמצע הפרק"
description: "בונים מסמך ניווט ל־EPUB 3 עם חלקים ותתי־פרקים, לומדים מתי כותרת צריכה קישור ומוודאים שהבחירה בתפריט נוחתת בדיוק בתחילת הסצנה."
section: "production"
level: "ביניים"
order: 100
answer: "סמנו את מסמך הניווט ברשימת הקבצים. בתוך רשימת הפרקים קַשרו לכותרות בעזרת מזהים יציבים, וקננו את תתי־הפרקים בתוך הפריט הראשי."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-nav-toc"}, {"title": "W3C · EPUB 3 Structural Semantics Vocabulary", "url": "https://www.w3.org/TR/epub-ssv-11/"}, {"title": "EPUBCheck · Command Line Interface", "url": "https://www.w3.org/publishing/epubcheck/docs/cli/"}]
related: ["workshop/calibre-toc", "basics/epub2-vs-epub3", "design/toc-as-invitation"]
---

הפרק ״המגדל״ מתחיל בחדר המדרגות. הקורא רוצה לדלג ישר לתצפית מהגג. אין צורך לפצל את הפרק לשני קבצים כדי לתת לגג כתובת משלו.

## הוסיפו תחנה בדרך למעלה

תנו לכותרת המשנה בקובץ `tower.xhtml` את המזהה `id="roof"`. ב[מסמך הניווט](/glossary/nav-document/) שבאותה תיקייה הוסיפו את מבנה הרשימה הבא. התחילית `epub` מוצהרת כאן על רכיב הניווט עצמו.

```html
<nav xmlns:epub="http://www.idpf.org/2007/ops" epub:type="toc">
  <h1>תוכן העניינים</h1>
  <ol>
    <li><a href="tower.xhtml">המגדל</a>
      <ol>
        <li><a href="tower.xhtml#roof">התצפית מהגג</a></li>
      </ol>
    </li>
  </ol>
</nav>
```

לכותרת שמאגדת פרקים בלי עמוד משלה אפשר לתת `span` ואחריו רשימת משנה. הימנעו מקישור ריק שמחזיר לראש המסמך.

## מי מגלה את הרשימה

ב[מסמך החבילה](/glossary/opf/) סמנו את פריט הניווט ב־`properties="nav"`. בספר צריך להיות מסמך ניווט אחד עם רשימת `toc` אחת. אם קיימת רשימה, הרחיבו אותה.

בחרו בתפריט פעם במגדל ופעם בגג. אם שניהם מובילים לאותה פסקה, חפשו בקישור השני את הסולמית ובדקו שהמזהה אחריה זהה בדיוק למזהה שבכותרת.
