---
title: "איך משאירים את הים מונפש ונותנים לקרוא בשקט?"
description: "איור גלים בספר רשת נראה נהדר ברגע הפתיחה. אחרי עמוד שלם הוא כבר עלול להפריע. בדקו מתי צריך לאפשר עצירה ואיך לשמור את האיור במקום."
section: "accessibility"
level: "ביניים"
order: 190
answer: "התחילו באיור שקט והציעו להפעיל את התנועה. אם היא מופעלת אוטומטית ונמשכת בזמן הקריאה, תנו אפשרות נגישה לעצור אותה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"url": "https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html", "title": "W3C WCAG 2.2 — pause stop hide"}, {"url": "https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html", "title": "W3C WCAG 2.2 — keyboard"}, {"url": "https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/animation-play-state", "title": "MDN — animation-play-state"}]
related: ["accessibility/icon-destination", "accessibility/tap-targets", "experiments/svg-animation"]
---

השורה "הים עמד מלכת" מאבדת משהו כשהאיור מתעקש להמשיך להתנדנד. בספר שמוצג בדפדפן אפשר לבחור בדיוק באיזה רגע הגלים יתחילו לזוז, ולתת לקוראים לבחור מתי יירגעו.

## מדדו את התנועה כולה

לפי סעיף 2.2.2 של WCAG, כשמידע נע מתחיל אוטומטית, נמשך יותר מחמש שניות ומוצג לצד תוכן אחר, צריך לאפשר להשהות, לעצור או להסתיר אותו, למעט תנועה חיונית. גל של שתי שניות שחוזר שוב ושוב ממשיך לזוז גם אחרי חמש שניות.

## נסו להקפיא גל באמצע

לאיור שמופעל באנימציית CSS אפשר להשתמש במצב מושהה.

```css
.sea.paused .wave { animation-play-state: paused; }
```

הוסיפו כפתור רגיל שמחליף את המחלקה `paused` במעטפת הים. עדכנו את שמו מ"עצירת הגלים" ל"המשך התנועה" לפי המצב. ודאו שלאחר העצירה הגל נשאר במקומו ושאפשר לחזור לקריאה במקלדת.

אם הפרק נארז גם ל־EPUB, נסו אותו כשהסקריפט אינו רץ. התחלה מתמונה שקטה חוסכת מצב שבו התנועה פועלת ואין דרך להשתמש בכפתור.
