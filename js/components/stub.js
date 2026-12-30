// Ticket stub for a logged event + its detail editor: the fan's review of the game (stars, text, photo)
// and, separately, the venue rating they gave on that visit.
import { TEAMS, VENUE_BY_ID } from '../data/venues.js';
import { updateLog, removeLog, isSignedIn, getProfile } from '../store.js';
import { gameDayPanel, fillGameDay } from '../game-stats.js';
import { esc, fmtDate, fmtTime, stars, bindStars, openModal, closeModal, readFileAsDataUrl, teamChip, toast } from './ui.js';

export const RATING_FIELDS = [
  ['food', 'Food & drink'], ['seating', 'Seating'], ['amenities', 'Amenities'],
  ['parking', 'Parking'], ['transit', 'Public transit'],
];

// Venue rating fields: overall, each category (stars or N/A, -1, for things you didn't use, like
// public transit) and an optional note. Used by the log form, the stub detail and the venue page.
export function venueRatingFields(rating, { editable = true } = {}) {
  const row = ([k, label]) => `<div class="rating-row ${rating[k] === -1 ? 'na' : ''}" data-row="${k}"><span>${label}</span>
    <span class="rating-row__val">${editable
    ? `${stars(rating[k] > 0 ? rating[k] : 0, { name: k, editable })}<button type="button" class="na-btn" data-na="${k}" aria-pressed="${rating[k] === -1}" title="Doesn't apply">N/A</button>`
    : rating[k] === -1 ? '<span class="muted small">N/A</span>' : stars(rating[k])}</span></div>`;
  return `<div class="rating-row rating-row--main"><span>Overall</span>${stars(rating.overall || 0, { name: 'overall', editable })}</div>
    ${RATING_FIELDS.map(row).join('')}
    ${editable ? `<textarea class="rating-note" rows="2" maxlength="1000" aria-label="Note about the venue" placeholder="Add a note about the venue (optional)">${esc(rating.note || '')}</textarea>`
    : rating.note ? `<p class="rating-note-text">${esc(rating.note)}</p>` : ''}`;
}

// Wires the N/A buttons and note; stars are wired by the caller's bindStars
export function bindVenueRating(root, rating) {
  root.querySelectorAll('[data-na]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.na, row = b.closest('[data-row]');
    rating[k] = rating[k] === -1 ? 0 : -1;
    row.classList.toggle('na', rating[k] === -1);
    b.setAttribute('aria-pressed', rating[k] === -1);
    row.querySelectorAll('.star').forEach(x => x.classList.remove('on'));
  }));
  // Picking stars for a category undoes its N/A
  root.querySelectorAll('[data-row] .stars--edit').forEach(g => g.addEventListener('click', e => {
    if (!e.target.closest('[data-star]')) return;
    const row = g.closest('[data-row]');
    row.classList.remove('na');
    row.querySelector('[data-na]').setAttribute('aria-pressed', 'false');
  }));
  root.querySelector('.rating-note')?.addEventListener('input', e => { rating.note = e.target.value; });
}

// Stars on a category or a note need an overall rating to save
export const missingOverall = r => !r.overall && (RATING_FIELDS.some(([k]) => r[k] > 0) || !!r.note?.trim());
export const MISSING_OVERALL = 'Give the venue an overall star rating too, or clear the others.';

function matchup(log) {
  if (!log.home) return '<span class="stub__visit">Stadium visit</span>';
  const h = TEAMS[log.home], a = TEAMS[log.away];
  const score = log.homeScore != null && log.awayScore != null
    ? `<span class="stub__score">${log.awayScore}–${log.homeScore}${log.extra ? ` <small>${log.league === 'MLB' ? 'F/X' : 'OT'}</small>` : ''}</span>` : '';
  return `${teamChip(log.away, { size: 'sm' })}<span class="stub__vs">${log.neutral ? 'vs' : '@'}</span>${teamChip(log.home, { size: 'sm' })}
    <span class="stub__names">${esc(a?.short)} ${log.neutral ? 'vs' : '@'} ${esc(h?.short)}</span>${score}`;
}

export function ticketStub(log) {
  const v = VENUE_BY_ID[log.venue];
  const d = new Date(log.date + 'T12:00:00');
  return `
  <div class="stub" role="button" tabindex="0" data-log="${log.id}" aria-label="Open this ticket stub">
    <div class="stub__main">
      <div class="stub__top"><span class="stub__league">${esc(log.league || '')}</span><span class="stub__attended">✓ Attended</span>${log.doubleheader ? '<span class="stub__tag">DH</span>' : ''}${log.openingDay ? '<span class="stub__tag">Opening Day</span>' : ''}</div>
      <div class="stub__matchup">${matchup(log)}</div>
      <a class="stub__venue" href="#/venue/${esc(log.venue)}" data-venue-page>${esc(v?.name)}</a>
      <div class="stub__meta">${esc(v?.city)}, ${esc(v?.state)}${log.time ? ' · ' + fmtTime(log.time) : ''}</div>
    </div>
    <div class="stub__tear">
      <div class="stub__mon">${d.toLocaleString('en-US', { month: 'short' }).toUpperCase()}</div>
      <div class="stub__day">${d.getDate()}</div>
      <div class="stub__yr">${d.getFullYear()}</div>
      ${log.gameRating ? stars(log.gameRating) : ''}
    </div>
  </div>`;
}

// favorites: the stub owner's favorite teams, for "your team" in the game-day panel
export function bindStubs(root, getLog, { editable = isSignedIn(), favorites } = {}) {
  root.querySelectorAll('[data-log]').forEach(el => {
    // The stadium name is its own link to the venue page; anywhere else opens the stub
    el.addEventListener('click', e => { if (!e.target.closest('[data-venue-page]')) openStubDetail(getLog(el.dataset.log), editable, favorites); });
    el.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target === el) { e.preventDefault(); openStubDetail(getLog(el.dataset.log), editable, favorites); }
    });
  });
}

export function openStubDetail(log, editable = isSignedIn(), favorites = getProfile().favoriteTeams || []) {
  if (!log) return;
  const v = VENUE_BY_ID[log.venue];
  const rating = { ...(log.rating || {}) };
  let gameRating = log.gameRating || 0;
  let photo = log.photo || null;
  let photoFile = null;
  const title = log.home ? `${TEAMS[log.away]?.name} ${log.neutral ? 'vs' : '@'} ${TEAMS[log.home]?.name}` : 'Stadium visit';
  openModal(`
    <div class="stub-detail">
      <div class="stub-detail__head">
        <div class="eyebrow">${esc(log.league || '')} · ${fmtDate(log.date)}${log.time ? ' · ' + fmtTime(log.time) : ''}</div>
        <h2>${esc(title)}</h2>
        <div class="muted"><a href="#/venue/${esc(log.venue)}" data-venue-link>${esc(v?.name)}</a> — ${esc(v?.city)}, ${esc(v?.state)}${log.homeScore != null ? ` · Final ${log.awayScore}–${log.homeScore}` : ''}</div>
      </div>
      ${gameDayPanel(log, favorites)}
      <div class="stub-detail__grid">
        <div>
          <div class="photo-drop ${photo ? 'has-photo' : ''}">
            ${photo ? `<img src="${photo}" alt="">` : '<span>Add a photo from the game</span>'}
            ${editable ? '<input type="file" accept="image/*" aria-label="Upload photo">' : ''}
          </div>
          <div class="review-box">
            <h3>Review</h3>
            ${log.home ? `<div class="rating-row rating-row--main"><span>The game</span>${stars(gameRating, { name: 'game', editable })}</div>` : ''}
            ${editable || log.notes ? `<textarea rows="4" aria-label="Review" ${editable ? '' : 'readonly'} placeholder="How was it? Best moment, where you sat, what you ate…">${esc(log.notes || '')}</textarea>` : ''}
          </div>
        </div>
        <div class="ratings">
          <h3>The venue, this visit</h3>
          ${venueRatingFields(rating, { editable })}
          <a class="small" href="#/venue/${esc(log.venue)}" data-venue-link>All your ratings of ${esc(v?.name)}</a>
          ${(log.with || []).length ? `<div class="with">With ${log.with.map(u => `<a href="#/u/${esc(u)}">@${esc(u)}</a>`).join(', ')}</div>` : ''}
        </div>
      </div>
      ${editable ? `<div class="actions">
        <button class="btn btn--ghost btn--danger" data-remove type="button">Remove</button>
        <a class="btn btn--ghost" data-edit href="#/log?edit=${encodeURIComponent(log.id)}">Edit details</a>
        <button class="btn btn--primary" data-save type="button">Save</button></div>` : ''}
    </div>`, {
    wide: true,
    onMount: m => {
      fillGameDay(m, log);
      m.querySelectorAll('[data-venue-link]').forEach(a => a.addEventListener('click', () => closeModal()));
      if (!editable) return;
      bindStars(m, (k, n) => { if (k === 'game') gameRating = n; else rating[k] = n; });
      bindVenueRating(m, rating);
      m.querySelector('input[type=file]').addEventListener('change', async e => {
        const f = e.target.files[0];
        if (!f) return;
        photoFile = f;
        photo = await readFileAsDataUrl(f);
        const drop = m.querySelector('.photo-drop');
        drop.classList.add('has-photo');
        drop.querySelector('span, img')?.remove();
        drop.insertAdjacentHTML('afterbegin', `<img src="${photo}" alt="">`);
      });
      m.querySelector('[data-save]').addEventListener('click', async () => {
        if (missingOverall(rating)) { toast(MISSING_OVERALL); return; }
        try { await updateLog(log.id, { rating, gameRating, photoFile, notes: m.querySelector('textarea[aria-label=Review]')?.value ?? log.notes }); } catch (ex) { toast(esc(ex.message || 'Could not save. Please try again.')); return; }
        closeModal();
        toast('Ticket stub saved');
      });
      m.querySelector('[data-edit]').addEventListener('click', () => closeModal());
      m.querySelector('[data-remove]').addEventListener('click', async () => {
        if (!confirm('Remove this game from your log? Its review, photo and the venue rating from this visit go too.')) return;
        try { await removeLog(log.id); } catch (ex) { toast(esc(ex.message || 'Could not remove. Please try again.')); return; }
        closeModal();
        toast('Event removed');
      });
    },
  });
}
