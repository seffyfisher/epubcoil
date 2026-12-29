---
title: "הארכיון נפתח והספר מסרב. איך אורזים EPUB ומאתרים את התקלה"
description: "נבנה את האור בנמל מתוך שמונה קבצים בעזרת Python ונפתח את הארכיון לבדיקה חוזרת. נגלה למה רווח קטן או תיקייה עודפת יכולים למנוע מהקורא לזהות ספר תקין."
section: "workshop"
level: "ביניים"
courseStep: 20
order: 420
answer: "כתבו את mimetype ראשון בשורש הארכיון, בלי דחיסה, שדות נוספים או תווי רווח. הוסיפו את יתר הקבצים בנתיבים יחסיים, פתחו את התוצר מחדש ובדקו את החבילה כולה בעזרת EPUBCheck."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "W3C · EPUB 3.3 · כללי אריזת ZIP", "url": "https://www.w3.org/TR/epub-33/#sec-zip-container-zipreqs"}, {"title": "W3C · EPUB 3.3 · דרישות הקובץ הראשון", "url": "https://www.w3.org/TR/epub-33/#sec-zip-container-mime"}, {"title": "Python · zipfile · כתיבה לארכיון", "url": "https://docs.python.org/3/library/zipfile.html#zipfile.ZipFile.writestr"}, {"title": "Python · zipfile · בדיקת שלמות", "url": "https://docs.python.org/3/library/zipfile.html#zipfile.ZipFile.testzip"}, {"title": "Python · pathlib · קריאת קובצי המקור", "url": "https://docs.python.org/3/library/pathlib.html"}, {"title": "PKWARE · ZIP File Format Specification · מבנה הכותרת המקומית", "url": "https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT"}, {"title": "W3C · Running EPUBCheck · בדיקת EPUB", "url": "https://www.w3.org/publishing/epubcheck/docs/running/"}, {"title": "EPUBCheck · Messages · תקלות אריזה", "url": "https://www.w3.org/publishing/epubcheck/docs/messages/"}]
related: ["production/epubcheck", "workshop/python-heavy-files"]
---

ארכיון יכול להיפתח בלי תלונה, להציג שמונה קבצים בריאים לגמרי ולהיכשל עוד לפני שמערכת הקריאה מגיעה לכותרת. בספר שנכין עכשיו, תו סוף שורה בודד במקום הלא נכון מספיק כדי להדגים את ההבדל. נכתוב סקריפט אריזה קצר ונפריד בין שלוש שאלות. מה ארזנו? באיזה סדר? והאם מה שבתוך הארכיון מתחבר לספר?

הורידו את [קובצי העבודה](/course/harbor-source.zip) ואת [הספר המוכן להשוואה](/course/harbor.epub). את הספר המוכן שמרו בצד. חלצו את חומרי העבודה לתיקייה נקייה. את הסקריפטים נשמור לצד התיקייה כדי שלא ייכנסו לתוך הספר.

## בוחרים בדיוק את מה שנכנס

לצורך התרגיל קראו לתיקייה שמכילה ישירות את `mimetype` בשם `harbor`. באותה רמה שבה נמצאת התיקייה צרו קובץ בשם `pack.py`. הריצו את הפקודות בהמשך מתוך התיקייה שמכילה את הסקריפט. נשתמש בספרייה המובנית של Python 3.

בספר קצר קל לבחור במפורש כל קובץ. כך תמונת ניסיון, קובץ גיבוי או הערות עריכה חדשות לא ייכנסו בטעות לארכיון. הרשימה מתאימה למהדורת הקורס המקורית. אם הוספתם עמוד שער או נספח עצמאי בתרגילים הקודמים, עדכנו גם את הרשימה לפני האריזה.

```python
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED, ZIP_DEFLATED

root = Path("harbor")
paths = [
    "META-INF/container.xml",
    "EPUB/package.opf",
    "EPUB/nav.xhtml",
    "EPUB/text/one.xhtml",
    "EPUB/text/two.xhtml",
    "EPUB/styles/book.css",
    "EPUB/images/cover.png",
]
mime = (root / "mimetype").read_bytes()
if mime != b"application/epub+zip":
    raise ValueError(f"Bad mimetype: {mime!r}")
items = [(p, (root / p).read_bytes()) for p in paths]

first = ZipInfo("mimetype")
first.extract_version = 10
with ZipFile("my-harbor.epub", "x") as book:
    book.writestr(first, mime, compress_type=ZIP_STORED)
    for name, data in items:
        book.writestr(name, data, compress_type=ZIP_DEFLATED)
```

הסקריפט קורא את כל קובצי הסיפור הקצר לפני פתיחת היעד. אם חסרה תמונת העטיפה, תקבלו את הנתיב שבו חיפש אותה בלי ליצור חצי ספר. בספר כבד עם הקלטות כדאי לקרוא את הקבצים הגדולים בהדרגה כדי לחסוך בזיכרון.

מצב הפתיחה `x` יוצר קובץ חדש ומסרב לדרוס קובץ קיים. בריצה נוספת בחרו שם פלט חדש ועדכנו גם את השם בסקריפט הבדיקה. כך תוכלו להשוות בין הניסיונות.

## עשרים בתים עם כללים משלהם

תוכן הקובץ הראשון הוא בדיוק `application/epub+zip`. בקידוד ASCII אלה עשרים בתים. עורך שמוסיף ירידת שורה בסיום יכול להפוך אותם לעשרים ואחד או לעשרים ושניים. גם סימן קידוד נסתר בתחילת טקסט עלול לפגוע בזיהוי. זו הסיבה שקראנו בתים ישירות בלי לנקות רווחים ובלי המרה אוטומטית של סופי שורות.

יצרנו עבור הקובץ הראשון רשומת ארכיון נקייה. הוא נשמר בלי דחיסה, ושדה ההרחבה בכותרת המקומית שלו נשאר ריק. את שאר הקבצים בחרנו לדחוס בשיטת Deflate. תקן האריזה מתיר גם אחסון ללא דחיסה. רשימת שיטות הדחיסה שתוכנת הארכיון במחשב מציעה עשויה להיות ארוכה יותר.

## פותחים את מה שיצרנו

שמרו את הקוד הבא בשם `inspect_book.py` ליד הסקריפט הראשון. זו בדיקה ממוקדת לתוצר הקטן שיצרנו בעצמנו. היא קוראת את הכותרת המקומית הראשונה ובודקת את תוכן הקובץ ואת שלמות הנתונים בארכיון.

```python
from zipfile import ZipFile

path = "my-harbor.epub"
with open(path, "rb") as stream:
    header = stream.read(30)
    if len(header) != 30 or header[:4] != b"PK\x03\x04":
        raise ValueError("Missing local header")
    size = int.from_bytes(header[26:28], "little")
    if stream.read(size) != b"mimetype":
        raise ValueError("First entry is not mimetype")
    if header[8:10] != b"\0\0" or header[28:30] != b"\0\0":
        raise ValueError("Compression or extra field in mimetype")

with ZipFile(path) as book:
    print(*book.namelist(), sep="\n")
    if book.read("mimetype") != b"application/epub+zip":
        raise ValueError("Unexpected mimetype contents")
    bad = book.testzip()
    if bad is not None:
        raise ValueError(bad)
```

הריצו את שתי הפקודות לפי הסדר.

```sh
python3 pack.py
python3 inspect_book.py
```

הכותרת הטכנית קודמת לתוכן עצמו. לכן אנחנו מתחילים בקריאת שלושים בתים של מידע על הרשומה, ורק אחר כך מחפשים את שמה. המספרים בסוגריים המרובעים נגזרים ממבנה הכותרת במפרט ZIP. הקטע שבין ההיסטים 26 ו־28 מכיל את אורך שם הקובץ, והצמד שאחריו את אורך שדה ההרחבה.

## מקלקלים בכוונה ומתקנים במקור

בעותק ניסוי של תיקיית העבודה פתחו את `mimetype`, הוסיפו ירידת שורה ושמרו. הפעילו את פקודת האריזה. אם ההודעה מציגה `\n` בסוף הערך, זיהיתם את התו הנוסף. החזירו את הקובץ המקורי ונסו שוב.

כעת דמיינו שרשימת הקבצים בבדיקה אחרת מתחילה ב־`harbor/mimetype`. האם כדאי למחוק את ירידת השורה? הפעם הבעיה היא כתובת. נכנסה תיקיית מעטפת מיותרת. חזרו להבחנה שבסקריפט בין הנתיב במחשב, שמתחיל בתיקיית העבודה, לבין השם שנכתב בארכיון ומתחיל ישירות בשם המשאב.

## מתי אפשר לפתוח את הסיפור

לאחר שהרשימה תואמת למקור, הפעילו את [בודק התקינות](/production/epubcheck/) על קובץ ה־EPUB המסוים שיצרתם. אם הפקודה מותקנת במחשב, אפשר להריץ אותה כך.

```sh
epubcheck my-harbor.epub
```

בדיקת שלמות הארכיון יכולה לעבור גם אם גיליון הסגנון נשכח מהמלאי או אם תוכן העניינים מפנה לכותרת שנמחקה. הבדיקה הנוספת בוחנת את יחסי הגומלין בין הקבצים. תקנו במקור, ארזו שוב ובדקו את העותק החדש.

לבסוף פתחו את הספר בקורא, בחרו ב״המפתח״ ודפדפו עד שהאור נדלק. אם בתחנה האחרונה נשמעת בדמיון השריקה של אורי, קיבלתם בחזרה את הסיפור שהתחלנו ממנו, עכשיו בתוך קובץ אחד.
