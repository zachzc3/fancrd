// Venue card for grids: a real photo (filled in by hydratePhotos) over the team colors, then
// name, place and rating
import { TEAMS } from '../data/venues.js';
import { communityRating } from '../stats.js';
import { esc, stars, teamChip } from './ui.js';

export function venueCard(v, { visited = false, extra = '' } = {}) {
  const r = communityRating(v.id);
  const t = TEAMS[v.teams[0]];
  return `<a class="venue-card ${visited ? 'venue-card--visited' : ''}" href="/venue/${v.id}">
    <div class="venue-card__photo" data-photo="${v.id}" style="--c1:${t?.colors[0] || '#3a3a3a'};--c2:${t?.colors[1] || '#1d1d1d'}">
      <div class="venue-card__teams">${v.teams.slice(0, 4).map(id => teamChip(id)).join('')}</div>
      ${visited ? '<span class="visited-tag">✓ Visited</span>' : ''}
    </div>
    <div class="venue-card__body">
      <h3>${esc(v.name)}</h3>
      <div class="muted">${esc(v.city)}, ${esc(v.state)}${v.capacity ? ` · ${v.capacity.toLocaleString()}` : ''}${extra}</div>
      <div class="venue-card__rating">${r.reviews ? `${stars(r.avg)} <span>${r.avg.toFixed(1)}</span> <small class="muted">(${r.reviews})</small>` : '<small class="muted">No ratings yet</small>'}</div>
    </div>
  </a>`;
}
