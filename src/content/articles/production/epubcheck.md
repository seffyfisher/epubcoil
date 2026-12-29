---
title: "איך מריצים EPUBCheck ומה עושים עם השורה האדומה הראשונה"
description: "מדריך להרצת בדיקת תקינות לקובץ EPUB מהמחשב, שמירת דוח שאפשר להעביר לצוות ופענוח הודעה לדוגמה שמובילה לתיקון קישור חסר בתוך הספר."
section: "production"
level: "מתחילים"
order: 180
answer: "הריצו את הבודק על הקובץ המלא. העתיקו מההודעה את קוד התקלה, שם הקובץ והמיקום, תקנו במקור ובדקו שוב את הספר שנארז מחדש."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "W3C · EPUBCheck installation", "url": "https://www.w3.org/publishing/epubcheck/docs/installation/"}, {"title": "W3C · Running EPUBCheck", "url": "https://www.w3.org/publishing/epubcheck/docs/running/"}, {"title": "EPUBCheck · Command Line Interface", "url": "https://www.w3.org/publishing/epubcheck/docs/cli/"}, {"title": "EPUBCheck · Messages", "url": "https://www.w3.org/publishing/epubcheck/docs/messages/"}]
related: ["basics/download-check", "workshop/calibre-checkpoints", "workshop/calibre-reports"]
---

הבדיקה הראשונה שכדאי להריץ היא בדיקה של הבודק עצמו. אחרי ההתקנה פתחו מסוף בתיקייה שבה שמרתם את הספר. הדוגמאות מניחות שהפקודה `epubcheck` זמינה. אם הורדתם את חבילת Java, אפשר להחליף אותה ב־`java -jar` ואחריו הנתיב לקובץ `epubcheck.jar`.

```sh
epubcheck --version
epubcheck "My Book.epub"
```

## מה מספר קוד התקלה

נניח שקיבלתם `RSC-007` ליד שורה 18 במסמך `chapter.xhtml`. הבודק מצא הפניה למשאב שחסר בספר. פתחו את השורה בעורך. אם כתוב בה `src="../images/wave.png"`, בדקו את הנתיב ביחס לפרק, את האיות ואת האותיות הגדולות בשם הקובץ.

אם אותה תמונה מופיעה בעשרים פרקים, תיקון אחד של שם הקובץ עשוי לפתור עשרים הודעות. הריצו שוב לפני שתתחילו לערוך כל שורה בנפרד.

## מה שולחים לצוות

לשמירת דוח שאפשר לעבד בכלים נוספים השתמשו בשם קובץ חדש לכל ריצה.

```sh
epubcheck --json check-02.json "My Book.epub"
```

צרפו את גרסת הבודק ואת שם המהדורה. דוח נקי הוא הזמנה לפתוח את הספר. ודאו שהגל בתמונה אכן שייך לפרק ושהוא נשאר גל גם בגופן גדול.
