// Credits: every venue photo with its author and licence, plus where logos and game data come from
import { VENUES } from '../data/venues.js';
import { loadVenuePhotos, venuePhoto, photoCredit, sizedSrc } from '../photos.js';
import { esc } from '../components/ui.js';

export function renderCredits(root) {
  root.innerHTML = `
  <section class="page-head">
    <h1>Credits</h1>
    <p class="muted">Fancrd is built on other people's photos and data. Thank you to all of them.</p>
  </section>
  <section class="section">
    <div class="section__head"><h2>Venue photos</h2><span class="muted" data-count>Loading…</span></div>
    <p class="muted small">Photos come from Wikipedia and Wikimedia Commons and are used under the free licence shown for each one.
      Photos have been resized. Tap a photographer's name to see the original file and its full licence. Venues without a free photo show their team colors instead.</p>
    <ul class="credit-list" data-list></ul>
  </section>
  <section class="section">
    <div class="section__head"><h2>Team logos</h2></div>
    <p class="muted">Team and league names and logos are trademarks of their owners. Fancrd shows them only to identify teams and isn't
      affiliated with or endorsed by any team, league or conference.</p>
  </section>
  <section class="section">
    <div class="section__head"><h2>Game data</h2></div>
    <ul class="plain-list muted">
      <li>NFL schedules: nflverse (CC BY 4.0)</li>
      <li>College football: CollegeFootballData.com</li>
      <li>MLB: The information used here was obtained free of charge from and is copyrighted by Retrosheet. Interested parties may contact Retrosheet at www.retrosheet.org.</li>
      <li>NBA: FiveThirtyEight (CC BY 4.0) and Wikipedia game logs (CC BY-SA 4.0)</li>
      <li>Game-day weather: <a href="https://open-meteo.com">Open-Meteo</a> (CC BY 4.0), from ERA5 and national weather services</li>
      <li>State outlines: US Census Bureau, via us-atlas (ISC)</li>
      <li>Maps: © OpenStreetMap contributors</li>
    </ul>
  </section>`;

  const list = root.querySelector('[data-list]');
  const count = root.querySelector('[data-count]');
  const venues = VENUES.filter(v => !v.more || v.former).concat(VENUES.filter(v => v.more && !v.former));
  // /credits?manifest prints every photo found as JSON, for saving into js/data/venue-photos.js
  if (location.search.includes('manifest')) {
    const pre = document.createElement('pre');
    pre.className = 'small';
    root.replaceChildren(pre);
    (async () => {
      for (let i = 0; i < venues.length; i += 80) await loadVenuePhotos(venues.slice(i, i + 80).map(v => v.id));
      const short = src => src.split('?')[0].replace('https://upload.wikimedia.org/wikipedia/commons/', 'U/').replace('https://thumb.wikimedia.org/wikipedia/commons/thumb/', 'T/').replace('https://upload.wikimedia.org/wikipedia/commons/thumb/', 'T/');
      const rows = venues.map(v => [v.id, venuePhoto(v.id)]).filter(([, p]) => p).map(([id, p]) => [id, short(p.src), p.author.slice(0, 60), p.license]);
      const none = venues.filter(v => !venuePhoto(v.id)).map(v => v.id);
      pre.textContent = 'MANIFEST ' + JSON.stringify({ rows, none }) + ' END';
    })();
    return;
  }
  // /credits?audit shows every venue as a small tile, missing photos in red, for checking picks
  const audit = location.search.includes('audit');
  const draw = () => {
    if (audit) {
      list.className = 'audit-grid';
      list.setAttribute('aria-hidden', 'true');
      list.innerHTML = venues.map(v => { const p = venuePhoto(v.id);
        return `<li class="${p ? '' : 'none'}" style="${p ? `background-image:url(&quot;${esc(p.src)}&quot;)` : ''}"><span>${esc(v.id)}${p?.via ? ` · ${p.via}` : ''}</span></li>`; }).join('');
      count.textContent = `${venues.filter(v => venuePhoto(v.id)).length} of ${venues.length}`;
      return;
    }
    const rows = venues.map(v => ({ v, p: venuePhoto(v.id) })).filter(x => x.p);
    count.textContent = `${rows.length.toLocaleString()} of ${venues.length.toLocaleString()} venues`;
    list.innerHTML = rows.map(({ v, p }) => `<li>
      <a class="credit-list__thumb" href="/venue/${v.id}" aria-label="${esc(v.name)}"><img src="${esc(sizedSrc(p.src, 88))}" alt="" loading="lazy"></a>
      <div><a href="/venue/${v.id}"><b>${esc(v.name)}</b></a><div class="muted small">${photoCredit(p)}</div></div>
    </li>`).join('');
  };
  draw();
  // Look the rest up in groups so the list fills in as it goes
  let alive = true;
  (async () => {
    for (let i = 0; i < venues.length && alive; i += 80) {
      await loadVenuePhotos(venues.slice(i, i + 80).map(v => v.id));
      if (alive) draw();
    }
  })();
  return () => { alive = false; };
}
