// Leaderboards: most stadiums, bucket lists finished, streaks and events, for everyone or the fans you follow.
import { navigate } from '../router.js';
import { fetchLeaderboardFans, getProfile, isSignedIn } from '../store.js';
import { TEAMS } from '../data/venues.js';
import { BOARDS, boardStats, rankBoard } from '../leaderboards.js';
import { esc, iconSvg, miniLogo } from '../components/ui.js';

const TOP = 10;
const SCOPES = [['everyone', 'Everyone'], ['following', 'Fans you follow']];

const fanLink = e => (e.isMe ? '/profile' : `/u/${encodeURIComponent(e.fan.username)}`);

function row(e, board) {
  return `<li class="${e.isMe ? 'me' : ''}"><span class="rank">${e.rank}</span>
    <a class="avatar avatar--sm" href="${fanLink(e)}" style="--c1:${TEAMS[e.fan.favoriteTeams?.[0]]?.colors[0] || '#e30a0a'}">${iconSvg(e.fan.icon)}</a>
    <a href="${fanLink(e)}">${esc(e.isMe && isSignedIn() ? 'You' : e.fan.displayName)}</a>${miniLogo(e.fan.favoriteTeams?.[0], 'fan-team')}
    <span class="rank-score">${e.value}<small> ${board.unit(e.value)}</small></span></li>`;
}

function boardCard(entries, board) {
  const ranked = rankBoard(entries, board);
  const mine = ranked.find(e => e.isMe);
  const top = ranked.slice(0, TOP);
  const youBelow = mine && !top.includes(mine);
  return `<section class="section rank-col lb-board" id="board-${board.id}">
    <div class="section__head"><h2>${esc(board.name)}</h2></div>
    <p class="muted small lb-about">${esc(board.about)}</p>
    ${top.length
      ? `<ol class="rank-list">${top.map(e => row(e, board)).join('')}</ol>
        ${youBelow ? `<ol class="rank-list lb-you">${row(mine, board)}</ol>` : ''}
        ${mine ? '' : `<p class="muted small lb-none">${isSignedIn() ? 'You’re not on this board yet.' : ''}</p>`}`
      : '<p class="muted">Nobody here yet.</p>'}
  </section>`;
}

export function renderLeaderboards(root) {
  const params = new URLSearchParams(location.search);
  const scope = params.get('scope') === 'following' ? 'following' : 'everyone';
  const signedIn = isSignedIn();
  const me = getProfile();

  root.innerHTML = `
  <section class="page-head"><span class="eyebrow">Rankings</span><h1>Leaderboards</h1>
    <p class="muted">${signedIn ? 'Every public Fancrd, ranked. Private profiles stay off the boards.' : 'Sample fans for now. Create your Fancrd to see where you rank.'}</p></section>
  ${signedIn ? `<div class="seg lb-scope" role="group" aria-label="Who to rank">${SCOPES.map(([id, label]) =>
    `<button type="button" data-scope="${id}" class="${id === scope ? 'on' : ''}" aria-pressed="${id === scope}">${label}</button>`).join('')}</div>` : ''}
  ${signedIn && me.isPrivate ? '<p class="muted small">Your profile is private, so only you see yourself on these boards.</p>' : ''}
  <div id="boards"><p class="muted pad">Loading…</p></div>
  ${signedIn ? '' : '<a class="next-up" href="/join"><span class="eyebrow">See where you rank</span><b>Create your own Fancrd →</b></a>'}`;

  root.querySelectorAll('[data-scope]').forEach(b => b.addEventListener('click', () => {
    navigate(b.dataset.scope === 'following' ? '/leaderboards?scope=following' : '/leaderboards');
  }));

  let cancelled = false;
  fetchLeaderboardFans(scope)
    .then(fans => {
      if (cancelled) return;
      const entries = fans.map(f => ({ ...f, stats: boardStats(f.fan, f.logs) }));
      const el = root.querySelector('#boards');
      el.innerHTML = `<div class="rank-grid lb-grid">${BOARDS.map(b => boardCard(entries, b)).join('')}</div>
        ${fans.truncated ? '<p class="muted small">Fancrd has grown past what this page can count at once, so the boards may be missing some games.</p>' : ''}`;
    })
    .catch(() => {
      if (!cancelled) root.querySelector('#boards').innerHTML = '<p class="muted">Couldn’t load the leaderboards. Please try again.</p>';
    });
  return () => { cancelled = true; };
}
