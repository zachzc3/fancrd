import { getLogs, getProfile, getFriends } from '../store.js';
import { VENUES, TEAMS, LEAGUES } from '../data/venues.js';
import { computeStats, communityRating } from '../stats.js';
import { evaluateBadges } from '../badges-engine.js';
import { esc, iconSvg, miniLogo, venueLogos } from '../components/ui.js';
import { hydratePhotos } from '../photos.js';

export function renderRankings(root) {
  const me = getProfile();
  const logs = getLogs();
  const myStats = computeStats(logs);
  const fans = [
    { ...me, stats: { ...myStats, badges: evaluateBadges(logs, me).filter(b => b.earned).length }, isMe: true },
    ...getFriends(),
  ].sort((a, b) => b.stats.venues - a.stats.venues);

  // A league's venues are the ones its teams call home (not stadiums that only hosted a game)
  const topBy = league => VENUES.filter(v => !v.more && v.teams.some(t => TEAMS[t]?.league === league))
    .map(v => ({ v, r: communityRating(v.id) }))
    .sort((a, b) => b.r.avg - a.r.avg).slice(0, 10);

  root.innerHTML = `
  <section class="page-head"><h1>Rankings</h1><p class="muted">Community venue ratings and the fans who've been everywhere. (Sample numbers.)</p>
    <p class="btn-row"><a class="btn btn--ghost" href="#/leaderboards">Leaderboards: who has been everywhere? →</a> <a class="btn btn--ghost" href="#/rivalries">Rivalry polls: who wins the next one? →</a></p></section>
  <div class="rank-grid">
    ${LEAGUES.map(l => `<section class="section rank-col">
      <div class="section__head"><h2>Top ${l.name} venues</h2></div>
      ${(([top]) => top ? `<a class="rank-hero" href="#/venue/${top.v.id}" data-photo="${top.v.id}" style="--c1:${TEAMS[top.v.teams[0]]?.colors[0] || '#333'};--c2:${TEAMS[top.v.teams[0]]?.colors[1] || '#111'}"><span>No. 1 · ${esc(top.v.name)}</span></a>` : '')(topBy(l.id))}
      <ol class="rank-list">${topBy(l.id).map(({ v, r }, i) => `<li><span class="rank">${i + 1}</span>
        ${venueLogos(v)}<a href="#/venue/${v.id}">${esc(v.name)}</a><span class="rank-score">${r.avg.toFixed(1)}</span></li>`).join('')}</ol>
    </section>`).join('')}
    <section class="section rank-col">
      <div class="section__head"><h2>Most venues visited</h2><a href="#/leaderboards">All leaderboards →</a></div>
      <p class="muted small">You and the fans you follow</p>
      <ol class="rank-list">${fans.slice(0, 10).map((f, i) => `<li class="${f.isMe ? 'me' : ''}"><span class="rank">${i + 1}</span>
        <a class="avatar avatar--sm" href="${f.isMe ? '#/profile' : '#/u/' + f.username}" style="--c1:${TEAMS[f.favoriteTeams?.[0]]?.colors[0] || '#e30a0a'}">${iconSvg(f.icon)}</a>
        <a href="${f.isMe ? '#/profile' : '#/u/' + f.username}">${esc(f.displayName)}</a>${miniLogo(f.favoriteTeams?.[0], 'fan-team')}<span class="rank-score">${f.stats.venues}</span></li>`).join('')}</ol>
    </section>
  </div>`;
  hydratePhotos(root);
}
