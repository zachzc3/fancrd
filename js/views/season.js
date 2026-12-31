// Log a season: pick a team and season, then check every home and road game you were at.
// /season?league=NBA&team=nba-bos&season=2024. Games already logged start checked; unchecking one
// removes that log when saved. Signed-out visitors can try it; their picks wait in the browser until they join.
import { navigate } from '../router.js';
import { getLogs, getProfile, isSignedIn, saveLogBatch } from '../store.js';
import { gameKey as key, getPending, setPending } from '../components/pending-games.js';
import { TEAMS, LEAGUES, VENUE_BY_ID } from '../data/venues.js';
import { evaluateBadges } from '../badges-engine.js';
import { esc, teamChip, toast, miniLogo } from '../components/ui.js';
import { coverage, teamSeason, crossesYear } from '../autofill.js';

const fmtDay = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
// Basketball names a season for both years (2024–25); football and baseball by the year it starts
export const seasonName = (league, y) => (['NBA', 'NHL'].includes(league) ? `${y}–${String(y + 1).slice(2)}` : String(y));

// Seasons a league has schedules for, newest first, up to the one being played now
export async function seasonYears(league) {
  const range = (await coverage())[league];
  if (!range) return [];
  const now = new Date();
  const current = now.getFullYear() - (now.getMonth() < (crossesYear(league) ? 6 : 3) ? 1 : 0);
  const last = Math.min(range[1], current);
  return Array.from({ length: Math.max(0, last - range[0] + 1) }, (_, i) => last - i);
}

export function renderSeason(root) {
  const demo = !isSignedIn();
  const params = new URLSearchParams(location.search);
  const me = getProfile();
  const fav = me.favoriteTeams || [];
  const league = LEAGUES.some(l => l.id === params.get('league')) ? params.get('league')
    : TEAMS[fav[0]]?.league || 'NBA';
  const teams = Object.values(TEAMS).filter(t => t.league === league).sort((a, b) => a.name.localeCompare(b.name));
  const team = TEAMS[params.get('team')]?.league === league ? params.get('team')
    : (fav.find(t => TEAMS[t]?.league === league) || teams[0].id);
  const today = new Date().toISOString().slice(0, 10);
  let alive = true;

  root.innerHTML = `
  <section class="page-head"><h1>Log a whole season</h1>
    <p class="muted">Pick a team and season, then check every game you were at. They all land in your log at once, scores filled in. <a href="/log">Log one game instead</a></p>
    ${demo ? '<p class="next-up"><span class="eyebrow">Try it out</span><b>Check the games you were at, no account needed. <a href="/join">Create your Fancrd</a> to keep them.</b></p>' : ''}</section>
  <div class="season-controls">
    <label class="field"><span>League</span><select data-c="league">${LEAGUES.map(l => `<option value="${l.id}" ${l.id === league ? 'selected' : ''}>${l.name}</option>`).join('')}</select></label>
    <label class="field"><span>Team</span><select data-c="team">${teams.map(t => `<option value="${t.id}" ${t.id === team ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
    <label class="field"><span>Season</span><select data-c="season"></select></label>
  </div>
  <div data-body><p class="muted">Loading the schedule…</p></div>`;

  const body = root.querySelector('[data-body]');
  const sel = c => root.querySelector(`[data-c="${c}"]`);
  let dirty = () => false;
  const go = patch => {
    if (dirty() && !confirm('Leave without saving the games you checked?')) { render(); return; }
    const p = { league, team, season: sel('season').value, ...patch };
    if (patch.league) { delete p.team; delete p.season; }
    navigate('/season?' + new URLSearchParams(p));
  };
  // Put the controls back to what's showing (after "stay" on the leave prompt)
  const render = () => { sel('league').value = league; sel('team').value = team; sel('season').value = season; };
  sel('league').addEventListener('change', () => go({ league: sel('league').value }));
  sel('team').addEventListener('change', () => go({ team: sel('team').value }));
  sel('season').addEventListener('change', () => go({ season: sel('season').value }));

  let season;
  (async () => {
    const range = (await coverage())[league];
    if (!alive) return;
    if (!range) { body.innerHTML = '<p class="muted">No schedules for this league yet.</p>'; return; }
    const years = await seasonYears(league);
    if (!alive) return;
    const last = years[0];
    season = years.includes(+params.get('season')) ? +params.get('season') : last;
    sel('season').innerHTML = years.map(y => `<option value="${y}" ${y === season ? 'selected' : ''}>${seasonName(league, y)}</option>`).join('');

    const games = (await teamSeason(league, team, season)).filter(g => g.date <= today).map(g => ({ ...g, league }));
    if (!alive) return;
    if (!games.length) { body.innerHTML = `<p class="muted">No ${esc(TEAMS[team].name)} games for ${seasonName(league, season)}.</p>`; return; }

    // Match logged games, in order, so both games of a doubleheader can be checked
    const logged = {};
    getLogs().filter(l => l.home && l.away).forEach(l => (logged[key(l)] ||= []).push(l));
    // A visitor's earlier picks come back checked
    const picked = {};
    if (demo) getPending().forEach(g => (picked[key(g)] ||= []).push(g));
    games.forEach(g => { g.log = logged[key(g)]?.shift() || null; g.on = !!(g.log || picked[key(g)]?.shift()); });

    const name = (id, n) => (TEAMS[id] ? TEAMS[id].name : n || 'Unknown team');
    // Venues already in the log, so road games at a new stadium stand out
    const seenVenues = new Set(getLogs().map(l => l.venue));
    const row = (g, i) => {
      const home = g.home === team && !g.neutral;
      const opp = g.home === team ? g.away : g.home, oppName = g.home === team ? g.awayName : g.homeName;
      const us = g.home === team ? g.homeScore : g.awayScore, them = g.home === team ? g.awayScore : g.homeScore;
      const res = us == null || them == null ? '' : `<b class="${us > them ? 'win' : us < them ? 'loss' : ''}">${us > them ? 'W' : us < them ? 'L' : 'T'}</b> ${us}–${them}`;
      return `<label class="season-game">
        <input type="checkbox" data-i="${i}" ${g.on ? 'checked' : ''}>
        <span class="season-game__date">${fmtDay(g.date)}</span>
        <span class="season-game__opp">${home ? 'vs' : g.neutral ? 'vs' : '@'} ${teamChip(opp, { size: 'sm' })} ${esc(name(opp, oppName))}
          ${!home ? `<small>${esc(VENUE_BY_ID[g.venue]?.name || '')}${seenVenues.has(g.venue) ? '' : ' <span class="season-game__new">New venue</span>'}</small>` : ''}</span>
        <span class="season-game__res">${res}</span></label>`;
    };
    const groups = [
      ['Home games', games.map((g, i) => [g, i]).filter(([g]) => g.home === team && !g.neutral)],
      ['Road games', games.map((g, i) => [g, i]).filter(([g]) => g.away === team && !g.neutral)],
      ['Neutral site', games.map((g, i) => [g, i]).filter(([g]) => g.neutral)],
    ].filter(([, list]) => list.length);

    body.innerHTML = `
      <div class="season-bar"><span data-count></span>
        ${demo ? '<a class="btn btn--primary" href="/join">Create your Fancrd to keep these</a>' : '<button type="button" class="btn btn--primary" data-save disabled>Save</button>'}</div>
      <div class="season-cols">${groups.map(([title, list], gi) => `
        <section class="season-col"><header><h2>${title} <small>${list.length}</small></h2>
          <button type="button" class="link small" data-all="${gi}">Check all</button></header>
          ${list.map(([g, i]) => row(g, i)).join('')}</section>`).join('')}</div>`;

    const boxes = [...body.querySelectorAll('[data-i]')];
    const changes = () => ({
      add: games.filter(g => g.on && !g.log),
      remove: games.filter(g => !g.on && g.log),
    });
    dirty = () => { if (demo) return false; const c = changes(); return c.add.length + c.remove.length > 0; };
    const toLog = g => ({ league, venue: g.venue, date: g.date, time: g.time || '', home: g.home, away: g.away,
      homeScore: g.homeScore, awayScore: g.awayScore, neutral: g.neutral, extra: g.extra,
      doubleheader: g.doubleheader, openingDay: g.openingDay, rating: {}, notes: '' });
    const shownKeys = new Set(games.map(key));
    const keepPicks = () => { if (demo) setPending([...getPending().filter(g => !shownKeys.has(key(g))), ...games.filter(g => g.on).map(toLog)]); };
    const sync = () => {
      keepPicks();
      const { add, remove } = changes();
      const on = games.filter(g => g.on);
      // The team's record in the games checked, and how many stadiums they'd add
      const res = on.map(g => {
        const us = g.home === team ? g.homeScore : g.awayScore, them = g.home === team ? g.awayScore : g.homeScore;
        return us == null || them == null ? '' : us > them ? 'W' : us < them ? 'L' : 'T';
      });
      const w = res.filter(x => x === 'W').length, l = res.filter(x => x === 'L').length, t = res.filter(x => x === 'T').length;
      const newVenues = new Set(add.map(g => g.venue).filter(v => !seenVenues.has(v))).size;
      body.querySelector('[data-count]').innerHTML = `You were at <b>${on.length}</b> of ${games.length} games`
        + (w + l + t ? ` · ${miniLogo(team)} ${esc(TEAMS[team].short)} went <b>${w}–${l}${t ? `–${t}` : ''}</b> with you there` : '')
        + (newVenues ? ` · <b>${newVenues}</b> new venue${newVenues > 1 ? 's' : ''}` : '');
      const btn = body.querySelector('[data-save]');
      if (!btn) { groups.forEach(([, list], gi) => { body.querySelector(`[data-all="${gi}"]`).textContent = list.every(([g]) => g.on) ? 'Uncheck all' : 'Check all'; }); return; }
      btn.disabled = !add.length && !remove.length;
      btn.textContent = btn.disabled ? 'Saved' : `Save (${[add.length && `${add.length} to add`, remove.length && `${remove.length} to remove`].filter(Boolean).join(', ')})`;
      groups.forEach(([, list], gi) => {
        const b = body.querySelector(`[data-all="${gi}"]`);
        b.textContent = list.every(([g]) => g.on) ? 'Uncheck all' : 'Check all';
      });
    };
    boxes.forEach(b => b.addEventListener('change', () => { games[+b.dataset.i].on = b.checked; sync(); }));
    groups.forEach(([, list], gi) => body.querySelector(`[data-all="${gi}"]`).addEventListener('click', () => {
      const on = !list.every(([g]) => g.on);
      list.forEach(([g, i]) => { g.on = on; boxes.find(b => +b.dataset.i === i).checked = on; });
      sync();
    }));
    body.querySelector('[data-save]')?.addEventListener('click', async e => {
      const { add, remove } = changes();
      if (remove.length && !confirm(`Remove ${remove.length} logged game${remove.length > 1 ? 's' : ''}? Any review, venue rating or photo on ${remove.length > 1 ? 'them' : 'it'} will be deleted too.`)) return;
      e.target.disabled = true;
      e.target.textContent = 'Saving…';
      const before = new Set(evaluateBadges(getLogs(), me).filter(b => b.earned).map(b => b.id));
      try {
        await saveLogBatch({
          add: add.map(toLog),
          remove: remove.map(g => g.log.id),
        });
      } catch (ex) {
        toast(esc(ex.message || 'Could not save. Please try again.'));
        sync();
        return;
      }
      const unlocked = evaluateBadges(getLogs(), getProfile()).filter(b => b.earned && !before.has(b.id));
      const parts = [add.length && `${add.length} game${add.length > 1 ? 's' : ''} logged`, remove.length && `${remove.length} removed`].filter(Boolean);
      toast(`<b>${parts.join(', ')}.</b>` + (unlocked.length ? ` Badge${unlocked.length > 1 ? 's' : ''} unlocked: ${unlocked.map(b => esc(b.name)).join(', ')}` : ''));
    });
    sync();
  })();

  const leave = e => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', leave);
  return () => { alive = false; window.removeEventListener('beforeunload', leave); };
}
