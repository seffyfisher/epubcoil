// Small things every part of the interface uses.
import { ICON } from './icons.js';

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const books = (n) => n === 1 ? 'ספר אחד' : `${n} ספרים`;

// Settings is rebuilt each time it opens. Keep one control for both reader modes.
export const fullscreenButton = document.createElement('button');
fullscreenButton.type = 'button';
fullscreenButton.className = 'btn';
fullscreenButton.id = 'pdf-fullscreen';
fullscreenButton.hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
if (!fullscreenButton.hidden) {
  const active = () => document.fullscreenElement || document.webkitFullscreenElement;
  const sync = () => {
    fullscreenButton.textContent = active() ? 'יציאה ממסך מלא' : 'מעבר למסך מלא';
    fullscreenButton.setAttribute('aria-pressed', String(!!active()));
  };
  fullscreenButton.addEventListener('click', async () => {
    try {
      const root = document.documentElement;
      if (active()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    } catch {
      sync();
    }
  });
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  document.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'f' || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    fullscreenButton.click();
  });
  sync();
}

/** A slider's track fills up to its value. */
export const fill = (r) => r.style.setProperty('--v', ((r.value - r.min) / (r.max - r.min || 1)).toFixed(4));

/** A slider: the names of its ends (icons), its range, what it sets. */
export const slider = ({ k, min, max, step, value, name, from = '', to = '', cls = '', style = '' }) =>
  `<div class="sl">${ICON[from] || from}<span class="tk ${cls}"><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${esc(name)}" title="${esc(name)}" style="--v:${((value - min) / (max - min || 1)).toFixed(4)};${style}"></span>${ICON[to] || to}</div>`;

/** Tick one of a set. */
export const choose = (box, attr, key, state = 'aria-checked') => box.querySelectorAll(`[data-${attr}]`).forEach((b) => b.setAttribute(state, String(b.dataset[attr] === String(key))));

/** Keys typed into a field are the field's; Enter leaves it (or does `enter`). */
export function typing(field, enter = () => field.blur()) {
  field.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') enter();
    if (e.key === 'Escape') field.blur();
  });
}

/** A field to search with, as it stands in a panel's head. */
export const field = (id, name, value = '') => `<label class="find">${ICON.loupe}<input type="search" id="${id}" value="${esc(value)}" dir="auto" aria-label="${esc(name)}" placeholder="${esc(name)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><span class="n" aria-live="polite"></span></label>`;
