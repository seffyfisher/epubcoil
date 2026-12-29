# קורא EPUB — epub.co.il

קורא ספרים דיגיטליים (EPUB 2 / EPUB 3) עצמאי, מתקדם וניתן להתקנה כ־PWA עבור **epub.co.il**.
התיקייה `reader/` בנויה כתיקייה סטטית עצמאית לחלוטין (Self-contained) ללא צעד בנייה (No build step), ללא תלות ב־CDN חיצוני, ועם נתיבים יחסיים בלבד — כך שניתן להגיש אותה תחת כל נתיב בסיס (כגון `/reader/` או להעתיק אותה אל `public/reader/`).

## קריאה רגילה וקריאה בתלת־ממד

כניסה ל־`/reader/` פותחת ישירות את המדף התלת־ממדי ב־`/reader/pdf/`. הכפתור ״קורא EPUB קלאסי״ מוביל לספרייה הרגילה ב־`/reader/?format=epub`. קישורי ספרים ותצוגה מקדימה מהעורך עם `?book=` ממשיכים להיפתח בקורא הקלאסי.

במסך הספרייה אפשר לבחור ״ספרים ומסמכים״ או ״קריאה בתלת־ממד״. שני המצבים פותחים EPUB, Word ‏(DOC ו־DOCX), Markdown, HTML, TXT, ODT, RTF, FB2 ו־CBZ. קובצי PDF נפתחים ישירות בקורא התלת־ממדי. אפשר גם ללחוץ על ״פתיחה בתלת־ממד״ מתחת לספר שכבר נשמר בספרייה הרגילה.

בקורא התלת־ממדי פתחו **הגדרות ← קריאה**. במסמכים ובספרי EPUB אפשר לבחור גופן, גודל, ריווח, שוליים, רוחב טור, יישור ומיקוף. אחרי שבוחרים **החלה על הספר**, הדפדפן מעמד מחדש את כל הספר מתוך ה־HTML של המקור במכשיר ומציג את ההתקדמות. אפשר לבטל עד תחילת השמירה. הבחירות ישמשו גם בייבוא הבא. במדף אפשר לקבוע אותן מראש לספרים חדשים.

מיקום הקריאה, הסימניות והנעיצה עוברים לעמוד הקרוב בטקסט. בספרים ישנים ללא מיפוי, המיקום מוערך לפי ההתקדמות בספר. ספר ישן בלי סימונים מתעדכן בפתיחה הראשונה. בספר עם הדגשות או כתב יד, החלה ידנית יוצרת עותק נוסף כדי שהסימונים יישארו במקומם בעותק הקודם.

הגיבוי כולל את המקור ואת העמודים שנוצרו כ־PDF עם שכבת חיפוש. הסימניות וההערות נשמרות בנפרד בכל מצב קריאה. בקובצי PDF מקוריים וב־CBZ העמודים קבועים. אפשר לשנות את ערכת הצבעים, מספר העמודים במסך ושורת ההתקדמות גם בהם. גלילה רציפה זמינה בקורא הקלאסי. בדפדפן ללא WebGL אפשר לקרוא את העמודים בתצוגה דו־ממדית.

בהגדרות הקורא התלת־ממדי אפשר לבחור צליל רקע או אחד משמונה קטעי מוזיקה. בוחרים ״כבוי״ כדי להפסיק את ההשמעה. הבחירה והעוצמה נשמרות במכשיר. המוזיקה מתנגנת בלולאה רק כשספר פתוח והלשונית גלויה. כל קטע נטען בהשמעה הראשונה ונשמר במטמון לשימוש ללא חיבור כל עוד יש מקום במכשיר.

העימוד עשוי לשנות את הפריסה, הטבלאות וגודל התמונות. אין הרצה של פקודות מאקרו, סקריפטים או טעינה של תמונות חיצוניות מקובצי HTML. מסמכי Office מוגבלים ל־64 MiB וקובצי טקסט, HTML ו־Markdown ל־12 MiB. נדרש עותק ללא הגנת סיסמה או DRM.

The static reader includes its document importers. To regenerate `reader/vendor/documents/` from the pinned packages on the reader source branch, run `npm ci` followed by `npm run build:documents`. The worker entry point is `tools/document-worker.js`. Both reader service workers cache the shared importers for offline use. The 3D reader uses the bundled reader fonts and system fallback fonts.

Run `CHROMIUM_PATH=/usr/bin/chromium npx playwright test tests/documents.spec.mjs tests/documents-3d.spec.mjs --project=desktop --project=mobile` to test both reader modes.

### תצוגת המדף התלת־ממדי

בכפתור **סידור המדף** (שני חצים) בוחרים איך הספרים יוצגו. הבחירה נשמרת בדפדפן בנפרד מהמיון ומהקיבוץ.

- **רגילה** — הספר שבמרכז מסתובב ומציג את הכריכה שלו תוך כדי גלילה.
- **ערמה** — הספרים שוכבים זה על זה. כשהערמה מגיעה לגובה המדף ממשיכים לערמה הבאה בהחלקה הצידה.
- **מגדל** — גוללים מעלה ומטה לאורך ערמה אחת. במדפים אישיים מחליקים הצידה כדי לעבור בין המדפים.
- **כריכות** — כל הכריכות פונות קדימה. לחיצה על כריכה פותחת את הספר לקריאה.
- **שדרות** — הספרים עומדים זה לצד זה ומציגים את השדרות בלבד.

בערמה, במגדל ובשדרות לחצו על שדרה כדי להציג את הכריכה, ואז על הכריכה כדי לקרוא. גלילה, לחיצה על מקום ריק או `Esc` מחזירות את הספר למקום.

בתפריט **תאורה וחדר** אפשר לבחור את חומר המדף בנפרד מצבע הקיר. לחצו על דוגמת זכוכית, עץ אלון או פורמייקה, או בחרו **ללא מדף**.

## ארכיטקטורה ומבנה קבצים

- `reader/index.html` — מעטפת היישום (ספרייה, תצוגת קריאה, מגירות נשלפות, באנר שגיאות והתקנה).
- `reader/reader.css` — מערכת עיצוב מערכתית־ספרותית (Editorial), הגדרות `@font-face` עם `unicode-range` לגופנים עבריים ולטיניים (משקלים 400 ו־700), ערכות נושא (`light`, `sepia`, `dark`, `oled`, `auto`), ותמיכה מלאה ב־RTL/LTR.
- `reader/app.js` ו־`reader/storage.js` — נקודות כניסה ראשיות.
- `reader/js/app.js` — מתאם היישום הראשי (אירועים, פתיחת ספרים, קיצורי מקלדת, אזורי הקשה ומחזור חיים).
- `reader/js/engine.js` — מעטפת סביב `foliate-js` הכוללת טעינה עצלה (Lazy-loading), זיהוי כיווניות (`rtl`/`ltr`), ניווט מוגן (`next`/`prev`) שלעולם אינו נתקע, ונרמול אחוזי התקדמות עד `100%` בסוף הספר במצב עמודים ובמצב גלילה.
- `reader/js/storage.js` — שכבת האחסון המקומי (IndexedDB + localStorage + הגירה מ־v1).
- `reader/js/library.js` — ניהול תצוגת הספרייה ויצירת תמונות ממוזערות של כריכות הספרים (`book.getCover()`) באמצעות `createImageBitmap` ו־Canvas בפורמט WebP/JPEG ברוחב ~200px, עם חלופה טיפוגרפית (אות ראשונה של הכותרת) כשאין כריכה.
- `reader/js/settings.js` — ניהול הגדרות תצוגה וטיפוגרפיה והזרקת גופנים לתוך ה־iframe של הספר.
- `reader/pdf/js/html-source.js` ו־`reader/pdf/js/html-pages.js` — הכנת HTML מסונן, עימוד בדפדפן ויצירת עמודים עם שכבת טקסט לחיפוש. `reader/pdf/js/reflow.js` מנהל החלפת עותק ושחזור מקום הקריאה.
- `reader/js/errors.js` — בדיקת תקינות מקדימה (Preflight) באמצעות `vendor/foliate-js/vendor/zip.js` לזיהוי קבצים שאינם EPUB, ארכיוני ZIP פגומים/קטועים, וקובצי DRM ב־`META-INF/encryption.xml` (תוך התרת ערפול גופנים תקני של IDPF/Adobe).
- `reader/js/ui/drawers.js` — ניהול מגירות נגישות (`role="dialog"`, לכידת פוקוס, סגירה ב־`Escape`, החזרת פוקוס) ותצוגת תוכן עניינים היררכי.
- `reader/js/bookmarks.js` — הוספה, הסרה, הצגה ומעבר לסימניות.
- `reader/js/search.js` — חיפוש בטקסט הספר (כולל התעלמות מניקוד בעברית) עם הדגשת תוצאות ומעבר למיקום.
- `reader/js/pwa.js` — רישום Service Worker, עדכון גרסה, באנר התקנה, מסך מלא ו־Wake Lock.
- `reader/js/he.js` — מחרוזות הממשק בעברית.
- `reader/sw.js` — Service Worker השומר במטמון את מעטפת היישום, הגופנים, המנוע וספר ההדגמה לעבודה מלאה ללא חיבור (Offline).

## מודל האחסון

1. **IndexedDB (`epubcoil.reader.v2`, חנות אובייקטים `books`)**:
   - מפתח (`id`): גיבוב `SHA-256` של תוכן הקובץ (`crypto.subtle.digest`).
   - ערך: `{ id, blob, coverBlob, meta: { name, title, author, dir, size, openedAt } }`.
   - קובצי המשתמש לעולם אינם עוזבים את המכשיר ואינם נשמרים במטמון ה־Service Worker.
2. **localStorage**:
   - `epubcoil.reader.v2.settings`: הגדרות תצוגה גלובליות והספר האחרון שנפתח (`lastOpen`, `onLibrary`).
   - `epubcoil.reader.v2.book.<id>`: מצב קריאה לכל ספר (`cfi`, `fraction`, `sectionIndex`, `updatedAt`, `bookmarks`, `highlights`).
   - `epubcoil.reader.v2.migrated`: דגל הגירה חד־פעמית ובטוחה מהמפתח הישן `epubcoil.reader.v1`.

## הטמעה והגדרה (`public/reader/`)

העתיקו את תיקיית `reader/` כפי שהיא אל `public/reader/`.
כתובת ספר ההדגמה ברירת המחדל היא `../hebrew.epub`. ניתן לשנותה בשתי דרכים:
1. פרמטר בשורת הכתובת: `/reader/?book=/path/to/demo.epub`
2. תכונת HTML על אלמנט ה־`<html>` בקובץ `reader/index.html`: `data-demo-book="../hebrew.epub"`

## עדכון גרסה / Updating

בכל פריסה שמשנה קובץ במעטפת האפליקציה, העלו את `VERSION` ב־`reader/sw.js`. כך המשתמשים יקבלו הודעת "גרסה חדשה זמינה".
Bump `VERSION` in `reader/sw.js` on every deploy that changes a shell file, so users get the update prompt.

## קורא PDF / PDF reader

הקרדיט, תנאי הרישיון וקוד המקור זמינים בהגדרות תחת ״רישיון״. פרטי הרישוי והשינויים מופיעים ב־[NOTICE.md](pdf/NOTICE.md).

The adapted PDF reader uses [GPLv3](pdf/LICENSE). Keep the license, copyright and source notices in the distribution. Update the module list and version in `reader/pdf/sw.js` when changing the PDF application shell.

### מפת הספר ונעיצת עמוד

לחצו על מספר העמוד בתחתית המסך ואז על סמל הרשת כדי לפתוח את מפת הספר. אפשר גם ללחוץ על `Shift+M`. העמודים מוצגים בזוגות לפי כיוון הקריאה של הספר. אפשר לסנן את המפה לכפולות עם סימניות, הדגשות או כתב יד. החצים עוברים בין העמודים במפה, ו־`Enter` פותח את העמוד שנבחר.

לחצו על הסיכה מתחת לעמוד במפה כדי לנעוץ אותו בלי לעבור אליו. אפשר גם לנעוץ את העמוד הנוכחי בעזרת הסיכה בסרגל העליון או `Shift+B`. לחיצה על הסיכה הממוספרת פותחת הצצה עם הגדלה וגלילה נפרדות. במקלדת, החזיקו את `Q` להצצה ושחררו כדי לחזור לקריאה.

לכל ספר יש נעיצה אחת בכרטיסיית הדפדפן. היא נשמרת ברענון כשהדפדפן מאפשר אחסון זמני, ואינה נכללת בסימניות או בגיבוי.

## בדיקות / Tests

Run `npm ci` from the repository root. The following focused checks use the included PDF fixtures and a locally installed Chromium browser.

```sh
CHROMIUM_PATH=/usr/bin/chromium npm test -- --project=desktop --project=mobile tests/pdf-upgrade.spec.mjs
```

For a visual comparison of printed HTML emphasis and an offline reflow check, run `playwright-cli run-code --filename=tests/typography.cli.js` from the repository in a fresh session at `/reader/pdf/`.

Omit `CHROMIUM_PATH` to use Google Chrome. The full `npm test` suite also uses Playwright WebKit, Tesseract with Hebrew and English, and additional reference PDFs under `/workspace/epubcoil-pdf-qa/books/`.
