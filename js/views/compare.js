// Fan vs. fan: your profile next to a friend's.
import { navigate } from '../router.js';
import { getLogs, getProfile, getFriends, getSampleFan, getSampleFanLogs, sampleFansWithLogs, fetchFan, isSignedIn } from '../store.js';
import { VENUE_BY_ID } from '../data/venues.js';
import { computeStats } from '../stats.js';
import { evaluateBadges } from '../badges-engine.js';
import { bucketProgress } from '../data/bucket-lists.js';
import { esc, teamChip, miniLogo, venueLogos } from '../components/ui.js';
import { fancrdCard, bindCards } from '../components/card.js';
import { ticketStub, bindStubs } from '../components/stub.js';
import { badgeArt } from '../components/badge-art.js';

const firstName = p => (p.displayName || p.username).split(' ')[0];

// Everything the page compares, worked out from one fan's logs
function summarize(profile, logs) {
  const stats = computeStats(logs);
  const badges = evaluateBadges(logs, { ...profile, following: profile.following || [] }).filter(b => b.earned);
  const buckets = bucketProgress(logs);
  const states = new Set(logs.map(l => VENUE_BY_ID[l.venue]?.state).filter(Boolean));
  const leagues = new Set(logs.map(l => l.league).filter(Boolean));
  return { profile, logs, stats, badges, buckets, states, leagues, venues: new Set(logs.map(l => l.venue)) };
}

// Same venue on the same day means the same game, so a doubleheader pairs by start time when both have one
const gameKey = l => `${l.date}|${l.venue}`;
function sharedGames(mine, theirs) {
  const keys = new Set(theirs.map(gameKey));
  return mine.filter(l => keys.has(gameKey(l)) && (!l.doubleheader
    || theirs.some(t => gameKey(t) === gameKey(l) && (!t.time || !l.time || t.time === l.time))));
}

function statRow(label, a, b, names) {
  const max = Math.max(a, b, 1);
  const lead = a === b ? 'tie' : a > b ? 'me' : 'them';
  const leader = lead === 'tie' ? 'Tied' : `${names[lead]} +${Math.abs(a - b)}`;
  return `<div class="vs-row vs-row--${lead}">
    <b class="vs-row__n">${a}</b>
    <div class="vs-row__bar vs-row__bar--me"><i style="width:${(a / max) * 100}%"></i></div>
    <div class="vs-row__label">${esc(label)}<small>${esc(leader)}</small></div>
    <div class="vs-row__bar vs-row__bar--them"><i style="width:${(b / max) * 100}%"></i></div>
    <b class="vs-row__n">${b}</b>
  </div>`;
}

const venueLinks = (ids, limit = 12) => {
  const list = [...ids].map(id => VENUE_BY_ID[id]).filter(Boolean).sort((x, y) => x.name.localeCompare(y.name));
  if (!list.length) return '<p class="muted small">None</p>';
  const shown = list.slice(0, limit).map(v => `<li>${venueLogos(v)}<a href="/venue/${v.id}">${esc(v.name)}</a> <small class="muted">${esc(v.city)}</small></li>`).join('');
  return `<ul class="vs-venues">${shown}</ul>${list.length > limit ? `<p class="muted small">and ${list.length - limit} more</p>` : ''}`;
};

const badgeList = list => (list.length
  ? `<div class="vs-badges">${list.map(b => `<div class="vs-badge" title="${esc(b.description)}">${badgeArt(b, { size: 52 })}<span>${esc(b.name)}</span></div>`).join('')}</div>`
  : '<p class="muted small">None</p>');

function draw(root, me, them, { sample }) {
  const names = { me: sample ? firstName(me.profile) : 'You', them: firstName(them.profile) };
  const together = sharedGames(me.logs, them.logs);
  const bothVenues = [...me.venues].filter(v => them.venues.has(v));
  const onlyMe = [...me.venues].filter(v => !them.venues.has(v));
  const onlyThem = [...them.venues].filter(v => !me.venues.has(v));
  const theirBadges = new Set(them.badges.map(b => b.id));
  const myBadges = new Set(me.badges.map(b => b.id));
  const rows = [
    ['Events', me.stats.games, them.stats.games],
    ['Venues', me.stats.venues, them.stats.venues],
    ['Teams seen', me.stats.teams, them.stats.teams],
    ['States and provinces', me.states.size, them.states.size],
    ['Leagues', me.leagues.size, them.leagues.size],
    ['Badges', me.badges.length, them.badges.length],
    ['Bucket lists finished', me.buckets.filter(p => p.done).length, them.buckets.filter(p => p.done).length],
  ];
  const wins = { me: 0, them: 0, tie: 0 };
  rows.forEach(([, a, b]) => wins[a === b ? 'tie' : a > b ? 'me' : 'them']++);
  const verdict = wins.me === wins.them
    ? `Dead even: ${wins.me} categories each${wins.tie ? `, ${wins.tie} tied` : ''}.`
    : `${wins.me > wins.them ? names.me : names.them} ${wins.me > wins.them && !sample ? 'lead' : 'leads'} ${Math.max(wins.me, wins.them) === rows.length ? `all ${rows.length}` : `${Math.max(wins.me, wins.them)} of ${rows.length}`} categories.`;
  const buckets = me.buckets.map((p, i) => ({ me: p, them: them.buckets[i] }))
    .filter(x => x.me.have.length || x.them.have.length)
    .sort((x, y) => (y.me.have.length + y.them.have.length) / y.me.venues.length - (x.me.have.length + x.them.have.length) / x.me.venues.length)
    .slice(0, 8);
  const pct = p => (p.have.length / p.venues.length) * 100;

  root.innerHTML = `
  ${sample ? '<a class="next-up" href="/join"><span class="eyebrow">Sample fans</span><b>Create your Fancrd to compare with your friends →</b></a>' : ''}
  <section class="vs-top">
    <div class="vs-side">
      <div class="vs-card">${fancrdCard(me.profile, me.stats)}</div>
      <div class="vs-name"><b>${esc(me.profile.displayName)}</b><small>@${esc(me.profile.username)}</small></div>
      <div class="fav-teams">${(me.profile.favoriteTeams || []).slice(0, 3).map(id => teamChip(id, { size: 'sm' })).join('')}</div>
    </div>
    <div class="vs-mid"><span class="eyebrow">Fan vs. fan</span><h1>${esc(names.me)} vs. ${esc(names.them)}</h1><p class="vs-verdict">${esc(verdict)}</p></div>
    <div class="vs-side">
      <div class="vs-card">${fancrdCard(them.profile, them.stats)}</div>
      <div class="vs-name"><a href="/u/${esc(them.profile.username)}"><b>${esc(them.profile.displayName)}</b></a><small>@${esc(them.profile.username)}</small></div>
      <div class="fav-teams">${(them.profile.favoriteTeams || []).slice(0, 3).map(id => teamChip(id, { size: 'sm' })).join('')}</div>
    </div>
  </section>

  <section class="section">
    <div class="section__head"><h2>Head to head</h2></div>
    <div class="vs-rows">${rows.map(([label, a, b]) => statRow(label, a, b, names)).join('')}</div>
  </section>

  <section class="section">
    <div class="section__head"><h2>Games you both went to</h2><span class="muted">${together.length}</span></div>
    ${together.length
      ? `<div class="stub-list">${together.map(ticketStub).join('')}</div>`
      : `<p class="muted">No games together yet. ${bothVenues.length ? `You've both been to ${bothVenues.length} of the same venue${bothVenues.length > 1 ? 's' : ''}, just not on the same day.` : ''}</p>`}
  </section>

  <section class="section">
    <div class="section__head"><h2>Venues</h2></div>
    <div class="vs-cols">
      <div><h3>Only ${esc(names.me === 'You' ? 'you' : names.me)} <span class="muted">${onlyMe.length}</span></h3>${venueLinks(onlyMe)}</div>
      <div><h3>Both <span class="muted">${bothVenues.length}</span></h3>${venueLinks(bothVenues)}</div>
      <div><h3>Only ${esc(names.them)} <span class="muted">${onlyThem.length}</span></h3>${venueLinks(onlyThem)}</div>
    </div>
  </section>

  <section class="section">
    <div class="section__head"><h2>Badges</h2><a href="/badges">All badges →</a></div>
    <div class="vs-cols">
      <div><h3>Only ${esc(names.me === 'You' ? 'you' : names.me)}</h3>${badgeList(me.badges.filter(b => !theirBadges.has(b.id)))}</div>
      <div><h3>Both</h3>${badgeList(me.badges.filter(b => theirBadges.has(b.id)))}</div>
      <div><h3>Only ${esc(names.them)}</h3>${badgeList(them.badges.filter(b => !myBadges.has(b.id)))}</div>
    </div>
  </section>

  <section class="section">
    <div class="section__head"><h2>Bucket lists</h2><a href="/bucket-lists">All lists →</a></div>
    ${buckets.length ? `<div class="vs-buckets">
      <div class="vs-bucket vs-bucket--head"><span></span><b>${esc(names.me)}</b><b>${esc(names.them)}</b></div>
      ${buckets.map(x => `<a class="vs-bucket" href="/bucket-lists?list=${x.me.id}">
        <span>${esc(x.me.name)}</span>
        <span class="vs-bucket__cell${x.me.have.length > x.them.have.length ? ' vs-bucket__cell--lead' : ''}"><i class="vs-bucket__bar"><i style="width:${pct(x.me)}%"></i></i>${x.me.have.length}/${x.me.venues.length}</span>
        <span class="vs-bucket__cell${x.them.have.length > x.me.have.length ? ' vs-bucket__cell--lead' : ''}"><i class="vs-bucket__bar"><i style="width:${pct(x.them)}%"></i></i>${x.them.have.length}/${x.them.venues.length}</span>
      </a>`).join('')}
    </div>` : '<p class="muted">Neither of you has started a bucket list yet.</p>'}
  </section>`;
  bindCards(root);
  bindStubs(root, id => together.find(l => l.id === id), { editable: false, favorites: me.profile.favoriteTeams });
}

// No one picked yet: the fans you follow, plus the sample fans who have games to compare
function drawPicker(root) {
  const signedIn = isSignedIn();
  const me = getProfile();
  const people = signedIn ? getFriends().filter(f => !f.isPrivate) : sampleFansWithLogs();
  root.innerHTML = `
  <section class="page-head"><span class="eyebrow">Fan vs. fan</span><h1>Compare with a friend</h1>
    <p class="muted">See your stadiums, badges, bucket lists and the games you both went to, side by side.</p></section>
  ${signedIn ? '' : '<p class="muted">These sample fans have games to compare with the sample profile. <a href="/join">Create your Fancrd</a> to compare with real friends.</p>'}
  ${people.length
    ? `<div class="vs-pick">${people.map(f => `<a class="vs-pick__fan" href="/compare/${esc(f.username)}">
        <b>${miniLogo(f.favoriteTeams?.[0], 'fan-team')} ${esc(f.displayName)}</b><small>@${esc(f.username)} · ${f.stats?.games ?? 0} events</small><span class="btn btn--ghost btn--sm">Compare</span></a>`).join('')}</div>`
    : `<p class="muted">${me.following?.length ? 'The fans you follow keep their game logs private.' : 'Follow a fan first, then compare. Search for one at the top of the page.'}</p>`}`;
}

export function renderCompare(root, username) {
  if (!username) { drawPicker(root); return; }
  if (!isSignedIn()) {
    const fan = getSampleFan(username);
    const logs = getSampleFanLogs(username);
    if (!fan || !logs.length) {
      root.innerHTML = `<section class="empty"><h1>Sign in to compare</h1><p>Fan vs. fan works with real fans once you have a Fancrd.</p>
        <p><a class="btn btn--primary" href="/join">Create your Fancrd</a></p><p><a href="/compare">Try it with a sample fan</a></p></section>`;
      return;
    }
    draw(root, summarize(getProfile(), getLogs()), summarize(fan, logs), { sample: true });
    return;
  }
  const me = getProfile();
  if (me.username === username) { navigate('/compare'); return; }
  root.innerHTML = '<p class="muted pad">Loading…</p>';
  let cancelled = false;
  fetchFan(username)
    .then(result => {
      if (cancelled) return;
      if (!result) {
        root.innerHTML = '<section class="empty"><h1>Fan not found</h1><p><a href="/compare">Pick someone else</a></p></section>';
        return;
      }
      // The database only returns a private fan's logs to that fan, so there is nothing to put side by side
      if (result.fan.isPrivate) {
        root.innerHTML = `<section class="empty"><h1>${esc(result.fan.displayName)} keeps their games private</h1>
          <p>Fan vs. fan needs both game logs, so there's nothing to compare yet.</p><p><a href="/compare">Pick someone else</a></p></section>`;
        return;
      }
      draw(root, summarize(me, getLogs()), summarize(result.fan, result.logs), { sample: false });
    })
    .catch(() => {
      if (!cancelled) root.innerHTML = '<section class="empty"><h1>Couldn’t load this fan</h1><p>Please try again.</p></section>';
    });
  return () => { cancelled = true; };
}
