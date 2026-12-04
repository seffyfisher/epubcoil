from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from zipfile import ZipFile, ZIP_DEFLATED
from io import BytesIO
from pathlib import Path
w='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
doc=Document()
doc.core_properties.author=''
doc.add_heading('לפני שהרחוב מתעורר',1)
p=doc.add_paragraph('בַּבֹּקֶר הָרִאשׁוֹן ירדתי אל הים לפני שנפתחו התריסים. בחלון המאפייה כבר דלק אור אחד, ועל המדרכה נח שק קמח כאילו מישהו שכח לסיים משפט.')
p=doc.add_paragraph('בכיס המעיל מצאתי פתק מקופל. בצד אחד נכתב “לחזור לפני הגשם”, ובצד השני, בכתב קטן יותר, ');p.add_run('Platform 12').italic=True;p.add_run('. לא זכרתי עוד מי חיכה שם.')
r=p.add_run();ref=OxmlElement('w:footnoteReference');ref.set(qn('w:id'),'1');r._r.append(ref)
doc.add_paragraph('ליד תחנת הרכבת עמד עץ תאנה. העלים שלו החזיקו את הטיפות האחרונות של הלילה, ורק כשהרוח עברה ביניהם שמעתי כמה שקט היה קודם.')
doc.add_paragraph('לא מיהרתי. השארתי את הפתק בכיס והמשכתי ללכת, עד שהאור הגיע גם אל המים.')
doc.add_heading('מפת הרוח',1);doc.add_heading('מעבר לגשר',2);doc.add_paragraph('בכל ערב השתנתה המפה מעט. הגשר נשאר באותו מקום, אבל הצל שלו הגיע לגדה אחרת.').runs[0].bold=True
doc.add_heading('החדר הפונה מערבה',1);doc.add_paragraph('על המדף נותרה מחברת דקה. פתחתי אותה בעמוד האחרון וכתבתי את התאריך.')
out=BytesIO();doc.save(out)
with ZipFile(out) as src, ZipFile(Path(__file__).with_name('fixture.docx'),'w',ZIP_DEFLATED) as dst:
 for name in src.namelist():
  data=src.read(name)
  if name=='[Content_Types].xml':data=data.replace(b'</Types>',b'<Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/></Types>')
  if name=='word/_rels/document.xml.rels':data=data.replace(b'</Relationships>',b'<Relationship Id="rIdNote" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/></Relationships>')
  dst.writestr(name,data)
 dst.writestr('word/footnotes.xml',f'<w:footnotes xmlns:w="{w}"><w:footnote w:id="1"><w:p><w:r><w:t>הפתק נשמר בין דפי המחברת.</w:t></w:r></w:p></w:footnote></w:footnotes>')
