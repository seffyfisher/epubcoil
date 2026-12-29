---
title: "ספר בעברית, מכתבים בצרפתית ושם אחד שמופיע פעמיים"
description: "מה עושים כששפת הספר הראשית, שפת הפרק והכתיב הלועזי של שם המחברת שונים זה מזה? דוגמה מלאה לשלוש החלטות לשוניות נפרדות בהפקת EPUB."
section: "production"
level: "ביניים"
order: 80
answer: "ציינו את שפות הספר לפי סדר חשיבות במסמך החבילה. סמנו בנפרד את שפת הטקסט בכל מסמך, ואת הכתיב הנוסף של שם המחברת קשרו לרשומה הקיימת."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-alternate-script"}, {"title": "W3C · EPUB Accessibility Techniques 1.1", "url": "https://www.w3.org/TR/epub-a11y-tech-11/#sec-wcag-language"}]
related: ["production/creator-roles", "production/metadata"]
---

הספר מורכב מיומן בעברית ומחליפת מכתבים בצרפתית. למחברת יש שם בשני כתיבים. אם נרשום אותה פעמיים כמחברת, עלול להיווצר הרושם ששתי נשים כתבו יחד את הספר.

## כרטיס אחד ושני כתיבים

הוסיפו את השורות לאזור `metadata` שבו מוגדרת התחילית `dc`. שפת הספר הראשית מופיעה ראשונה. `alternate-script` מאפשר לצרף לצורת השם הקיימת ייצוג בשפה או בכתב אחרים.

```xml
<dc:language>he</dc:language>
<dc:language>fr</dc:language>
<dc:creator id="author" xml:lang="he">לאה לוי</dc:creator>
<meta refines="#author" property="alternate-script"
      xml:lang="fr">Léa Lévy</meta>
```

הקפידו שתגי השפה של הצורה הראשית והחלופית יהיו שונים. את האיות הצרפתי בקשו מהמחברת עצמה.

## המכתב מתחיל בעמוד הבא

הצהרות השפה של הספר אינן עוברות אוטומטית לתוכן הפרקים. אם מכתב שלם משובץ בתוך עמוד עברי, עטפו אותו והכריזו על שפתו ועל כיוון הכתיבה.

```html
<blockquote lang="fr" xml:lang="fr" dir="ltr">
  <p>La mer est calme.</p>
</blockquote>
```

בדקו שהמשפט העברי הבא נמצא מחוץ למעטפת. אם דובר צרפתית מקריא גם את המשך היומן, התחילו בבדיקת גבולות הקטע ובהגדרות ההקראה של הקורא.
