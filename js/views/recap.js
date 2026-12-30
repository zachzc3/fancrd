// Year in review ("Fancrd Wrapped"): one year of the fan's games on a single page, with the real
// photos of every venue they went to. #/recap shows the latest year; #/recap/2025 a given one.
import { getLogs, getProfile } from '../store.js';
import { VENUE_BY_ID, TEAMS, milesBetween } from '../data/venues.js';
import { evaluateBadges } from '../badges-engine.js';
import { esc, stars, teamChip, fmtDate, toast, miniLogo } from '../components/ui.js';
import { hydratePhotos } from '../photos.js';
import { badgeTile } from './profile.js';
import { downloadRecapImage } from '../components/share-image.js';

// "KC 27–0 · " with the winner first, or nothing when the score wasn't logged
const finalScore = g => {
  if (g.homeScore == null || g.awayScore == null) return '';
  const [w, hi, lo] = g.homeScore >= g.awayScore ? [g.home, g.homeScore, g.awayScore] : [g.away, g.awayScore, g.homeScore];
  return `${miniLogo(w)} ${esc(TEAMS[w]?.short || '')} ${hi}–${lo} · `;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function renderRecap(root, yearArg) {
  const me = getProfile();
  const all = getLogs().slice().sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
  const years = [...new Set(all.map(l => l.date.slice(0, 4)))].sort().reverse();
  if (!years.length) {
    root.innerHTML = `<section class="empty"><h1>Your year in review</h1><p class="muted">Log a game and your recap starts building itself.</p>
      <p><a class="btn btn--primary" href="#/log">Log a game</a></p></section>`;
    return;
  }
  const year = years.includes(yearArg) ? yearArg : years[0];
  const logs = all.filter(l => l.date.startsWith(year));
  const before = all.filter(l => l.date < `${year}-01-01`);
  const games = logs.filter(l => l.home);
  const seenBefore = new Set(before.map(l => l.venue));
  const venueIds = [...new Set(logs.map(l => l.venue))].filter(id => VENUE_BY_ID[id]);
  const newVenues = venueIds.filter(id => !seenBefore.has(id));
  const states = new Set(venueIds.map(id => VENUE_BY_ID[id].state));
  const teams = new Set(games.flatMap(g => [g.home, g.away]));

  // Miles: there and back from home for each trip (one trip per venue per day)
  const trips = [...new Set(logs.map(l => `${l.date}|${l.venue}`))].map(k => VENUE_BY_ID[k.split('|')[1]]);
  const miles = me.home ? Math.round(trips.reduce((s, v) => s + 2 * milesBetween(me.home, v), 0)) : null;
  const farthest = me.home && trips.length ? trips.reduce((a, b) => (milesBetween(me.home, a) >= milesBetween(me.home, b) ? a : b)) : null;

  // Record of the fan's favorite teams in games they saw
  const favs = me.favoriteTeams || [];
  let w = 0, l = 0;
  games.forEach(g => {
    if (g.homeScore == null || g.awayScore == null) return;
    for (const t of favs) {
      if (t !== g.home && t !== g.away) continue;
      const mine = t === g.home ? g.homeScore : g.awayScore;
      const theirs = t === g.home ? g.awayScore : g.homeScore;
      if (mine > theirs) w++; else if (mine < theirs) l++;
    }
  });

  const best = games.filter(g => g.gameRating).sort((a, b) => b.gameRating - a.gameRating || b.date.localeCompare(a.date))[0];
  const byMonth = {};
  logs.forEach(x => { const m = +x.date.slice(5, 7) - 1; byMonth[m] = (byMonth[m] || 0) + 1; });
  const busiest = Object.entries(byMonth).sort((a, b) => b[1] - a[1])[0];
  const leagueCount = {};
  games.forEach(g => { leagueCount[g.league] = (leagueCount[g.league] || 0) + 1; });
  const teamCount = {};
  games.forEach(g => [g.home, g.away].forEach(t => { if (!favs.includes(t)) teamCount[t] = (teamCount[t] || 0) + 1; }));
  const nemesis = Object.entries(teamCount).sort((a, b) => b[1] - a[1])[0];
  const companions = {};
  logs.forEach(x => (x.with || []).forEach(u => { companions[u] = (companions[u] || 0) + 1; }));
  const buddy = Object.entries(companions).sort((a, b) => b[1] - a[1])[0];

  // Badges earned this year: earned by the end of it but not by the end of the year before
  const had = new Set(evaluateBadges(before, me).filter(b => b.earned).map(b => b.id));
  const newBadges = evaluateBadges([...before, ...logs], me).filter(b => b.earned && !had.has(b.id));

  const stat = (n, label) => `<div class="recap-stat"><b>${typeof n === 'number' ? n.toLocaleString() : n}</b><span>${label}</span></div>`;
  const venue = id => VENUE_BY_ID[id];
  const team = id => TEAMS[id];

  root.innerHTML = `
  <section class="recap-hero">
    <div class="recap-hero__mosaic" aria-hidden="true">
      ${venueIds.slice(0, 6).map(id => `<div data-photo="${id}" style="--c1:${team(venue(id).teams[0])?.colors[0] || '#333'};--c2:${team(venue(id).teams[0])?.colors[1] || '#111'}"></div>`).join('')}
    </div>
    <div class="recap-hero__text">
      <div class="eyebrow">${esc(me.displayName)} · Year in review</div>
      <h1>${year}, <span class="red">Fancrd.</span></h1>
      <p class="lead">${logs.length} ${logs.length === 1 ? 'trip' : 'trips'} to the ballpark, the stadium and the arena. Here's how your season went.</p>
      <div class="recap-years">${years.map(y => `<a href="#/recap/${y}" class="${y === year ? 'on' : ''}">${y}</a>`).join('')}</div>
    </div>
  </section>

  <section class="recap-stats">
    ${stat(games.length, games.length === 1 ? 'Game' : 'Games')}
    ${stat(venueIds.length, venueIds.length === 1 ? 'Venue' : 'Venues')}
    ${stat(newVenues.length, 'First visits')}
    ${stat(teams.size, 'Teams seen')}
    ${stat(states.size, states.size === 1 ? 'State' : 'States')}
    ${miles != null ? stat(miles, 'Miles traveled') : ''}
    ${w + l ? stat(`${w}–${l}`, 'Your teams') : ''}
  </section>

  <div class="recap-grid">
    ${best ? `<a class="recap-card recap-card--wide" href="#/venue/${best.venue}">
      <div class="recap-card__photo" data-photo="${best.venue}"></div>
      <div class="recap-card__body"><span class="eyebrow">Game of the year</span>
        <h2>${teamChip(best.away, { size: 'sm' })} ${esc(team(best.away)?.short || '')} ${best.neutral ? 'vs' : '@'} ${esc(team(best.home)?.short || '')} ${teamChip(best.home, { size: 'sm' })}</h2>
        <p>${finalScore(best)}${esc(venue(best.venue).name)} · ${fmtDate(best.date)}</p>
        ${stars(best.gameRating)}${best.notes ? `<p class="muted">“${esc(best.notes)}”</p>` : ''}</div></a>` : ''}
    ${busiest ? `<div class="recap-card"><span class="eyebrow">Busiest month</span><h2>${MONTHS[busiest[0]]}</h2><p class="muted">${busiest[1]} ${busiest[1] === 1 ? 'trip' : 'trips'}</p></div>` : ''}
    ${farthest ? `<a class="recap-card" href="#/venue/${farthest.id}"><span class="eyebrow">Longest trip</span><h2>${esc(farthest.city)}</h2><p class="muted">${esc(farthest.name)} · ${Math.round(milesBetween(me.home, farthest)).toLocaleString()} mi from home</p></a>` : ''}
    ${Object.keys(leagueCount).length ? `<div class="recap-card"><span class="eyebrow">By league</span>
      <div class="recap-bars">${Object.entries(leagueCount).sort((a, b) => b[1] - a[1]).map(([lg, n]) => `<div><span>${lg}</span><i style="--w:${(n / games.length) * 100}%"></i><b>${n}</b></div>`).join('')}</div></div>` : ''}
    ${nemesis ? `<div class="recap-card"><span class="eyebrow">Most-seen opponent</span><h2>${teamChip(nemesis[0], { size: 'sm' })} ${esc(team(nemesis[0])?.name || '')}</h2><p class="muted">${nemesis[1]} ${nemesis[1] === 1 ? 'time' : 'times'}</p></div>` : ''}
    ${buddy ? `<a class="recap-card" href="#/u/${esc(buddy[0])}"><span class="eyebrow">Game-day partner</span><h2>@${esc(buddy[0])}</h2><p class="muted">${buddy[1]} ${buddy[1] === 1 ? 'game' : 'games'} together</p></a>` : ''}
  </div>

  ${newVenues.length ? `<section class="section">
    <div class="section__head"><h2>New stamps in your passport</h2><span class="muted">${newVenues.length}</span></div>
    <div class="stamp-grid">${newVenues.map(id => {
      const v = venue(id);
      const first = logs.find(x => x.venue === id);
      return `<a class="stamp" href="#/venue/${id}"><div class="stamp__photo" data-photo="${id}" style="--c1:${team(v.teams[0])?.colors[0] || '#333'};--c2:${team(v.teams[0])?.colors[1] || '#111'}"></div>
        <div class="stamp__text"><b>${esc(v.name)}</b><small>${esc(v.city)}, ${esc(v.state)} · ${fmtDate(first.date)}</small></div></a>`;
    }).join('')}</div>
  </section>` : ''}

  ${newBadges.length ? `<section class="section">
    <div class="section__head"><h2>Badges earned in ${year}</h2><a href="#/passport">Passport →</a></div>
    <div class="badge-row">${newBadges.map(badgeTile).join('')}</div>
  </section>` : ''}

  <div class="recap-share">
    <button type="button" class="btn btn--primary" data-image>Download my ${year} card</button>
    <button type="button" class="btn btn--ghost" data-share>Share a link</button>
    <a class="btn btn--ghost" href="#/log">Log another game</a>
  </div>`;

  hydratePhotos(root);
  const cardArgs = () => ({
    name: me.displayName, year,
    stats: [[games.length, 'Games'], [venueIds.length, 'Venues'], [newVenues.length, 'First visits'], [teams.size, 'Teams seen'],
      [states.size, states.size === 1 ? 'State' : 'States'], miles != null ? [miles.toLocaleString(), 'Miles'] : [`${w}–${l}`, 'Your teams']],
    venueIds: [...newVenues, ...venueIds.filter(id => !newVenues.includes(id))],
    newVenues,
    highlight: best ? `${TEAMS[best.away]?.short || ''} ${best.neutral ? 'vs' : '@'} ${TEAMS[best.home]?.short || ''} · ${venue(best.venue).name}` : '',
  });
  if (location.hash.includes('?card')) {
    const box = document.createElement('div');
    box.className = 'card-preview';
    root.prepend(box);
    downloadRecapImage({ ...cardArgs(), preview: box });
  }
  root.querySelector('[data-image]').addEventListener('click', async e => {
    e.target.disabled = true;
    const label = e.target.textContent;
    e.target.textContent = 'Making your card…';
    try {
      await downloadRecapImage(cardArgs());
    } catch { toast('Couldn’t make the image. Please try again.'); }
    e.target.disabled = false;
    e.target.textContent = label;
  });
  root.querySelector('[data-share]').addEventListener('click', async () => {
    const text = `My ${year} on Fancrd: ${games.length} games, ${venueIds.length} venues${newVenues.length ? `, ${newVenues.length} new` : ''}${w + l ? `, my teams went ${w}–${l}` : ''}. #FancrdIt`;
    const url = 'https://fancrd.com/';
    try {
      if (navigator.share) await navigator.share({ title: `My ${year} on Fancrd`, text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); toast('Copied. Paste it anywhere.'); }
    } catch { /* closed the share sheet */ }
  });
}
