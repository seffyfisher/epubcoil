---
title: "דוגמת הקוד נחתכת באמצע הפקודה"
description: "מספיק נתיב ארוך אחד כדי ששורת קוד תברח מעבר לשוליים של הקורא. נסו שילוב שמשאיר את ההזחה במקומה ומאפשר לשורה להתקפל בעת הצורך."
section: "css"
level: "ביניים"
order: 130
answer: "בקשו מ־`pre` לשמור את הרווחים בעזרת `white-space: pre-wrap`. הוסיפו `overflow-wrap` לרצפים ארוכים ובדקו את הדוגמה בהעתקה לעורך."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · white-space", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/white-space"}, {"title": "MDN · overflow-wrap", "url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overflow-wrap"}, {"title": "WHATWG · Text-level semantics", "url": "https://html.spec.whatwg.org/multipage/text-level-semantics.html"}, {"title": "MDN · Preformatted text", "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/pre"}]
related: ["design/code-in-books", "css/long-urls"]
---

## מעבדת השורה הסרבנית

בקוד פייתון יש משמעות לרווחים בתחילת השורה. גם באמצע מחרוזת ייתכנו שני רווחים מכוונים. כתבו את הדוגמה הבאה בפרק מוקף טקסט עברי והקטינו את השטח הזמין עד שהמחרוזת ארוכה מרוחב העמוד.

```html
<pre class="sample" dir="ltr"><code>if ready:
    print("station_platform_northern_terminal_05")
    print("A  B")</code></pre>
```

```css
pre.sample,
pre.sample code {
  white-space: pre-wrap;
  overflow-wrap: break-word;
  overflow-wrap: anywhere;
}
```

שתי השורות האחרונות מציעות התנהגות דומה למילה שחורגת מהשורה. מנוע שמכיר את הערך האחרון יוכל להתחשב בהזדמנויות השבירה גם בחישוב הרוחב המזערי של התוכן.

## כמה שורות הועתקו?

בחרו את הטקסט כולו והדביקו בעורך שמציג תווי רווח. חפשו שלוש שורות מקור, ארבעה רווחים לפני כל פקודת הדפסה ושניים בין האותיות. שבר חזותי במחרוזת אמור להישאר עניין של תצוגה.

אם ההעתקה הוסיפה שבר אמיתי, בדקו את המקור בקובץ הספר. כשקורא היעד ממשיך לשנות את התוכן המועתק, שקלו לצרף גם קובץ דוגמאות נפרד דרך אתר הספר.
