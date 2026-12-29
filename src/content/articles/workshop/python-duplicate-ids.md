---
title: "שני פרקים התאחדו. מי קיבל את הכתובת של הערה 1?"
description: "סקריפט Python לאיתור מזהים כפולים במסמכי XHTML של ספר דיגיטלי. לומדים למה אותו מזהה מותר בשני פרקים נפרדים ומסתבך כשהם עוברים לגור יחד."
section: "workshop"
level: "מתקדמים"
order: 170
answer: "ספרו את ערכי id בכל מסמך בנפרד. אם אותו ערך חוזר פעמיים בקובץ אחד, תנו ליעדים שמות מובחנים ועדכנו את ההפניות לפי ההקשר המקורי."
published: "2026-12-29"
updated: "2026-12-29"
sources: [{"title": "Python · zipfile", "url": "https://docs.python.org/3/library/zipfile.html"}, {"title": "Python · ElementTree", "url": "https://docs.python.org/3/library/xml.etree.elementtree.html"}, {"title": "Python · Counter", "url": "https://docs.python.org/3/library/collections.html#collections.Counter"}, {"title": "W3C · EPUB 3.3", "url": "https://www.w3.org/TR/epub-33/#sec-xml-constraints"}]
related: ["production/illustration-index", "production/broken-anchor"]
---

לפני איחוד הפרקים הקישור `a.xhtml#note1` שלח את הקוראים למתכון, והקישור `b.xhtml#note1` הוביל למקור היסטורי. עכשיו שתי ההערות יושבות באותו קובץ. מי שמגיע ל־`#note1` עלול לקבל שיעור בהיסטוריה במקום כמות קמח.

## סופרים מחדש בכל מסמך

שמרו את הדוגמה בתור `ids.py` והריצו אותה על ספר ניסוי קטן שהפקתם בעצמכם. הסקריפט קורא מסמכים עם הסיומת `.xhtml` ומדווח על ערכי `id` שחוזרים בתוך אחד מהם. הוא מניח שקוד ה־XML תקין.

```python
import sys
from collections import Counter
from xml.etree import ElementTree as ET
from zipfile import ZipFile

with ZipFile(sys.argv[1]) as book:
    for file in book.infolist():
        if not file.filename.lower().endswith(".xhtml"):
            continue
        root = ET.fromstring(book.read(file))
        ids = Counter(n.get("id") for n in root.iter() if "id" in n.attrib)
        for key, count in ids.items():
            if count > 1:
                print(file.filename, key, count)
```

```sh
python3 ids.py "book.epub"
```

## שתי כתובות חדשות

חזרו לפרקים המקוריים. שנו את מזהה המתכון ל־`recipe-1` ואת מזהה המקור ל־`history-1` ועדכנו את הקישורים המתאימים לפני האיחוד. הריצו שוב. אם לא התקבל פלט, לא נמצאו כפילויות במסמכים שנסרקו.

הפעילו גם [EPUBCheck](/production/epubcheck/) ובקרו בשני היעדים מתוך הסיפור. ספירת מזהים אינה יכולה לספר לכם מי באמת הזמין את הקמח.
