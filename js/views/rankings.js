import { getLogs, getProfile, getFriends, isSignedIn } from '../store.js';
import { VENUES, TEAMS, LEAGUES } from '../data/venues.js';
import { computeStats, communityRating, byRating } from '../stats.js';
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
    .sort(byRating);
  // A top list needs a few rated venues to mean anything; until then a league's are listed by size
  const MIN_RATED = 3;
  const column = l => {
    const all = topBy(l.id);
    const rated = all.filter(v => communityRating(v.id).reviews);
    const byFans = rated.length >= MIN_RATED;
    const list = (byFans ? rated : all.sort((a, b) => (b.capacity || 0) - (a.capacity || 0))).slice(0, 10);
    const [top] = list;
    return `<section class="section rank-col">
      <div class="section__head"><h2>${byFans ? 'Top' : 'Biggest'} ${l.name} venues</h2></div>
      ${byFans ? '' : '<p class="muted small">By capacity, until more fans rate them</p>'}
      ${top ? `<a class="rank-hero" href="/venue/${top.id}" data-photo="${top.id}" style="--c1:${TEAMS[top.teams[0]]?.colors[0] || '#333'};--c2:${TEAMS[top.teams[0]]?.colors[1] || '#111'}"><span>No. 1 · ${esc(top.name)}</span></a>` : ''}
      <ol class="rank-list">${list.map((v, i) => `<li><span class="rank">${i + 1}</span>
        ${venueLogos(v)}<a href="/venue/${v.id}">${esc(v.name)}</a><span class="rank-score">${byFans ? communityRating(v.id).avg.toFixed(1) : (v.capacity || 0).toLocaleString()}</span></li>`).join('')}</ol>
    </section>`;
  };

  root.innerHTML = `
  <section class="page-head"><h1>Rankings</h1><p class="muted">The biggest venues in every league, and the best once enough fans have rated them.</p>
    <p class="btn-row"><a class="btn btn--ghost" href="/leaderboards">Leaderboards: who has been everywhere? →</a> <a class="btn btn--ghost" href="/rivalries">Rivalry polls: who wins the next one? →</a></p></section>
  <div class="rank-grid">
    ${LEAGUES.map(column).join('')}
    ${isSignedIn() ? `<section class="section rank-col">
      <div class="section__head"><h2>Most venues visited</h2><a href="/leaderboards">All leaderboards →</a></div>
      <p class="muted small">You and the fans you follow</p>
      <ol class="rank-list">${fans.slice(0, 10).map((f, i) => `<li class="${f.isMe ? 'me' : ''}"><span class="rank">${i + 1}</span>
        <a class="avatar avatar--sm" href="${f.isMe ? '/profile' : '/u/' + f.username}" style="--c1:${TEAMS[f.favoriteTeams?.[0]]?.colors[0] || '#e30a0a'}">${iconSvg(f.icon)}</a>
        <a href="${f.isMe ? '/profile' : '/u/' + f.username}">${esc(f.displayName)}</a>${miniLogo(f.favoriteTeams?.[0], 'fan-team')}<span class="rank-score">${f.stats.venues}</span></li>`).join('')}</ol>
    </section>` : `<section class="section rank-col"><div class="section__head"><h2>Most venues visited</h2></div>
      <p class="muted">How many have you been to? Log your games to see where you rank.</p><p><a class="btn btn--primary" href="/join">Create your Fancrd</a></p></section>`}
  </div>`;
  hydratePhotos(root);
}
