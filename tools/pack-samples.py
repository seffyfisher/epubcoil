"""Build the offline gallery and verify each copy against the catalog."""
import hashlib
import json
import zipfile
from pathlib import Path

samples = Path(__file__).resolve().parents[1] / 'reader' / 'samples'
catalog = (samples / 'catalog.json').read_text(encoding='utf8')
books = json.loads(catalog)
assert len({b['id'] for b in books}) == len(books)
style = (samples / 'shelf.css').read_text(encoding='utf8')
script = (samples / 'gallery.js').read_text(encoding='utf8').replace('export function gallery(', 'function gallery(')
page = f"""<!doctype html>
<html lang="he" dir="rtl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ספרי ניסוי מפרויקט בן־יהודה · epub.co.il</title>
<style>{style}</style>
<body class="by-shelf">
<main class="by-body"></main>
<noscript>פתחו את תיקיית books וגררו קובץ EPUB אל הקורא באתר epub.co.il. רשימת הספרים והניסויים נמצאת בקובץ README.txt.</noscript>
<script>
{script}
gallery(document.querySelector('main'), {catalog.replace('<', '&lt;')}, './');
</script>
</body>
</html>
"""
notes = [
    'ספרי ניסוי • epub.co.il',
    'פתחו את index.html בדפדפן כדי לעיין בכריכות ובהוראות הבדיקה.',
    'לקריאה גררו קובץ EPUB מתוך books אל הקורא. את קובץ ה־ZIP מחלצים לפני השימוש.',
    'https://epub.co.il/reader/?format=epub',
    'https://epub.co.il/reader/pdf/',
    'הקורא התלת־ממדי מעמד את הטקסט מחדש. התמיכה בעיצוב, בהפעלות ובצלילים תלויה בקורא.',
    '',
    'היצירות נלקחו ממאגר נחלת הכלל של פרויקט בן־יהודה. תודה למתנדבות ולמתנדבים על ההקלדה וההגהה.',
    'https://github.com/projectbenyehuda/public_domain_dump',
    'קישורים למקורות ולגרסת הטקסט המדויקת נמצאים גם בקובץ catalog.json.',
    'העיצוב, האיורים, הצלילים, העימוד וחלק מגרסאות הכתיב הוכנו לצורכי הניסוי.',
]
entries = {'index.html': page.encode(), 'catalog.json': catalog.encode()}
for book in books:
    name = book['id']
    assert name.isascii() and name.isalnum()
    path = 'books/' + name + '.epub'
    data = (samples / path).read_bytes()
    assert len(data) == book['bytes'] and hashlib.sha256(data).hexdigest() == book['sha256'], path
    with zipfile.ZipFile(samples / path) as epub:
        assert epub.testzip() is None and epub.read('mimetype') == b'application/epub+zip'
    cover = 'covers/' + name + '.png'
    entries[path] = data
    entries[cover] = (samples / cover).read_bytes()
    notes.extend(['', path, book['title'] + ' / ' + book['author'], book['feature'], book['task']])
    notes.extend(s['title'] + ' — ' + s['url'] for s in book['sources'])
entries['README.txt'] = '\n'.join(notes).encode('utf-8-sig')
archive = samples / 'ben-yehuda-epub.zip'
with zipfile.ZipFile(archive, 'w') as out:
    for name, data in entries.items():
        info = zipfile.ZipInfo(name)
        info.external_attr = 0o100644 << 16
        out.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(archive) as packed:
    assert packed.testzip() is None and all(packed.read(k) == v for k, v in entries.items())
print(archive.name, len(books), 'verified EPUBs,', archive.stat().st_size, 'bytes')
