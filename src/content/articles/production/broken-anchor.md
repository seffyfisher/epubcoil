---
title: "שלושה קודים שמסבירים למה הערת השוליים לא נפתחת"
description: "מדריך לפענוח RSC-007, RSC-008 ו־RSC-012 בדוח EPUBCheck. עוקבים אחרי הפניה אחת, מכניסים בה תקלה מבוקרת ולומדים להבדיל בין קובץ ליעד בתוכו."
section: "production"
level: "ביניים"
order: 200
answer: "בדקו תחילה את הנתיב שלפני הסולמית, אחר כך את רישום הקובץ במלאי ולבסוף את המזהה שמופיע אחרי הסולמית. כל חוליה יכולה להישבר בנפרד."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "EPUBCheck · Messages", "url": "https://www.w3.org/publishing/epubcheck/docs/messages/"}, {"title": "EPUBCheck · Command Line Interface", "url": "https://www.w3.org/publishing/epubcheck/docs/cli/"}, {"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-pkg-manifest"}]
related: ["workshop/python-duplicate-ids", "production/relative-links"]
---

הנה קישור קצר שמבקש מכם לבצע שלוש בדיקות שונות. בחרו עותק ניסוי שבו הפרק וקובץ ההערות נמצאים באותה תיקייה.

```html
<a href="notes.xhtml#n12">הערה 12</a>
```

## בלשות בשלוש תחנות

**RSC-007** מצביע על משאב שלא נמצא בספר. חפשו את הקובץ עצמו. אם שמו `notes.xhtml` אבל הוא יושב בתיקיית משנה בשם `extra`, תקנו את הנתיב ל־`extra/notes.xhtml#n12`.

**RSC-008** מדווח שהמשאב אינו רשום במלאי. מצאו את `manifest` ב[מסמך החבילה](/glossary/opf/) ובדקו אם מסמך ההערות מופיע שם בנתיב המתאים. בדקו גם את מקומו בסדר הקריאה.

**RSC-012** עוסק ביעד שבתוך הקובץ. חפשו במסמך ההערות רכיב בעל `id="n12"`. אולי עורך הטקסט שינה את המזהה ל־`note12` והשאיר מאחור את ההפניות הישנות.

## חבלו לרגע בתרגיל

בעותק הניסוי בלבד שנו את הקישור ל־`#n999` אחרי שם הקובץ, כשאין יעד כזה. הריצו [EPUBCheck](/production/epubcheck/) והשוו לדוח הקודם. החזירו את הערך הנכון, פתחו את ההערה ובדקו גם את הדרך חזרה למשפט המקורי.
