// The panel: every book, one book, one of your shelves, the settings. What a book is made of is shown as swatches of the
// real thing and as this very book's covers and spines.
import { mountReading, upgradeLayout } from './ui-reading.js';
import { canTypeset } from './reading-options.js';
import { ICON, nameIt } from './icons.js';
import { sectionsOf } from './arrange.js';
import { fromOf, pageOf, readTo } from './leaves.js';
import { BINDINGS, bindingKind, defaultBinding, setDefaultBinding } from './binding.js';
import { GSM_RANGE, PAPER_ORDER, PAPER_TYPES, fullSettings } from './paper.js';
import { COVER_FONTS } from '../../js/cover-fonts.js';
import { COVER_GROUPS, MODERN_STYLES, PALETTES, TEXT_LAYOUTS, modernStyle } from '../../js/modern-cover.js';
import { CLASSIC_STYLES, classicMotif, SPINES } from '../../js/dies.js';
import { BACK_STYLES, FOILS } from '../../js/binding-colors.js';

import * as store from './store.js';
import { CLOTHS, CLOTH_NAMES } from './textures.js';
import { flagsOf } from './markers.js';
import { Numbers, fold } from './text.js';
import { $, books, choose, esc, field, fill, fullscreenButton, slider, typing } from './ui-common.js';
import { coverPic, spinePic, spineSize, tile } from './ui-pictures.js';

const families = [...COVER_GROUPS, ['הטבעה קלאסית', CLASSIC_STYLES]];

// Only accept design fields. A studio tab cannot change metadata or choose a different book.
function studioArt(a, blob) {
  if (!a || !['CC0', 'PDM'].includes(a.license) || !['met', 'cma', 'wikimedia', 'flickr'].includes(a.source)) return;
  if (!(blob instanceof Blob) || !/^image\/(jpeg|png|webp)$/.test(blob.type) || !blob.size || blob.size > 25 * 1024 * 1024) return;
  if (!Array.isArray(a.inks) || a.inks.length !== 4 || !a.inks.every(s => /^#[0-9a-f]{6}$/i.test(s))) return;
  const url = new URL(a.url);
  if (url.protocol !== 'https:' || !['www.metmuseum.org', 'www.clevelandart.org', 'commons.wikimedia.org', 'www.flickr.com', 'flickr.com'].includes(url.hostname)) return;
  const text = s => String(s || '').slice(0, 250);
  return { key: text(a.key), url: url.href, title: text(a.title), artist: text(a.artist), date: text(a.date),
    source: a.source, license: a.license, inks: a.inks, mime: blob.type };
}

function studioDesign(d, blob) {
  const font = value => COVER_FONTS.some(([id]) => id === value) ? value : '';
  const common = {
    coverFont: font(d.coverFont), coverAuthorFont: font(d.coverAuthorFont),
    spineStyle: SPINES.find(s => s.key === d.spineStyle)?.key || 'serif',
    backStyle: BACK_STYLES.find(([id]) => id === d.backStyle)?.[0] || 'seal',
  };
  if (d.coverMode === 'cloth' && classicMotif('classic-' + d.motif) && /^#[0-9a-f]{6}$/i.test(d.cloth)) {
    return { ...common, coverMode: 'cloth', motif: d.motif, cloth: d.cloth,
      material: bindingKind(d), coverFoil: FOILS.find(([color]) => color === d.coverFoil)?.[0] || '' };
  }
  const coverArt = d.coverStyle === 'museum' ? studioArt(d.coverArt, blob) : null;
  if (d.coverMode === 'modern' && (coverArt || MODERN_STYLES.some(([id]) => id === d.coverStyle))) {
    const range = (n, min, max, fallback) => Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
    return { ...common, coverMode: 'modern', coverStyle: d.coverStyle, coverArt,
      ...(coverArt ? { cropX: range(d.cropX, 0, 100, 50), cropY: range(d.cropY, 0, 100, 50), zoom: range(d.zoom, 100, 300, 100) } : {}),
      coverLayout: TEXT_LAYOUTS.some(([id]) => d.coverLayout === id) ? d.coverLayout : '',
      coverAlign: ['left', 'center', 'right'].includes(d.coverAlign) ? d.coverAlign : '',
      coverPalette: Number.isInteger(d.coverPalette) && PALETTES[d.coverPalette] ? d.coverPalette : -1,
      coverVariant: Number.isSafeInteger(d.coverVariant) && d.coverVariant > 0 ? d.coverVariant : 0 };
  }
}

const bytes = (n) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(n > 1e7 ? 0 : 1)} MB` : `${Math.max(1, Math.round((n || 0) / 1e3))} KB`);
const byTitle = (a, b) => (a.title || '').localeCompare(b.title || '', undefined, { sensitivity: 'base', numeric: true });
const read = (m) => (m.pages ? Math.min(100, Math.round((100 * readTo(m)) / m.pages)) : 0);

/** A bin that asks before it acts: ✓ does it, × doesn't. */
const binRow = (act, name, sure) => `<div class="confirm" data-ask="${act}">
  <button type="button" class="btn" data-act="${act}" aria-label="${name}" title="${name}">${ICON.trash}</button>
  <button type="button" class="btn red" data-act="${act}-yes" aria-label="${sure}" title="${sure}" hidden>${ICON.trash}${ICON.check}</button>
  <button type="button" class="btn" data-act="${act}-no" aria-label="ביטול" hidden>${ICON.close}</button></div>`;
function ask(body, act, go) {
  const row = body.querySelector(`[data-ask="${act}"]`);
  const [bin, yes, no] = row.children;
  const open = (on) => {
    bin.hidden = on;
    yes.hidden = no.hidden = !on;
  };
  bin.addEventListener('click', () => open(true));
  no.addEventListener('click', () => open(false));
  yes.addEventListener('click', go);
}

export class PanelUI {
  initPanel() {
    const toggle = (id, mode, open) => $(id).addEventListener('click', () => (this.panelMode === mode ? this.closePanel() : open()));
    $('now-btn').addEventListener('click', () => {
      if (this.panelMode === 'index' || this.panelMode === 'book') this.closePanel();
      else if (this.reading) this.openBook();
      else this.openIndex();
    });
    toggle('details-btn', 'details', () => this.openDetails(this.app.currentMeta()));
    toggle('settings-btn', 'settings', () => this.openSettings());
    $('panel-close').addEventListener('click', () => this.closePanel());
    // (a book's own head scrolls away: then its name stands beside the ×, on a strip of its own)
    this.panelBody.addEventListener('scroll', () => this.panel.toggleAttribute('data-scrolled', this.panelBody.scrollTop > 12), { passive: true });
    this.panel.addEventListener('keydown', (e) => e.key !== 'Escape' && e.target.matches('input, select') && e.stopPropagation());
  }

  openPanel(mode, name, html, tools = '') {
    if (!this.panel.contains(document.activeElement)) this.opener = this.app.tabbing ? document.activeElement : null;
    const inside = this.app.tabbing;
    this.closePopovers();
    this.panelBody.querySelector('#d-display[open]')?.close();
    this.app.shelf?.inspectJacket();
    this.studioLink?.close();
    this.studioLink = null;
    this.panelMode = mode;
    this.panel.dataset.side = mode === 'index' || mode === 'book' ? 'left' : 'right';
    this.panel.setAttribute('aria-label', name || 'פרטי הספר');
    this.panel.toggleAttribute('data-bare', !name && !tools);
    $('panel-name').hidden = tools.includes('class="find"');
    $('panel-name').textContent = name;
    $('panel-tools').innerHTML = tools;
    this.panelBody.innerHTML = html;
    this.panel.hidden = false;
    this.panelBody.scrollTop = 0;
    this.panel.removeAttribute('data-scrolled');
    if (inside) this.panel.focus({ preventScroll: true });
    for (const [id, m] of [['now-btn', 'index'], ['now-btn', 'book'], ['details-btn', 'details'], ['settings-btn', 'settings']]) if (id !== 'now-btn' || m === mode || m === 'index') $(id).setAttribute('aria-pressed', String(m === mode));
    return this.panelBody;
  }

  closePanel() {
    this.panelBody.querySelector('#d-display[open]')?.close();
    this.app.shelf?.inspectJacket();
    this.studioLink?.close();
    this.studioLink = null;
    const was = this.panelMode;
    if (this.panel.contains(document.activeElement)) document.activeElement.blur(); // (a name being typed is kept)
    this.panel.hidden = true;
    this.panelMode = null;
    if (this.opener && this.app.tabbing && this.opener.isConnected) this.opener.focus();
    this.opener = null;
    if (was === 'book') {
      this.app.reader.forgetThumbs();
      this.syncFinder();
    }
    for (const id of ['now-btn', 'details-btn', 'settings-btn']) $(id).setAttribute('aria-pressed', 'false');
  }

  // ------------------------------------------------------------------ every book
  /** Tap one to go to it. With the ticks: tap several (or tick them all), and the bin takes them. */
  openIndex() {
    const app = this.app;
    const metas = app.sortedMetas();
    const cur = app.currentMeta();
    const body = this.openPanel(
      'index',
      books(metas.length),
      `<div class="confirm" id="bulk-confirm" style="margin:4px 0 12px" hidden><button type="button" class="btn red" data-act="yes" aria-label="מחיקת הספרים שנבחרו">${ICON.trash}<b class="count"></b>${ICON.check}</button><button type="button" class="btn" data-act="no" aria-label="ביטול">${ICON.close}</button></div>
       <ul class="rows books">${metas
         .map((m) => {
           const s = spineSize(app, m);
           const p = read(m);
           return `<li><button type="button" data-id="${esc(m.id)}" class="${cur && cur.id === m.id ? 'here' : ''}"><span class="tick" aria-hidden="true">${ICON.check}</span><span class="sp" aria-hidden="true"><i class="cloth" data-kind="${bindingKind(m.look)}" style="--w:${s.w};--h:${s.h};--c:${m.look.cloth}"></i></span><span class="w"><b dir="auto"><bdi>${esc(m.title)}</bdi></b>${m.author ? `<small dir="auto"><bdi>${esc(m.author)}</bdi></small>` : ''}</span>${p ? `<span class="ring" style="--p:${p}" role="img" aria-label="${p} אחוז נקראו"></span>` : ''}</button></li>`;
         })
         .join('')}</ul>`,
      `${field('f-books', 'חיפוש בספרייה')}<button type="button" class="ib" data-act="delete" aria-label="מחיקת הספרים המסומנים" title="מחיקת הספרים המסומנים" hidden>${ICON.trash}<b class="count"></b></button>
       <button type="button" class="ib" data-act="all" aria-label="בחירת הכול" title="בחירת הכול" hidden>${ICON.all}</button>
       <button type="button" class="ib" data-act="select" aria-label="בחירה מרובה" title="בחירה מרובה" aria-pressed="false">${ICON.select}</button>`,
    );
    const list = body.querySelector('.rows');
    const here = list.querySelector('.here');
    if (here) here.scrollIntoView({ block: 'center' });
    const find = $('f-books');
    if (find) {
      find.addEventListener('input', () => {
        const words = fold(find.value).f.split(' ').filter(Boolean);
        const its = new Map(metas.map((m) => [m.id, fold(`${m.title} ${m.author || ''}`).f]));
        let n = 0;
        for (const b of list.querySelectorAll('[data-id]')) {
          const hit = words.every((w) => its.get(b.dataset.id).includes(w));
          b.parentElement.hidden = !hit;
          n += hit;
        }
        this.panel.querySelector('.find .n').textContent = words.length ? n : '';
      });
      typing(find, () => {
        const b = [...list.querySelectorAll('[data-id]')].find((x) => !x.parentElement.hidden);
        if (b && !on()) b.click();
        else find.blur();
      });
    }
    const picked = new Set();
    const act = (a) => this.panel.querySelector(`[data-act="${a}"]`);
    const on = () => list.classList.contains('selecting');
    const sync = () => {
      act('select').setAttribute('aria-pressed', String(on()));
      act('all').hidden = !on();
      if (find) find.parentElement.hidden = on();
      $('panel-name').hidden = !!find && !on();
      act('delete').hidden = !on() || !picked.size;
      this.panel.querySelectorAll('.count').forEach((c) => (c.textContent = picked.size || ''));
      list.querySelectorAll('[data-id]').forEach((b) => b.parentElement.classList.toggle('picked', picked.has(b.dataset.id)));
      if (!picked.size) $('bulk-confirm').hidden = true;
    };
    act('select').addEventListener('click', () => {
      list.classList.toggle('selecting');
      picked.clear();
      sync();
    });
    act('all').addEventListener('click', () => {
      // (after a search: the ones it left)
      const seen = metas.filter((m) => !list.querySelector(`[data-id="${CSS.escape(m.id)}"]`).parentElement.hidden);
      const every = picked.size === seen.length;
      picked.clear();
      if (!every) for (const m of seen) picked.add(m.id);
      sync();
    });
    act('delete').addEventListener('click', () => {
      $('bulk-confirm').hidden = false;
      body.scrollTop = 0;
    });
    act('no').addEventListener('click', () => ($('bulk-confirm').hidden = true));
    act('yes').addEventListener('click', () => {
      const gone = metas.filter((m) => picked.has(m.id));
      this.closePanel();
      app.removeBooks(gone);
    });
    list.addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (!b) return;
      const { id } = b.dataset;
      if (on()) {
        if (!picked.delete(id)) picked.add(id);
        sync();
        return;
      }
      this.closePanel();
      if (app.reader.isOpen) app.openBookById(id);
      else app.selectBook(id);
    });
  }

  // ------------------------------------------------------------------ one of your shelves
  openShelfPanel(row) {
    const app = this.app;
    if (!row) return;
    const s = app.shelves.find((x) => x.id === row.shelfId);
    if (!s) {
      // the books that stand on no shelf yet: they can be given one
      const body = this.openPanel('shelf', row.label || 'ללא מדף', `<div class="card with"><input id="f-new" dir="auto" placeholder="מדף חדש" aria-label="שם המדף החדש" autocomplete="off" enterkeyhint="done"><button type="button" class="ib" data-act="create" aria-label="יצירת מדף">${ICON.plus}</button></div>`);
      const f = body.querySelector('#f-new');
      const make = () => {
        const v = f.value.trim();
        if (!v) return f.focus();
        const made = app.createShelf(v);
        this.openShelfPanel({ shelfId: made.id, label: made.name });
      };
      body.querySelector('[data-act="create"]').addEventListener('click', make);
      typing(f, make);
      return;
    }
    const secs = sectionsOf(app.metas, s.id);
    const nameOf = (id) => (app.shelves.find((x) => x.id === id) || {}).name || '';
    const body = this.openPanel(
      'shelf',
      s.name,
      `<section><div class="card"><input id="f-shelf-name" value="${esc(s.name)}" aria-label="שם המדף" autocomplete="off" enterkeyhint="done"></div></section>
       ${secs.length ? `<section><h3>מדורים</h3><div class="card">${secs.map((x) => `<input data-sec="${esc(x)}" value="${esc(x)}" dir="auto" placeholder="ללא מדור" aria-label="שם מדור" autocomplete="off" enterkeyhint="done">`).join('')}</div></section>` : ''}
       <section><ul class="rows checks">${[...app.metas]
         .sort(byTitle)
         .map((m) => `<li><label><input type="checkbox" data-id="${esc(m.id)}"${m.shelf === s.id ? ' checked' : ''}><span class="tick" aria-hidden="true">${ICON.check}</span><span class="w">${esc(m.title)}</span>${m.shelf && m.shelf !== s.id ? `<span class="n">${esc(nameOf(m.shelf))}</span>` : ''}</label></li>`)
         .join('')}</ul></section>
       <section>${binRow('shelf', 'הסרת המדף; הספרים שבו נשארים', 'הסרת המדף')}</section>`,
    );
    body.querySelectorAll('[data-sec]').forEach((f) => {
      typing(f);
      f.addEventListener('change', async () => {
        await app.renameSection(s.id, f.dataset.sec, f.value);
        f.dataset.sec = f.value.trim();
      });
    });
    const name = body.querySelector('#f-shelf-name');
    typing(name);
    name.addEventListener('change', () => {
      app.renameShelf(s.id, name.value);
      $('panel-name').textContent = s.name;
    });
    body.querySelectorAll('[type="checkbox"]').forEach((c) =>
      c.addEventListener('change', async () => {
        const m = app.metas.find((x) => x.id === c.dataset.id);
        if (!m) return;
        await app.setBookShelf(m, c.checked ? s.id : null);
        const n = c.parentElement.querySelector('.n');
        if (n) n.remove();
      }),
    );
    ask(body, 'shelf', async () => {
      this.closePanel();
      await app.deleteShelf(s.id);
    });
  }

  // ------------------------------------------------------------------ settings
  openSettings(tab = this.reading && canTypeset(this.app.reader.meta) ? 'reading' : 'app') {
    const app = this.app;
    const body = this.openPanel(
      'settings',
      'הגדרות',
      `<div class="seg" role="tablist"><button type="button" role="tab" data-tab="app" aria-label="הגדרות">${ICON.settings}</button><button type="button" role="tab" data-tab="reading">קריאה</button><button type="button" role="tab" data-tab="help" aria-label="עזרה">${ICON.help}</button><button type="button" role="tab" data-tab="license">רישיון</button></div>
       <div data-pane="app">
         <section><h3>סוג נייר</h3><div id="pe-lib"></div></section>
         <section><div class="line"><span>בלאי טבעי בקריאה</span><button type="button" class="switch" id="st-wear" role="switch" aria-checked="${app.livingWear}" aria-label="הספרים מתיישנים בהדרגה עם הקריאה"></button></div>
         <div class="line"><span>שקיפות דף מודגשת</span><button type="button" class="switch" id="st-through" role="switch" aria-checked="${app.strongThrough}" aria-label="הדפס של הצד השני נראה דרך הדף בצורה בולטת יותר"></button></div></section>
         ${app.sound ? app.sound.sectionHTML() : ''}
         <section><div class="line"><span>תאימות תצוגה</span><button type="button" class="switch" id="st-safe-pages" role="switch" aria-checked="${app.safePages}" aria-label="תאימות תצוגה" aria-describedby="safe-pages-help"></button></div>
         <p id="safe-pages-help" class="quiet">אם עמודים מופיעים בשחור, נסו להפעיל אפשרות זו. ההגדרה נשמרת במכשיר הזה בלבד.</p></section>
         <section><h3>כריכת ספרים חדשים</h3><div class="kinds" id="st-bind" role="radiogroup" aria-label="כריכה לספרים חדשים">${this.kinds(defaultBinding(), '#6b2238')}</div></section>
         <section><div class="line"><span>אחסון במכשיר</span><span class="quiet" id="st-storage"></span></div><div class="meter"><i id="st-bar"></i></div><div class="line" style="margin-top:6px"><span>גיבוי</span><span style="display:flex"><button type="button" class="ib" id="st-save" aria-label="שמירת גיבוי בקובץ אחד" title="שמירת גיבוי בקובץ אחד"${app.metas.length ? '' : ' disabled'}>${ICON.keep}</button><button type="button" class="ib" id="st-back" aria-label="שחזור מגיבוי" title="שחזור מגיבוי">${ICON.bring}</button></span></div><p class="quiet" id="st-keep" hidden>הוסיפו את האתר למסך הבית כדי לשמור על הספרים במכשיר.</p></section>
       </div>
       <div data-pane="reading" role="tabpanel" aria-label="הגדרות קריאה"></div>
       <div data-pane="help">${HOW}</div>
       <div data-pane="license" role="tabpanel" aria-label="רישיון">${$('pdf-license').innerHTML}</div>`,
    );
    mountReading(this, body.querySelector('[data-pane="reading"]'));
    this.tabs(body, tab);
    body.querySelector('[data-pane="app"]').prepend(fullscreenButton);
    const safePages = body.querySelector('#st-safe-pages');
    safePages.addEventListener('click', () => {
      app.setSafePages(!app.safePages);
      safePages.setAttribute('aria-checked', String(app.safePages));
    });
    if (app.sound) app.sound.mount(body);
    this.mountPaperEditor(body.querySelector('#pe-lib'), app.libraryPaper, (st, final) => app.setLibraryPaper(st, { final }));
    const wear = body.querySelector('#st-wear');
    wear.addEventListener('click', () => {
      app.setLivingWear(!app.livingWear);
      wear.setAttribute('aria-checked', String(app.livingWear));
    });
    const through = body.querySelector('#st-through');
    through.addEventListener('click', () => {
      app.setStrongThrough(!app.strongThrough);
      through.setAttribute('aria-checked', String(app.strongThrough));
    });
    body.querySelector('#st-save').addEventListener('click', () => app.backUp());
    body.querySelector('#st-back').addEventListener('click', () => $('backup-input').click());
    const bind = body.querySelector('#st-bind');
    bind.addEventListener('click', (e) => {
      const b = e.target.closest('[data-material]');
      if (!b) return;
      setDefaultBinding(b.dataset.material);
      choose(bind, 'material', b.dataset.material);
    });
    const { storage } = navigator;
    Promise.all([storage && storage.estimate ? storage.estimate() : null, storage && storage.persisted ? storage.persisted() : null])
      .then(([est, kept]) => {
        if (est && est.usage != null) {
          body.querySelector('#st-storage').textContent = est.quota ? `${bytes(est.usage)} מתוך ${bytes(est.quota)}` : bytes(est.usage);
          if (est.quota) body.querySelector('#st-bar').style.width = `${Math.max(1, (100 * est.usage) / est.quota).toFixed(1)}%`;
        }
        // (the one thing that has to be said: the browser may clear it all unless the app is on the Home Screen)
        body.querySelector('#st-keep').hidden = kept !== false;
      })
      .catch(() => {});
  }

  tabs(body, tab, then) {
    const show = (t) => {
      choose(body, 'tab', t, 'aria-selected');
      body.querySelectorAll('[data-pane]').forEach((p) => (p.hidden = p.dataset.pane !== t));
      if (then) then(t);
    };
    body.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
    show(tab);
  }

  kinds(now, cloth) {
    return Object.entries(BINDINGS)
      .map(([k, b]) => `<button type="button" role="radio" class="pic cloth" data-material="${k}" data-kind="${k}" style="--c:${cloth}" aria-checked="${k === now}" aria-label="${b.label}" title="${b.label}"></button>`)
      .join('');
  }

  // ------------------------------------------------------------------ paper
  /**
   * What a book is printed on, for the library (Settings) or one book (its details): the sheet, then what may be changed
   * about it. onChange(settings, final): final=false while a slider moves (an open book shows it at once).
   */
  mountPaperEditor(host, settings, onChange) {
    const s = fullSettings(settings);
    const own = fullSettings({ type: s.type });
    // weight on a logarithmic scale (20 … 300 g/m²), the rest 0 … 1
    const [g0, g1] = GSM_RANGE;
    const pos = (k, v) => (k === 'gsm' ? Math.log(v / g0) / Math.log(g1 / g0) : v);
    const val = (k, p) => (k === 'gsm' ? Math.round(g0 * Math.pow(g1 / g0, p)) : Math.round(p * 100) / 100);
    const said = (k) => (k === 'gsm' ? `${Math.round(s.gsm)} גרם` : '');
    const row = (k, name) => slider({ k, min: 0, max: 1, step: 0.005, value: pos(k, s[k]), name, from: `<span>${name}</span>`, to: `<span data-v="${k}">${said(k)}</span>` }).replace('</span><span data-v', `<i style="inset-inline-start:calc(13px + (100% - 26px) * ${pos(k, own[k]).toFixed(4)})"></i></span><span data-v`);
    host.innerHTML = `<div class="papers" role="radiogroup" aria-label="סוג נייר">${PAPER_ORDER.map((k, i) => `<button type="button" role="radio" data-ptype="${k}" aria-checked="${k === s.type}"><span class="pic" style="${tile('papers', i, PAPER_ORDER.length)}"></span><small>${PAPER_TYPES[k].label}</small></button>`).join('')}
      <button type="button" class="ib" data-act="pe-reset" aria-label="החזרת ${esc(PAPER_TYPES[s.type].label)} לברירת המחדל" title="החזרת ${esc(PAPER_TYPES[s.type].label)} לברירת המחדל" style="justify-self:center;align-self:center">${ICON.reset}</button></div>
      ${row('gsm', 'משקל')}${row('surface', 'מרקם')}${row('sheen', 'ברק')}${row('shade', 'גוון')}${row('age', 'הצהבה')}${row('wear', 'בלאי')}`;
    host.querySelectorAll('input[type="range"]').forEach((f) => {
      const { k } = f.dataset;
      f.addEventListener('input', () => {
        s[k] = val(k, parseFloat(f.value));
        // close to the paper's own value it falls into place, so that is easy to find again
        if (Math.abs(parseFloat(f.value) - pos(k, own[k])) < 0.012) s[k] = own[k];
        fill(f);
        host.querySelector(`[data-v="${k}"]`).textContent = said(k);
        onChange({ ...s }, false);
      });
      f.addEventListener('change', () => onChange({ ...s }, true));
    });
    const next = (st) => {
      this.mountPaperEditor(host, st, onChange);
      onChange(fullSettings(st), true);
    };
    host.querySelectorAll('[data-ptype]').forEach((b) =>
      b.addEventListener('click', () => {
        // another sheet comes with its own weight, tooth, sheen and shade; the book's age and wear stay
        if (b.dataset.ptype !== s.type) next({ type: b.dataset.ptype, age: s.age, wear: s.wear });
      }),
    );
    host.querySelector('[data-act="pe-reset"]').addEventListener('click', () => next({ type: s.type }));
  }

  // ------------------------------------------------------------------ one book
  async openDetails(meta) {
    if (!meta) return;
    const app = this.app;
    const reading = app.reader.isOpen && app.reader.meta && app.reader.meta.id === meta.id;
    const spread = reading ? app.reader.s : meta.spread || 0;
    const page = pageOf(fromOf(meta), meta.pages, spread);
    // (an open book has its contents and notes in a panel of their own: ui-book.js)
    const outline = reading ? [] : (meta.outline || []).slice(0, 400);
    let here = -1;
    outline.forEach((o, i) => o.page && o.page <= page + 1 && (here = i));
    const flags = reading ? [] : flagsOf(meta);
    const nums = new Numbers(meta);
    const { look } = meta;
    const go = spread ? `להמשיך לקרוא מעמוד ${nums.name(page)}` : 'פתיחת הספר';

    const body = this.openPanel(
      'details',
      '',
      `<div class="this-book"><div id="d-cover"></div><div><h1>${esc(meta.title)}</h1><p${meta.author ? '' : ' hidden'}>${esc(meta.author)}</p></div></div>
       <div class="goon">${reading ? '' : `<button type="button" class="btn main" data-act="open" aria-label="${go}" title="${go}">${ICON.open}${spread ? nums.name(page) : ''}</button>`}<div class="meter"><i style="width:${read({ ...meta, spread })}%"></i></div><span class="quiet">${reading ? `${nums.name(page)} / ` : ''}${reading ? nums.name(meta.pages) : meta.pages}</span></div>
       <div class="seg" role="tablist" style="margin-top:22px"${reading ? ' hidden' : ''}><button type="button" role="tab" data-tab="reading" aria-label="תוכן עניינים והדגשות" title="תוכן עניינים והדגשות">${ICON.index}</button><button type="button" role="tab" data-tab="book" aria-label="פרטי הספר ועיצוב" title="פרטי הספר ועיצוב">${ICON.book}</button></div>
       <div data-pane="reading">
         <section id="d-flags"${flags.length ? '' : ' hidden'}><div class="chips">${flags.map((f) => `<button type="button" class="strip" style="--flag:${f.tone}" data-page="${f.page}" aria-label="סימנייה, עמוד ${esc(f.label)}">${esc(f.name || f.label)}</button>`).join('')}</div></section>
         <section id="d-marks" hidden></section>
         ${outline.length ? `<section><ul class="rows">${outline.map((o, i) => `<li><button type="button" class="d${Math.min(3, o.depth)}${i === here ? ' here' : ''}" data-page="${o.page || ''}"><span>${esc(o.title)}</span><span class="n">${o.page ? esc(nums.name(o.page)) : ''}</span></button></li>`).join('')}</ul></section>` : ''}
       </div>
       <div data-pane="book">
         <section><div class="card"><input id="f-title" dir="auto" value="${esc(meta.title)}" aria-label="כותרת הספר" autocomplete="off" enterkeyhint="done"><input id="f-author" dir="auto" value="${esc(meta.author)}" placeholder="מחבר" aria-label="מחבר" autocomplete="off" enterkeyhint="done"></div></section>
         <section><div class="card">
           <select id="f-shelf" aria-label="מדף"><option value="">ללא מדף</option>${app.shelves.map((x) => `<option value="${esc(x.id)}"${meta.shelf === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="__new">מדף חדש…</option></select>
           <input id="f-new-shelf" dir="auto" placeholder="שם המדף" aria-label="שם המדף החדש" autocomplete="off" enterkeyhint="done" hidden>
           <input id="f-section" value="${esc(meta.section || '')}" dir="auto" placeholder="מדור" aria-label="מדור" autocomplete="off" enterkeyhint="done" list="f-sections"${meta.shelf ? '' : ' hidden'}>
           <datalist id="f-sections">${sectionsOf(app.metas, meta.shelf).map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div></section>
         <section><div class="line"><span>כיוון דפדוף</span><button type="button" class="btn" id="d-rtl-toggle" aria-pressed="${Boolean(meta.rtl)}">${meta.rtl ? 'מימין לשמאל (עברית)' : 'משמאל לימין (LTR)'}</button></div></section>
         <section>
           <div class="line cover-heading"><h3>כריכות מעוצבות</h3>
             <a id="d-studio" href="./cover-studio.html" target="_blank" rel="noopener">עיצוב והורדה ↗</a>
           </div>
           <div id="d-view" class="seg" role="radiogroup" aria-label="תצוגה על המדף"${reading ? ' hidden' : ''}>
             <button type="button" role="radio" data-view="front" aria-checked="true">חזית</button>
             <button type="button" role="radio" data-view="spine" aria-checked="false">שדרה</button>
             <button type="button" role="radio" data-view="back" aria-checked="false">גב הספר</button>
           </div>
           <dialog id="d-display" aria-label="תצוגת הספר על המדף">
             <button type="button" class="btn">חזרה לעיצוב</button>
           </dialog>
           <div class="cover-controls">
             <label>סגנון<select id="d-family">${families.map(([name], i) => `<option value="${i}">${name}</option>`).join('')}</select></label>
             <label>צבעים<select id="d-palette"><option value="-1">אוטומטי</option>${PALETTES.map(({ name }, i) => `<option value="${i}">${name}</option>`).join('')}</select></label>
             <label hidden>הטבעה<select id="d-foil">${FOILS.map(([c, name]) => `<option value="${c}">${name}</option>`).join('')}</select></label>
             <label>גופן הכותרת<select id="d-font"><option value="">לפי הסגנון</option></select></label>
             <label>גופן שם המחבר<select id="d-byline"><option value="">ברירת מחדל</option></select></label>
           </div>
           <div class="line cover-batch">
             <button type="button" id="d-prev" class="btn">הקודמת</button>
             <span id="d-version" aria-live="polite"></span>
             <button type="button" id="d-next" class="btn">עוד גרסה</button>
           </div>
           <div class="covers modern" id="d-modern"></div>
           <div class="line"><small class="quiet">לחיצה על כריכה תשמור אותה לספר הזה</small>
             <button type="button" id="d-saved" class="btn" hidden>חזרה לבחירה</button>
           </div>
         </section>
         <section><div class="cloths" role="radiogroup" aria-label="צבע כריכה">${this.clothTiles(look)}</div></section>
         <section><div class="kinds" role="radiogroup" aria-label="סוג כריכה">${this.kinds(bindingKind(look), look.cloth)}<button type="button" class="btn" data-act="material-all">החל על כל הספרים</button></div></section>
         <section><h3>כריכה ושדרה</h3><div class="covers" id="d-covers"></div></section>
         <section id="d-back-options" hidden><h3>גב הספר</h3><div class="covers modern" id="d-backs"></div></section>
         <section><h3>סוג נייר</h3><div id="pe-book"></div><button type="button" class="btn" data-act="paper-lib"${meta.paper ? '' : ' hidden'}>כמו שאר הספרים</button></section>
         <section><p class="quiet">${esc(meta.fileName || '')}<br>${bytes(meta.size)}, ${meta.pages} עמודים</p>
           <div class="confirm" style="margin-top:12px"><button type="button" class="btn" data-act="export" aria-label="ייצוא ה־PDF עם ההדגשות" title="ייצוא ה־PDF עם ההדגשות" style="flex:1">${ICON.share}</button><div style="flex:1">${binRow('remove', 'מחיקת הספר', 'מחיקת הספר וכל ההערות')}</div></div></section>
       </div>`,
    );
    $('panel-name').textContent = meta.title;
    const q = (sel) => body.querySelector(sel);
    const still = () => this.panelMode === 'details' && body.contains(cover);
    const cover = q('#d-cover');
    const showCover = async () => {
      const c = await coverPic(app, meta, meta.look, 116);
      if (still()) cover.replaceChildren(c);
    };
    showCover();
    let refreshLooks;
    this.tabs(body, reading ? 'book' : this.detailsTab || 'reading', (t) => {
      if (!reading) this.detailsTab = t;
      if (t === 'book') refreshLooks ??= this.bookLooks(meta, body, showCover);
      else if (refreshLooks) {
        app.shelf.inspectJacket();
        choose(q('#d-view'), 'view', 'front');
      }
    });

    if (!reading)
      q('[data-act="open"]').addEventListener('click', () => {
        this.closePanel();
        app.openBookById(meta.id);
      });
    body.addEventListener('click', this.goPage ??= (e) => {
      const b = e.target.closest('[data-page]');
      const p = b && parseInt(b.dataset.page, 10);
      if (!p) return;
      this.closePanel();
      app.openBookById(this.detailsOf, p);
    });
    this.detailsOf = meta.id;

    const rtlBtn = q('#d-rtl-toggle');
    if (rtlBtn) {
      rtlBtn.addEventListener('click', () => {
        const nextRtl = !meta.rtl;
        meta.rtl = nextRtl;
        meta.rtlSource = 'manual';
        rtlBtn.setAttribute('aria-pressed', String(nextRtl));
        rtlBtn.textContent = nextRtl ? 'מימין לשמאל (עברית)' : 'משמאל לימין (LTR)';
        if (reading && app.reader.meta && app.reader.meta.id === meta.id) {
          app.reader.setRtl(nextRtl);
        } else {
          if (meta.side != null) meta.side = 1 - meta.side;
          if (meta.back) meta.back = { s: meta.back.s, side: 1 - meta.back.side, spot: null };
          store.putBook(meta).catch(() => {});
          const e = app.shelf.entries.find((x) => x.meta && x.meta.id === meta.id);
          if (e) app.shelf.syncPaper(e); // the spine moves to the other side of the cover on the shelf too
        }
        this.toast(nextRtl ? 'כיוון דפדוף: מימין לשמאל (עברית)' : 'כיוון דפדוף: משמאל לימין (LTR)', 2000);
      });
    }
    const saveText = () => {
      const t = q('#f-title').value.trim();
      const a = q('#f-author').value.trim();
      if (!((t && t !== meta.title) || a !== (meta.author || ''))) return;
      if (t) meta.title = t;
      meta.author = a;
      app.updateMeta(meta, { retexture: true });
      q('h1').textContent = meta.title;
      $('panel-name').textContent = meta.title;
      q('.this-book p').textContent = a;
      q('.this-book p').hidden = !a;
      refreshLooks?.();
      showCover();
      this.syncName();
    };
    for (const id of ['#f-title', '#f-author']) {
      q(id).addEventListener('change', saveText);
      typing(q(id));
    }
    const sel = q('#f-shelf');
    const sec = q('#f-section');
    sel.addEventListener('change', async () => {
      const fresh = sel.value === '__new';
      q('#f-new-shelf').hidden = !fresh;
      if (fresh) return q('#f-new-shelf').focus();
      await app.setBookShelf(meta, sel.value || null);
      sec.hidden = !meta.shelf;
      sec.value = '';
      q('#f-sections').innerHTML = sectionsOf(app.metas, meta.shelf).map((x) => `<option value="${esc(x)}">`).join('');
    });
    typing(q('#f-new-shelf'), async () => {
      const v = q('#f-new-shelf').value.trim();
      if (!v) return;
      await app.setBookShelf(meta, app.createShelf(v).id);
      this.openDetails(meta);
    });
    typing(sec);
    sec.addEventListener('change', () => app.setBookSection(meta, sec.value));
    q('[data-act="export"]').addEventListener('click', () => app.exportBook(meta));
    ask(body, 'remove', () => {
      this.closePanel();
      app.removeBook(meta);
    });

    // the pages you wrote on
    if (reading) return;
    const marks = await store.getMarks(meta.id);
    if (!still()) return;
    const on = [...marks.keys()].filter((p) => marks.get(p).length).sort((a, b) => a - b);
    const box = q('#d-marks');
    box.hidden = !on.length;
    box.innerHTML = `<div class="chips"><span style="align-self:center;color:var(--text2)">${ICON.mark}</span>${on.slice(0, 300).map((p) => `<button type="button" data-page="${p}" aria-label="הסימונים שלכם בעמוד ${esc(nums.name(p))}">${esc(nums.name(p))}</button>`).join('')}</div>`;
  }

  /** The colours a binding comes in; one of its own stands first. */
  clothTiles(look) {
    const cloths = CLOTHS.includes(look.cloth) ? CLOTHS : [look.cloth, ...CLOTHS];
    return cloths.map((c) => `<button type="button" role="radio" class="pic cloth" data-cloth="${c}" data-kind="${bindingKind(look)}" style="--c:${c}" aria-checked="${c === look.cloth}" aria-label="${CLOTH_NAMES[c] || 'הצבע המקורי'}" title="${CLOTH_NAMES[c] || 'הצבע המקורי'}"></button>`).join('');
  }
  cloths(box, look) {
    box.innerHTML = this.clothTiles(look);
  }

  /** How it is bound and what it is printed on. */
  bookLooks(meta, body, showCover) {
    const app = this.app;
    const q = (sel) => body.querySelector(sel);
    const box = q('#d-covers');
    const view = q('#d-view');
    // The settings panel can cover the entire book on a narrow screen. Move
    // these controls below the model for inspection and keep the scroll position.
    const display = q('#d-display');
    display.addEventListener('keydown', event => event.stopPropagation());
    display.querySelector('button').onclick = () => display.close();
    display.onclose = () => {
      if (!display.isConnected) return;
      display.before(view);
      choose(view, 'view', 'front');
      app.shelf.inspectJacket();
      view.firstElementChild.focus({ preventScroll: true });
    };
    view.addEventListener('click', e => {
      const side = e.target.closest('[data-view]')?.dataset.view;
      if (!side) return;
      choose(view, 'view', side);
      if (!display.open) {
        display.prepend(view);
        display.showModal();
        e.target.focus({ preventScroll: true });
      }
      app.shelf.inspectJacket(meta, side);
    });
    const modern = q('#d-modern');
    const token = window.BroadcastChannel && crypto.randomUUID ? crypto.randomUUID() : '';
    const channel = token && new BroadcastChannel('cover-studio-' + token);
    this.studioLink = channel || null;
    const family = q('#d-family'), font = q('#d-font'), palette = q('#d-palette');
    const prev = q('#d-prev'), saved = q('#d-saved'), byline = q('#d-byline');
    for (const [key, name] of COVER_FONTS) {
      font.add(new Option(name, key));
      byline.add(new Option(name, key));
    }
    let variant, batch = 0;
    const foil = q('#d-foil');
    const classic = () => families[family.value][1] === CLASSIC_STYLES;
    const savedKey = () => meta.look.coverMode === 'cloth' ? 'classic-' + (meta.look.motif || 'rings') : modernStyle(meta);
    const savedGroup = () => Math.max(0, families.findIndex(([, styles]) => styles.some(([k]) => k === savedKey())));
    const restore = () => {
      family.value = savedGroup();
      foil.value = meta.look.coverFoil || '';
      font.value = meta.look.coverFont || '';
      byline.value = meta.look.coverAuthorFont || '';
      if (byline.selectedIndex < 0) byline.selectedIndex = 0;
      palette.value = meta.look.coverPalette ?? -1;
      if (font.selectedIndex < 0) font.selectedIndex = 0;
      if (palette.selectedIndex < 0) palette.selectedIndex = 0;
      variant = Number.isSafeInteger(meta.look.coverVariant) && meta.look.coverVariant > 0 ? meta.look.coverVariant : 0;
    };
    const options = () => ({
      coverFont: font.value, coverAuthorFont: byline.value,
      ...(classic() ? { coverMode: 'cloth', coverFoil: foil.value }
        : { coverMode: 'modern', coverPalette: Number(palette.value), coverVariant: variant }),
    });
    const design = key => classic() ? { motif: classicMotif(key) } : { coverStyle: key, coverArt: null };
    // Browse locally. Only choosing a thumbnail updates this book's persisted look.
    const previews = async () => {
      const t = ++batch, { look } = meta, draft = options();
      const current = look.coverMode === 'modern' && look.coverArt ? 'museum' : savedKey();
      palette.parentElement.hidden = classic();
      foil.parentElement.hidden = !classic();
      prev.parentElement.hidden = classic();
      const same = Number(family.value) === savedGroup() && draft.coverFont === (look.coverFont || '')
        && draft.coverAuthorFont === (look.coverAuthorFont || '') && (classic()
          ? draft.coverFoil === (look.coverFoil || '')
          : draft.coverPalette === (look.coverPalette ?? -1) && variant === (look.coverVariant || 0));
      const styles = families[family.value][1];
      const params = new URLSearchParams({
        title: meta.title || '', author: meta.author || '', pages: meta.pages, cloth: look.cloth,
        style: (current === 'museum' && Number(family.value) === savedGroup()) || styles.some(([key]) => key === current) ? current : styles[0][0],
        layout: look.coverLayout || '', align: look.coverAlign || '',
        zoom: look.zoom ?? 100, cropX: look.cropX ?? 50, cropY: look.cropY ?? 50,
        palette: palette.value, font: font.value, byline: byline.value, variant,
        foil: foil.value, accent: look.accent, material: bindingKind(look), spine: look.spineStyle || 'serif',
        back: look.backStyle || 'seal', direction: meta.rtl === false ? 'ltr' : 'rtl',
        aspect: meta.aspect || 0.7, paper: app.paperFor(meta).calRel || 1,
      });
      if (token) params.set('session', token);
      q('#d-studio').href = './cover-studio.html#' + params;
      saved.hidden = same;
      prev.disabled = !variant;
      q('#d-version').textContent = 'גרסה ' + (variant + 1);
      const choices = await Promise.all(styles.map(async ([key, label]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.style = key;
        b.setAttribute('aria-pressed', same && look.coverMode === draft.coverMode && key === current);
        nameIt(b, label);
        const art = await coverPic(app, meta, { ...look, ...draft, ...design(key) }, 118);
        art.removeAttribute('style');
        b.append(art);
        return b;
      }));
      if (batch !== t || !modern.isConnected) return;
      const focused = modern.contains(document.activeElement) && document.activeElement.dataset.style;
      modern.replaceChildren(...choices);
      if (focused) choices.find(b => b.dataset.style === focused)?.focus({ preventScroll: true });
    };
    restore();
    for (const field of [family, font, byline, palette, foil]) field.addEventListener('change', previews);
    prev.addEventListener('click', () => { variant--; previews(); });
    q('#d-next').addEventListener('click', () => { variant++; previews(); });
    saved.addEventListener('click', () => { restore(); previews(); });

    let turn = 0;
    const covers = async () => {
      previews();
      const t = ++turn;
      const { look } = meta;
      const pics = [];
      const imageName = meta.embeddedCover ? 'הכריכה המקורית' : 'העמוד הראשון של ה־PDF';
      for (const [mode, name] of [['image', imageName], ['cloth', 'הטבעה']]) pics.push([`data-cover="${mode}"`, name, look.coverMode === mode, await coverPic(app, meta, { ...look, coverMode: mode }, 104)]);
      const own = await store.getOwnCover(meta.id).catch(() => null);
      const place = document.createElement('span');
      if (own) place.append(await coverPic(app, meta, { ...look, coverMode: 'own' }, 104));
      else place.style.width = pics[1][3].style.width;
      place.insertAdjacentHTML('beforeend', ICON.picture);
      pics.push([`data-cover="own" class="own${own ? '' : ' empty'}"`, 'תמונה אישית לכריכה', look.coverMode === 'own', place]);
      for (const s of SPINES) pics.push([`data-spine="${s.key}"`, s.label, look.spineStyle === s.key, await spinePic(app, meta, { ...look, spineStyle: s.key }, 104)]);
      const generated = look.coverMode === 'modern' || look.coverMode === 'cloth';
      const backs = generated ? await Promise.all(BACK_STYLES.map(async ([key, name]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.back = key;
        b.setAttribute('aria-pressed', key === (look.backStyle || 'seal'));
        nameIt(b, name);
        const pic = await coverPic(app, meta, { ...look, backStyle: key }, 104, true);
        pic.removeAttribute('style');
        b.append(pic);
        return b;
      })) : [];
      if (t !== turn || this.panelMode !== 'details' || !document.contains(box)) return;
      q('#d-back-options').hidden = !generated;
      q('#d-backs').replaceChildren(...backs);
      box.replaceChildren(
        ...pics.flatMap(([attr, name, on, pic], i) => {
          const b = document.createElement('div');
          b.innerHTML = `<button type="button" ${attr} aria-pressed="${on}"></button>`;
          const k = b.firstChild;
          nameIt(k, name);
          k.appendChild(pic);
          if (i !== 3) return [k];
          const gap = document.createElement('span');
          gap.className = 'gap';
          return [gap, k];
        }),
      );
    };
    covers();
    const change = (patch) => {
      app.setLook(meta, patch);
      covers();
      showCover();
    };
    if (channel) channel.onmessage = async ({ data }) => {
      if (channel !== this.studioLink || !box.isConnected) return;
      if (data?.getArtwork && meta.look.coverArt) {
        const blob = await store.getArtwork(meta.id).catch(() => null);
        if (channel === this.studioLink) channel.postMessage({ restore: meta.look.coverArt, blob });
        return;
      }
      if (!data?.design) return;
      try {
        const patch = studioDesign(data.design, data.blob);
        if (!patch) throw new Error('Invalid studio design');
        const artwork = patch.coverArt ? { bytes: await data.blob.arrayBuffer(), type: data.blob.type } : undefined;
        if (channel !== this.studioLink || !box.isConnected) return;
        await app.setLook(meta, patch, artwork);
      } catch {
        if (channel === this.studioLink) channel.postMessage({ request: data.request, saved: false });
        return;
      }
      if (channel !== this.studioLink) return;
      channel.postMessage({ request: data.request, saved: true });
      restore();
      this.cloths(q('.cloths'), meta.look);
      choose(q('.kinds'), 'material', bindingKind(meta.look));
      q('.kinds').querySelectorAll('.pic').forEach(x => x.style.setProperty('--c', meta.look.cloth));
      covers();
      showCover();
    };
    q('#d-backs').addEventListener('click', e => {
      const b = e.target.closest('[data-back]');
      if (b) change({ backStyle: b.dataset.back });
    });
    q('#d-rtl-toggle')?.addEventListener('click', previews);
    modern.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) change({ ...options(), ...design(b.dataset.style) });
    });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      // (yours, for the first time or once more: which picture?)
      if (b && b.dataset.cover === 'own' && (b.classList.contains('empty') || b.getAttribute('aria-pressed') === 'true')) return $('cover-input').click();
      if (b?.dataset.cover === 'cloth') {
        family.value = families.length - 1;
        change({ coverMode: 'cloth' });
        restore();
        previews();
      } else if (b) change(b.dataset.cover ? { coverMode: b.dataset.cover } : { spineStyle: b.dataset.spine });
    });
    $('cover-input').onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        await app.setOwnCover(meta, file);
      } catch {
        this.toast(`לא ניתן לקרוא את ${file.name}`, 3000);
        return;
      }
      if (this.panelMode !== 'details' || !document.contains(box)) return;
      covers();
      showCover();
      this.cloths(q('.cloths'), meta.look);
      q('.kinds').querySelectorAll('.pic').forEach((x) => x.style.setProperty('--c', meta.look.cloth));
    };
    q('.cloths').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cloth]');
      if (!b) return;
      change({ cloth: b.dataset.cloth });
      choose(q('.cloths'), 'cloth', b.dataset.cloth);
      q('.kinds').querySelectorAll('.pic').forEach((x) => x.style.setProperty('--c', b.dataset.cloth));
    });
    q('.kinds').addEventListener('click', (e) => {
      const b = e.target.closest('[data-material]');
      if (!b) return;
      change({ material: b.dataset.material });
      choose(q('.kinds'), 'material', b.dataset.material);
      q('.cloths').querySelectorAll('.pic').forEach((x) => (x.dataset.kind = b.dataset.material));
    });
    q('[data-act="material-all"]').addEventListener('click', () => app.setMaterialAll(bindingKind(meta.look)));

    // its paper: the library's, until changed here
    const back = q('[data-act="paper-lib"]');
    const own = (st, final) => {
      app.setBookPaper(meta, st, { final });
      back.hidden = false;
    };
    this.mountPaperEditor(q('#pe-book'), meta.paper || app.libraryPaper, own);
    back.addEventListener('click', () => {
      app.setBookPaper(meta, null);
      this.mountPaperEditor(q('#pe-book'), app.libraryPaper, own);
      back.hidden = true;
    });
    return covers;
  }

  onOutline() {
    if (this.panelMode === 'details') this.openDetails(this.app.currentMeta());
  }

  onOpened() {
    this.pokeChrome();
    upgradeLayout(this);
  }
}

// ------------------------------------------------------------------ how it is done: each with a small drawing
const draw = (d) => `<svg viewBox="0 0 74 52" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path opacity=".45" d="M37 46c-6-4-17-5-30-3V11c13-2 24-1 30 3 6-4 17-5 30-3v32c-13-2-24-1-30 3zM37 14v32"/>${d}</svg>`;
const tip = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="currentColor" stroke="none"/>`;
const HOW = `<section><div class="how">
  ${draw(`${tip(61, 29)}<path d="M53 29H33M38 24l-5 5 5 5"/>`)}<span>החליקו, הקישו בצד הדף או אחזו בו מהפינה</span>
  ${draw(`${tip(37, 27)}<circle cx="37" cy="27" r="9.5"/>`)}<span>הקישו באמצע כדי להציג או להסתיר את הכפתורים</span>
  ${draw(`${tip(28, 34)}${tip(46, 20)}<path d="M23 38l-5 4M51 16l5-4"/>`)}<span>צבטו בשתי אצבעות, או הקישו פעמיים על הטקסט</span>
  ${draw(`<path d="M16 24h12M54 24h12"/><path d="M30 16h22v16H30z" fill="currentColor" fill-opacity=".3" stroke="none"/><path d="M34 24h14"/>${tip(43, 31)}`)}<span>לחצו לחיצה ארוכה על מילה כדי להעתיק, לסמן או לחפש אותה, וגררו כדי לסמן עוד</span>
  ${draw(`<path d="M37 14C42 5 50 2 58 4c-7 7-12 17-21 42"/>${tip(54, 12)}`)}<span>געו בדף בזמן שהוא מתהפך באוויר, והוא ייעצר</span>
  ${draw('<path d="M50 12V3h6v8" fill="var(--flag)" stroke="none"/><path d="M50 12V3h6v8" stroke="var(--flag)"/>')}<span>הקישו פעמיים על סימנייה כדי לעבור אליה. אפשר לשנות שם וצבע בהערות וסימניות.</span>
  ${draw('<path d="M17 34c4-6 7-6 9-2s5 1 7-1"/><path d="M33 31l3-6L52 9l4 4-16 16z"/>')}<span>לחצו לחיצה ארוכה על כלי כדי לבחור צבעים ועוד</span>
  ${draw(`<path d="M30 16h9v26h-9z" fill="var(--panel)"/>${tip(34.5, 29)}<path d="M21 29h-7M17 25l-4 4 4 4M48 29h8M53 25l4 4-4 4"/>`)}<span>לחצו לחיצה ארוכה על ספר כדי להזיז אותו לאורך המדף</span>
</div></section>
<section class="keys">${[
  ['← →', 'דפדוף, או מעבר בין ספרים במדף'],
  ['Enter', 'פתיחה'],
  ['Esc', 'סגירה'],
  ['H P G E', 'מרקר, עט, עיפרון, מחק'],
  ...(!fullscreenButton.hidden ? [['F', 'מסך מלא']] : []),
  ['⌘ F', 'חיפוש'],
  ['⌘ Z', 'ביטול; עם ⇧, ביצוע מחדש'],
  ['B', 'סימנייה'],
  ['⇧ B', 'נעיצת העמוד הנוכחי במקום הנעיצה הקודמת בכרטיסייה זו'],
  ['Q', 'החזיקו כדי להציץ בעמוד הנעוץ ושחררו כדי לחזור לקריאה'],
  ['⇧ M', 'מפת הספר. אפשר לנעוץ כל עמוד בעזרת הסיכה שמתחתיו'],
  ['R', 'חזרה למקום שבו הייתם'],
  ['+ − 0', 'הגדלה והקטנה'],
  ['M', 'זכוכית מגדלת'],
  ['L', 'תאורה וחדר'],
]
  .map(([k, w]) => `<kbd>${k}</kbd><span>${w}</span>`)
  .join('')}</section>`;
