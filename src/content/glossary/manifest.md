---
term: רשימת המשאבים
termEn: Manifest
short: רשימה במסמך החבילה של EPUB שמתארת את משאבי הפרסום באמצעות מזהה, כתובת וסוג תוכן.
related: [basics/epub-file-structure, glossary/opf, glossary/spine]
sources:
  - title: W3C · EPUB 3.3 · The manifest element
    url: https://www.w3.org/TR/epub-33/#sec-manifest-elem
updated: 2026-12-29
---

במסמך [החבילה](/glossary/opf/) תמצאו רכיב בשם `manifest`. לכל משאב ברשימה יש רשומת `item` משלו. כך למשל מצהירים על פרק שנמצא בתיקיית הטקסטים ליד מסמך החבילה.

```xml
<item id="night" href="text/night.xhtml" media-type="application/xhtml+xml"/>
```

כדי לקבוע מתי הפרק יופיע בספר, הפנו למזהה `night` מתוך [סדר הקריאה](/glossary/spine/). הזזת השורה בתוך רשימת המשאבים לבדה לא תשנה את סדר הפרקים.
