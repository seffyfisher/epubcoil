---
title: "כרטיס אחד לכל הספר. איך מפסיקים להעתיק קרדיטים בין קבצים?"
description: "יוצרים קובץ YAML נפרד עם כותרת, כותרת משנה ושמות יוצרים ומשתמשים בו להפקת שני פרקים עם Pandoc. כך שינוי בשם העורכת נשמר בייצוא הבא."
section: "workshop"
level: "ביניים"
order: 70
answer: "הוציאו את פרטי הספר לקובץ YAML משותף ומסרו אותו ל־Pandoc עם metadata-file. השאירו את סדר הפרקים גלוי בפקודת ההפקה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "Pandoc User’s Guide", "url": "https://pandoc.org/MANUAL.html#epub-metadata"}, {"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-pkg-metadata"}]
related: ["basics/book-edition", "production/metadata"]
---

במהדורה הראשונה שם העורכת נכתב בלי יו״ד. במהדורה השנייה הכותרת עודכנה, אבל היו״ד החסרה קפצה בחזרה מפרק ישן. הדרך הפשוטה להפסיק את המשחק היא לתת למידע המשותף בית אחד.

## כותבים כרטיס

שמרו בתור `book.yaml` את הטקסט הבא. הזיחו את השורות ברווחים ושמרו את תפקידי היוצרים באנגלית כפי שהם בדוגמה.

```yaml
title:
  - type: main
    text: "התחנה"
  - type: subtitle
    text: "שני סיפורים לחורף"
creator:
  - role: author
    text: "עידו סלע"
  - role: editor
    text: "ליאת שחר"
lang: he
dir: rtl
```

שמרו באותה תיקייה שני קבצים בשם `rain.md` ו־`wind.md`. התחילו כל אחד בכותרת עם סולמית והוסיפו את הסיפור המתאים. הסירו כפילויות של פרטי הספר מתוך הפרקים.

## מפיקים לפי הסדר

```sh
pandoc rain.md wind.md --metadata-file=book.yaml -t epub3 -o station.epub
```

פתחו את [מסמך החבילה](/glossary/opf/) ובדקו את צורת השם ואת התפקיד של כל יוצרת ויוצר. כעת החליפו את סדר קובצי הקלט והפיקו בשם אחר. רשימת הפרקים צריכה להשתנות, ופרטי הזיהוי שריכזתם בכרטיס צריכים להישאר נאמנים למקור.
