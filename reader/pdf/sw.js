// Service Worker for /reader/pdf/ (isolated from /reader/ SW and reader-* caches).
const VERSION = '20261228-r14-jacket';
const CACHE = 'folio-pdf-' + VERSION;
// The first visit loads ES modules before the worker takes control. Cache the whole
// module graph on install so that even the next launch can be offline.
const MODULES = `
airleaf anim arrange backup beams bend binding binding-dims jacket block book3d booklight bookmats cover fallback-2d
gestures he-rtl he-spine he-strings he-text icons ink jump lampshow leaf leaves library lightfield
lighting lights loupe main markers openbook pages pagestore palette paper papermaps pdfdoc
reader-common reader-fit reader-view reader room roomlight shelf shelfdeco sounds stage stamping
store text textstore textures thumbs titles turning ui-book ui-common ui-ink ui-panel ui-pictures
ui-room ui-shelf ui reference words years zip typeset document-worker
`.trim().split(/\s+/);
const TYPE_MODULES = `
casts compose dta epub era faces gather greeknames grounds hyphen letters letterset lines load markup md ornaments pdf plays prose rtl scenes styles tei txt worker
`.trim().split(/\s+/);
const SHARED_FILES = [
  '../js/documents.js',
  '../js/storage.js',
  '../js/errors.js',
  '../js/he.js',
  '../vendor/documents/LICENSES.txt',
  '../vendor/documents/purify.js',
  '../vendor/documents/worker.js',
  '../vendor/foliate-js/fb2.js',
  '../vendor/foliate-js/vendor/zip.js',
  '../js/format-router.js',
  '../js/random.js',
  '../js/modern-cover.js',
  '../js/dies.js',
  '../js/binding-colors.js',
  '../js/cover-fonts.js',
  '../js/cover-illustrations.js',
  '../js/cover-atelier.js',
  '../js/cover-posters.js',
  '../js/cover-space.js',
  '../js/cover-crafts.js',
  '../fonts/suezone.woff2',
  '../fonts/karantina.woff2',
  '../fonts/gveretlevin.woff2',
  '../fonts/secularone.woff2',
  '../fonts/fredoka.woff2',
  '../fonts/bellefair.woff2',
  '../fonts/solitreo.woff2',
  '../fonts/miriamlibre.woff2',
  '../fonts/amaticsc.woff2',
  '../fonts/rubiklines.woff2',
  '../fonts/rubikbubbles.woff2',
  '../fonts/david-libre-latin-700-normal.woff2',
  '../fonts/david-libre-hebrew-700-normal.woff2',
  '../fonts/noto-serif-hebrew-latin-700-normal.woff2',
  '../fonts/noto-serif-hebrew-hebrew-700-normal.woff2',
  '../fonts/heebo-latin-700-normal.woff2',
  '../fonts/heebo-hebrew-700-normal.woff2',
  '../fonts/assistant-latin-400-normal.woff2',
  '../fonts/assistant-latin-700-normal.woff2',
  '../fonts/frank-ruhl-libre-latin-700-normal.woff2',
  '../fonts/assistant-hebrew-400-normal.woff2',
  '../fonts/assistant-hebrew-700-normal.woff2',
  '../fonts/frank-ruhl-libre-hebrew-400-normal.woff2',
  '../fonts/frank-ruhl-libre-hebrew-700-normal.woff2',
];
const CORE_FILES = [
  './',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/cover-studio.js',
  './css/app.css',
  './LICENSE',
  './assets/type/LICENSES.txt',
  './COPYRIGHT',
  './NOTICE.md',
  ...MODULES.map((name) => './js/' + name + '.js'),
  ...SHARED_FILES,
  ...TYPE_MODULES.map(name => './js/type/' + name + '.js'),
  ...['source-r', 'source-b', 'source-i', 'didot-r', 'hebrew-r', 'hebrew-b', 'arabic-r', 'arabic-b', 'noto-r', 'signs-r', 'editor-r'].map(name => './assets/type/' + name + '.bin'),
  ...['caps', 'display', 'display-italic', 'serif', 'serif-italic'].map((name) => './fonts/folio-' + name + '.woff2'),
  './assets/bindings/cloth.webp',
  './assets/bindings/leather.webp',
  './assets/book/edges.webp',
  './assets/oak.webp',
  ...['bindings', 'boards', 'lights', 'papers', 'tray'].map((name) => './assets/ui/' + name + '.webp'),
  './vendor/three/three.module.min.js',
  './vendor/pdfjs/pdf.min.mjs',
  './vendor/pdfjs/pdf.worker.min.mjs',
];

// Production redirects .html to the extensionless URL. A cached response with
// a redirect chain cannot satisfy a navigation with redirect mode "manual".
async function cacheStudio(cache) {
  const file = './cover-studio.html';
  const response = await fetch(file, { cache: 'reload' });
  if (!response.ok) throw new Error('Cover studio unavailable');
  const page = response.redirected ? new Response(response.body, { headers: response.headers }) : response;
  await cache.put(file, page.clone());
  await cache.put('./cover-studio', page);
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => Promise.all([
        c.addAll(CORE_FILES.map((u) => new Request(u, { cache: 'reload' }))),
        cacheStudio(c),
      ]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('folio-pdf-') && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Media elements often request just a byte range. Store one complete track on
// first use, never a partial response, so seeking and looping also work offline.
async function musicResponse(req) {
  const cache = await caches.open(CACHE);
  let file = await cache.match(req.url);
  if (!file) {
    file = await fetch(req.url);
    if (file.status !== 200 || file.redirected || file.headers.get('content-type')?.startsWith('text/')) return file;
    await cache.put(req.url, file.clone()).catch(() => {}); // storage may be full
  }
  const range = /^bytes=(\d*)-(\d*)$/i.exec(req.headers.get('range'));
  if (!range || !(range[1] || range[2])) return file;
  const blob = await file.blob();
  const start = range[1] ? Number(range[1]) : Math.max(0, blob.size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), blob.size - 1) : blob.size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } });
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': 'audio/mp4',
      'Accept-Ranges': 'bytes',
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${blob.size}`,
    },
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(self.registration.scope) && !SHARED_FILES.some((f) => new URL(f, self.registration.scope).href === url.href)) return;
  if (url.href.startsWith(new URL('./assets/music/', self.registration.scope).href) && url.pathname.endsWith('.m4a')) {
    e.respondWith(musicResponse(req));
    return;
  }

  // A browser opening a notice directly must never cache it as the reader's home page.
  if (req.mode === 'navigate' && url.pathname === new URL(self.registration.scope).pathname) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('./', copy));
          }
          return res;
        })
        .catch(async () => (await (await caches.open(CACHE)).match('./')) || Response.error()),
    );
    return;
  }

  e.respondWith(
    caches.match(req, { cacheName: CACHE, ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok && res.type === 'basic' && !res.redirected) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    }),
  );
});
