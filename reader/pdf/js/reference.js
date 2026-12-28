// A reference belongs to this tab, separate from both bookmarks and the return point after a jump.
// Keep a PDF page number, never a physical side or spread, so a change of direction can't move the pin.
import { drawStroke } from './ink.js';
import { nameIt } from './icons.js';
import { firstInside } from './leaves.js';
import { renderPageToCanvas, renderQueue } from './pdfdoc.js';
import { $ } from './ui-common.js';

export class ReferencePage {
  constructor(ui) {
    this.ui = ui;
    this.dialog = $('reference');
    this.paper = $('reference-paper');
    this.button = $('rb-pin');
    this.button.onclick = () => this.page ? this.show() : this.pin(this.current());
    $('reference-close').onclick = () => this.close();
    $('reference-go').onclick = () => {
      this.close();
      this.ui.closePanel();
      this.reader.goToPage(this.page);
    };
    $('reference-clear').onclick = () => this.pin(null);
    $('reference-replace').onclick = () => this.pin(this.current());
    $('reference-out').onclick = () => this.scale(this.zoom - 0.5);
    $('reference-in').onclick = () => this.scale(this.zoom + 0.5);
    $('reference-fit').onclick = () => this.scale(1);
    this.dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.close();
    });
    this.dialog.addEventListener('click', (e) => {
      if (e.target !== this.dialog) return;
      const rect = this.dialog.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) this.close();
    });
    this.dialog.addEventListener('keydown', (e) => {
      e.stopPropagation(); // never turn or zoom the book behind the preview
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '+' || e.key === '=') this.scale(this.zoom + 0.5);
      if (e.key === '-') this.scale(this.zoom - 0.5);
      if (e.key === '0') this.scale(1);
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyQ' && this.held) this.close();
    });
    window.addEventListener('blur', () => this.close());
    document.addEventListener('visibilitychange', () => document.hidden && this.close());
  }

  setBook(reader) {
    this.close();
    this.reader = reader;
    this.page = null;
    this.zoom = 1;
    if (!reader) return;
    this.key = 'epubcoil.reference.' + reader.meta.id;
    try {
      const n = Number(sessionStorage.getItem(this.key));
      if (this.valid(n)) this.page = n;
    } catch { /* Private mode can disable storage. Keep the pin in memory. */ }
    this.sync();
  }

  valid(n) {
    const { from, pages } = this.reader.d;
    return Number.isInteger(n) && n >= firstInside(from) && n <= pages;
  }

  current() {
    const r = this.reader;
    if (!r.solo && r.near) return r.spreadPages()[r.facing() ? 'right' : 'left'] || r.pageHere();
    return r.pageHere();
  }

  pin(n) {
    if (this.reader?.phase !== 'reading' || (n !== null && !this.valid(n))) return;
    this.close();
    this.zoom = 1;
    this.page = n;
    try {
      if (n) sessionStorage.setItem(this.key, String(n));
      else sessionStorage.removeItem(this.key);
    } catch { /* Still usable until the book is closed. */ }
    this.sync();
    this.ui.pokeChrome();
    this.ui.toast(n ? 'עמוד ' + this.reader.pageName(n) + ' נעוץ. לחצו על הסיכה כדי להציץ בו' : 'הנעיצה בוטלה');
  }

  sync() {
    if (!this.reader) return;
    if (this.page && !this.valid(this.page)) this.page = null;
    const label = this.page ? this.reader.pageName(this.page) : '';
    const badge = this.button.querySelector('bdi');
    badge.hidden = !this.page;
    badge.textContent = label;
    nameIt(this.button, this.page ? 'הצצה לעמוד ' + label + ' (Q)' : 'נעיצת העמוד הנוכחי (Shift+B)');
    if (this.ui.panelMode !== 'book') return;
    for (const b of this.ui.panelBody.querySelectorAll('[data-pin][aria-pressed="true"], [data-pin="' + this.page + '"]')) {
      this.namePin(b);
    }
  }

  namePin(button) {
    const n = +button.dataset.pin;
    button.setAttribute('aria-pressed', String(n === this.page));
    nameIt(button, (n === this.page ? 'ביטול נעיצה של עמוד ' : 'נעיצת עמוד ') + this.reader.pageName(n));
  }

  scale(value) {
    this.zoom = Math.min(4, Math.max(1, value));
    this.paper.style.setProperty('--zoom', this.zoom);
    $('reference-fit').textContent = this.zoom * 100 + '%';
    $('reference-in').disabled = this.zoom === 4;
    $('reference-out').disabled = this.zoom === 1;
  }

  async show(held = false) {
    const r = this.reader;
    const n = this.page;
    if (!n || !r?.canTurn() || r.pointers.size || this.dialog.open) return;
    this.ui.closePopovers();
    this.held = held;
    const label = 'עמוד ' + r.pageName(n);
    $('reference-title').textContent = label;
    const replace = $('reference-replace');
    const current = this.current();
    replace.hidden = current === n;
    replace.textContent = 'נעיצת עמוד ' + r.pageName(current);
    const status = this.paper.querySelector('p');
    status.textContent = 'טוען עמוד…';
    status.hidden = false;
    this.paper.dir = r.rtl ? 'rtl' : 'ltr';
    this.paper.classList.toggle('dark', this.ui.app.lighting.dark);
    this.scale(this.zoom);
    this.dialog.showModal();
    this.paper.scrollTo(0, 0);
    const request = this.request = {};
    const { visit, meta, d } = r;
    // A temporary canvas through the same bounded queue as the 3D reader. No page/texture cache writes.
    const ratio = d.Wp / d.Hp;
    const height = Math.round(2048 / Math.max(1, ratio));
    try {
      await r.referenceReady;
      if (this.request !== request || r.visit !== visit) return;
      const canvas = await renderQueue.push({
        key: meta.id + ':' + n + ':reference',
        priority: 1,
        run: (lane) => {
          if (!r.doc || r.visit !== visit) throw new Error('Page unavailable');
          return renderPageToCanvas(r.docs[lane] || r.doc, n, Math.round(height * ratio), height);
        },
      });
      if (this.request !== request || r.visit !== visit) return;
      const ctx = canvas.getContext('2d');
      for (const stroke of r.ink.marks.get(n) || []) drawStroke(ctx, stroke, canvas.width, canvas.height);
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', label);
      canvas.style.setProperty('--ratio', ratio);
      status.hidden = true;
      this.paper.append(canvas);
    } catch {
      if (this.request === request) status.textContent = 'לא ניתן להציג את העמוד כרגע. נסו שוב בעוד רגע.';
    }
  }

  close() {
    if (!this.dialog.open) return;
    this.request = null;
    this.held = false;
    this.dialog.close();
    this.paper.querySelector('canvas')?.remove();
    this.ui.pokeChrome();
  }
}
