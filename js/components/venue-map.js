// Find a venue by place: click a state on the map, then a city, then the venue.
import { VENUES, venueLeagues } from '../data/venues.js';
import { esc, openModal, closeModal } from './ui.js';
import { US_STATES } from '../data/us-map.js';

// d3.geoAlbersUsa().scale(1300).translate([487.5, 305]), the projection the state outlines use
const rad = Math.PI / 180;
function conic(rotate, center, [p0, p1], k, [tx, ty]) {
  const s0 = Math.sin(p0 * rad), n = (s0 + Math.sin(p1 * rad)) / 2, c = 1 + s0 * (2 * n - s0), r0 = Math.sqrt(c) / n;
  const raw = (lng, lat) => {
    const r = Math.sqrt(c - 2 * n * Math.sin(lat * rad)) / n, a = (lng + rotate) * rad * n;
    return [r * Math.sin(a), r0 - r * Math.cos(a)];
  };
  const [cx, cy] = raw(center[0] - rotate, center[1]);
  return (lng, lat) => { const [x, y] = raw(lng, lat); return [tx + k * (x - cx), ty - k * (y - cy)]; };
}
const K = 1300, T = [487.5, 305];
const lower48 = conic(96, [-0.6, 38.7], [29.5, 45.5], K, T);
const alaska = conic(154, [-2, 58.5], [55, 65], 0.35 * K, [T[0] - 0.307 * K, T[1] + 0.201 * K]);
const hawaii = conic(157, [-3, 19.9], [8, 18], K, [T[0] - 0.205 * K, T[1] + 0.212 * K]);
const project = v => (v.state === 'AK' ? alaska : v.state === 'HI' ? hawaii : lower48)(v.lng, v.lat);

// Small states get a labelled box off the coast as well as their outline: [state, x, y]
const CALLOUTS = [['VT', 912, 120], ['NH', 912, 146], ['MA', 912, 172], ['RI', 912, 198], ['CT', 912, 224],
  ['NJ', 912, 250], ['DE', 912, 276], ['MD', 912, 302], ['DC', 912, 328]];
const STATE_NAME = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'Washington, D.C.', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana',
  IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan',
  MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire',
  NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma',
  OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas',
  UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
const SMALL = new Set(CALLOUTS.map(c => c[0]));
const US = new Set(Object.keys(US_STATES));
const INTL = 'INTL';
const COUNTRY = { ON: 'Canada', AU: 'Australia', BS: 'Bahamas', GB: 'England', IE: 'Ireland', JP: 'Japan', MX: 'Mexico', DE: 'Germany' };
const region = v => (US.has(v.state) ? v.state : INTL);
const cityLabel = v => (US.has(v.state) ? v.city : `${v.city}, ${COUNTRY[v.state] || v.state}`);

// Renders the map and city list into el. onChange({ state, city }) runs on every pick.
export function venueBrowser(el, { venues = VENUES, onChange = () => {} } = {}) {
  const sel = { state: null, city: null };
  const counts = {};
  for (const v of venues) counts[region(v)] = (counts[region(v)] || 0) + 1;

  // Dots never change, so they're drawn once and reused
  const dots = venues.filter(v => US.has(v.state) && v.lat != null)
    .map(v => { const [x, y] = project(v); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" data-dot="${v.state}"/>`; }).join('');

  const draw = () => {
    const cls = st => `${counts[st] ? 'has' : ''} ${sel.state === st ? 'on' : ''}`;
    const act = (st, label) => (counts[st]
      ? `data-state="${st}" role="button" tabindex="0" aria-label="${label}: ${counts[st]} venue${counts[st] > 1 ? 's' : ''}"` : 'aria-hidden="true"');
    const shapes = Object.entries(US_STATES).map(([st, s]) => `<path d="${s.d}" class="${cls(st)}" ${act(st, STATE_NAME[st])}><title>${STATE_NAME[st]}</title></path>`).join('');
    const labels = Object.entries(US_STATES).filter(([st]) => !SMALL.has(st) && counts[st]).map(([st, s]) =>
      `<text x="${s.x}" y="${s.y}" class="${sel.state === st ? 'on' : ''}">${st}<tspan x="${s.x}" dy="12">${counts[st]}</tspan></text>`).join('');
    const boxes = CALLOUTS.filter(([st]) => counts[st]).map(([st, x, y]) =>
      `<g class="callout ${cls(st)}" ${act(st, STATE_NAME[st])}><rect x="${x}" y="${y}" width="58" height="22" rx="5"/>`
      + `<text x="${x + 8}" y="${y + 15}">${st} <tspan class="n">${counts[st]}</tspan></text></g>`).join('');
    const inState = sel.state ? venues.filter(v => region(v) === sel.state) : [];
    const cities = {};
    for (const v of inState) cities[cityLabel(v)] = (cities[cityLabel(v)] || 0) + 1;
    el.innerHTML = `
      <div class="us-map">
        <svg viewBox="0 0 975 610" aria-label="Map of the United States: pick a state">${shapes}<g class="dots ${sel.state ? 'dim' : ''}">${dots}</g>${labels}${boxes}</svg>
        ${counts[INTL] ? `<button type="button" class="city-chip world ${sel.state === INTL ? 'on' : ''}" data-state="${INTL}">Outside the US <small>${counts[INTL]}</small></button>` : ''}
      </div>
      ${sel.state ? `<div class="city-pick">
        <div class="city-pick__head"><b>${sel.state === INTL ? 'Outside the US' : STATE_NAME[sel.state] || sel.state}</b>
          <button type="button" class="link" data-clear>All states</button></div>
        <div class="city-chips">${Object.entries(cities).sort((a, b) => a[0].localeCompare(b[0])).map(([city, n]) =>
          `<button type="button" class="city-chip ${sel.city === city ? 'on' : ''}" data-city="${esc(city)}">${esc(city)} <small>${n}</small></button>`).join('')}</div>
      </div>` : '<p class="muted small">Pick a state to see its cities.</p>'}`;
    if (sel.state) el.querySelectorAll(`[data-dot="${sel.state}"]`).forEach(d => d.classList.add('on'));
  };
  el.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-state]')) { e.preventDefault(); e.target.closest('[data-state]').dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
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
