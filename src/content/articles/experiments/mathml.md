---
title: "איך כותבים חצי עוגה בלי לצלם את השבר?"
description: "המתכון דורש חצי כוס, הגופן גדל והצילום של המתמטיקה נשאר קטן. בנו שבר חי ב־MathML, לצד ניסוח מילולי, ובדקו איך שניהם מתנהגים בהגדלה."
section: "experiments"
level: "ביניים"
order: 60
answer: "רכיב mfrac מציב את הביטוי הראשון במונה ואת השני במכנה. לניסוי בחרו מספרים שקל להסביר במילים והכניסו את ההסבר למשפט של המתכון."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "MDN · MathML", "url": "https://developer.mozilla.org/en-US/docs/Web/MathML"}, {"title": "MDN · mfrac", "url": "https://developer.mozilla.org/en-US/docs/Web/MathML/Reference/Element/mfrac"}, {"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/"}]
related: ["design/recipe-on-screen", "accessibility/type-at-double"]
---

״הוסיפו חצי כוס קמח״ הוא משפט מצוין. בשביל מה להסתבך עם מתמטיקה? כי בעמוד הבא מבקשים מהילדים להסביר מדוע שני רבעי כוס שקולים לחצי. פתאום לצורה של השבר יש תפקיד.

## העוגה גדלה עם הגופן

<div dir="ltr" style="text-align:center;font-size:2em"><math xmlns="http://www.w3.org/1998/Math/MathML"><mfrac><mn>2</mn><mn>4</mn></mfrac><mo>=</mo><mfrac><mn>1</mn><mn>2</mn></mfrac></math></div>

בצד שמאל שני רבעים, בצד ימין חצי. הנה איך כותבים את הצד הימני בדף או במסמך XHTML של ספר.

```html
<math xmlns="http://www.w3.org/1998/Math/MathML" dir="ltr">
  <mfrac><mn>1</mn><mn>2</mn></mfrac>
</math>
```

`mn` מסמן מספר. אם במונה יש פעולת חיבור, עטפו את חלקיה ב־`mrow` כדי לשמור עליהם כיחידה אחת. בהפקת EPUB סמנו את מסמך התוכן במאפיין `mathml` ברשומת ה־manifest המתאימה.

## מבחן המטבח

הגדילו את הטקסט ובדקו שהקו מפריד בבירור בין הספרות. חזרו למשפט בעברית וודאו שנקודת הסיום נשארה במקומה. נסו גם להאזין למשוואה בקורא היעד. אם נשמעת סדרת ספרות מבלבלת, המשפט ״שני רבעים שווים לחצי״ יציל את העוגה.
