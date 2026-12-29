---
title: "מי אכל את כל המגה־בייטים? שוקלים ספר עם Python"
description: "סקריפט קטן שמציג את עשרת הקבצים שתופסים הכי הרבה מקום בתוך EPUB בלי לחלץ אותו. דרך למצוא עטיפה ענקית, הקלטה כפולה או תמונת ניסיון שנשכחה."
section: "workshop"
level: "ביניים"
order: 160
answer: "קראו את רשימת הפריטים בארכיון ומיינו לפי הגודל הדחוס. השוו גם לגודל המקורי כדי להבין אילו קבצים באמת מכבידים על ההורדה."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "Python · zipfile", "url": "https://docs.python.org/3/library/zipfile.html"}, {"title": "Python · sys.argv", "url": "https://docs.python.org/3/library/sys.html#sys.argv"}, {"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-container-zip"}]
related: ["design/images", "workshop/pandoc-resource-path"]
---

בנובלה החדשה יש רק שני איורים, אבל הקובץ שוקל כמו אלבום מסעות. לפני שמקטינים את כל התמונות ומאבדים פרטים, בואו לבדוק איזו מהן אחראית לגודל.

## טבלת המשקל

שמרו את הקוד בקובץ `weigh.py`. הוא משתמש בספרייה המובנית של Python 3 ופותח את הספר לקריאה בלבד. בחרו קובץ EPUB שהפקתם בעצמכם.

```python
import sys
from zipfile import ZipFile

with ZipFile(sys.argv[1]) as book:
    files = [f for f in book.infolist() if not f.is_dir()]
    files.sort(key=lambda f: f.compress_size, reverse=True)
    print("packed KiB | original KiB | path")
    for f in files[:10]:
        print(f"{f.compress_size/1024:10.1f} | "
              f"{f.file_size/1024:12.1f} | {f.filename}")
```

הריצו מהתיקייה שבה שמרתם את הסקריפט ואת הספר.

```sh
python3 weigh.py "book.epub"
```

## מה עושים עם המנצח

בעמודה הראשונה מופיע גודל התוכן הדחוס בארכיון ובשנייה גודלו לפני הדחיסה. הכותרות והמידע הטכני של הארכיון אינם כלולים במספרים האלה.

אם שתי תמונות גדולות חולקות שם דומה, פתחו אותן בעורך ובדקו את ההפניות לכל אחת. אולי אחת מיועדת לעטיפה והשנייה לכפולה בתוך הספר. נסו לשפר רק את הקובץ הכבד ביותר בעותק נפרד, הפיקו שוב והשוו את הטבלה. הגדילו את התמונה ובדקו שהכיתוב הזעיר בפינה עדיין קריא.
