---
title: "הגופן נארז בספר ובכל זאת הכותרת לא השתנתה"
description: "ניסוי קצר עם Pandoc שבודק בנפרד את קובץ הגופן, הנתיב אליו בגיליון הסגנון והכלל שבוחר אותו לכותרת. כולל דרך לאתר הצלחה מדומה במחשב ההפקה."
section: "workshop"
level: "מתקדמים"
order: 90
answer: "צרפו את קובץ הגופן בעת הייצוא והגדירו לו שם ונתיב ב־CSS. החילו את המשפחה על כותרת אחת ובדקו את הקובץ במכשיר שבו הגופן אינו מותקן."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "Pandoc User’s Guide", "url": "https://pandoc.org/MANUAL.html#option--epub-embed-font"}, {"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-core-media-types"}, {"title": "calibre · Editing e-books", "url": "https://manual.calibre-ebook.com/edit.html#embedding-referenced-fonts"}]
related: ["js/font-promise", "css/fonts-css"]
---

במחשב של המעצבת הכותרת נהדרת. אצל העורך היא נראית כמו כל פסקה אחרת. ייתכן שהמחשב הראשון פשוט מכיר את הגופן המקומי. נסו את התרגיל עם גופן עברי שמותר לכם להטמיע ושמרו עותק בשם `Harbor.ttf`.

## שתי הוראות שונות

שמרו את גיליון הסגנון בתור `book.css`. כאן הגופן רגיל במשקל ובסגנון. הנתיב בתוך `url` הוא הנתיב היחסי הצפוי מתוך הגיליון הארוז בספר.

```css
@font-face {
  font-family: "Harbor";
  font-style: normal;
  font-weight: normal;
  src: url("../fonts/Harbor.ttf");
}
h1 {
  font-family: "Harbor", serif;
  font-weight: normal;
}
```

הכינו קובץ `port.md` עם כותרת ראשית בעברית והפיקו ספר מהתיקייה שבה נמצאים שלושת הקבצים.

```sh
pandoc port.md -t epub3 --epub-embed-font=Harbor.ttf --css=book.css -o port.epub
```

## איפה לחפש את התקלה

פתחו את ה־EPUB בעורך. מצאו את הגופן במלאי, בדקו את הנתיב מתוך גיליון הסגנון וודאו שהכותרת אכן נוצרה בתגית `h1`. בחרו בקורא שמאפשר שימוש בסגנונות הספר והשוו מול גופן אישי. אם חלק מהאותיות בלבד משתנות, בדקו שהגופן מכיל את כל התווים שבכותרת.
