// Rivalry polls: pick who wins the next meeting. Your pick is kept in this browser only.
// Vote totals are sample numbers until real accounts can vote.
import { RIVALRIES } from '../data/rivalries.js';
import { TEAMS, VENUES, VENUE_BY_ID, LEAGUES } from '../data/venues.js';
import { getLogs } from '../store.js';
import { esc, teamLogo } from '../components/ui.js';
import { hydratePhotos } from '../photos.js';

const KEY = 'fancrd.rivalryPicks';
const picks = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const savePick = (id, team) => {
  const p = picks();
  if (p[id] === team) delete p[id]; else p[id] = team;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage blocked */ }
};

// Same sample numbers on every visit, different for each rivalry
function sample(id) {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const total = 400 + (h % 2600);
  const a = Math.round(total * (0.36 + ((h >>> 12) % 29) / 100));
  return { a, b: total - a };
}

export const rivalryVenue = r => VENUE_BY_ID[r.site] || VENUES.find(v => v.teams.includes(r.a) && !v.former);

// Games you've logged between the two teams
const seenLive = (r, logs) => logs.filter(l => (l.home === r.a && l.away === r.b) || (l.home === r.b && l.away === r.a)).length;

export function rivalryCard(r, { logs = getLogs(), compact = false } = {}) {
  const A = TEAMS[r.a], B = TEAMS[r.b];
  const v = rivalryVenue(r);
  const mine = picks()[r.id];
  const s = sample(r.id);
  const a = s.a + (mine === r.a ? 1 : 0), b = s.b + (mine === r.b ? 1 : 0);
  const pa = Math.round((a / (a + b)) * 100);
  const seen = seenLive(r, logs);
  const side = (id, t, pct) => `<button class="rivalry__pick${mine === id ? ' is-picked' : ''}" data-rivalry="${r.id}" data-team="${id}" aria-pressed="${mine === id}" style="--c1:${t.colors[0]}">
      <img src="${teamLogo(id)}" alt="" loading="lazy"><span>${esc(t.name)}</span>${mine ? `<b>${pct}%</b>` : ''}</button>`;
  return `<article class="rivalry${compact ? ' rivalry--compact' : ''}" id="r-${r.id}">
    <div class="rivalry__photo" data-photo="${v?.id || ''}" style="--c1:${A.colors[0]};--c2:${B.colors[0]}">
      <span class="chip">${esc(A.league === 'CFB' ? 'College Football' : A.league)}</span>
      ${seen ? `<span class="rivalry__seen">You've seen it live${seen > 1 ? ` ${seen}×` : ''}</span>` : ''}
      <div class="rivalry__logos"><img src="${teamLogo(r.a)}" alt="${esc(A.name)}"><em>vs</em><img src="${teamLogo(r.b)}" alt="${esc(B.name)}"></div>
    </div>
    <div class="rivalry__body">
      <h3>${esc(r.name)}</h3>
      ${compact ? '' : `<p class="muted">${esc(r.blurb)}${v ? ` <a href="#/venue/${v.id}">${esc(v.name)}</a>` : ''}</p>`}
      <p class="rivalry__q">Who wins the next one?</p>
      <div class="rivalry__picks">${side(r.a, A, pa)}${side(r.b, B, 100 - pa)}</div>
      ${mine ? `<div class="rivalry__bar" style="--a:${pa}%;--c1:${A.colors[0]};--c2:${B.colors[0]}" role="img" aria-label="${pa}% pick ${esc(A.name)}"><i></i></div>
      <p class="rivalry__count">${(a + b).toLocaleString()} picks · sample numbers until launch</p>` : ''}
    </div>
  </article>`;
}

// Wires the pick buttons under root; redraw(id) repaints one card
export function bindRivalries(root, redraw) {
  root.addEventListener('click', e => {
    const btn = e.target.closest('[data-rivalry]');
    if (!btn) return;
    savePick(btn.dataset.rivalry, btn.dataset.team);
    redraw(btn.dataset.rivalry);
  });
}

export function renderRivalries(root, league = '') {
  const logs = getLogs();
  const shown = RIVALRIES.filter(r => !league || TEAMS[r.a].league === league);
  const made = Object.keys(picks()).length;
  root.innerHTML = `
  <section class="page-head"><h1>Rivalries</h1>
    <p class="muted">Pick a side in ${RIVALRIES.length} of the great rivalries. Your picks stay on this device${made ? ` · you've made ${made}` : ''}.</p></section>
  <div class="tabs" role="tablist">${[{ id: '', name: 'All' }, ...LEAGUES].map(l =>
    `<a role="tab" class="${league === l.id ? 'on' : ''}" aria-selected="${league === l.id}" href="#/rivalries${l.id ? '/' + l.id : ''}">${esc(l.id === 'CFB' ? 'College' : l.name)}</a>`).join('')}</div>
  <div class="rivalry-grid">${shown.map(r => rivalryCard(r, { logs })).join('')}</div>`;
  const grid = root.querySelector('.rivalry-grid');
  hydratePhotos(grid);
  bindRivalries(grid, id => {
    const old = grid.querySelector(`#r-${id}`);
    const tmp = document.createElement('div');
    tmp.innerHTML = rivalryCard(RIVALRIES.find(r => r.id === id), { logs });
    old.replaceWith(tmp.firstElementChild);
    hydratePhotos(grid);
    const count = Object.keys(picks()).length;
    root.querySelector('.page-head .muted').innerHTML = `Pick a side in ${RIVALRIES.length} of the great rivalries. Your picks stay on this device${count ? ` · you've made ${count}` : ''}.`;
  });
}
