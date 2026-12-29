// The offline edition runs the same gallery from file://, with its catalog embedded.
export function gallery(root, books, base, mode, openBook) {
  function add(parent, tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  }
  function link(parent, label, href, cls, download = false) {
    const a = add(parent, 'a', cls, label);
    a.href = href;
    if (download) a.download = '';
    else {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    return a;
  }
  const header = add(root, 'div', 'by-intro');
  const intro = add(header, 'div');
  add(intro, 'span', 'by-overline', 'epub.co.il   /   מעבדת קריאה');
  add(intro, 'h1', '', 'ספרי ניסוי').id = 'by-heading';
  const desc = add(intro, 'p');
  desc.append(books.length + ' ספרי EPUB מיצירות בנחלת הכלל. תודה למתנדבות ולמתנדבי ');
  link(desc, 'פרויקט בן־יהודה', 'https://github.com/projectbenyehuda/public_domain_dump');
  desc.append(' על הקלדת היצירות והגהתן.');
  if (openBook) {
    link(header, 'הורדת כל הספרים (ZIP)', base + 'ben-yehuda-epub.zip', 'by-action by-primary', true);
    add(root, 'p', 'by-help', mode === '3d'
      ? 'הספר יתווסף למדף במכשיר הזה. בתלת־ממד הטקסט עובר עימוד מחדש. כדאי להשוות את העיצוב, הצלילים וההפעלות גם בקורא הקלאסי.'
      : 'פתחו ספר כדי לשמור אותו בספרייה במכשיר הזה, או הורידו קובץ לבדיקה בקורא אחר. התמיכה בצלילים ובתסריטים משתנה בין קוראים.');
  } else {
    link(header, 'פתיחת הקורא באתר ↗', 'https://epub.co.il/reader/?format=epub', 'by-action by-primary');
    const help = add(root, 'p', 'by-help');
    help.append('חלצו את החבילה וגררו קובץ EPUB אחד מתיקיית books אל הקורא הקלאסי. אפשר גם לגרור כמה ספרים יחד אל ');
    link(help, 'המדף התלת־ממדי', 'https://epub.co.il/reader/pdf/');
    help.append('. שם הספר עובר עימוד מחדש. נסו להשוות בין שני הקוראים. התמיכה בצלילים ובתסריטים משתנה בין קוראים.');
  }
  const filters = add(root, 'div', 'by-filter');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'סינון לפי נושא');
  const count = add(root, 'div', 'by-count');
  count.setAttribute('role', 'status');
  const grid = add(root, 'div', 'by-grid');
  for (const book of books) {
    if (!/^[a-z0-9-]+$/.test(book.id)) continue;
    const card = add(grid, 'article', 'by-card');
    card.dataset.category = book.category;
    card.dataset.sample = book.id;
    const head = add(card, 'div', 'by-head');
    const image = add(head, 'img');
    image.alt = '';
    image.src = base + 'covers/' + book.id + '.png';
    image.width = 84;
    image.height = 126;
    image.loading = 'lazy';
    const label = add(head, 'div');
    add(label, 'span', 'by-label', String(book.number).padStart(2, '0') + '  /  ' + book.category);
    add(label, 'h2', '', book.title);
    add(label, 'span', 'by-author', book.author);
    add(card, 'strong', 'by-test', book.feature);
    add(card, 'p', '', book.task);
    const sources = add(card, 'div', 'by-sources');
    book.sources.forEach((s, i) => {
      if (i) sources.append(' · ');
      link(sources, book.sources.length > 1 ? s.title : 'ליצירה המקורית ↗', 'https://benyehuda.org/read/' + Number(s.id));
    });
    const actions = add(card, 'div', 'by-actions');
    const file = base + 'books/' + book.id + '.epub';
    if (openBook) {
      const action = add(actions, 'button', 'by-action by-primary', mode === '3d' ? 'הוספה למדף' : 'פתיחה בקורא');
      action.type = 'button';
      action.setAttribute('aria-label', action.textContent + ' — ' + book.title);
      action.onclick = () => openBook(book, file, action);
    }
    const download = link(actions, 'הורדת EPUB', file, 'by-action', true);
    download.setAttribute('aria-label', 'הורדת EPUB — ' + book.title);
    if (!openBook) {
      const name = add(actions, 'span', 'by-filename', book.id + '.epub');
      name.dir = 'ltr';
    }
  }
  for (const topic of ['הכול', ...new Set(books.map(b => b.category))]) {
    const f = add(filters, 'button', '', topic);
    f.type = 'button';
    f.setAttribute('aria-pressed', String(topic === 'הכול'));
    f.onclick = () => {
      for (const btn of filters.children) btn.setAttribute('aria-pressed', String(btn === f));
      let n = 0;
      for (const card of grid.children) {
        card.hidden = topic !== 'הכול' && card.dataset.category !== topic;
        if (!card.hidden) n++;
      }
      count.textContent = n + ' מתוך ' + books.length;
    };
  }
}
