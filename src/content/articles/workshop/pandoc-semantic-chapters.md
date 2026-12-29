---
title: "פרולוג שנשאר פרולוג גם אחרי ההמרה"
description: "מוסיפים משמעות לכותרת Markdown ומבררים מה עושה Pandoc עם הסימון ב־EPUB 3. תרגיל קצר על ההבדל בין תפקיד של פרק לבין השם הגלוי לקוראים."
section: "workshop"
level: "ביניים"
order: 80
answer: "הצמידו את המאפיין epub:type לכותרת שמתחילה את הפרק. בייצוא ל־EPUB 3 חפשו את התפקיד במבנה המסמך ואת שם הפרק בתפריט."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "Pandoc User’s Guide", "url": "https://pandoc.org/MANUAL.html#the-epubtype-attribute"}, {"title": "W3C · EPUB 3 Structural Semantics Vocabulary", "url": "https://www.w3.org/TR/epub-ssv-11/"}, {"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-epub-type-attribute"}]
related: ["production/workflow", "workshop/pandoc-split-level"]
---

״שעתיים קודם״ היא כותרת נהדרת לפרולוג. המילה ״פרולוג״ אינה מופיעה בה, ולמערכת ההפקה אין סיבה לנחש מה תפקיד הפרק. אפשר להשאיר את הכותרת המסקרנת ולסמן את התפקיד בנפרד.

## מוסיפים רמז לממיר

שמרו את הטקסט הבא בקובץ `clock.md`. הסוגריים המסולסלים מופיעים באותה שורה של הכותרת, אחרי רווח.

```markdown
# שעתיים קודם {epub:type=prologue}

האוטובוס יצא ריק.

# שעת היציאה

איש לא ירד בתחנה.
```

הפיקו ספר עם הפרדה לקבצים לפי הכותרות הראשיות. בדוגמה מעבירים את שם הספר ואת השפה משורת הפקודה.

```sh
pandoc clock.md -t epub3 -M title=התחנה -M lang=he -M dir=rtl -o clock.epub
```

## הרימו את מכסה המנוע

פתחו בעורך את מסמך הפרולוג. חפשו `epub:type="prologue"` על רכיב `section` ואת הסימון `frontmatter` על גוף המסמך. עכשיו פתחו את התפריט בקורא. הקוראים צריכים לראות את המילים ״שעתיים קודם״ בלי הוראות ההפקה.

אם הסוגריים הודפסו כחלק מהכותרת, ודאו שקובץ הקלט נקרא כ־Markdown של Pandoc ושבחרתם פלט EPUB 3. אם הסימון קיים אך המראה נשאר זהה, זה בסדר. התפקיד המבני אינו הוראת עיצוב.
