// Find a venue by place: click a state on the tile map, then a city, then the venue.
import { VENUES, venueLeagues } from '../data/venues.js';
import { esc, openModal, closeModal } from './ui.js';

// One square per state, roughly where it sits on a map: [state, row, column]
const TILES = [
  ['AK', 0, 0], ['ME', 0, 11],
  ['WI', 1, 6], ['VT', 1, 10], ['NH', 1, 11],
  ['WA', 2, 1], ['ID', 2, 2], ['MT', 2, 3], ['ND', 2, 4], ['MN', 2, 5], ['IL', 2, 6], ['MI', 2, 7], ['NY', 2, 9], ['MA', 2, 10],
  ['OR', 3, 1], ['NV', 3, 2], ['WY', 3, 3], ['SD', 3, 4], ['IA', 3, 5], ['IN', 3, 6], ['OH', 3, 7], ['PA', 3, 8], ['NJ', 3, 9], ['CT', 3, 10], ['RI', 3, 11],
  ['CA', 4, 1], ['UT', 4, 2], ['CO', 4, 3], ['NE', 4, 4], ['MO', 4, 5], ['KY', 4, 6], ['WV', 4, 7], ['VA', 4, 8], ['MD', 4, 9], ['DE', 4, 10],
  ['AZ', 5, 2], ['NM', 5, 3], ['KS', 5, 4], ['AR', 5, 5], ['TN', 5, 6], ['NC', 5, 7], ['SC', 5, 8], ['DC', 5, 9],
  ['OK', 6, 4], ['LA', 6, 5], ['MS', 6, 6], ['AL', 6, 7], ['GA', 6, 8],
  ['HI', 7, 0], ['TX', 7, 4], ['FL', 7, 9],
];
const US = new Set(TILES.map(t => t[0]));
const INTL = 'INTL';
const COUNTRY = { ON: 'Canada', AU: 'Australia', BS: 'Bahamas', GB: 'England', IE: 'Ireland', JP: 'Japan', MX: 'Mexico', DE: 'Germany' };
const region = v => (US.has(v.state) ? v.state : INTL);
const cityLabel = v => (US.has(v.state) ? v.city : `${v.city}, ${COUNTRY[v.state] || v.state}`);

// Renders the map and city list into el. onChange({ state, city }) runs on every pick.
export function venueBrowser(el, { venues = VENUES, onChange = () => {} } = {}) {
  const sel = { state: null, city: null };
  const counts = {};
  for (const v of venues) counts[region(v)] = (counts[region(v)] || 0) + 1;

  const draw = () => {
    const tile = (st, r, c, label = st) => {
      const n = counts[st] || 0;
      return `<button type="button" class="tile ${n ? 'tile--has' : ''} ${sel.state === st ? 'tile--on' : ''}" style="grid-row:${r + 1};grid-column:${c + 1}"
        data-state="${st}" ${n ? '' : 'disabled'} aria-label="${label}: ${n} venues"><b>${label}</b>${n ? `<small>${n}</small>` : ''}</button>`;
    };
    const inState = sel.state ? venues.filter(v => region(v) === sel.state) : [];
    const cities = {};
    for (const v of inState) cities[cityLabel(v)] = (cities[cityLabel(v)] || 0) + 1;
    el.innerHTML = `
      <div class="tile-map">${TILES.map(([st, r, c]) => tile(st, r, c)).join('')}${tile(INTL, 7, 11, 'World')}</div>
      ${sel.state ? `<div class="city-pick">
        <div class="city-pick__head"><b>${sel.state === INTL ? 'Outside the US' : sel.state}</b>
          <button type="button" class="link" data-clear>All states</button></div>
        <div class="city-chips">${Object.entries(cities).sort((a, b) => a[0].localeCompare(b[0])).map(([city, n]) =>
          `<button type="button" class="city-chip ${sel.city === city ? 'on' : ''}" data-city="${esc(city)}">${esc(city)} <small>${n}</small></button>`).join('')}</div>
      </div>` : '<p class="muted small">Pick a state to see its cities.</p>'}`;
  };
  el.addEventListener('click', e => {
    const t = e.target.closest('[data-state],[data-city],[data-clear]');
    if (!t) return;
    if (t.dataset.clear !== undefined) { sel.state = sel.city = null; }
    else if (t.dataset.state) { sel.state = sel.state === t.dataset.state ? null : t.dataset.state; sel.city = null; }
    else sel.city = sel.city === t.dataset.city ? null : t.dataset.city;
    draw();
    onChange({ ...sel });
  });
  draw();
  return { set(state, city = null) { sel.state = state; sel.city = city; draw(); } };
}

// Does venue v sit in the picked state and city?
export const inPlace = (v, { state, city }) =>
  (!state || region(v) === state) && (!city || cityLabel(v) === city);

// A modal for the log form: map, cities, then the venues there. onPick(venue) when one is chosen.
export function openVenuePicker({ league, onPick }) {
  const venues = VENUES.filter(v => !league || venueLeagues(v).includes(league));
  openModal(`
    <h2>Find the venue</h2>
    <input type="search" class="picker-search" placeholder="Or search by name or city" aria-label="Search venues">
    <div data-browser></div>
    <div class="picker-list" data-list></div>`, {
    wide: true,
    onMount: m => {
      const list = m.querySelector('[data-list]');
      const search = m.querySelector('.picker-search');
      let place = { state: null, city: null };
      const draw = () => {
        const q = search.value.trim().toLowerCase();
        const hits = q ? venues.filter(v => `${v.name} ${v.city} ${v.state}`.toLowerCase().includes(q))
          : place.state ? venues.filter(v => inPlace(v, place)) : [];
        list.innerHTML = hits.sort((a, b) => a.name.localeCompare(b.name)).slice(0, 80).map(v =>
          `<button type="button" class="picker-item" data-id="${v.id}"><b>${esc(v.name)}</b><span class="muted">${esc(cityLabel(v))}${US.has(v.state) ? `, ${v.state}` : ''}</span></button>`).join('')
          || (q || place.state ? '<p class="muted">No venues match.</p>' : '');
      };
      venueBrowser(m.querySelector('[data-browser]'), { venues, onChange: p => { place = p; search.value = ''; draw(); } });
      search.addEventListener('input', draw);
      list.addEventListener('click', e => {
        const b = e.target.closest('[data-id]');
        if (!b) return;
        closeModal();
        onPick(venues.find(v => v.id === b.dataset.id));
      });
    },
  });
}
