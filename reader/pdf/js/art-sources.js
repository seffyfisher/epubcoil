// Online providers are queried only after the user submits the search form.
// Landing pages are persisted with the book. Never trust arbitrary image URLs
// (including those in an imported book, an aggregator or museum metadata).
export const names = {
  met: 'המטרופוליטן', cma: 'מוזיאון קליבלנד', wikimedia: 'Wikimedia Commons', flickr: 'Flickr',
  openverse: 'Openverse', wellcome: 'Wellcome Collection', rijks: 'Rijksmuseum', inat: 'iNaturalist',
  archive: 'Internet Archive', gbif: 'GBIF', phylo: 'PhyloPic',
};
const domains = {
  met: ['www.metmuseum.org'], cma: ['www.clevelandart.org'], wikimedia: ['commons.wikimedia.org'],
  flickr: ['www.flickr.com', 'flickr.com'], openverse: ['openverse.org'], wellcome: ['wellcomecollection.org'],
  rijks: ['www.rijksmuseum.nl'], inat: ['www.inaturalist.org'], archive: ['archive.org'],
  gbif: ['www.gbif.org'], phylo: ['www.phylopic.org'],
};

function trusted(url, hosts) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.port && !u.username && !u.password && hosts.includes(u.hostname);
  } catch {
    return false;
  }
}
export function validCredit({ source, url, license }) {
  return typeof url === 'string' && typeof source === 'string' && ['CC0', 'PDM'].includes(license) && Object.hasOwn(domains, source) && trusted(url, domains[source]);
}
const mediaHosts = ['upload.wikimedia.org', 'live.staticflickr.com', 'api.openverse.org',
  'inaturalist-open-data.s3.amazonaws.com', 'images.metmuseum.org', 'iiif.wellcomecollection.org',
  'iiif.micr.io', 'archive.org', 'images.phylopic.org', 'ids.si.edu'];
const raster = /\.(jpe?g|webp|png)$/i;
function licenseUrl(url) {
  const mark = /^https?:\/\/creativecommons\.org\/publicdomain\/(zero|mark)\/1\.0\/?$/i.exec(url);
  if (mark) return mark[1] === 'zero' ? 'CC0' : 'PDM';
}
function normalize(work) {
  if (!work || !work.key || !validCredit(work) || !trusted(work.image, mediaHosts)) return;
  for (const prop of ['alternative', 'thumbnail', 'fallback']) {
    if (!trusted(work[prop], mediaHosts)) delete work[prop];
  }
  if (!work.thumbnail) return;
  work.title = String(work.title || 'ללא כותרת').replace(/^File:/, '').replace(raster, '').slice(0, 200);
  work.artist = String(work.artist || '').slice(0, 120);
  return work;
}

async function json(api, params, signal) {
  const response = await fetch(api + (params ? '?' + new URLSearchParams(params) : ''), {
    signal, credentials: 'omit', referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const data = await response.json();
  if (data.error) throw new Error(data.error.code || 'search');
  return data;
}

// A failed translation must never prevent a literal search.
export async function searchTerm(text, signal) {
  if (!/[א-ת]/.test(text)) return text;
  try {
    const d = await json('https://www.wikidata.org/w/api.php', {
      action: 'wbsearchentities', language: 'he', uselang: 'en', search: text, limit: 1, format: 'json', origin: '*',
    }, AbortSignal.any([signal, AbortSignal.timeout(2800)]));
    const label = d.search[0]?.label;
    if (label && /[a-z]/i.test(label) && label.length <= 140) return label;
  } catch { /* use the original term */ }
  return text;
}

function preview(src) {
  const path = src.pathname;
  if (src.hostname === 'upload.wikimedia.org' && path.startsWith('/wikipedia/commons/') && !path.includes('/thumb/')) {
    return src.origin + path.replace('/commons/', '/commons/thumb/') + '/330px-' + path.split('/').pop();
  }
  if (src.hostname === 'live.staticflickr.com') return src.origin + path.replace(/(?:_[a-z])?\.jpg$/i, '_n.jpg');
}

async function openverse(q, page, signal) {
  const api = 'https://api.openverse.org/v1/images/';
  const d = await json(api, { q, license: 'cc0,pdm', mature: false, page_size: 20, page }, signal);
  const works = d.results.map(item => {
    if (!['cc0', 'pdm'].includes(item.license) || item.mature || !item.id) return;
    const proxy = api + encodeURIComponent(item.id) + '/thumb/';
    const info = { key: item.id, license: item.license.toUpperCase(), title: item.title, artist: item.creator };
    if (['wikimedia', 'flickr'].includes(item.source)) {
      const host = item.source === 'wikimedia' ? 'upload.wikimedia.org' : 'live.staticflickr.com';
      if (!trusted(item.url, [host]) || !raster.test(new URL(item.url).pathname)) return;
      return { ...info, source: item.source, url: item.foreign_landing_url, image: item.url,
        thumbnail: preview(new URL(item.url)) || proxy, fallback: proxy, alternative: proxy + '?full_size=true' };
    }
    // For the rest of the index, keep both the image and the credit on Openverse.
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(item.id)) return;
    return { ...info, source: 'openverse', artist: [item.creator, item.source?.replaceAll('_', ' ')].filter(Boolean).join(' · '),
      url: 'https://openverse.org/image/' + item.id, thumbnail: proxy, image: proxy + '?full_size=true' };
  });
  return { works, more: page < d.page_count };
}

async function wellcome(q, page, signal) {
  const d = await json('https://api.wellcomecollection.org/catalogue/v2/images', {
    query: q, 'locations.license': 'pdm,cc-0', pageSize: 12, page,
  }, signal);
  const works = d.results.map(w => {
    const loc = w.locations?.find(l => l.locationType?.id === 'iiif-image' && ['pdm','cc-0'].includes(l.license?.id));
    if (!loc || !w.source?.id || !loc.url.endsWith('/info.json')) return;
    const size = n => loc.url.replace('/info.json', '/full/!' + n + ',' + n + '/0/default.jpg');
    return { key: 'wellcome-' + w.id, source: 'wellcome', license: loc.license.id === 'pdm' ? 'PDM' : 'CC0',
      title: w.source.title, url: 'https://wellcomecollection.org/works/' + encodeURIComponent(w.source.id),
      image: size(1800), thumbnail: size(320) };
  });
  return { works, more: page < d.totalPages };
}

// These collections expose identifiers in search. Only fetch a small batch of
// object records and check the image rights there, independently of the index.
async function details(ids, load) {
  const results = await Promise.allSettled(ids.map(load));
  if (ids.length && results.every(r => r.status === 'rejected')) throw new Error('details');
  return results.map(r => r.value);
}
async function met(q, page, signal) {
  const api = 'https://collectionapi.metmuseum.org/public/collection/';
  const limit = 6, offset = (page - 1) * limit;
  const d = await json(api + 'v1.1/search', { q, hasImages: true, isPublicDomain: true, limit, offset }, signal);
  const works = await details((d.objectIDs || []).slice(0, limit), async id => {
    const w = await json(api + 'v1/objects/' + encodeURIComponent(id), null, signal);
    if (w.isPublicDomain !== true || !w.primaryImage) return;
    return { key: 'met-' + id, source: 'met', license: 'CC0', title: w.title, artist: w.artistDisplayName,
      date: w.objectDate, url: 'https://www.metmuseum.org/art/collection/search/' + id,
      image: w.primaryImage, thumbnail: w.primaryImageSmall, alternative: w.primaryImageSmall };
  });
  return { works, more: offset + limit < d.total };
}

async function rijks(q, page, signal) {
  const api = 'https://data.rijksmuseum.nl/';
  const d = await json(api + 'search/collection', { title: q, imageAvailable: true }, signal);
  const end = page * 6;
  const works = await details(d.orderedItems.slice(end - 6, end), async item => {
    const id = /^https:\/\/id\.rijksmuseum\.nl\/(\d+)$/.exec(item.id)?.[1];
    if (!id) return;
    const w = await json(api + id, null, signal);
    const files = (w.subject_of || []).flatMap(s => s.digitally_carried_by || []);
    const file = files.find(f => f.access_point?.[0]?.id?.startsWith('https://iiif.micr.io/') &&
      f.referred_to_by?.some(r => licenseUrl(r.content)));
    if (!file) return;
    const license = file.referred_to_by.map(r => licenseUrl(r.content)).find(Boolean);
    const url = files.find(f => f.format === 'text/html')?.access_point?.[0]?.id;
    const titles = w.identified_by?.filter(t => t.type === 'Name') || [];
    const title = (titles.find(t => t.language?.[0]?.id?.endsWith('300388277')) || titles[0])?.content;
    const size = width => file.access_point[0].id.replace('/full/max/', '/full/' + width + ',/');
    return { key: 'rijks-' + id, source: 'rijks', license, title, url, thumbnail: size(320), image: size(1700) };
  });
  return { works, more: end < d.orderedItems.length };
}

async function inat(q, page, signal) {
  const d = await json('https://api.inaturalist.org/v1/observations', {
    q, page, photos: true, photo_license: 'cc0', per_page: 12,
  }, signal);
  const works = d.results.map(w => {
    const p = w.photos?.find(p => p.license_code === 'cc0' && !p.hidden &&
      p.url?.startsWith('https://inaturalist-open-data.s3.amazonaws.com/photos/'));
    if (!p) return;
    const size = n => p.url.replace('/square.', '/' + n + '.');
    return { key: 'inat-' + p.id, source: 'inat', license: 'CC0', title: w.taxon?.preferred_common_name || w.species_guess || w.taxon?.name,
      artist: w.user?.name || w.user?.login, url: 'https://www.inaturalist.org/photos/' + p.id,
      image: size('original'), alternative: size('large'), thumbnail: size('small') };
  });
  return { works, more: page * 12 < d.total_results };
}

async function gbif(q, page, signal) {
  const limit = 30;
  const d = await json('https://api.gbif.org/v1/occurrence/search', {
    q, mediaType: 'StillImage', license: 'CC0_1_0', limit, offset: (page - 1) * limit,
  }, signal);
  const works = d.results.map(w => {
    const p = w.media?.find(m => m.type === 'StillImage' && licenseUrl(m.license) &&
      trusted(m.identifier, ['inaturalist-open-data.s3.amazonaws.com','ids.si.edu','upload.wikimedia.org','live.staticflickr.com']));
    if (!p) return;
    const image = p.identifier;
    const thumbnail = preview(new URL(image)) || image.replace('/original.', '/small.');
    return { key: 'gbif-' + w.key, source: 'gbif', license: licenseUrl(p.license), title: w.scientificName,
      artist: p.creator, url: 'https://www.gbif.org/occurrence/' + w.key, image, thumbnail };
  });
  return { works, more: !d.endOfRecords };
}

async function phylo(q, page, signal) {
  const api = 'https://api.phylopic.org/images';
  const info = await json(api, { filter_name: q }, signal);
  if (!info.totalItems) return { works: [] };
  const d = await json(api, { filter_name: q, build: info.build, page: page - 1, embed_items: true }, signal);
  const works = d._embedded.items.map(w => {
    const links = w._links, license = licenseUrl(links.license?.href);
    const png = links.rasterFiles?.filter(f => f.type === 'image/png');
    if (!license || !png?.length) return;
    const vector = links.vectorFile?.href;
    const image = trusted(vector, ['images.phylopic.org']) ? vector : png[0].href;
    return { key: 'phylo-' + w.uuid, source: 'phylo', license, title: links.self?.title || links.generalNode?.title,
      artist: links.contributor?.title, url: 'https://www.phylopic.org/images/' + w.uuid,
      image, alternative: image !== png[0].href ? png[0].href : png[1]?.href, thumbnail: png.at(-1).href };
  });
  return { works, more: page < info.totalPages };
}

async function archive(q, page, signal) {
  const api = 'https://archive.org/';
  const licenses = ['http', 'https'].flatMap(protocol => ['zero', 'mark'].map(mark =>
    'licenseurl:"' + protocol + '://creativecommons.org/publicdomain/' + mark + '/1.0/"'));
  const term = q.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim();
  if (!term) return { works: [] };
  const d = await json(api + 'advancedsearch.php', {
    q: '("' + term + '") AND mediatype:image AND (' + licenses.join(' OR ') + ')',
    'fl[]': 'identifier,title,creator,licenseurl', rows: 6, page, output: 'json',
  }, signal);
  const works = await details(d.response.docs, async w => {
    const id = w.identifier, license = licenseUrl(w.licenseurl);
    if (!license || !/^[a-z0-9_-][a-z0-9_.-]*$/i.test(id)) return;
    const data = await json(api + 'metadata/' + id, null, signal);
    if (licenseUrl(data.metadata?.licenseurl) !== license) return;
    const original = data.files.find(f => f.source === 'original' && raster.test(f.name) &&
      !f.name.split('/').includes('..') && Number(f.size) <= 25 * 1024 * 1024);
    if (!original) return;
    return { key: 'archive-' + id, source: 'archive', license, title: w.title, artist: w.creator,
      url: api + 'details/' + id, thumbnail: api + 'services/img/' + id,
      image: api + 'download/' + id + '/' + original.name.split('/').map(encodeURIComponent).join('/') };
  });
  return { works, more: page * 6 < d.response.numFound };
}

async function commons(q, page, signal) {
  const find = params => json('https://commons.wikimedia.org/w/api.php', {
    action: 'query', format: 'json', formatversion: 2, origin: '*', prop: 'imageinfo',
    iiprop: 'url|extmetadata|mime', iiextmetadatafilter: 'License|LicenseShortName|Copyrighted|Artist', ...params,
  }, signal);
  let d;
  try {
    d = await find({ generator: 'search', gsrsearch: q + ' filelicense:pd|cc-zero filetype:bitmap',
      gsrnamespace: 6, gsrlimit: 24, gsroffset: (page - 1) * 24 });
  } catch (e) {
    if (page > 1 || signal.aborted || !e.message.includes('cirrussearch')) throw e;
  }
  if (page === 1 && !d?.query?.pages?.length) {
    // Commons category lookup can work when full-text search is busy or empty.
    const title = q[0].toUpperCase() + q.slice(1);
    const category = name => find({ generator: 'categorymembers', gcmtitle: 'Category:' + name,
      gcmtype: 'file', gcmlimit: 48 });
    d = await category(title);
    if (!title.endsWith('s') && !d.query?.pages?.some(w => ['cc0','cc-zero','pd'].includes(w.imageinfo?.[0]?.extmetadata?.License?.value))) d = await category(title + 's');
  }
  const works = (d.query?.pages || []).map(w => {
    const info = w.imageinfo?.[0], meta = info?.extmetadata;
    if (!meta || !/^image\/(png|jpeg|webp)$/.test(info.mime) || !trusted(info.url, ['upload.wikimedia.org'])) return;
    const code = meta.License?.value;
    const pd = (code === 'pd' || meta.LicenseShortName?.value === 'Public domain') && meta.Copyrighted?.value === 'False';
    const license = ['cc-zero','cc0'].includes(code) ? 'CC0' : pd ? 'PDM' : null;
    if (!license) return;
    const thumbnail = preview(new URL(info.url));
    return { key: 'commons-' + w.pageid, source: 'wikimedia', title: w.title, license,
      artist: meta.Artist?.value?.replace(/<[^>]+>/g, '').trim(), url: info.descriptionurl,
      image: info.url, thumbnail, alternative: thumbnail?.replace('/330px-', '/1920px-') };
  });
  return { works, more: Boolean(d.continue?.gsroffset) };
}

const providers = { openverse, wikimedia: commons, met, rijks, wellcome, archive, inat, gbif, phylo };
export const providersList = Object.keys(providers);
export async function searchProvider(source, term, page, signal) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
  const { works, more } = await providers[source](term, page, deadline);
  return { works: works.map(normalize).filter(Boolean), more };
}
