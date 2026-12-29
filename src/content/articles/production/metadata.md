---
title: "למה הספר שלי נקרא ״מסמך ללא שם״ במדף הספרים?"
description: "כך ממלאים את כרטיס הזיהוי של ספר EPUB בעברית, בודקים שהכותרת מגיעה למקום הנכון ומבחינים בין שם הקובץ, עמוד השער והמידע שקוראות אפליקציות."
section: "production"
level: "מתחילים"
order: 40
answer: "עדכנו את הכותרת ב־dc:title בתוך מסמך החבילה. בדקו לצדה את מזהה הספר, השפה וזמן השינוי. כל אלה נחוצים גם כשהשער המעוצב כבר מושלם."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-pkg-metadata"}, {"title": "EPUBCheck · Command Line Interface", "url": "https://www.w3.org/publishing/epubcheck/docs/cli/"}]
related: ["workshop/pandoc-metadata-file", "production/edition-history", "production/two-languages"]
---

שיניתם את שם הקובץ ל״עננים מעל יפו.epub״. על העטיפה השם מאויר ביד, ובעמוד השער הוא מופיע בזהב. ובכל זאת, על המדף כתוב ״טיוטת אפריל״. פתחו את [מסמך החבילה](/glossary/opf/) וחפשו את האזור שנקרא `metadata`. שם מתנהל רישום נפרד של פרטי הספר.

## כרטיס זיהוי לדוגמה

זהו קטע ממסמך EPUB 3. בדוגמה האלמנט `package` שמקיף אותו מצביע אל המזהה בעזרת `unique-identifier="book-id"`. החליפו את הערכים בפרטים שלכם.

```xml
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
  <dc:identifier id="book-id">urn:uuid:b10d1622-5b8a-4ab5-b02f-aa207caa53c4</dc:identifier>
  <dc:title>עננים מעל יפו</dc:title>
  <dc:language>he</dc:language>
  <dc:creator>נועה ברק</dc:creator>
  <meta property="dcterms:modified">2026-05-07T09:35:00Z</meta>
</metadata>
```

שם היוצרת מועיל לקוראים אף שאינו חלק מהמינימום הנדרש. את זמן השינוי רשמו לפי UTC. אם כבר יש לספר מזהה תקין, שמרו עליו בזמן תיקון השם.

## איפה השם עדיין ישן

בדקו את הקובץ שיצא מהייצוא האחרון בעזרת [בודק המבנה](/tools/inspector/). השוו את הכותרת שבתוכו לעמוד השער ולכרטיס בחנות. אם רק מדף מסוים ממשיך להציג את הטיוטה, נסו ייבוא לספריית בדיקה חדשה לפני שמשנים שוב את המקור.
