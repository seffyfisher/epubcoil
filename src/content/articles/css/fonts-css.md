---
title: "הגופן בפנים. למה הכותרת עדיין נראית אחרת?"
description: "ארזתם קובץ גופן בספר, פתחתם אותו והכותרת נראית בדיוק כמו אתמול. עקבו אחר הנתיב מה־CSS ועד לקובץ עצמו ובדקו איזה משקל ביקשתם."
section: "css"
level: "ביניים"
order: 60
answer: "הגדירו ב־`@font-face` שם משפחה, משקל וכתובת ביחס לגיליון הסגנון. בקשו את אותה המשפחה ואת אותו המשקל בכותרת והוסיפו משפחת גיבוי."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · @font-face", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face"}, {"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/"}, {"title": "W3C · EPUB Reading Systems 3.3", "url": "https://www.w3.org/TR/epub-rs-33/"}, {"title": "MDN · url()", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/url_function"}]
related: ["workshop/pandoc-embedded-font", "hebrew/hebrew-fonts"]
---

## עלייה של תיקייה אחת

נניח שגיליון הסגנון שלכם נמצא ב־`Styles/book.css` ושהגופן נמצא לצדו בתיקייה המקבילה `Fonts`. הנתיב שיוצא מהגיליון צריך לטפס קומה לפני הכניסה לתיקיית הגופנים. הנה דוגמה למשקל מודגש של משפחה בדויה.

```css
@font-face {
  font-family: "Orchard";
  font-style: normal;
  font-weight: 700;
  src: url("../Fonts/Orchard-Bold.woff2") format("woff2");
}
h1 {
  font-family: "Orchard", serif;
  font-weight: 700;
}
```

החליפו את השם ואת הקובץ בגופן שמותר לכם להטמיע. בדקו שהקובץ מופיע גם ברשימת המשאבים שב[קובץ החבילה](/glossary/opf/) ושסוג המדיה שלו הוא `font/woff2`. שימו לב לאות גדולה בשם התיקייה.

## הכותרת בשלוש שפות

כתבו ״מטע Orchard 123״ והכינו גרסה נוספת שמבקשת רק `serif`. אם השינוי מופיע רק באנגלית, בדקו אם קובץ הגופן מכיל אותיות עבריות. אם שום תו אינו משתנה, בדקו את הנתיב ואת האפשרות להשתמש בגופני הספר בקורא היעד.

החליפו גם לגופן שהקוראים בוחרים בעצמם ובדקו שהכותרת עדיין מובחנת בזכות גודלה, המשקל שלה והמרווחים שסביבה.
