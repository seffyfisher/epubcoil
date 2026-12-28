import { STRINGS } from '../../js/he.js';
import { getIframeFontFacesCSS } from '../../js/settings.js';
import { WakeLockController } from '../../js/pwa.js';
import { $, fill, slider } from './ui-common.js';
import { defaults, ranges, readingOptions, layoutFor, canTypeset, themeFor, fontFor } from './reading-options.js';
import { reflow } from './reflow.js';

const wake = new WakeLockController();
const names = {
  fontSize: 'גודל גופן', lineHeight: 'ריווח בין שורות', paragraphSpacing: 'ריווח בין פסקאות',
  wordSpacing: 'ריווח בין מילים', letterSpacing: 'ריווח בין אותיות', margins: 'שולי עמוד', maxWidth: 'רוחב טור מרבי',
};
const units = { fontSize: '%', margins: 'px', maxWidth: 'px', wordSpacing: 'em', letterSpacing: 'em', paragraphSpacing: 'em' };
const select = (key, title, values) => `<label class="line"><span>${title}</span>
  <select id="reading-${key}" data-opt="${key}">${Object.entries(values).map(([value, label]) =>
    `<option value="${value}">${label}</option>`).join('')}</select></label>`;
const toggle = (key, label) => `<label class="line"><span>${label}</span>
  <input type="checkbox" role="switch" data-opt="${key}" id="reading-${key}"></label>`;

export function initReading(ui) {
  ui.readingPrefs = readingOptions();
  const style = document.createElement('style');
  style.textContent = getIframeFontFacesCSS();
  document.head.append(style);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (ui.reading && ui.readingPrefs.theme === 'auto') ui.app.reader.repaint();
  });
}

export function syncWake(ui) {
  wake.setState({ enabled: ui.readingPrefs.wakeLock, activeReading: ui.reading });
}

export function showProgress(ui, first, last) {
  const el = $('reading-progress');
  const p = ui.readingPrefs;
  const meta = ui.app.reader.meta;
  const page = last || first || 1;
  const headings = (meta.outline || []).filter(h => h.page);
  const chapter = headings.findLast(h => h.page <= (first || page));
  const end = (headings.find(h => h.page > (first || page))?.page || meta.pages + 1) - 1;
  const parts = [
    p.footerChapter && chapter?.title,
    p.footerPage && `עמוד ${first || page} מתוך ${meta.pages}`,
    p.footerPagesLeft && chapter && end > page && `נותרו בפרק ${Math.max(0, end - page)}`,
    p.footerPercent && `${Math.round(100 * page / meta.pages)}%`,
  ].filter(Boolean);
  el.textContent = parts.join('  ·  ');
  el.hidden = !parts.length;
}

// Convert legacy shelves once, on first open. Never fork an annotated book automatically.
const tried = new Set();
export async function upgradeLayout(ui) {
  const reader = ui.app.reader;
  const { meta, visit } = reader;
  if (!canTypeset(meta) || meta.layout || tried.has(meta.id)) return;
  tried.add(meta.id);
  await reader.referenceReady;
  if (reader.visit !== visit || reader.phase !== 'reading' || ui.panelMode) return;
  if (ui.app.marks.get(meta.id) || reader.ink.marks.size) {
    ui.toast('לעימוד חדש בלי לשנות את הסימונים, פתחו הגדרות קריאה', 5000);
    return;
  }
  await applyBook(ui, ui.readingPrefs);
}

async function applyBook(ui, options) {
  const dialog = $('typesetting');
  const controller = new AbortController();
  const cancel = dialog.querySelector('button');
  const progress = (label, value) => {
    dialog.querySelector('p').textContent = label;
    dialog.querySelector('progress').value = value;
    cancel.disabled = value === 1;
  };
  progress('טעינת קובץ המקור', 0);
  dialog.oncancel = e => { e.preventDefault(); if (!cancel.disabled) controller.abort(); };
  cancel.onclick = () => controller.abort();
  dialog.showModal();
  try {
    await reflow(ui.app, layoutFor(options), progress, controller.signal);
    return true;
  } catch (error) {
    if (!controller.signal.aborted) {
      console.error('Typesetting failed', error);
      ui.toast(error.message === 'missing-source' ? 'קובץ המקור חסר. יש לייבא אותו מחדש.' :
        'העימוד נכשל. העותק הקודם נשמר. בדקו שיש מקום פנוי במכשיר.', 6000);
    }
    return false;
  } finally {
    dialog.close();
  }
}

export function mountReading(ui, host) {
  const reader = ui.app.reader;
  const meta = ui.reading ? reader.meta : null;
  const editable = !meta || canTypeset(meta);
  const saved = ui.readingPrefs;
  const draft = { ...saved, ...layoutFor(meta?.layout || saved) };
  const marked = meta && [...reader.ink.marks.values()].some(strokes => strokes.length);
  host.innerHTML = `
    ${editable ? `<section class="type-layout">
      <div class="type-preview" dir="${meta && !meta.rtl ? 'ltr' : 'rtl'}">
        ${meta && !meta.rtl ? '<div>A <strong>good book</strong> can take you anywhere.</div><div>Turn the page.</div>' :
          '<div>בספרייה שקטה נפתח <strong>ספר חדש</strong>.</div><div>אור של בוקר נפל על הדף הראשון.</div>'}
      </div>
      ${select('font', 'גופן', { default: 'ברירת מחדל', frank: STRINGS.fontFrank, david: STRINGS.fontDavid,
        noto: STRINGS.fontNoto, heebo: STRINGS.fontHeebo, assistant: STRINGS.fontAssistant, system: STRINGS.fontSystem })}
      ${Object.entries(ranges).map(([key, [min, max, step]]) => `
        <div class="type-range"><div><span>${names[key]}</span><output dir="ltr" data-out="${key}"></output></div>
        ${slider({ k: key, min, max, step, value: draft[key], name: names[key] })}</div>`).join('')}
      ${toggle('justify', STRINGS.settingJustify)}
      ${toggle('hyphenate', STRINGS.settingHyphenate)}
      <p class="quiet">${!meta ? 'ההגדרות יחולו על ספרים ומסמכים חדשים.' :
        marked ? 'העימוד החדש ייפתח בעותק נוסף. כתב היד והסימונים יישארו בעותק המקורי.' :
        'הספר כולו יעבור עימוד מחדש. מספר העמודים עשוי להשתנות.'}</p>
      <div class="type-actions"><button class="btn main" type="button" id="type-apply">${meta ? 'החלה על הספר' : 'שמירה לספרים חדשים'}</button>
      <button class="btn" type="button" id="type-reset">איפוס</button></div>
    </section>` : `<section><p class="quiet">העמודים בקובץ הזה קבועים. אפשר לשנות גופן וריווח בספרי EPUB ובמסמכי טקסט.</p></section>`}
    <section><h3>תצוגת קריאה</h3>
      ${select('theme', STRINGS.settingTheme, { auto: 'לפי המכשיר', light: 'בהיר', sepia: 'ספיה', dark: 'כהה', oled: 'שחור' })}
      ${select('columns', 'עמודים במסך', { auto: 'אוטומטי', 1: 'עמוד אחד', 2: 'שני עמודים' })}
      ${wake.isSupported ? toggle('wakeLock', STRINGS.settingWakeLock) : ''}
    </section>
    <section><h3>שורת התקדמות</h3>
      ${toggle('footerPage', 'מספר עמוד')}
      ${toggle('footerPagesLeft', STRINGS.settingFooterPagesLeft)}
      ${toggle('footerPercent', 'אחוז הקריאה')}
      ${toggle('footerChapter', 'שם הפרק')}
    </section>`;
  const preview = host.querySelector('.type-preview');
  function refresh() {
    for (const el of host.querySelectorAll('[data-opt]')) {
      const val = draft[el.dataset.opt];
      if (el.type === 'checkbox') el.checked = val;
      else el.value = val;
    }
    for (const el of host.querySelectorAll('input[type=range]')) {
      const key = el.dataset.k;
      el.value = draft[key];
      fill(el);
      host.querySelector(`[data-out="${key}"]`).textContent = el.value + (units[key] || '');
    }
    if (!preview) return;
    preview.lastElementChild.style.marginTop = draft.paragraphSpacing + 'em';
    preview.style.maxWidth = Math.min(100, draft.maxWidth * 100 / 720) + '%';
    preview.style.hyphens = draft.hyphenate ? 'auto' : 'manual';
    const theme = themeFor(draft);
    Object.assign(preview.style, { color: theme.ink, background: theme.paper, fontFamily: fontFor(draft),
      fontSize: draft.fontSize * .18 + 'px', lineHeight: draft.lineHeight, textAlign: draft.justify ? 'justify' : 'start',
      paddingInline: 10 + draft.margins * .3 + 'px', letterSpacing: draft.letterSpacing + 'em', wordSpacing: draft.wordSpacing + 'em' });
  }
  const save = () => { try { localStorage.setItem('folio.reading', JSON.stringify(saved)); } catch {} };
  host.oninput = ({ target }) => {
    const key = target.dataset.opt || target.dataset.k;
    draft[key] = target.type === 'checkbox' ? target.checked : target.type === 'range' ? +target.value : target.value;
    refresh();
    if (Object.hasOwn(defaults, key)) return;
    saved[key] = draft[key];
    save();
    if (!meta) return;
    if (key === 'wakeLock') syncWake(ui);
    if (key === 'theme') reader.repaint();
    if (key === 'columns') {
      reader.both = false;
      reader.measureView();
      reader.home();
    }
    reader.updateBar();
  };
  refresh();
  if (!editable) return;
  host.querySelector('#type-reset').onclick = () => { Object.assign(draft, defaults); refresh(); };
  host.querySelector('#type-apply').onclick = async () => {
    if (meta && (reader.meta !== meta || !await applyBook(ui, draft))) return;
    Object.assign(saved, layoutFor(draft));
    save();
    if (!meta) ui.toast('ההגדרות נשמרו לספרים חדשים', 2400);
  };
}
