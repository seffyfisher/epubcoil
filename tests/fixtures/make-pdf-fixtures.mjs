import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { PDFDocument, PDFName, StandardFonts, rgb } from '../../reader/pdf/vendor/pdf-lib/pdf-lib.esm.min.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, 'pdf');
const rootDir = path.resolve(__dirname, '../..');
const fontsDir = path.join(rootDir, 'reader/fonts');

await fs.mkdir(outDir, { recursive: true });

const frankWoff = (await fs.readFile(path.join(fontsDir, 'frank-ruhl-libre-hebrew-400-normal.woff2'))).toString('base64');
const frankBold = (await fs.readFile(path.join(fontsDir, 'frank-ruhl-libre-hebrew-700-normal.woff2'))).toString('base64');
const assistWoff = (await fs.readFile(path.join(fontsDir, 'assistant-hebrew-400-normal.woff2'))).toString('base64');

const fontCss = `
@font-face { font-family: 'Frank Ruhl Libre'; font-weight: 400; src: url(data:font/woff2;base64,${frankWoff}) format('woff2'); }
@font-face { font-family: 'Frank Ruhl Libre'; font-weight: 700; src: url(data:font/woff2;base64,${frankBold}) format('woff2'); }
@font-face { font-family: 'Assistant'; font-weight: 400; src: url(data:font/woff2;base64,${assistWoff}) format('woff2'); }
`;

const browser = await chromium.launch({ channel: 'chrome' });

try {
  // 1. hebrew-rtl.pdf — 6 pages Hebrew with niqqud, geresh/gershayim, mixed English & numbers, /Direction /R2L
  {
    const page = await browser.newPage();
    const pagesHtml = [
      { n: 1, h: 'הַסֵּפֶר הָעִבְרִי', p: 'שָׁלוֹם עוֹלָם! זהו עמוד ראשון בספר בדיקה בעברית עם ניקוד מלא, מילים באנגלית כמו epub.co.il ומספרים 2026. קראו מימין לשמאל: ג׳אז, ד״ר כהן, תנ״ך ובית־ספר.' },
      { n: 2, h: 'פֶּרֶק שֵׁנִי — דִּפְדּוּף', p: 'בעמוד 2 רואים את הצד הימני של הכפולה הראשונה בספר עברי. המילה בראשית מופיעה כאן לחיפוש: בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ. ISBN 978-965-000.' },
      { n: 3, h: 'פֶּרֶק שְׁלִישִׁי — כּוֹתֶרֶת', p: 'בעמוד 3 רואים את הצד השמאלי של הכפולה. הטקסט חייב להופיע ישר ולא בכתב ראי, גם באמצע דפדוף וגם בגב העמוד. מילת מפתח: תל־אביב.' },
      { n: 4, h: 'פֶּרֶק רְבִיעִי — הַדְגָּשָׁה', p: 'עמוד 4 מציג פסקה נוספת לבדיקת מרקר והעתקת טקסט בסדר לוגי. המחיר הוא ₪1,234 והאתר הוא https://epub.co.il/reader.' },
      { n: 5, h: 'פֶּרֶק חֲמִישִׁי — סִימָנִיּוֹת', p: 'עמוד 5 לבדיקת סימניות, תמונות ממוזערות ומעבר מהיר לעמוד. ד״ר אברהם כתב ספר על ספרות עברית מודרנית.' },
      { n: 6, h: 'סוֹף הַסֵּפֶר', p: 'עמוד 6 — סוף ספר הבדיקה העברי. כל הדפים דופדפו מימין לשמאל כראוי.' },
    ]
      .map(
        (x) => `
      <section class="pg">
        <div class="num">עמוד ${x.n}</div>
        <h1>${x.h}</h1>
        <p>${x.p}</p>
        <p class="mix">בדיקת כיווניות: שלום <span dir="ltr">epub.co.il 2026</span> · ד״ר ג׳ונס · עמוד ${x.n} מתוך 6</p>
      </section>`,
      )
      .join('');

    await page.setContent(`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>
      ${fontCss}
      @page { size: A5; margin: 0; }
      body { margin: 0; font-family: 'Frank Ruhl Libre', serif; color: #1b1815; background: #fffdf7; }
      .pg { width: 148mm; height: 210mm; box-sizing: border-box; padding: 20mm 16mm; page-break-after: always; display: flex; flex-direction: column; justify-content: flex-start; border: 1px solid #eee4d2; }
      .num { font-family: 'Assistant', sans-serif; font-size: 13pt; color: #7a4f18; margin-bottom: 10mm; }
      h1 { font-size: 26pt; margin: 0 0 8mm; line-height: 1.3; }
      p { font-size: 15pt; line-height: 1.8; margin: 0 0 6mm; }
      .mix { font-family: 'Assistant', sans-serif; font-size: 12pt; color: #4a443b; margin-top: auto; }
    </style></head><body>${pagesHtml}</body></html>`);
    const rawBuf = await page.pdf({ format: 'A5', printBackground: true });
    await page.close();

    // Inject /ViewerPreferences << /Direction /R2L >> and metadata
    const pdfDoc = await PDFDocument.load(rawBuf);
    pdfDoc.setTitle('הספר העברי לבדיקה');
    pdfDoc.setAuthor('ספי פישר');
    const vp = pdfDoc.context.obj({ Direction: PDFName.of('R2L') });
    pdfDoc.catalog.set(PDFName.of('ViewerPreferences'), vp);
    await fs.writeFile(path.join(outDir, 'hebrew-rtl.pdf'), await pdfDoc.save());
  }

  // 2. english-ltr.pdf — 6 pages English LTR with /Direction /L2R
  {
    const page = await browser.newPage();
    const pagesHtml = [1, 2, 3, 4, 5, 6]
      .map(
        (n) => `
      <section class="pg">
        <div class="num">Page ${n} of 6</div>
        <h1>Chapter ${n}: Left-to-Right Reading</h1>
        <p>This is page ${n} of the English LTR test book. Pages turn from right to left, with page 1 on the right side and the spine on the left when closed.</p>
        <p>Keyword for search verification: folio-ltr-page-${n}.</p>
      </section>`,
      )
      .join('');
    await page.setContent(`<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8"><style>
      @page { size: A5; margin: 0; }
      body { margin: 0; font-family: Georgia, serif; color: #1b1815; background: #fffdf7; }
      .pg { width: 148mm; height: 210mm; box-sizing: border-box; padding: 20mm 16mm; page-break-after: always; }
      .num { font-family: sans-serif; font-size: 12pt; color: #555; margin-bottom: 10mm; }
      h1 { font-size: 22pt; margin: 0 0 8mm; }
      p { font-size: 14pt; line-height: 1.7; }
    </style></head><body>${pagesHtml}</body></html>`);
    const rawBuf = await page.pdf({ format: 'A5', printBackground: true });
    await page.close();

    const pdfDoc = await PDFDocument.load(rawBuf);
    pdfDoc.setTitle('English LTR Test Book');
    pdfDoc.setAuthor('Test Author');
    const vp = pdfDoc.context.obj({ Direction: PDFName.of('L2R') });
    pdfDoc.catalog.set(PDFName.of('ViewerPreferences'), vp);
    await fs.writeFile(path.join(outDir, 'english-ltr.pdf'), await pdfDoc.save());
  }

  // 3. scanned-no-text.pdf — 4 raster image pages, ZERO text layer
  {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle('Scanned Book');
    const page = await browser.newPage({ viewport: { width: 600, height: 840 } });
    for (let n = 1; n <= 4; n++) {
      await page.setContent(`<!doctype html><html lang="he" dir="rtl"><body style="margin:0;width:600px;height:840px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#f7f1e1;font-family:sans-serif;color:#2a241c;border:16px solid #e0d4bc;box-sizing:border-box;">
        <div style="font-size:64px;font-weight:700;">סריקה ${n}</div>
        <div style="font-size:24px;margin-top:16px;">עמוד תמונה ללא שכבת טקסט</div>
      </body></html>`);
      const pngBytes = await page.screenshot({ type: 'png' });
      const img = await pdfDoc.embedPng(pngBytes);
      const p = pdfDoc.addPage([420, 595]);
      p.drawImage(img, { x: 0, y: 0, width: 420, height: 595 });
    }
    await page.close();
    await fs.writeFile(path.join(outDir, 'scanned-no-text.pdf'), await pdfDoc.save());
  }

  // 4. landscape.pdf — 4 landscape Hebrew pages
  {
    const page = await browser.newPage();
    const pagesHtml = [1, 2, 3, 4]
      .map(
        (n) => `<section class="pg"><h1>מצגת רחבה בעברית — שקף ${n}</h1><p>עמוד לרוחב (Landscape) לבדיקת תצוגה ודפדוף מימין לשמאל.</p></section>`,
      )
      .join('');
    await page.setContent(`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>
      ${fontCss}
      @page { size: A4 landscape; margin: 0; }
      body { margin: 0; font-family: 'Frank Ruhl Libre', serif; background: #fffef9; }
      .pg { width: 297mm; height: 210mm; box-sizing: border-box; padding: 25mm; page-break-after: always; }
      h1 { font-size: 32pt; }
      p { font-size: 18pt; }
    </style></head><body>${pagesHtml}</body></html>`);
    const rawBuf = await page.pdf({ format: 'A4', landscape: true, printBackground: true });
    await page.close();
    await fs.writeFile(path.join(outDir, 'landscape.pdf'), rawBuf);
  }
} finally {
  await browser.close();
}

// 5. long-320.pdf — 320 pages (fast, lightweight pdf-lib build)
{
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle('Long 320 Page Book');
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 320; i++) {
    const p = pdfDoc.addPage([420, 595]);
    p.drawText(`Page ${i} of 320 — Performance & non-blocking test`, { x: 40, y: 520, size: 16, font, color: rgb(0.1, 0.1, 0.1) });
  }
  await fs.writeFile(path.join(outDir, 'long-320.pdf'), await pdfDoc.save());
}

// 6. encrypted.pdf — minimal valid PDF with /Encrypt dictionary so pdf.js throws PasswordException
{
  const encPdf = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 595] >>
endobj
4 0 obj
<< /Filter /Standard /V 1 /R 2 /O (0123456789abcdef0123456789abcdef) /U (0123456789abcdef0123456789abcdef) /P -4 >>
endobj
xref
0 5
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000190 00000 n 
trailer
<< /Size 5 /Root 1 0 R /Encrypt 4 0 R /ID [<0123456789abcdef> <0123456789abcdef>] >>
startxref
348
%%EOF
`;
  await fs.writeFile(path.join(outDir, 'encrypted.pdf'), encPdf);
}

// 7. corrupt.pdf — truncated malformed PDF
await fs.writeFile(path.join(outDir, 'corrupt.pdf'), '%PDF-1.7\n1 0 obj << /Broken >>> truncated');

// 8. epub-as-pdf.pdf — real EPUB renamed to .pdf
await fs.copyFile(path.join(rootDir, 'hebrew.epub'), path.join(outDir, 'epub-as-pdf.pdf'));

console.log('Generated all 8 test PDFs in', outDir);
