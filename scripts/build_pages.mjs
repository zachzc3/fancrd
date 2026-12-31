// Writes a real HTML file for every fixed page and venue, so each address loads directly, shows
// up in search and has its own title in link previews. The page then hands over to js/main.js.
// Everything comes from index.html (the shell) and js/data. Run after changing either, or the
// legal pages:  node scripts/build_pages.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VENUES, TEAMS, venueLeagues } from '../js/data/venues.js';
import { PRIVACY, TERMS } from '../js/views/legal.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://fancrd.com';
const shell = readFileSync(join(ROOT, 'index.html'), 'utf8');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function swap(html, re, to) {
  if (!re.test(html)) throw new Error(`index.html no longer matches ${re}`);
  return html.replace(re, () => to);
}
function page(path, { title, description, body, index = true }) {
  const url = SITE + path;
  let h = swap(shell, /<title>[^<]*<\/title>/, `<title>${esc(title)} · Fancrd</title>`);
  h = swap(h, /<meta name="description"[^>]*>/, `<meta name="description" content="${esc(description)}">`);
  h = swap(h, /<link rel="canonical"[^>]*>/, index ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">');
  h = swap(h, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)} · Fancrd">`);
  h = swap(h, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(description)}">`);
  h = swap(h, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}">`);
  return swap(h, /<main id="app" class="wrap">[\s\S]*?<\/main>/, `<main id="app" class="wrap">${body}</main>`);
}
const simple = (title, text) => `<section class="page-head"><h1>${esc(title)}</h1><p class="muted">${esc(text)}</p></section>`;
const list = xs => (xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

const byName = [...VENUES].sort((a, b) => a.name.localeCompare(b.name));
const venueList = `<ul class="plain-list">${byName.map(v => `<li><a href="/venue/${v.id}">${esc(v.name)}</a>, ${esc(v.city)}, ${esc(v.state)}</li>`).join('')}</ul>`;

// [path, title, description, in search?, body]
const PAGES = [
  ['/venues', 'Venues', `${VENUES.length} stadiums, ballparks and arenas across the NFL, college football, MLB, the NBA and the NHL. Find the ones you've been to.`, true, venueList],
  ['/rankings', 'Rankings', 'The biggest and best-rated stadiums, ballparks and arenas in the NFL, college football, MLB, the NBA and the NHL.', true],
  ['/season', 'Log a whole season', 'Pick a team and season, then check off every game you were at. No account needed to try it.', true],
  ['/badges', 'Badges', 'Every Fancrd badge, from your first win to the ones almost nobody earns.', true],
  ['/bucket-lists', 'Bucket lists', 'Every stadium in a league, conference or division: see the lists and work through them one venue at a time.', true],
  ['/rivalries', 'Rivalries', 'Pick a side in the great rivalries of football, baseball, basketball and hockey.', true],
  ['/join', 'Create your Fancrd', 'Make a free Fancrd and log every game you\'ve been to.', true],
  ['/credits', 'Credits', 'The photographers and data sources behind Fancrd.', true],
  ['/privacy', 'Privacy', 'What Fancrd saves, who can see it and how to remove it.', true, PRIVACY],
  ['/terms', 'Terms', 'The terms for using Fancrd.', true, TERMS],
  // Sample or personal pages: they need to load, but don't belong in search
  ...[['/profile', 'Profile'], ['/passport', 'Passport'], ['/recap', 'Year in review'], ['/compare', 'Fan vs. fan'], ['/leaderboards', 'Leaderboards'],
    ['/log', 'Log your games'], ['/plan', 'Planning to go'], ['/signin', 'Sign in']]
    .map(([p, t]) => [p, t, 'Your digital fan passport: log every game, rate every venue, collect every badge.', false, '']),
];
for (const [path, title, description, index, extra] of PAGES) {
  const body = extra?.startsWith('<article') ? extra : index ? simple(title, description) + (extra || '') : '';
  writeFileSync(join(ROOT, path.slice(1) + '.html'), page(path, { title, description, body, index }));
}

const dir = join(ROOT, 'venue');
mkdirSync(dir, { recursive: true });
for (const f of readdirSync(dir)) if (f.endsWith('.html') && !VENUES.some(v => `${v.id}.html` === f)) rmSync(join(dir, f));
for (const v of VENUES) {
  const teams = v.teams.map(t => TEAMS[t].name);
  const place = `${v.city}, ${v.state}`;
  const facts = [v.capacity && `Capacity ${v.capacity.toLocaleString('en-US')}`, v.surface && (v.surface === 'turf' ? 'Artificial turf' : 'Natural grass')].filter(Boolean);
  const home = teams.length ? ` ${v.former ? 'Former home' : 'Home'} of the ${list(teams)}.` : '';
  const description = `${v.name} in ${place}.${home}${v.capacity ? ` ${facts[0]}.` : ''} Log your visits and rate it on Fancrd.`;
  const body = `<section class="page-head"><div class="eyebrow">${esc(venueLeagues(v).join(' · '))}</div><h1>${esc(v.name)}</h1>
    <p class="muted">${esc([place, ...facts].join(' · '))}</p>${home ? `<p>${esc(home.trim())}</p>` : ''}
    <p><a href="/venues">All venues</a></p></section>`;
  writeFileSync(join(dir, `${v.id}.html`), page(`/venue/${v.id}`, { title: `${v.name}, ${place}`, description, body }));
}

// GitHub Pages serves 404.html for any other address; main.js then draws fan profiles and the like
writeFileSync(join(ROOT, '404.html'), page('/', { title: 'Fancrd', description: 'Your digital fan passport.', body: '', index: false }).replace('<title>Fancrd · Fancrd</title>', '<title>Fancrd</title>'));

const urls = ['/', ...PAGES.filter(p => p[3]).map(p => p[0]), ...VENUES.map(v => `/venue/${v.id}`)];
writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`${PAGES.length} pages, ${VENUES.length} venues, ${urls.length} addresses in the sitemap`);
