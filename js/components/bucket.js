// Bucket list cards and medals, shared by the bucket lists page, the profile and venue pages.
import { VENUE_BY_ID } from '../data/venues.js';
import { badgeArt, BADGE_ICON } from './badge-art.js';
import { esc, venueLogos } from './ui.js';

// Each list's medal uses Fancrd's badge artwork: frame by size, picture by kind of list
export function bucketMedal(p, size = 64) {
  const id = `bucket-${p.id}`;
  BADGE_ICON[id] ||= p.icon;
  // Decorative: the list's name is always written beside it
  return `<span class="bucket__medal${p.done ? ' is-done' : ''}" aria-hidden="true">${badgeArt({ id, name: p.name, difficulty: p.difficulty, league: p.league }, { size, title: false })}</span>`;
}

const pct = p => Math.round((p.have.length / p.venues.length) * 100);
export const bucketBar = p => `<div class="bucket__bar" role="progressbar" aria-valuemin="0" aria-valuemax="${p.venues.length}" aria-valuenow="${p.have.length}" aria-label="${esc(p.name)}: ${p.have.length} of ${p.venues.length}"><i style="width:${pct(p)}%"></i></div>`;

const status = p => p.done ? '<span class="bucket__done">Completed</span>'
  : `<span class="muted">${p.left.length} to go</span>`;

// A full card, with the list's stadiums behind a "Show" toggle
export function bucketCard(p, { open = false } = {}) {
  const venues = p.venues.map(id => VENUE_BY_ID[id]).sort((a, b) => a.name.localeCompare(b.name));
  return `<article class="bucket${p.done ? ' bucket--done' : ''}" id="list-${p.id}">
    <div class="bucket__top">
      ${bucketMedal(p)}
      <div class="bucket__body">
        <h3>${esc(p.name)}</h3>
        <div class="bucket__count"><b>${p.have.length}</b> of ${p.venues.length} ${status(p)}</div>
        ${bucketBar(p)}
      </div>
    </div>
    <details class="bucket__list"${open ? ' open' : ''}><summary>Show the ${p.venues.length} stadiums</summary>
      <div class="venue-checklist">${venues.map(v => `<a href="#/venue/${v.id}" class="${p.have.includes(v.id) ? 'seen' : ''}">
        <span class="check">${p.have.includes(v.id) ? '✓' : ''}</span>${venueLogos(v)}${esc(v.name)} <small class="muted">${esc(v.city)}, ${esc(v.state)}</small></a>`).join('')}</div>
    </details>
  </article>`;
}

// A one-line row for the profile and venue pages, linking to the list on the bucket lists page
export const bucketRow = (p, { jump = false } = {}) => `<a class="bucket-row${p.done ? ' bucket-row--done' : ''}" href="#/bucket-lists?list=${p.id}"${jump ? ` data-jump="${p.id}"` : ''}>
  ${bucketMedal(p, 44)}
  <span class="bucket-row__body"><b>${esc(p.name)}</b>${bucketBar(p).replace('role="progressbar"', 'aria-hidden="true"')}<small class="muted">${p.have.length} of ${p.venues.length}${p.done ? ' · Completed' : ` · ${p.left.length} to go`}</small></span></a>`;
