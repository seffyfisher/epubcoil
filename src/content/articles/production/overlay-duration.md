---
title: "קובץ הקול באורך דקה. למה מצהירים על שבע שניות?"
description: "מחברים פרק, קריינות וקובץ תזמון ב־OPF ומחשבים את משך ההאזנה האמיתי של שכבת המדיה. דוגמה קצרה מאתרת הפניה נפוצה אל הקובץ הלא נכון."
section: "production"
level: "מתקדמים"
order: 250
answer: "סכמו את משכי הקטעים המושמעים לפי התזמון. רשמו משך לכל מסמך שכבת מדיה ומשך כולל לספר. ההרחבה מתייחסת לקובץ התזמון עצמו."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-docs-package"}, {"title": "EPUBCheck · Command Line Interface", "url": "https://www.w3.org/publishing/epubcheck/docs/cli/"}]
related: ["accessibility/missing-narration", "production/smil-scenes"]
---

קיבלתם הקלטה של דקה, אבל הסיפור משתמש רק בשבע השניות הראשונות. אחרי [תזמון שני המשפטים](/production/smil-scenes/) צריך לספר למערכת הקריאה איך שלושת הקבצים קשורים זה לזה.

## רישום הקבצים

הוסיפו את הרשומות למלאי ב[מסמך החבילה](/glossary/opf/). כאן כל הקבצים נמצאים לצד ה־OPF. אם הפרק כבר רשום, עדכנו את הרשומה שלו.

```xml
<item id="rain" href="rain.xhtml"
      media-type="application/xhtml+xml" media-overlay="sync"/>
<item id="sync" href="rain.smil" media-type="application/smil+xml"/>
<item id="voice" href="rain.mp3" media-type="audio/mpeg"/>
```

המאפיין `media-overlay` מצביע למזהה של מסמך התזמון. במסמך הזה נמצאים זמני הכניסה והיציאה של כל קטע.

## שני שעונים בספר עם פרק מוקלט אחד

חמש שניות ועוד שתיים נותנות שבע שניות. במקרה הזה אין עוד פרקים מוקלטים ולכן שני הערכים באזור `metadata` שווים.

```xml
<meta property="media:duration" refines="#sync">00:00:07</meta>
<meta property="media:duration">00:00:07</meta>
```

אם מוסיפים שכבה שנייה של שמונה שניות, תנו לה שורת משך עצמאית ועדכנו את הסך לחמש עשרה שניות. השאירו את ההפניה הראשונה אל `#sync` כפי שהייתה. הריצו [בדיקה](/production/epubcheck/) והקשיבו לסיום. ודאו שהנגינה נעצרת לפני טייק הקריינות הבא.
