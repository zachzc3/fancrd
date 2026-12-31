// Real venue photos from Wikipedia and Wikimedia Commons, freely licensed only, with credits.
//
// Order for each venue:
//   1. A photo saved in LOCAL_PHOTOS (js/data/local-photos.js), for any venue whose photo
//      is stored in the repo itself, so the site needs no outside lookups for it
//   2. A file pinned by hand in PHOTO_FILES
//   3. The lead image of the venue's Wikipedia article (free licences only)
//   4. The image Wikidata marks as the venue's photo (property P18)
//   5. If the article name doesn't match, the article nearest the venue's coordinates
// Every photo keeps its author, licence and file page so the credit line can link back to it.
// Lookups run in the visitor's browser and are cached in localStorage for two weeks.

import { VENUE_BY_ID, VENUES } from './data/venues.js';
import { WIKI_TITLES, PHOTO_FILES, NO_PHOTO, LOCAL_PHOTOS } from './data/venue-photos.js';
import { esc } from './components/ui.js';

const WP = 'https://en.wikipedia.org/w/api.php';
const WD = 'https://www.wikidata.org/w/api.php';
const CACHE_KEY = 'fancrd.venuePhotos.v5';
const CACHE_DAYS = 14;
const WIDTH = 1280;
// Files that are rarely a photo of the venue itself
const NOT_A_PHOTO = /\.(svg|gif|tiff?)$|logo|wordmark|seal|locator|location|map\b|_map|diagram|seating|plan\b|chart|ticket|flag_of|coat_of_arms|signature/i;

let cache = {};
try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch { cache = {}; }
const fresh = e => e && Date.now() - e.t < CACHE_DAYS * 864e5;
const save = () => { try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* storage full or blocked */ } };

// POST, so a batch of long file names can't make the address too long for the server
const api = async (url, params, tries = 3) => {
  const body = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  const res = await fetch(`${url}?origin=*`, { method: 'POST', body, headers: { 'Api-User-Agent': 'Fancrd/1.0 (https://fancrd.com)' } });
  if ((res.status === 429 || res.status >= 500) && tries > 1) {
    await new Promise(r => setTimeout(r, 1500));
    return api(url, params, tries - 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};
// Runs fn over items, at most n at a time
const pool = async (items, n, fn) => {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => { while (queue.length) await fn(queue.shift()); }));
};
const chunks = (xs, n) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const titleOf = v => WIKI_TITLES[v.id] || v.name;
const stripHtml = html => {
  const d = document.createElement('div');
  d.innerHTML = html || '';
  return d.textContent.replace(/\s+/g, ' ').trim();
};
const okFile = f => f && !NOT_A_PHOTO.test(f);
// Commons author fields sometimes carry an e-mail address or "Photo by"; credit the name only
export const cleanAuthor = a => (a || '')
  .replace(/\S+@\S+\.\w+/g, '')
  .replace(/\b(contact|e-?mail|mail)\s*:?/gi, '')
  .replace(/^\s*(photo(graph)?|picture|image)(\s+(taken\s+)?by|\s*:)\s*/i, '')
  .replace(/[\s,;:()-]+$/, '').replace(/\s+/g, ' ').trim() || 'Unknown author';

// Synchronous: the photo if it is already known, else null
export function venuePhoto(id) {
  const v = VENUE_BY_ID[id];
  if (!v) return null;
  const p = LOCAL_PHOTOS[v.id] || (fresh(cache[v.id]) ? cache[v.id].p : null);
  return p && { ...p, author: cleanAuthor(p.author) };
}

const pending = new Map();
// Looks up every venue in ids that isn't known yet; resolves when they're all done
export function loadVenuePhotos(ids) {
  const want = [...new Set(ids.map(id => VENUE_BY_ID[id]?.id).filter(Boolean))]
    .filter(id => !LOCAL_PHOTOS[id] && !NO_PHOTO.includes(id) && !fresh(cache[id]));
  const todo = want.filter(id => !pending.has(id));
  if (todo.length) {
    const run = lookup(todo.map(id => VENUE_BY_ID[id])).catch(() => {});
    todo.forEach(id => pending.set(id, run));
    run.finally(() => todo.forEach(id => pending.delete(id)));
  }
  return Promise.all(want.map(id => pending.get(id))).then(() => Object.fromEntries(ids.map(id => [id, venuePhoto(id)])));
}

async function lookup(venues) {
  for (const batch of chunks(venues, 40)) {
    try { await lookupBatch(batch); } catch (e) { console.warn('Venue photo lookup failed', e); }
  }
}

async function lookupBatch(batch) {
  {
    const file = {};   // venue id -> Commons file name
    const via = {};    // venue id -> where the pick came from (for /credits?audit)
    const pinned = batch.filter(v => PHOTO_FILES[v.id]);
    pinned.forEach(v => { file[v.id] = PHOTO_FILES[v.id]; via[v.id] = 'pin'; });
    const rest = batch.filter(v => !PHOTO_FILES[v.id]);

    // 1. Wikipedia: article, its Wikidata item and its lead image
    const art = {};    // venue id -> { qid, lead }
    const missed = [];
    if (rest.length) {
      const data = await api(WP, {
        action: 'query', redirects: '1', prop: 'pageprops|pageimages', ppprop: 'wikibase_item|disambiguation',
        piprop: 'name', pilicense: 'free', titles: rest.map(titleOf).join('|'),
      });
      const q = data.query || {};
      const follow = t => {
        for (const n of q.normalized || []) if (n.from === t) t = n.to;
        for (const r of q.redirects || []) if (r.from === t) t = r.to;
        return t;
      };
      const pages = Object.fromEntries((q.pages || []).map(p => [p.title, p]));
      for (const v of rest) {
        const p = pages[follow(titleOf(v))];
        if (!p || p.missing || p.pageprops?.disambiguation !== undefined) missed.push(v);
        else art[v.id] = { qid: p.pageprops?.wikibase_item, lead: p.pageimage, title: p.title };
      }
    }

    // 2. No matching article: the article closest to the venue's coordinates
    await pool(missed.filter(v => v.lat), 3, async v => {
      try {
        const data = await api(WP, {
          action: 'query', generator: 'geosearch', ggscoord: `${v.lat}|${v.lng}`, ggsradius: '1500', ggslimit: '8',
          prop: 'pageprops|pageimages|coordinates', ppprop: 'wikibase_item', piprop: 'name', pilicense: 'free',
        });
        const words = v.name.toLowerCase().split(/\W+/).filter(w => w.length > 3);
        const venueish = /stadium|field|arena|park|center|centre|coliseum|bowl|dome|garden|forum|ballpark|fieldhouse|pavilion|memorial/i;
        const best = (data.query?.pages || [])
          .filter(p => venueish.test(p.title))
          .map(p => ({ p, score: words.filter(w => p.title.toLowerCase().includes(w)).length * 10 - (p.index || 0) }))
          .sort((a, b) => b.score - a.score)[0];
        if (best) art[v.id] = { qid: best.p.pageprops?.wikibase_item, lead: best.p.pageimage, title: best.p.title, geo: true };
      } catch { /* no photo for this one */ }
    });

    // 3. Wikidata's chosen image (property P18), only where the article has no usable lead image,
    //    so a page of venue cards doesn't make one extra request per card
    const qids = [...new Set(Object.values(art).filter(a => !okFile(a.lead)).map(a => a.qid).filter(Boolean))];
    const p18 = {};
    await pool(qids, 4, async q => {
      try {
        const data = await api(WD, { action: 'wbgetclaims', entity: q, property: 'P18' });
        const f = data.claims?.P18?.find(c => c.rank !== 'deprecated')?.mainsnak?.datavalue?.value;
        if (f) p18[q] = f.replace(/ /g, '_');
      } catch { /* fall back to the lead image */ }
    });
    for (const [id, a] of Object.entries(art)) {
      const pick = [a.lead, p18[a.qid]].find(okFile);
      if (pick) { file[id] = pick; via[id] = (a.geo ? 'geo+' : '') + (pick === p18[a.qid] ? 'wikidata' : 'lead'); }
    }

    // 4. Size, author and licence of each chosen file
    const files = [...new Set(Object.values(file))];
    const info = {};
    for (const group of chunks(files, 25)) {
      const data = await api(WP, {
        action: 'query', prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: String(WIDTH),
        iiextmetadatafilter: 'Artist|Credit|LicenseShortName|LicenseUrl|UsageTerms|NonFree',
        titles: group.map(f => 'File:' + f.replace(/_/g, ' ')).join('|'),
      });
      const q = data.query || {};
      const back = {};
      for (const n of q.normalized || []) back[n.to] = n.from;
      for (const p of q.pages || []) {
        const ii = p.imageinfo?.[0];
        if (!ii) continue;
        const m = ii.extmetadata || {};
        const license = m.LicenseShortName?.value || '';
        if (m.NonFree?.value === 'true' || /fair use|non-free/i.test(license)) continue;
        const key = (back[p.title] || p.title).replace(/^File:/, '').replace(/ /g, '_');
        info[key] = {
          src: ii.thumburl || ii.url,
          w: ii.thumbwidth || ii.width,
          h: ii.thumbheight || ii.height,
          author: stripHtml(m.Artist?.value) || stripHtml(m.Credit?.value) || 'Unknown author',
          license: license || 'See file page',
          licenseUrl: m.LicenseUrl?.value || '',
          page: ii.descriptionurl,
        };
      }
    }
    const now = Date.now();
    for (const v of batch) {
      const p = info[(file[v.id] || '').replace(/ /g, '_')];
      cache[v.id] = { t: now, p: p ? { ...p, via: via[v.id] } : null, article: art[v.id]?.title || null };
    }
    save();
  }
}

// A few sentences about the venue from the start of its Wikipedia article (CC BY-SA), cached
// with the photo. Resolves { text, url } or null.
export async function venueSummary(id) {
  const v = VENUE_BY_ID[id];
  if (!v) return null;
  await loadVenuePhotos([v.id]);
  // Venues with a photo in the repo skip the lookup, so their summary gets its own cache entry
  const local = LOCAL_PHOTOS[v.id];
  const e = local ? (fresh(cache['about:' + v.id]) ? cache['about:' + v.id] : (cache['about:' + v.id] = { t: Date.now() })) : cache[v.id];
  if (e && 'summary' in e) return e.summary;
  const title = local?.article || e?.article || (PHOTO_FILES[v.id] ? titleOf(v) : null);
  if (!title) return null;
  try {
    const data = await api(WP, { action: 'query', redirects: '1', prop: 'extracts', exintro: '1', explaintext: '1', exsentences: '3', titles: title });
    const page = data.query?.pages?.[0];
    const text = (page?.extract || '').replace(/\s*\([^)]*\)/, '').trim();
    const summary = text && !page.missing ? { text, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}` } : null;
    if (e) { e.summary = summary; save(); }
    return summary;
  } catch { return null; }
}

// Credit line for a photo: author, licence and a link to the file page
export function photoCredit(p, { short = false } = {}) {
  if (!p) return '';
  const author = esc(p.author.length > 60 ? p.author.slice(0, 57) + '…' : p.author);
  const lic = p.licenseUrl ? `<a href="${esc(p.licenseUrl)}" target="_blank" rel="noopener">${esc(p.license)}</a>` : esc(p.license);
  return short
    ? `<a href="${esc(p.page)}" target="_blank" rel="noopener" title="Photo: ${esc(p.author)}, ${esc(p.license)}">Photo: ${author}</a>`
    : `Photo: <a href="${esc(p.page)}" target="_blank" rel="noopener">${author}</a> · ${lic} · via Wikimedia Commons`;
}

// Fills every element in root with data-photo="<venue id>": sets its background photo and, inside
// it, any [data-credit] element with the credit line
// Wikimedia serves thumbnails at set widths, so a small card can ask for a smaller file
const STEPS = [330, 500, 960, 1280];
export function sizedSrc(src, cssWidth) {
  // Photos kept in the repo come in two widths
  if (src.startsWith('/img/venues/')) return cssWidth && cssWidth * Math.min(window.devicePixelRatio || 1, 2) <= 520 ? src.replace('.webp', '-s.webp') : src;
  const m = /\/thumb\/.+\/(\d+)px-[^/]+$/.exec(src);
  if (!m || !cssWidth) return src;
  const need = cssWidth * Math.min(window.devicePixelRatio || 1, 2);
  const w = STEPS.find(s => s >= need) || 1280;
  return w >= +m[1] ? src : src.replace(/\/(\d+)px-([^/]+)$/, `/${w}px-$2`);
}

// Paints one element once its photo is known; tries the full-size file, then once more, if a smaller one fails
function paintOne(el) {
  const p = venuePhoto(el.dataset.photo);
  if (!p || el.classList.contains('has-photo') || el.dataset.loading) return;
  el.dataset.loading = '1';
  const tries = [sizedSrc(p.src, el.clientWidth), p.src, p.src].filter((s, i, a) => i === 2 || a.indexOf(s) === i);
  const attempt = i => {
    if (i >= tries.length) { delete el.dataset.loading; return; }
    const img = new Image();
    img.onload = () => {
      el.style.setProperty('--photo', `url("${tries[i].replace(/"/g, '%22')}")`);
      el.classList.add('has-photo');
      delete el.dataset.loading;
      const c = el.querySelector('[data-credit]') || el.closest('.photo-card')?.querySelector('[data-credit]');
      if (c) c.innerHTML = photoCredit(p, { short: c.dataset.credit === 'short' });
    };
    img.onerror = () => setTimeout(() => attempt(i + 1), i ? 2000 : 0);
    img.src = tries[i];
  };
  attempt(0);
}

// Fills every [data-photo] element under root. Photos load as they scroll near the screen.
const seen = new WeakSet();
const observer = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    seen.add(e.target);
    observer.unobserve(e.target);
    paintOne(e.target);
  }), { rootMargin: '400px 0px' })
  : null;
export function hydratePhotos(root) {
  const els = [...root.querySelectorAll('div[data-photo], a[data-photo], section[data-photo]')];
  if (!els.length) return;
  els.forEach(el => observer ? observer.observe(el) : seen.add(el));
  const paint = () => els.forEach(el => { if (seen.has(el)) paintOne(el); });
  paint();
  loadVenuePhotos(els.map(el => el.dataset.photo)).then(paint);
}

// Every photo found so far, for the credits page
export function knownPhotos() {
  return VENUES.map(v => ({ v, p: venuePhoto(v.id) })).filter(x => x.p);
}
