"""Builds the Hebrew DOCX QA corpus. Run: python3 tests/corpus/make_corpus.py
Writes tests/corpus/*.docx and expect.json (what the writer must preserve).
Sources: Project Ben-Yehuda public-domain texts in src/, plus generated documents
written by three different producers (pandoc, LibreOffice, python-docx) so the
importer sees real-world OOXML variety."""
import json, re, subprocess, tempfile, shutil
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile, ZIP_DEFLATED
import lxml.html as L
from docx import Document
from docx.shared import Pt, Cm
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
SRC = HERE / "src"
expect = {}
W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"

def by(id):
    root = L.fromstring((SRC / f"benyehuda-{id}.html").read_text("utf8"))
    return root

def pandoc(md, out):
    with tempfile.NamedTemporaryFile("w", suffix=".md", delete=False, encoding="utf8") as f:
        f.write(md)
    subprocess.run(["pandoc", f.name, "-f", "markdown", "-o", str(out), "-M", "lang=he", "-M", "dir=rtl"], check=True)

def rtl(p):
    ppr = p._p.get_or_add_pPr()
    b = OxmlElement("w:bidi"); ppr.insert(0, b)
    for r in p.runs:
        rpr = r._r.get_or_add_rPr(); rpr.append(OxmlElement("w:rtl"))
    return p

def add_footnotes(doc_bytes, notes, out):
    """python-docx can't author footnotes; inject footnotes.xml like Word does."""
    with ZipFile(BytesIO(doc_bytes)) as src, ZipFile(out, "w", ZIP_DEFLATED) as dst:
        for name in src.namelist():
            data = src.read(name)
            if name == "[Content_Types].xml":
                data = data.replace(b"</Types>", b'<Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/></Types>')
            if name == "word/_rels/document.xml.rels":
                data = data.replace(b"</Relationships>", b'<Relationship Id="rIdNotes" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/></Relationships>')
            dst.writestr(name, data)
        body = "".join(f'<w:footnote w:id="{i}"><w:p><w:pPr><w:pStyle w:val="FootnoteText"/><w:bidi/></w:pPr><w:r><w:rPr><w:rtl/></w:rPr><w:t xml:space="preserve">{t}</w:t></w:r></w:p></w:footnote>' for i, t in notes.items())
        dst.writestr("word/footnotes.xml", f'<w:footnotes xmlns:w="{W}"><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:footnote>{body}</w:footnotes>')

def noteref(p, i):
    r = p.add_run(); ref = OxmlElement("w:footnoteReference"); ref.set(qn("w:id"), str(i)); r._r.append(ref)

def save(doc, name):
    doc.save(HERE / name)

# 1. Ben-Yehuda: Jabotinsky speech with 5 real footnotes, via pandoc, split into 3 parts
root = by(4226)
paras = [p for p in root.iter("p") if not p.xpath("ancestor::div[@class='footnotes']")]
notes = {li.get("id").split(":")[1]: re.sub(r"\s*↩︎\s*$", "", li.text_content()).strip() for li in root.xpath(".//div[@class='footnotes']//li")}
def md_para(p):
    s = ""
    for node in p.xpath("node()"):
        if isinstance(node, str): s += node
        elif node.tag == "a" and "footnote" in (node.get("class") or ""):
            s += f"[^{node.get('href').split(':')[1]}]"
        else: s += node.text_content()
    return re.sub(r"\s+", " ", s).strip()
body = [md_para(p) for p in paras if md_para(p)]
third = len(body) // 3
md = ""
for i, title in enumerate(["פתיחה", "חיל־הספר", "הצעת ההחלטה"]):
    md += f"# {title}\n\n" + "\n\n".join(body[i*third:(i+1)*third if i < 2 else None]) + "\n\n"
md += "\n".join(f"[^{k}]: {v}" for k, v in notes.items()) + "\n"
pandoc(md, HERE / "by-jabotinsky-footnotes.docx")
expect["by-jabotinsky-footnotes.docx"] = {"producer": "pandoc", "source": "benyehuda.org/read/4226", "chapters": ["פתיחה", "חיל־הספר", "הצעת ההחלטה"], "notes": len(notes), "contains": ["האַטמוֹספירה", "נסחה של דחיה"]}

# 2. Ben-Yehuda: Gordon poem with full niqqud, via LibreOffice from HTML
root = by(6880)
poem = [re.sub(r"\s+", " ", p.text_content()).strip() for p in root.iter("p") if p.text_content().strip()]
tmp = Path(tempfile.mkdtemp())
(tmp / "gordon.html").write_text('<html lang="he" dir="rtl"><head><meta charset="utf-8"></head><body dir="rtl"><h1>מַרְאוֹת נְגָעִים</h1>' + "".join(f"<p>{L.html.escape(x) if hasattr(L,'html') else x}</p>" for x in poem) + "</body></html>", "utf8")
subprocess.run(["soffice", "--headless", "--convert-to", "docx:MS Word 2007 XML", "--outdir", str(tmp), str(tmp / "gordon.html")], check=True, capture_output=True)
shutil.copy(tmp / "gordon.docx", HERE / "by-gordon-niqqud.docx")
expect["by-gordon-niqqud.docx"] = {"producer": "LibreOffice", "source": "benyehuda.org/read/6880", "chapters": ["מַרְאוֹת נְגָעִים"], "notes": 0, "contains": ["יָבֹא כָּל-בָּשָׂר", "אֶתְקֹן הַמְּעֻוָּת"]}

# 3. Ben-Yehuda: Peretz story, no headings at all (a pasted manuscript), python-docx
root = by(1360)
doc = Document()
for p in root.iter("p"):
    t = re.sub(r"\s+", " ", p.text_content()).strip()
    if t: rtl(doc.add_paragraph(t))
save(doc, "by-peretz-noheadings.docx")
expect["by-peretz-noheadings.docx"] = {"producer": "python-docx", "source": "benyehuda.org/read/1360", "chapters": 1, "notes": 0, "contains": ["טשאכנוֹבקה"]}

# 4. Images: inline PNG between paragraphs, python-docx
img = Image.new("RGB", (480, 300), "#345448"); d = ImageDraw.Draw(img); d.rectangle([30, 30, 450, 270], outline="#c6ad80", width=6)
img.save(tmp / "map.png")
doc = Document(); doc.add_heading("מפה של העיר", 1)
rtl(doc.add_paragraph("לפני שיצאנו ציירנו מפה קטנה של הרחובות."))
doc.add_picture(str(tmp / "map.png"), width=Cm(8))
doc.paragraphs[-1].runs[0]._r.xpath(".//wp:docPr")[0].set("descr", "מפת הרחובות")
rtl(doc.add_paragraph("המפה נשארה תלויה על הקיר שנים רבות."))
doc.add_heading("הדרך חזרה", 1); rtl(doc.add_paragraph("בדרך חזרה לא היינו צריכים מפה."))
save(doc, "images.docx")
expect["images.docx"] = {"producer": "python-docx", "chapters": ["מפה של העיר", "הדרך חזרה"], "notes": 0, "images": 1, "contains": ["המפה נשארה תלויה"]}

# 5. Tables
doc = Document(); doc.add_heading("לוח הזמנים", 1)
rtl(doc.add_paragraph("זה הלוח שהודבק על דלת המטבח:"))
t = doc.add_table(rows=3, cols=3); t.style = "Table Grid"
for r, row in enumerate([["יום", "שעה", "מקום"], ["ראשון", "08:00", "השוק"], ["שני", "17:30", "הספרייה"]]):
    for c, v in enumerate(row): t.cell(r, c).text = v
rtl(doc.add_paragraph("אחרי הטבלה ממשיך הסיפור."))
save(doc, "tables.docx")
expect["tables.docx"] = {"producer": "python-docx", "chapters": ["לוח הזמנים"], "notes": 0, "tables": 1, "contains": ["הספרייה", "אחרי הטבלה ממשיך הסיפור"]}

# 6. Lists, nested, bulleted and numbered, via pandoc
pandoc("# רשימות\n\nמה לקחת לדרך:\n\n- מחברת\n- עיפרון\n    - חד\n    - מחודד\n- מים\n\nסדר היום:\n\n1. השכמה\n2. כתיבה\n3. הליכה לים\n\nזהו.\n", HERE / "lists.docx")
expect["lists.docx"] = {"producer": "pandoc", "chapters": ["רשימות"], "notes": 0, "lists": {"ul": 1, "ol": 1, "li_min": 8}, "contains": ["מחודד", "הליכה לים"]}

# 7. Mixed Hebrew/English, numbers, URL, acronyms (gershayim), maqaf, footnote; python-docx + injected footnotes
doc = Document(); doc.add_heading("Chapter 1: פתיחה", 1)
p = rtl(doc.add_paragraph("ב־2024 קראתי את "))
p.add_run("The Old Man and the Sea").italic = True
p.add_run(" בתרגום חדש (עמ' 12–14), וצה\"ל פרסם הודעה ב־https://example.com/he?id=7."); noteref(p, 1)
rtl(doc.add_paragraph("Mixed line: שלום world 3.14, (סוגריים) [brackets] — ‎C++ ו־Node.js."))
doc.add_heading("פרק 2", 1); p = rtl(doc.add_paragraph("טלפון: 03-1234567, מחיר: ₪49.90.")); noteref(p, 2)
b = BytesIO(); doc.save(b)
add_footnotes(b.getvalue(), {1: "ההערה הראשונה, with English.", 2: "הערה שנייה."}, HERE / "mixed-bidi.docx")
expect["mixed-bidi.docx"] = {"producer": "python-docx", "chapters": ["Chapter 1: פתיחה", "פרק 2"], "notes": 2, "contains": ["The Old Man and the Sea", "₪49.90", "C++"]}

# 8. Google Docs style export: "Title" style for the book title, Heading 1 chapters,
#    Heading 2 sections, bold-by-style spans, a footnote, and Google's habit of an
#    empty first paragraph and bookmarks around headings.
doc = Document()
doc.add_paragraph("")
title = doc.add_paragraph("יומן הקיץ", style="Title"); rtl(title)
for ch, sec in [("יוני", "השבוע הראשון"), ("יולי", "החום"), ("אוגוסט", "החזרה")]:
    h = doc.add_heading(ch, 1); rtl(h)
    start = OxmlElement("w:bookmarkStart"); start.set(qn("w:id"), str(len(ch))); start.set(qn("w:name"), "h." + ch.encode().hex()[:8]); h._p.insert(1, start)
    end = OxmlElement("w:bookmarkEnd"); end.set(qn("w:id"), str(len(ch))); h._p.append(end)
    rtl(doc.add_heading(sec, 2))
    p = rtl(doc.add_paragraph(f"ב{ch} כתבתי כל בוקר עמוד אחד. "))
    r = p.add_run("זה היה הכלל היחיד."); r.bold = True; rtl(p)
    if ch == "יולי": noteref(p, 1)
b = BytesIO(); doc.save(b)
add_footnotes(b.getvalue(), {1: "ביולי היו שלושה ימים בלי כתיבה."}, HERE / "gdocs-export.docx")
expect["gdocs-export.docx"] = {"producer": "python-docx (Google Docs structure)", "title": "יומן הקיץ", "chapters": ["יוני", "יולי", "אוגוסט"], "notes": 1, "contains": ["זה היה הכלל היחיד", "החום"]}

# 9. Long chapters with many footnotes (40 notes, 6 chapters), pandoc
md = ""; n = 0
for c in range(1, 7):
    md += f"# פרק {c}\n\n"
    for k in range(7):
        n += 1
        md += f"פסקה {k+1} בפרק {c}, עם הערה{'' if n > 40 else f'[^{n}]'} ומשפט נוסף על הדרך הארוכה הביתה.\n\n"
md += "\n".join(f"[^{i}]: הערה מספר {i}." for i in range(1, 41)) + "\n"
pandoc(md, HERE / "many-footnotes.docx")
expect["many-footnotes.docx"] = {"producer": "pandoc", "chapters": [f"פרק {c}" for c in range(1, 7)], "notes": 40, "contains": ["פסקה 7 בפרק 6"]}

# 10. Word-like manuscript: Heading 1 in a run-heavy paragraph, page breaks, em dashes, quotes, scene break "***"
doc = Document()
for c, name in enumerate(["הבית ברחוב הנביאים", "הגשם", "המכתב"]):
    if c:
        from docx.enum.text import WD_BREAK
        doc.paragraphs[-1].add_run().add_break(WD_BREAK.PAGE)
    h = doc.add_heading("", 1); [h.add_run(part) for part in name.split(" ")[:1]]; h.add_run(name[len(name.split(" ")[0]):]); rtl(h)
    rtl(doc.add_paragraph("„בואי,” אמרה, ״אנחנו מאחרים״ — והיא כבר עמדה בפתח."))
    rtl(doc.add_paragraph("***"))
    rtl(doc.add_paragraph("אחרי השבירה הסצנה ממשיכה."))
save(doc, "word-manuscript.docx")
expect["word-manuscript.docx"] = {"producer": "python-docx", "chapters": ["הבית ברחוב הנביאים", "הגשם", "המכתב"], "notes": 0, "contains": ["אנחנו מאחרים", "אחרי השבירה"]}

(HERE / "expect.json").write_text(json.dumps(expect, ensure_ascii=False, indent=1), "utf8")
print(len(expect), "documents")
