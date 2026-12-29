---
title: "איך נותנים למתרגמת קרדיט בלי להפוך אותה למחברת שנייה"
description: "דוגמת OPF לרישום מחברת ומתרגמת בנפרד, עם קוד תפקיד וצורת מיון לפי שם משפחה. שימושי גם לבדיקת ספר שבו שמות היוצרים התערבבו בייצוא."
section: "production"
level: "ביניים"
order: 50
answer: "תנו לכל אדם רשומה משלו, חברו אליה תפקיד בעזרת refines ושמרו צורת מיון נפרדת מהשם שמודפס בשער. הוסיפו קרדיט גלוי גם בספר עצמו."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-opf-dccreator"}, {"title": "Library of Congress · MARC Relator Codes", "url": "https://www.loc.gov/marc/relators/relaterm.html"}]
related: ["hebrew/mixed-bibliography", "production/two-languages"]
---

״נועה ברק, תרגום מיה סגל״ נשמע טבעי לגמרי כשורה בעמוד השער. בתור שם אחד בקטלוג זאת עלולה להיות יוצרת שלישית, מסתורית למדי, שקוראים לה ״נועה ברק תרגום מיה סגל״.

## הפרידו בין האנשים לבין התפקידים

בתוך `metadata` של [מסמך החבילה](/glossary/opf/) אפשר לכתוב שתי רשומות. בדוגמה התחילית `dc` כבר מוגדרת. השמות הקצרים `aut` ו־`trl` לקוחים מרשימת התפקידים של ספריית הקונגרס.

```xml
<dc:creator id="writer">נועה ברק</dc:creator>
<meta refines="#writer" property="role"
      scheme="marc:relators">aut</meta>
<meta refines="#writer" property="file-as">ברק, נועה</meta>
<dc:contributor id="translator">מיה סגל</dc:contributor>
<meta refines="#translator" property="role"
      scheme="marc:relators">trl</meta>
```

הסולמית מחברת כל פרט למזהה של האדם הנכון. שדה `file-as` מציע צורת מיון בלי להפוך את סדר המילים בשם המוצג.

## הטעות ששורדת בדיקת תקינות

החליפו בדמיון את יעד השורה האחרונה ל־`#writer`. המבנה עדיין מפנה לאדם קיים, אבל עכשיו המחברת רשומה גם כמתרגמת. עברו על כל התפקידים מול עמוד הקרדיטים. בדקו את שדות החנות בנפרד, שכן ממשק עשוי להציג רק חלק מהמידע.
