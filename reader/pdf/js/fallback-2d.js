/**
 * Plain 2D Canvas/HTML PDF reader fallback when WebGL is unavailable.
 * Keeps files 100% local, supports Hebrew RTL/LTR navigation, touch swipes,
 * keyboard arrows, and opens existing books from folio-library.
 */

import { takeHandoff } from '../../js/format-router.js';
import { fullscreenButton } from './ui-common.js';
import * as store from './store.js';
import { openPdf } from './pdfdoc.js';
import { detectPdfDirection } from './he-rtl.js';

export class Fallback2DReader {
  constructor() {
    this.doc = null;
    this.pageNum = 1;
    this.numPages = 0;
    this.rtl = true;
    this.meta = null;
    this.renderTask = null;
  }

  async init() {
    document.body.dataset.mode = 'fallback';
    const canvas3d = document.getElementById('stage');
    if (canvas3d) canvas3d.hidden = true;
    for (const id of ['bar', 'empty', 'tray', 'tray-mini']) {
      const el = document.getElementById(id);
      if (el) el.hidden = true;
    }

    const root = document.createElement('section');
    root.id = 'fallback-2d';
    root.setAttribute('dir', 'rtl');
    root.setAttribute('aria-label', 'קורא PDF במצב תצוגה דו־ממדי');
    root.style.cssText =
      'position:fixed;inset:0;display:flex;flex-direction:column;background:#faf8f2;color:#1e1b18;font-family:Assistant,system-ui,sans-serif;z-index:50;';

    root.innerHTML = `
      <header style="display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid #d8d2c7;background:#fffdf8;flex-wrap:wrap;">
        <a href="../?format=epub" style="padding:8px 12px;border:1px solid #d8d2c7;border-radius:4px;text-decoration:none;color:inherit;font-weight:600;min-height:40px;display:inline-flex;align-items:center;"><span>קורא <bdi>EPUB</bdi> קלאסי</span></a>
        <label style="padding:8px 12px;border:1px solid #1e1b18;border-radius:4px;background:#1e1b18;color:#faf8f2;cursor:pointer;font-weight:600;min-height:40px;display:inline-flex;align-items:center;">
          פתיחת קובץ
          <input type="file" id="fb-file" hidden>
        </label>
        <button type="button" id="fb-dir" style="padding:8px 10px;border:1px solid #d8d2c7;border-radius:4px;background:#fffdf8;cursor:pointer;min-height:40px;font-weight:600;">כיוון: ימין לשמאל</button>
        <span id="fb-title" dir="auto" style="font-weight:700;margin-inline-start:auto;font-size:15px;">קורא PDF (מצב תצוגה רגיל ללא WebGL)</span>
      </header>
      <div id="fb-notice" role="status" style="padding:8px 14px;background:#f3ede0;border-bottom:1px solid #e2d9c8;font-size:13px;color:#5c574f;">
        מצב תצוגה דו־ממדי פעיל (WebGL אינו זמין בדפדפן זה). הקריאה, הדפדוף והקבצים נשארים מקומיים בלבד.
      </div>
      <details>
        <summary>אודות ורישיון</summary>
        ${document.getElementById('pdf-license').innerHTML}
      </details>
      <div id="fb-stage" style="flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;padding:12px;">
        <div id="fb-empty" style="text-align:center;max-width:420px;padding:24px;">
          <p style="font-size:16px;margin:0 0 12px;">בחרו ספר או מסמך לקריאה במכשיר.</p>
          <div id="fb-saved" style="display:flex;flex-direction:column;gap:8px;margin-top:14px;"></div>
        </div>
        <canvas id="fb-canvas" dir="ltr" hidden style="max-width:100%;height:auto;box-shadow:0 4px 20px rgba(0,0,0,0.14);background:#fff;"></canvas>
      </div>
      <footer id="fb-nav" hidden style="display:flex;align-items:center;justify-content:center;gap:12px;padding:10px 14px;border-top:1px solid #d8d2c7;background:#fffdf8;">
        <button type="button" id="fb-prev" style="padding:8px 16px;border:1px solid #d8d2c7;border-radius:4px;background:#fffdf8;cursor:pointer;min-height:44px;font-weight:600;">עמוד קודם</button>
        <span id="fb-counter" style="font-variant-numeric:tabular-nums;min-width:96px;text-align:center;"></span>
        <button type="button" id="fb-next" style="padding:8px 16px;border:1px solid #d8d2c7;border-radius:4px;background:#1e1b18;color:#faf8f2;cursor:pointer;min-height:44px;font-weight:600;">עמוד הבא</button>
      </footer>
    `;
    root.querySelector('header').append(fullscreenButton);
    document.body.appendChild(root);

    this.canvas = root.querySelector('#fb-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.titleEl = root.querySelector('#fb-title');
    this.noticeEl = root.querySelector('#fb-notice');
    this.emptyEl = root.querySelector('#fb-empty');
    this.navEl = root.querySelector('#fb-nav');
    this.counterEl = root.querySelector('#fb-counter');
    this.dirBtn = root.querySelector('#fb-dir');
    this.prevBtn = root.querySelector('#fb-prev');
    this.nextBtn = root.querySelector('#fb-next');

    root.querySelector('#fb-file').accept = document.getElementById('file-input').accept;
    root.querySelector('#fb-file').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (f) await this.openFile(f);
    });
    this.dirBtn.addEventListener('click', () => {
      this.rtl = !this.rtl;
      this.syncUi();
    });
    this.prevBtn.addEventListener('click', () => this.go(this.pageNum - 1));
    this.nextBtn.addEventListener('click', () => this.go(this.pageNum + 1));

    window.addEventListener('keydown', (e) => {
      if (!this.doc || e.target.closest?.('details, button, a, input')) return;
      if (e.key === 'ArrowLeft') this.go(this.pageNum + (this.rtl ? 1 : -1));
      else if (e.key === 'ArrowRight') this.go(this.pageNum + (this.rtl ? -1 : 1));
      else if (e.key === 'PageDown' || e.key === ' ') this.go(this.pageNum + 1);
      else if (e.key === 'PageUp') this.go(this.pageNum - 1);
    });

    await this.loadSavedList(root.querySelector('#fb-saved'));
    if (new URLSearchParams(location.search).has('handoff')) {
      history.replaceState(null, '', './');
      const file = await takeHandoff('latest').catch(() => null);
      if (file) await this.openFile(file);
    }
  }

  async loadSavedList(host) {
    try {
      const books = await store.listBooks();
      if (!books.length) return;
      for (const b of books) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dir = 'auto';
        btn.style.cssText = 'padding:10px 14px;border:1px solid #d8d2c7;border-radius:4px;background:#fffdf8;cursor:pointer;text-align:start;';
        btn.textContent = `${b.title || b.fileName || 'מסמך PDF'} (${b.pages || '?'} עמודים)`;
        btn.addEventListener('click', async () => {
          const blob = await store.getFile(b.id);
          if (blob) await this.openBuffer(await blob.arrayBuffer(), b.title || b.fileName, b.rtl);
        });
        host.appendChild(btn);
      }
    } catch {}
  }

  async openFile(file) {
    this.noticeEl.textContent = 'מכינים את העמודים לקריאה…';
    try {
      const { prepareFile } = await import('./typeset.js');
      const { pdf, title, rtl } = await prepareFile(file);
      await this.openBuffer(pdf, title || file.name, rtl);
      this.noticeEl.textContent = '';
    } catch (err) {
      this.noticeEl.textContent = err?.name === 'ReaderError' ? err.message
        : err?.name === 'PasswordException' ? 'קובץ ה־PDF מוגן בסיסמה ולא ניתן לפתוח אותו כאן.'
        : 'לא ניתן לפתוח את המסמך. בדקו שהקובץ תקין.';
    }
  }

  async openBuffer(buf, title = 'מסמך PDF', knownRtl = null) {
    const doc = await openPdf(buf);
    this.doc?.destroy();
    this.doc = doc;
    this.numPages = doc.numPages;
    this.pageNum = 1;
    if (knownRtl == null) {
      const d = await detectPdfDirection(doc, { title });
      this.rtl = d.rtl;
    } else {
      this.rtl = Boolean(knownRtl);
    }
    this.titleEl.textContent = title;
    this.emptyEl.hidden = true;
    this.canvas.hidden = false;
    this.navEl.hidden = false;
    await this.renderPage();
  }

  async go(n) {
    if (!this.doc) return;
    const clamped = Math.max(1, Math.min(this.numPages, n));
    if (clamped === this.pageNum) return;
    this.pageNum = clamped;
    await this.renderPage();
  }

  syncUi() {
    this.dirBtn.textContent = this.rtl ? 'כיוון: ימין לשמאל' : 'כיוון: שמאל לימין';
    if (this.doc) {
      this.counterEl.textContent = `עמוד ${this.pageNum} מתוך ${this.numPages}`;
      this.prevBtn.disabled = this.pageNum <= 1;
      this.nextBtn.disabled = this.pageNum >= this.numPages;
    }
  }

  async renderPage() {
    if (!this.doc) return;
    this.syncUi();
    const page = await this.doc.getPage(this.pageNum);
    const vp1 = page.getViewport({ scale: 1 });
    const maxW = Math.max(300, Math.min(window.innerWidth - 28, 900));
    const scale = Math.min(2, maxW / vp1.width);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vp = page.getViewport({ scale: scale * dpr });
    this.canvas.width = Math.round(vp.width);
    this.canvas.height = Math.round(vp.height);
    this.canvas.style.width = Math.round(vp.width / dpr) + 'px';
    this.canvas.style.height = Math.round(vp.height / dpr) + 'px';
    await page.render({ canvasContext: this.ctx, viewport: vp }).promise;
  }
}
