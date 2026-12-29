---
title: "כתובת האינטרנט שבורחת מעבר לשולי הספר"
description: "קישור למקור היסטורי גולש מהערת הסיום ומותח את כל הפרק. מתי כדאי להציג כותרת לחיצה ואיך מאפשרים שבירה של כתובת שחייבים לראות בשלמותה?"
section: "hebrew"
level: "ביניים"
order: 160
answer: "כתבו את שם המקור בקישור והשאירו את הכתובת במאפיין `href`. כשהכתובת היא חלק מהשיעור עצמו, אפשר לסמן הזדמנויות לשבירת שורה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/wbr", "title": "MDN — wbr"}, {"url": "https://www.w3.org/International/articles/inline-bidi-markup/", "title": "W3C Internationalization — בידוד רצפים דו־כיווניים"}, {"url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overflow-wrap", "title": "MDN — overflow-wrap"}, {"url": "https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html", "title": "W3C WCAG 2.2 — link purpose in context"}, {"url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/bdi", "title": "MDN — bdi"}]
related: ["css/long-urls", "js/local-preview"]
---

בהערת המקור יש שתי מילים בעברית ואחריהן נתיב ארוך במיוחד לארכיון. בנייד נעלמת הסיומת, והקוראים מקבלים שורת אותיות שאי אפשר לדעת מה יש בסופה. ברוב ספרי העיון נחוץ דווקא שם המסמך.

## היעד נשאר שלם גם כשהכיתוב מתקצר

```html
<a href="https://example.org/archive/ports/letters/1908">
מכתבים מנמל יפו משנת 1908</a>
```

זו כתובת לדוגמה. החליפו אותה בכתובת של המקור שלכם ובדקו את היעד לפני הפרסום.

## כשהקוראים צריכים להקליד את הנתיב

בספר שמלמד איך בנוי ארכיון מקוון, מבנה הכתובת הוא חלק מההסבר. אפשר להציע נקודות שבירה אחרי הלוכסנים בלי להכניס מקפים חדשים.

```html
<p dir="rtl">נסו את הנתיב
<bdi dir="ltr">example.org/<wbr />archive/<wbr />ports/<wbr />letters/<wbr />1908</bdi></p>
```

`wbr` מעניק למנוע אפשרות לרדת שורה אם צריך. אם אחד מחלקי הכתובת ארוך במיוחד, נסו עליו גם `overflow-wrap: anywhere` ובדקו תמיכה במערכת היעד. הגדילו את הכתב ואז העתיקו את הנתיב לעורך פשוט. ודאו שכל הלוכסנים נשארו ושלא התגנבו רווחים או מקפים.
