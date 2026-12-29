---
title: "Ace מצא 48 בעיות נגישות. איך מתחילים מבלי לטבוע?"
description: "מריצים את בודק הנגישות של DAISY, פותחים את הדוח בדפדפן ומפרידים בין תקלה שחוזרת בתבנית לבין תמונה שדורשת החלטה של מי שקרא את הסיפור."
section: "production"
level: "ביניים"
order: 190
answer: "שמרו דוח עם Ace, מיינו את הממצאים לפי כלל ומיקום ובדקו גם את תצוגות הכותרות והתמונות. השאירו זמן לביקורת אנושית של משמעות הטקסט החלופי."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "DAISY · Running Ace", "url": "https://daisy.github.io/ace/getting-started/running/"}, {"title": "DAISY · Ace HTML Report", "url": "https://daisy.github.io/ace/docs/report-html/"}, {"title": "W3C · EPUB Accessibility 1.1", "url": "https://www.w3.org/TR/epub-a11y-11/#sec-wcag-eval"}, {"title": "W3C · EPUB Accessibility Techniques 1.1", "url": "https://www.w3.org/TR/epub-a11y-tech-11/#alt-text"}]
related: ["accessibility/ace-report", "production/reading-test-matrix", "accessibility/hazard-metadata"]
---

ארבעים ושמונה תמונות בלי תיאור יכולות להיות ארבעים ושמונה החלטות עריכה. הן יכולות גם להיות אותה ציפור קטנה שמודבקת אוטומטית בראש כל פרק. לפני שמחלקים את העבודה, פתחו את הדוח וגלו במה מדובר.

## בקשו עותק שאפשר לקרוא

אחרי התקנת גרסת שורת הפקודה של Ace הריצו את הבדיקה לתיקייה חדשה.

```sh
ace --outdir review-01 "Birds.epub"
```

פתחו את `review-01/report.html` בדפדפן. בתצוגת Violations בחרו כלל אחד והשוו את קטעי הקוד ואת שמות הקבצים. עברו ל־Images וחפשו את הציפור. אם היא קישוט טהור שחוזר בכותרת, בדקו אם מתאים לסמן אותה ב־`alt=""` בתבנית.

## הציפור יוצאת מהכלל

בפרק האחרון אותה ציפור מחזיקה במקור את המפתח לחידה. כאן תיאור ריק מעלים פרט עלילתי. קראו את הפסקה הסמוכה והחליטו מה צריך לתאר כדי לתת לקוראים רמז הוגן.

עברו גם על Outlines והשוו את מבנה הכותרות לתפריט הפרקים. תקנו במקור, הריצו שוב לתיקייה שנייה והשוו את הדוחות. גם כשלא נשארו הפרות מזוהות, נסו לקרוא ולנווט בעזרת טכנולוגיה מסייעת.
