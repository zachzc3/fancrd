// "Planning to go": cards for upcoming games you and the fans you follow plan to attend.
import { navigate } from '../router.js';
import { TEAMS, VENUE_BY_ID } from '../data/venues.js';
import { getPlans, getFriendPlans, getLogs, addPlan, removePlan, isSignedIn, plansAvailable } from '../store.js';
import { esc, fmtTime, iconSvg, teamChip, toast } from './ui.js';
import { weatherFor, sky, roofOf } from '../game-stats.js';

const today = () => new Date().toLocaleDateString('en-CA');
const gameKey = p => `${p.venue}|${p.date}`;
const teamColor = f => TEAMS[f.favoriteTeams?.[0]]?.colors[0] || '#e30a0a';

export function planTitle(p) {
  const h = TEAMS[p.home], a = TEAMS[p.away];
  if (h && a) return `${a.short} ${p.neutral ? 'vs' : '@'} ${h.short}`;
  if (h) return `${h.name} home game`;
  return 'Stadium visit';
}

// "In 6 days", "Tomorrow", "Today"
function countdown(date) {
  const days = Math.round((new Date(date + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5);
  if (days < 0) return days === -1 ? 'Yesterday' : `${-days} days ago`;
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days < 60 ? `In ${days} days` : `In ${Math.round(days / 30)} months`;
}

const faces = fans => `<span class="plan__faces">${fans.slice(0, 4).map(f => `<a class="avatar avatar--sm" href="/u/${esc(f.username)}" style="--c1:${teamColor(f)}" title="@${esc(f.username)}">${iconSvg(f.icon)}</a>`).join('')}</span>`;
const names = fans => fans.map(f => `<a href="/u/${esc(f.username)}">${esc(f.displayName)}</a>`);
const listNames = parts => (parts.length <= 2 ? parts.join(' and ') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

// One card per game. mine: your own plan (or null); friends: fans you follow going to the same game.
function planCard(game, mine, friends, { showVenue = true } = {}) {
  const v = VENUE_BY_ID[game.venue];
  const d = new Date(game.date + 'T12:00:00');
  const past = game.date < today();
  const logged = past && getLogs().some(l => l.venue === game.venue && l.date === game.date);
  const who = mine
    ? friends.length ? `You and ${listNames(names(friends))} are going` : "You're going"
    : `${listNames(names(friends))} ${friends.length > 1 ? 'are' : 'is'} going`;
  let actions = '';
  if (mine && !isSignedIn()) actions = '';
  else if (mine && past && !logged) actions = `<a class="btn btn--primary btn--sm" href="/log?venue=${esc(game.venue)}&date=${game.date}">Did you go? Log it</a><button class="btn btn--ghost btn--sm" type="button" data-unplan="${esc(mine.id)}">Remove</button>`;
  else if (mine && !past) actions = `<button class="btn btn--ghost btn--sm" type="button" data-unplan="${esc(mine.id)}">Not going</button>`;
  else if (!mine && !past) actions = `<button class="btn btn--primary btn--sm" type="button" data-join="${esc(gameKey(game))}">I'm going too</button>`;
  const outdoor = roofOf(game) !== 'indoor';
  return `<article class="plan ${mine ? 'plan--mine' : ''}" data-plan="${esc(gameKey(game))}">
    <div class="plan__date"><span>${d.toLocaleString('en-US', { month: 'short' }).toUpperCase()}</span><b>${d.getDate()}</b><span>${d.toLocaleString('en-US', { weekday: 'short' })}</span></div>
    <div class="plan__body">
      <div class="plan__top"><span class="stub__league">${esc(game.league || '')}</span><span class="plan__when">${countdown(game.date)}${game.time ? ` · ${fmtTime(game.time)}` : ''}</span></div>
      <div class="plan__title">${game.home ? teamChip(game.home, { size: 'sm' }) : ''}<b>${esc(planTitle(game))}</b></div>
      ${showVenue ? `<a class="plan__venue" href="/venue/${esc(game.venue)}">${esc(v?.name)} · ${esc(v?.city)}, ${esc(v?.state)}</a>` : ''}
      <div class="plan__who">${friends.length ? faces(friends) : ''}<span>${who}</span></div>
      ${outdoor && !past ? '<div class="plan__wx muted small" data-forecast></div>' : ''}
    </div>
    ${actions ? `<div class="plan__actions">${actions}</div>` : ''}
  </article>`;
}

// Groups your plans and friends' plans by game. Past plans you already logged drop off.
function games({ venue = null, includeFriends = true, includePast = true } = {}) {
  const mine = getPlans().filter(p => !venue || p.venue === venue)
    .filter(p => (includePast ? true : p.date >= today()))
    .filter(p => !(p.date < today() && getLogs().some(l => l.venue === p.venue && l.date === p.date)));
  const friends = includeFriends ? getFriendPlans().filter(p => !venue || p.venue === venue) : [];
  const byKey = new Map();
  for (const p of mine) byKey.set(gameKey(p), { game: p, mine: p, friends: [] });
  for (const p of friends) {
    const k = gameKey(p);
    if (!byKey.has(k)) byKey.set(k, { game: p, mine: null, friends: [] });
    byKey.get(k).friends.push(p.fan);
  }
  return [...byKey.values()].sort((a, b) => (a.game.date + (a.game.time || '')).localeCompare(b.game.date + (b.game.time || '')));
}

// Section markup. where: 'profile' (all), 'venue' (one venue), 'home' (friends' and yours, upcoming, a few)
export function plansSection({ where = 'profile', venue = null, limit = 6 } = {}) {
  if (!plansAvailable()) {
    return where === 'profile' && isSignedIn() ? `<section class="section"><div class="section__head"><h2>Planning to go</h2></div>
      <p class="muted">Planning to go is almost ready. It switches on once the site's database is updated.</p></section>` : '';
  }
  const list = games({ venue, includePast: where === 'profile' }).slice(0, limit);
  const add = `<a class="btn btn--ghost btn--sm" href="/plan${venue ? `?venue=${esc(venue)}` : ''}">+ I'm planning to go</a>`;
  const title = where === 'profile' ? 'Planning to go' : "Who's going";
  if (!list.length) {
    if (where === 'home') return '';
    return `<section class="section plans" data-plans><div class="section__head"><h2>${title}</h2>${isSignedIn() ? add : ''}</div>
      <p class="muted">${where === 'venue' ? 'Nobody you follow has a game here on the calendar yet.' : 'No games on the calendar. Mark one you plan to go to, and the fans you follow will see it.'}</p></section>`;
  }
  return `<section class="section plans" data-plans><div class="section__head"><h2>${title}</h2>${isSignedIn() ? add : ''}</div>
    <div class="plan-list">${list.map(g => planCard(g.game, g.mine, g.friends, { showVenue: where !== 'venue' })).join('')}</div>
    ${where === 'profile' ? '<p class="muted small">Only fans you follow can see your plans.</p>' : ''}
    ${isSignedIn() ? '' : '<p class="muted small">Sample plans. <a href="/join">Create your Fancrd</a> to plan your own.</p>'}
  </section>`;
}

// Wires the buttons and fills in forecasts for games in the next two weeks
export function bindPlans(root) {
  const el = root.querySelector('[data-plans]');
  if (!el) return;
  const all = [...getPlans(), ...getFriendPlans()];
  el.querySelectorAll('[data-unplan]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true;
    try { await removePlan(b.dataset.unplan); toast('Removed from your plans'); } catch (ex) { b.disabled = false; toast(esc(ex.message || 'Could not remove. Please try again.')); }
  }));
  el.querySelectorAll('[data-join]').forEach(b => b.addEventListener('click', async () => {
    if (!isSignedIn()) { navigate('/join'); return; }
    const p = all.find(x => gameKey(x) === b.dataset.join);
    b.disabled = true;
    try { await addPlan(p); toast("You're going! The fans you follow can see it."); } catch (ex) { b.disabled = false; toast(esc(planError(ex))); }
  }));
  el.querySelectorAll('[data-forecast]').forEach(async box => {
    const p = all.find(x => gameKey(x) === box.closest('[data-plan]').dataset.plan);
    const days = (new Date(p.date + 'T12:00:00') - new Date()) / 864e5;
    if (days > 14) { box.remove(); return; }
    const w = await weatherFor(p);
    if (!w) { box.remove(); return; }
    const s = sky(w.code);
    box.textContent = `Forecast: ${s.icon} ${w.temp}°F, ${s.label.toLowerCase()}${w.wind >= 10 ? `, wind ${w.wind} mph` : ''}${roofOf(p) === 'retractable' ? ' (outside)' : ''}`;
  });
}

export const planError = ex => (ex?.code === '23505' ? 'You already have a plan at this venue that day.' : ex?.message || 'Could not save. Please try again.');
