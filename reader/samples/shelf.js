import { gallery } from './gallery.js';

const base = new URL('./', import.meta.url).href;

// Hand each file to the same importer as the local picker. Never inject book markup here.
export async function showSamples(trigger, mode, importFile) {
  if (document.querySelector('dialog.by-shelf')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'by-shelf';
  dialog.dir = 'rtl';
  dialog.setAttribute('aria-label', 'ספרי ניסוי');
  dialog.innerHTML = '<div class="by-bar"><button type="button" autofocus>סגירה ×</button><span role="alert"></span></div><div class="by-body"></div>';
  const body = dialog.querySelector('.by-body');
  const status = dialog.querySelector('[role="alert"]');
  const controller = new AbortController();
  const { signal } = controller;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    controller.abort();
    dialog.remove();
    trigger.focus({ preventScroll: true });
  });
  document.body.append(dialog);
  dialog.showModal();
  // Consume the launch shortcut once so a reload can resume the chosen book.
  const url = new URL(location.href);
  if (url.searchParams.get('samples') === '1') {
    url.searchParams.delete('samples');
    history.replaceState(history.state, '', url);
  }
  body.textContent = 'טוענים את הספרים…';

  async function select(book, url, button) {
    if (dialog.hasAttribute('aria-busy')) return;
    dialog.setAttribute('aria-busy', 'true');
    status.textContent = '';
    const label = button.textContent;
    button.textContent = 'טוענים…';
    let file;
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error('Book unavailable');
      const blob = await res.blob();
      if (blob.size !== book.bytes) throw new Error('Incomplete download');
      file = new File([blob], book.id + '.epub', { type: 'application/epub+zip', lastModified: 0 });
    } catch {
      status.textContent = 'הורדת הספר נכשלה. בדקו את החיבור ונסו שוב.';
      button.textContent = label;
      dialog.removeAttribute('aria-busy');
      return;
    }
    if (!dialog.open) return;
    dialog.close();
    await importFile(file);
  }
  try {
    const response = await fetch(base + 'catalog.json', { signal });
    if (!response.ok) throw new Error('Catalog unavailable');
    const books = await response.json();
    body.replaceChildren();
    gallery(body, books, base, mode, select);
  } catch {
    body.textContent = 'הקטלוג לא נטען. בדקו את החיבור ופתחו את המדף מחדש.';
  }
}
