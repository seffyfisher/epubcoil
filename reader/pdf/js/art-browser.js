// The built-in collection is hosted alongside the reader. Openverse is contacted
// only on a submitted search. No title, author or reader metadata leaves the app.
import { COLLECTION } from './collection.js';

const el = (id) => document.getElementById(id);
const names = { met: 'מוזיאון המטרופוליטן', cma: 'מוזיאון קליבלנד', wikimedia: 'Wikimedia Commons', flickr: 'Flickr' };
const licenses = { cc0: 'CC0', pdm: 'PDM' };
const local = (key, files) => (files ? files[key] : new URL('../assets/collection/' + key + '.webp', import.meta.url).href);

// The providers expose thumbnails in standard sizes. Only the chosen image
// needs full resolution. Openverse's proxy is a fallback for unusual paths.
function preview(src) {
  const path = src.pathname;
  if (src.hostname === 'upload.wikimedia.org' && path.startsWith('/wikipedia/commons/') && !path.includes('/thumb/')) {
    return src.origin + path.replace('/commons/', '/commons/thumb/') + '/330px-' + path.split('/').pop();
  }
  if (src.hostname === 'live.staticflickr.com') return src.origin + path.replace(/(?:_[a-z])?\.jpg$/i, '_n.jpg');
}

function publicRecord(item) {
  if (!['cc0', 'pdm'].includes(item.license) || item.mature || !['wikimedia', 'flickr'].includes(item.source)) return null;
  try {
    const src = new URL(item.url),
      url = new URL(item.foreign_landing_url);
    if (
      src.protocol !== 'https:' ||
      url.protocol !== 'https:' ||
      !['upload.wikimedia.org', 'live.staticflickr.com'].includes(src.hostname) ||
      !['commons.wikimedia.org', 'www.flickr.com', 'flickr.com'].includes(url.hostname) ||
      !/\.(jpe?g|png|webp)$/i.test(src.pathname)
    )
      return null;
    const fallback = 'https://api.openverse.org/v1/images/' + encodeURIComponent(item.id) + '/thumb/';
    return {
      key: item.id,
      source: item.source,
      license: licenses[item.license],
      title: (item.title || 'Untitled')
        .replace(/^File:/, '')
        .replace(/\.(jpg|png|jpeg|webp)$/i, '')
        .slice(0, 200),
      artist: (item.creator || '').slice(0, 100),
      url: url.href,
      image: src.href,
      thumbnail: preview(src) || fallback,
      fallback,
    };
  } catch {
    return null;
  }
}

// Pick two strong tones from the artwork, then mix lighter and darker inks
// for the text and its background. Sample only a small copy.
function tones(image) {
  const c = document.createElement('canvas');
  c.width = c.height = 20;
  const x = c.getContext('2d');
  x.drawImage(image, 0, 0, 20, 20);
  const data = x.getImageData(0, 0, 20, 20).data;
  const colors = [];
  for (let i = 0; i < data.length; i += 4) colors.push([...data.slice(i, i + 3)]);
  const light = ([r, g, b]) => r * 0.3 + g * 0.6 + b * 0.1;
  colors.sort((a, b) => light(a) - light(b));
  const mix = (c, amount = 0, towards = 0) =>
    '#' +
    c
      .map((v) =>
        Math.round(v * (1 - amount) + towards * amount)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  const saturation = (c) => Math.max(...c) - Math.min(...c);
  const accent = colors.slice().sort((a, b) => saturation(b) - saturation(a))[12];
  return [mix(colors[348], 0.78, 255), mix(colors[48], 0.59, 9), mix(accent), mix(colors[232])];
}

async function decode(blob) {
  if (!blob || !/^image\/(jpeg|png|webp)$/i.test(blob.type) || blob.size > 25 * 1024 * 1024) throw new Error('image');
  const url = URL.createObjectURL(blob);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function artBrowser(files, select) {
  const grid = el('works'),
    query = el('art-query'),
    kind = el('art-source'),
    status = el('art-status');
  const more = el('more-works');
  let selected,
    page = 0,
    request,
    loading,
    results = [];
  const online = () => kind.value === 'openverse';
  function mark(key) {
    selected = key;
    for (const b of grid.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.work === key);
  }
  async function choose(work, saved) {
    loading?.abort();
    const controller = (loading = new AbortController());
    const timeout = setTimeout(() => controller.abort(), 22000);
    status.textContent = 'טוען תמונה באיכות מלאה…';
    grid.setAttribute('aria-busy', 'true');
    try {
      let blob = saved;
      // The portable HTML already contains WebP bytes. Decode them directly
      // instead of sending a large data URL through the browser's fetch stack.
      if (!blob && files && !work.image) {
        const encoded = files[work.key].split(',')[1];
        const binary = atob(encoded);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        blob = new Blob([bytes], { type: 'image/webp' });
      }
      if (!blob) {
        const response = await fetch(work.image || local(work.key, files), {
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('image');
        blob = await response.blob();
      }
      const image = await decode(blob);
      if (loading !== controller) return;
      const { key, title, date, artist, source, license, url } = work;
      const record = { key, title, date, artist, source, license, url };
      status.textContent = results.length ? results.length + ' יצירות' : '';
      mark(work.key);
      select({ record: { ...record, inks: work.inks || tones(image) }, image, blob }, Boolean(saved));
    } catch {
      if (loading === controller) {
        status.textContent = 'לא ניתן לטעון את היצירה לייצוא. נסו יצירה אחרת או בחרו מהאוסף המובנה.';
      }
    } finally {
      clearTimeout(timeout);
      if (loading === controller) grid.setAttribute('aria-busy', 'false');
    }
  }
  function append(work) {
    const figure = document.createElement('article');
    const b = document.createElement('button'),
      img = document.createElement('img');
    b.dataset.work = work.key;
    b.onclick = () => choose(work);
    b.title = work.title + (work.artist ? ' · ' + work.artist : '');
    b.setAttribute('aria-pressed', work.key === selected);
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.src = work.thumbnail || local(work.key + '-sm', files);
    img.onerror = () => {
      if (work.fallback && img.src !== work.fallback) img.src = work.fallback;
      else figure.hidden = true;
    };
    const title = document.createElement('strong'),
      artist = document.createElement('span');
    title.dir = artist.dir = 'auto';
    title.textContent = work.title;
    artist.textContent = work.artist || work.date || names[work.source];
    const link = document.createElement('a');
    link.href = work.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = work.license + ' ↗';
    link.setAttribute('aria-label', 'מקור ורישיון · ' + work.title);
    b.append(img, title, artist);
    figure.append(b, link);
    grid.append(figure);
  }
  async function search(appendMore = false) {
    request?.abort();
    request = null;
    loading?.abort();
    loading = null;
    grid.setAttribute('aria-busy', 'false');
    if (!appendMore) {
      results = [];
      page = 0;
      grid.replaceChildren();
      grid.scrollTop = 0;
    }
    more.hidden = true;
    const q = query.value.trim();
    let rows;
    if (!online()) {
      rows = COLLECTION.filter(
        (w) =>
          (kind.value === 'all' || [w.source, w.type].includes(kind.value)) &&
          [w.tags, w.artist, w.title, w.date, names[w.source]].join(' ').toLowerCase().includes(q.toLowerCase()),
      );
    } else {
      if (!q) {
        status.textContent = 'הקלידו נושא או שם אמן. מומלץ לחפש באנגלית.';
        return;
      }
      const controller = (request = new AbortController());
      const timeout = setTimeout(() => controller.abort(), 15000);
      status.textContent = 'מחפש ב־Openverse…';
      try {
        const params = new URLSearchParams({
          q,
          license: 'cc0,pdm',
          source: 'wikimedia,flickr',
          mature: 'false',
          page_size: '20',
          page: String(page + 1),
        });
        const response = await fetch('https://api.openverse.org/v1/images/?' + params, {
          signal: controller.signal,
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        });
        if (!response.ok) throw new Error('search');
        const data = await response.json();
        if (controller !== request) return;
        rows = data.results.map(publicRecord).filter(Boolean);
        page++;
        more.hidden = page >= data.page_count;
      } catch {
        if (request === controller) status.textContent = 'החיפוש ברשת לא זמין כרגע. אפשר לחפש באוסף המובנה.';
        return;
      } finally {
        clearTimeout(timeout);
      }
    }
    results.push(...rows);
    for (const record of rows) append(record);
    status.textContent = results.length ? results.length + ' יצירות' : 'לא נמצאו יצירות מתאימות. נסו חיפוש אחר.';
  }
  el('art-search').onsubmit = (e) => {
    e.preventDefault();
    search();
  };
  more.onclick = () => search(true);
  query.oninput = () => {
    if (!online()) search();
  };
  kind.onchange = () => {
    el('rights-note').hidden = !online();
    query.value = '';
    search();
  };
  return {
    show() {
      if (!results.length && !online()) search();
    },
    cancel() {
      if (grid.getAttribute('aria-busy') === 'true') status.textContent = '';
      loading?.abort();
      loading = null;
      grid.setAttribute('aria-busy', 'false');
    },
    random() {
      const options = results.filter((work) => work.key !== selected);
      if (options.length) choose(options[Math.floor(Math.random() * options.length)]);
    },
    restore: choose,
    mark,
  };
}

export function credit(work) {
  const link = el('art-credit');
  link.textContent = [work.title, work.artist, work.date, names[work.source], work.license + ' ↗'].filter(Boolean).join(' · ');
  // Saved records can also come from an imported library backup.
  if (typeof work.url === 'string' && work.url.startsWith('https://')) link.href = work.url;
  else link.removeAttribute('href');
}
