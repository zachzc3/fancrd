import { getLogs, getVenueRatings, addVenueRating, removeVenueRating, isSignedIn } from '../store.js';
import { VENUES, VENUE_BY_ID, TEAMS, LEAGUES, venueLeagues, milesBetween } from '../data/venues.js';
import { communityRating, byRating } from '../stats.js';
import { esc, stars, teamChip, fmtDate, openModal, closeModal, bindStars, toast, miniLogo, miniMatchup } from '../components/ui.js';
import { ticketStub, bindStubs, RATING_FIELDS, venueRatingFields, bindVenueRating, missingOverall, MISSING_OVERALL } from '../components/stub.js';
import { venueBrowser, inPlace } from '../components/venue-map.js';
import { venueCard } from '../components/venue-card.js';
import { nearMeSection, bindNearMe } from '../components/near-me.js';
import { hydratePhotos, venueSummary } from '../photos.js';
import { RIVALRIES } from '../data/rivalries.js';
import { rivalryCard, bindRivalries, rivalryVenue } from './rivalries.js';
import { plansSection, bindPlans } from '../components/plans.js';
import { bucketProgress, listsWithVenue } from '../data/bucket-lists.js';
import { bucketRow } from '../components/bucket.js';

// The bucket lists this stadium counts toward, with the fan's progress on each
function bucketOnVenue(v) {
  const ids = new Set(listsWithVenue(v.id).map(l => l.id));
  if (!ids.size) return '';
  const rows = bucketProgress(getLogs()).filter(p => ids.has(p.id));
  return `<section class="section"><div class="section__head"><h2>Bucket lists</h2><a href="/bucket-lists">All lists →</a></div>
    <p class="muted small">A visit here counts toward ${rows.length === 1 ? 'this list' : `these ${rows.length} lists`}.</p>
    <div class="bucket-rows">${rows.map(p => bucketRow(p)).join('')}</div></section>`;
}

export function renderVenues(root) {
  const visited = new Set(getLogs().map(l => l.venue));
  const state = { league: 'all', q: '', sort: 'rating', show: 'all', place: { state: null, city: null }, limit: 48 };

  root.innerHTML = `
  <section class="page-head">
    <h1>Venues</h1>
    <p class="muted">${VENUES.length.toLocaleString()} venues across the NFL, college football, MLB, the NBA and the NHL.</p>
  </section>
  <section class="section venue-browse" data-browser></section>
  ${nearMeSection()}
  <div class="filters">
    <input type="search" placeholder="Filter by name or city" data-k="q" aria-label="Filter venues">
    <select data-k="league" aria-label="League"><option value="all">All leagues</option>${LEAGUES.map(l => `<option value="${l.id}">${l.name}</option>`).join('')}</select>
    <select data-k="show" aria-label="Visited"><option value="all">Visited + not</option><option value="visited">Visited</option><option value="unvisited">Not visited</option></select>
    <select data-k="sort" aria-label="Sort"><option value="rating">Top rated</option><option value="capacity">Biggest</option><option value="name">A–Z</option></select>
  </div>
  <p class="muted small" data-note>Showing featured venues. Pick a state or search to see all of them.</p>
  <div class="venue-grid" id="venue-grid"></div>
  <div class="center"><button type="button" class="btn btn--ghost" data-more hidden>Show more</button></div>`;

  bindNearMe(root);
  const grid = root.querySelector('#venue-grid');
  const note = root.querySelector('[data-note]');
  const more = root.querySelector('[data-more]');
  more.addEventListener('click', () => { state.limit += 48; draw(); });
  venueBrowser(root.querySelector('[data-browser]'), { onChange: p => { state.place = p; state.limit = 48; draw(); } });
  const draw = () => {
    const q = state.q.toLowerCase();
    // Until a state or a search narrows it down, show the featured venues rather than all of them
    const narrowed = q || state.place.state || state.show === 'visited';
    const list = VENUES
      .filter(v => narrowed || !v.more)
      .filter(v => inPlace(v, state.place))
      .filter(v => state.league === 'all' || venueLeagues(v).includes(state.league))
      .filter(v => state.show === 'all' || (state.show === 'visited') === visited.has(v.id))
      .filter(v => !q || `${v.name} ${v.city} ${v.state}`.toLowerCase().includes(q))
      .sort((a, b) => state.sort === 'name' ? a.name.localeCompare(b.name)
        : state.sort === 'capacity' ? (b.capacity || 0) - (a.capacity || 0)
        : byRating(a, b));
    // Draw in pages so a whole state's list doesn't fetch hundreds of photos at once
    const shown = list.slice(0, state.limit);
    grid.innerHTML = shown.map(v => venueCard(v, { visited: visited.has(v.id) })).join('') || '<p class="muted">No venues match.</p>';
    more.hidden = list.length <= state.limit;
    more.textContent = `Show more (${(list.length - state.limit).toLocaleString()} left)`;
    hydratePhotos(grid);
    note.hidden = !!narrowed;
  };
  root.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => { state[el.dataset.k] = el.value; state.limit = 48; draw(); }));
  draw();
}

export function renderVenue(root, id) {
  const v = VENUE_BY_ID[id];
  if (!v) { root.innerHTML = '<section class="empty"><h1>Venue not found</h1><p><a href="/venues">All venues</a></p></section>'; return; }
  const mine = getLogs().filter(l => l.venue === id);
  const r = communityRating(id);

  root.innerHTML = `
  <section class="venue-banner" data-photo="${v.id}" style="--c1:${TEAMS[v.teams[0]]?.colors[0] || '#3a3a3a'};--c2:${TEAMS[v.teams[0]]?.colors[1] || '#1d1d1d'}">
    <div class="venue-banner__text">
      <div class="eyebrow">${venueLeagues(v).join(' · ')}${v.former ? ' · Former home' : ''}</div>
      <h1>${esc(v.name)}</h1>
    </div>
    <div class="venue-banner__credit" data-credit></div>
  </section>
  <section class="venue-hero">
    <div>
      <p class="muted">${[`${esc(v.city)}, ${esc(v.state)}`, v.capacity && `Capacity ${v.capacity.toLocaleString()}`,
        v.surface && (v.surface === 'turf' ? 'Artificial turf' : 'Natural grass')].filter(Boolean).join(' · ')}</p>
      <div class="fav-teams">${v.teams.map(t => `${teamChip(t)} <span class="team-name">${esc(TEAMS[t].name)}</span>`).join('')}</div>
      ${v.former ? '' : v.teams.slice(0, 2).map(t => `<a class="small season-link" href="/season?league=${TEAMS[t].league}&team=${t}">${miniLogo(t)} Check off a whole ${esc(TEAMS[t].name)} season →</a>`).join(' ')}
      <div class="hero__cta">
        <a class="btn btn--primary" href="/log?venue=${v.id}">Log a game here</a>
        <a class="btn btn--ghost" href="/log?venue=${v.id}&visit=1">Just log the visit</a>
        <a class="btn btn--ghost" href="/plan?venue=${v.id}">I'm planning to go</a>
      </div>
    </div>
    <div class="score-box">
      ${r.reviews ? `<div class="score-box__big">${r.avg.toFixed(1)}</div>${stars(r.avg)}
      <div class="muted small">Rated by ${r.reviews} fan${r.reviews === 1 ? '' : 's'}</div>
      <div class="ratings">${RATING_FIELDS.filter(([k]) => r[k]).map(([k, label]) => `<div class="rating-row"><span>${label}</span>${stars(r[k])}</div>`).join('')}</div>`
      : `<h2>No ratings yet</h2><p class="muted small">Been here? Be the first to rate the food, seats, parking and transit.</p>
      ${isSignedIn() ? '<button type="button" class="btn btn--primary btn--sm" data-rate>Rate this venue</button>' : '<a class="btn btn--primary btn--sm" href="/join">Create your Fancrd to rate it</a>'}`}
    </div>
  </section>
  <section class="venue-about" data-about hidden></section>
  <section class="section">
    <div class="section__head"><h2>Your visits</h2><span class="muted">${mine.length}</span></div>
    <div class="stub-list">${mine.map(ticketStub).join('') || '<p class="muted">You haven’t logged this venue yet.</p>'}</div>
  </section>
  ${bucketOnVenue(v)}
  ${plansSection({ where: 'venue', venue: v.id })}
  ${myRatings(v, mine)}
  ${rivalriesHere(v)}
  ${nearby(v)}`;
  hydratePhotos(root);
  const rv = root.querySelector('[data-rivalries]');
  if (rv) bindRivalries(rv, rid => {
    const tmp = document.createElement('div');
    tmp.innerHTML = rivalryCard(RIVALRIES.find(r => r.id === rid), { compact: true });
    rv.querySelector(`#r-${rid}`).replaceWith(tmp.firstElementChild);
    hydratePhotos(rv);
  });
  venueSummary(v.id).then(sum => {
    const el = root.querySelector('[data-about]');
    if (!sum || !el || !el.isConnected) return;
    el.innerHTML = `<p>${esc(sum.text)}</p><p class="muted small">From <a href="${esc(sum.url)}" target="_blank" rel="noopener">Wikipedia</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a></p>`;
    el.hidden = false;
  });
  bindStubs(root, lid => getLogs().find(l => l.id === lid));
  bindPlans(root);
  root.querySelectorAll('[data-rate]').forEach(b => b.addEventListener('click', () => rateVenue(v)));
  root.querySelectorAll('[data-unrate]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('Delete this rating?')) return;
    try { await removeVenueRating(b.dataset.unrate); toast('Rating deleted'); } catch (ex) { toast(esc(ex.message || 'Could not delete. Please try again.')); }
  }));
}

// The fan's own ratings of this venue: their average, and every rating in order so they can see
// how their opinion changed
function myRatings(v, visits) {
  const list = getVenueRatings().filter(r => r.venue === v.id);
  const head = `<div class="section__head"><h2>Your ratings</h2>${isSignedIn()
    ? '<button type="button" class="btn btn--ghost btn--sm" data-rate>Rate this venue</button>'
    : '<a class="btn btn--ghost btn--sm" href="/signin">Sign in to rate it</a>'}</div>`;
  if (!list.length) return `<section class="section">${head}<p class="muted">You haven’t rated ${esc(v.name)} yet. Rate it once, or again after each visit to see how your opinion changes.</p></section>`;
  // N/A (-1) and unrated categories don't count toward an average
  const avg = k => { const xs = list.map(r => r[k]).filter(x => x > 0); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0; };
  const game = id => {
    const l = visits.find(x => x.id === id);
    return l ? (l.home ? miniMatchup(l) : 'Stadium visit') : '';
  };
  const rows = list.map((r, i) => {
    const prev = list[i - 1];
    const trend = !prev || prev.overall === r.overall ? ''
      : r.overall > prev.overall ? '<span class="trend-up" title="Higher than your rating before">▲</span>' : '<span class="trend-down" title="Lower than your rating before">▼</span>';
    return `<li><span class="muted">${fmtDate(r.date)}</span>${stars(r.overall)}<span>${trend} ${r.logId ? `After ${game(r.logId)}` : '<span class="muted">Rated on its own</span>'}</span>
      ${!r.logId && isSignedIn() ? `<button type="button" class="link small" data-unrate="${r.id}">Delete</button>` : '<span></span>'}
      ${r.note ? `<p class="rating-note-text">${esc(r.note)}</p>` : ''}</li>`;
  }).reverse().join('');
  return `<section class="section">${head}
    <div class="my-ratings">
      <div class="my-ratings__avg"><div class="big">${avg('overall').toFixed(1)}</div>${stars(avg('overall'))}
        <div class="muted small">Your average over ${list.length} rating${list.length === 1 ? '' : 's'}</div>
        <div class="ratings">${RATING_FIELDS.filter(([k]) => avg(k)).map(([k, label]) => `<div class="rating-row"><span>${label}</span>${stars(avg(k))}</div>`).join('')}</div></div>
      <ol class="rating-history">${rows}</ol>
    </div></section>`;
}

function rateVenue(v) {
  const today = new Date().toISOString().slice(0, 10);
  const rating = {};
  openModal(`<div class="form"><h2>Rate ${esc(v.name)}</h2>
    <p class="muted small">Your ratings stay in order, so you can see how your opinion changes over time.</p>
    <label class="field"><span>Date</span><input type="date" name="date" value="${today}" max="${today}"></label>
    <div class="ratings">${venueRatingFields(rating)}</div>
    <p class="err" data-err></p>
    <div class="actions"><button type="button" class="btn btn--primary" data-save>Save rating</button></div></div>`, {
    onMount: m => {
      bindStars(m, (k, n) => { rating[k] = n; });
      bindVenueRating(m, rating);
      m.querySelector('[data-save]').addEventListener('click', async e => {
        const date = m.querySelector('[name=date]').value || today;
        if (!rating.overall) { m.querySelector('[data-err]').textContent = missingOverall(rating) ? MISSING_OVERALL : 'Give it an overall star rating.'; return; }
        if (date > today) { m.querySelector('[data-err]').textContent = 'That date is in the future.'; return; }
        e.target.disabled = true;
        try { await addVenueRating({ venue: v.id, date, ...rating }); } catch (ex) { m.querySelector('[data-err]').textContent = ex.message || 'Could not save. Please try again.'; e.target.disabled = false; return; }
        closeModal();
        toast(`Rated ${esc(v.name)} ${rating.overall}★`);
      });
    },
  });
}

// The closest other venues, current ones only: a road-trip starter
// Rivalry polls for the teams that play here (and neutral-site rivalries held here)
function rivalriesHere(v) {
  const list = RIVALRIES.filter(r => rivalryVenue(r)?.id === v.id || (!v.former && (v.teams.includes(r.a) || v.teams.includes(r.b))));
  if (!list.length) return '';
  return `<section class="section">
    <div class="section__head"><h2>Rivalry ${list.length > 1 ? 'polls' : 'poll'}</h2><a href="/rivalries">All rivalries →</a></div>
    <div class="rivalry-grid rivalry-grid--home" data-rivalries>${list.map(r => rivalryCard(r, { compact: true })).join('')}</div>
  </section>`;
}

function nearby(v) {
  if (v.lat == null) return '';
  const visited = new Set(getLogs().map(l => l.venue));
  // Current home venues only, and one entry per place (old names of a venue share its coordinates)
  const list = [];
  VENUES.filter(x => x.id !== v.id && x.name !== v.name && !x.former && x.teams.length && x.lat != null)
    .map(x => ({ x, mi: milesBetween(v, x) }))
    .sort((a, b) => a.mi - b.mi)
    .forEach(c => { if (list.length < 4 && c.mi > 0.15 && list.every(o => milesBetween(o.x, c.x) > 0.15)) list.push(c); });
  if (!list.length) return '';
  return `<section class="section">
    <div class="section__head"><h2>Nearby venues</h2><span class="muted">Make a road trip of it</span></div>
    <div class="venue-grid">${list.map(({ x, mi }) => venueCard(x, { visited: visited.has(x.id), extra: ` · ${mi < 1 ? 'next door' : Math.round(mi).toLocaleString() + ' mi'}` })).join('')}</div>
  </section>`;
}
