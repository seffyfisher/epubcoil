// Online searches are explicit. No title, author or reader metadata is sent.
import { COLLECTION } from './collection.js';
import { names, providersList, searchProvider, searchTerm, validCredit } from './art-sources.js';

const el = (id) => document.getElementById(id);
const local = (key, files) => (files ? files[key] : new URL('../assets/collection/' + key + '.webp', import.meta.url).href);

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

// PhyloPic silhouettes are often transparent. Rasterize the provider's vector
// as a detached image on white. No SVG markup is inserted into the page or saved.
async function silhouette(blob) {
  const image = await decode(blob, true);
  // Add portrait margins so the cover's default crop keeps the whole animal.
  const c = document.createElement('canvas');
  c.width = 1800;
  c.height = 2700;
  const scale = Math.min(c.width * .84 / image.width, c.height * .64 / image.height);
  const w = image.width * scale, h = image.height * scale;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(image, (c.width - w) / 2, c.height * .43 - h / 2, w, h);
  return new Promise(resolve => c.toBlob(resolve, 'image/png'));
}

async function decode(blob, allowVector = false) {
  const vector = allowVector && /^image\/svg\+xml(?:;|$)/i.test(blob?.type);
  if (!blob || (!vector && !/^image\/(jpeg|png|webp)$/i.test(blob.type)) || blob.size > 25 * 1024 * 1024) throw new Error('image');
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
    imageStatus = el('image-status'),
    status = el('art-status');
  const more = el('more-works');
  let selected,
    page = 0,
    request,
    loading,
    results = [];
  function mark(key) {
    selected = key;
    for (const b of grid.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.work === key);
  }
  async function choose(work, saved) {
    loading?.abort();
    const controller = (loading = new AbortController());
    const timeout = setTimeout(() => controller.abort(), 22000);
    imageStatus.textContent = 'טוען תמונה באיכות מלאה…';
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
      const load = async url => {
        const response = await fetch(url, {
          credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal,
        });
        if (!response.ok || Number(response.headers.get('Content-Length')) > 25 * 1024 * 1024) {
          await response.body?.cancel();
          throw new Error('image');
        }
        const bytes = await response.blob();
        return work.source === 'phylo' ? silhouette(bytes) : bytes;
      };
      let image;
      try {
        blob ||= await load(work.image || local(work.key, files));
        image = await decode(blob);
      } catch (error) {
        if (!work.alternative || controller.signal.aborted) throw error;
        blob = await load(work.alternative);
        image = await decode(blob);
      }
      if (loading !== controller) return;
      const { key, title, date, artist, source, license, url } = work;
      const record = { key, title, date, artist, source, license, url };
      imageStatus.textContent = '';
      mark(work.key);
      select({ record: { ...record, inks: work.inks || tones(image) }, image, blob }, Boolean(saved));
    } catch {
      if (loading === controller) {
        imageStatus.textContent = 'לא ניתן לטעון את היצירה לייצוא. נסו יצירה אחרת או בחרו מהאוסף המובנה.';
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
    if (work.source === 'phylo') img.className = 'silhouette';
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
    artist.textContent = [names[work.source], work.artist || work.date].filter(Boolean).join(' · ');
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
  const everywhere = () => kind.value === 'everywhere';
  const provider = () => kind.value === 'met-online' ? 'met' : kind.value;
  const online = () => everywhere() || (kind.value !== 'met' && providersList.includes(provider()));
  let next = [], term, shown, failed;
  const seen = new Set();
  function add(works, source) {
    for (const w of works) {
      if (everywhere() && (seen.has(w.url) || seen.has(w.image))) continue;
      seen.add(w.url);
      if (w.image) seen.add(w.image);
      results.push(w);
      if (source) shown.add(source);
      append(w);
    }
  }
  function stop() {
    request?.abort();
    request = null;
    more.hidden = true;
    loading?.abort();
    loading = null;
    imageStatus.textContent = '';
    grid.setAttribute('aria-busy', 'false');
  }
  function localResults(q) {
    return COLLECTION.filter(w =>
      (everywhere() || kind.value === 'all' || [w.source, w.type].includes(kind.value)) &&
      [w.tags, w.artist, w.title, w.date, names[w.source]].join(' ').toLowerCase().includes(q.toLowerCase()));
  }
  function reset(q) {
    stop();
    results = [];
    shown = new Set();
    failed = [];
    seen.clear();
    grid.replaceChildren();
    grid.scrollTop = 0;
    if (!online() || everywhere()) add(localResults(q));
    if (online() && q) status.textContent = 'לחצו על חיפוש כדי לחפש ברשת';
    else if (online() && !everywhere()) status.textContent = 'הקלידו נושא או שם אמן לחיפוש במאגר';
    else status.textContent = results.length ? results.length + ' יצירות באוסף המובנה' : 'לא נמצאו יצירות מתאימות.';
  }
  async function search(appendMore = false) {
    const q = query.value.trim();
    if (!appendMore) reset(q);
    if (!q || !online()) return;
    more.hidden = true;
    const controller = (request = new AbortController());
    const sources = appendMore ? next : everywhere() ? providersList : [provider()];
    let pending = sources.length;
    const queues = [];
    next = [];
    failed = [];
    if (!appendMore) {
      page = 0;
      status.textContent = 'מחפש…';
      const resolved = await searchTerm(q, controller.signal);
      if (controller !== request) return;
      term = resolved;
      if (everywhere() && q !== term) add(localResults(term));
    }
    page++;
    const progress = () => {
      const parts = [];
      if (q !== term) parts.push('חיפוש לפי ״' + term + '״');
      if (results.length) parts.push(results.length + ' יצירות');
      if (everywhere() && shown.size) parts.push(shown.size === 1 ? 'מאגר אחד' : shown.size + ' מאגרים');
      if (pending) parts.push(everywhere() ? 'מחפש בעוד ' + pending + '…' : 'מחפש…');
      else if (!results.length) {
        parts.push(failed.length === sources.length ? 'החיפוש ברשת לא זמין כרגע. אפשר לחפש באוסף המובנה.' : 'לא נמצאו יצירות מתאימות. נסו חיפוש אחר.');
      }
      if (!pending && failed.length && failed.length === sources.length && results.length) parts.push('החיפוש ברשת לא זמין כרגע');
      if (!pending && failed.length && failed.length < sources.length) {
        const label = failed.length === 1 ? 'לא זמין כרגע — ' : 'לא זמינים כרגע — ';
        parts.push(label + failed.map(s => names[s]).join(', '));
      }
      status.textContent = parts.join(' · ');
    };
    progress();
    await Promise.all(sources.map(async source => {
      try {
        const batch = await searchProvider(source, term, page, controller.signal);
        if (controller !== request) return;
        if (batch.more) next.push(source);
        // Show an initial pair from each collection as soon as it arrives, then
        // interleave the rest without moving anything under the user's pointer.
        add(batch.works.splice(0, everywhere() ? 2 : batch.works.length), source);
        queues.push({ source, works: batch.works });
      } catch {
        if (controller === request) failed.push(source);
      } finally {
        if (controller === request && --pending) progress();
      }
    }));
    if (controller !== request) return;
    while (queues.some(row => row.works.length)) {
      for (const row of queues) add(row.works.splice(0, 2), row.source);
    }
    more.hidden = !next.length;
    progress();
  }
  el('art-search').onsubmit = e => {
    e.preventDefault();
    search();
  };
  more.onclick = () => search(true);
  query.oninput = () => reset(query.value.trim());
  kind.onchange = () => {
    el('rights-note').hidden = !online();
    if (!online()) query.value = '';
    reset(query.value.trim());
  };
  return {
    show() {
      if (!results.length && !query.value.trim()) reset('');
    },
    cancel() {
      if (grid.getAttribute('aria-busy') === 'true') imageStatus.textContent = '';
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
  if (validCredit(work)) link.href = work.url;
  else link.removeAttribute('href');
}
