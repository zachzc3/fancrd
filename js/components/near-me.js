import { getLogs } from '../store.js';
import { VENUES, milesBetween } from '../data/venues.js';
import { hydratePhotos } from '../photos.js';
import { esc } from './ui.js';
import { venueCard } from './venue-card.js';

export const nearMeSection = () => `<section class="section near-me">
    <div class="section__head"><h2>Venues near you</h2><button type="button" class="btn btn--ghost btn--sm" data-near>Use my location</button></div>
    <p class="muted small" data-near-note>Find the closest stadiums and arenas, and the nearest one you haven't been to yet. Your location stays in your browser.</p>
    <div class="venue-grid" data-near-grid></div>
  </section>`;

// "Venues near you": asks for the browser's location only when the button is pressed and keeps
// it on the page (nothing is saved or sent anywhere)
export function bindNearMe(root) {
  const btn = root.querySelector('[data-near]');
  const note = root.querySelector('[data-near-note]');
  const grid = root.querySelector('[data-near-grid]');
  btn.addEventListener('click', () => {
    if (!navigator.geolocation) { note.textContent = 'This browser can’t share its location.'; return; }
    btn.disabled = true;
    note.textContent = 'Finding venues near you…';
    navigator.geolocation.getCurrentPosition(pos => {
      const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const visited = new Set(getLogs().map(l => l.venue));
      const near = [];
      VENUES.filter(v => !v.former && v.teams.length && v.lat != null)
        .map(v => ({ v, mi: milesBetween(here, v) }))
        .sort((a, b) => a.mi - b.mi)
        .forEach(c => { if (near.length < 8 && near.every(o => milesBetween(o.v, c.v) > 0.15)) near.push(c); });
      const next = near.find(c => !visited.has(c.v.id));
      const fmt = mi => mi < 1 ? 'under a mile' : `${Math.round(mi).toLocaleString()} mi away`;
      note.innerHTML = next
        ? `The closest venue you haven't been to: <a href="/venue/${next.v.id}"><b>${esc(next.v.name)}</b></a>, ${fmt(next.mi)}.`
        : 'You’ve been to every venue near you. Time for a road trip.';
      grid.innerHTML = near.map(({ v, mi }) => venueCard(v, { visited: visited.has(v.id), extra: ` · ${fmt(mi)}` })).join('');
      hydratePhotos(grid);
      btn.disabled = false;
      btn.textContent = 'Refresh';
    }, () => {
      note.textContent = 'Location is off for this site. Turn it on in your browser to see venues near you, or pick a state on the Venues page.';
      btn.disabled = false;
    }, { maximumAge: 600000, timeout: 15000 });
  });
}
