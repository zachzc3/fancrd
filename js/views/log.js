import { navigate } from '../router.js';
import { getLogs, getVenueRatings, getProfile, addLog, updateLog, getFriends, isSignedIn } from '../store.js';
import { VENUES, VENUE_BY_ID, TEAMS, LEAGUES, venueLeagues } from '../data/venues.js';
import { evaluateBadges } from '../badges-engine.js';
import { esc, stars, bindStars, toast, fmtDate } from '../components/ui.js';
import { venueRatingFields, bindVenueRating, missingOverall, MISSING_OVERALL } from '../components/stub.js';
import { findGames, coverage } from '../autofill.js';
import { openVenuePicker } from '../components/venue-map.js';

export function renderLog(root) {
  if (!isSignedIn()) {
    root.innerHTML = `<section class="empty"><h1>Log your games</h1>
      <p class="muted">Create a free account to save every game you've been to, or start checking off games first.</p>
      <p class="btn-row btn-row--center"><a class="btn btn--primary" href="/join">Create your Fancrd</a><a class="btn btn--ghost" href="/season">Try it first</a></p>
      <p class="muted small">Already have one? <a href="/signin">Sign in</a></p></section>`;
    return;
  }
  const params = new URLSearchParams(location.search);
  const preVenue = VENUE_BY_ID[params.get('venue')];
  const me = getProfile();
  // /log?edit=<id>: the same form, filled with a logged event, saving over it
  const editing = params.get('edit') ? getLogs().find(l => l.id === params.get('edit')) : null;
  const rating = { ...(editing?.rating || {}) };
  let gameRating = editing?.gameRating || 0;
  const today = new Date().toISOString().slice(0, 10);

  root.innerHTML = `
  <section class="page-head">${editing
    ? '<h1>Edit event</h1><p class="muted">Fix the venue, date, teams or anything else. Your photo stays.</p>'
    : '<h1>Log an event</h1><p class="muted">Add a game you went to. It lands on your profile as a ticket stub. Went to a lot? <a href="/season">Check off a whole season at once</a></p>'}</section>
  <form class="form card-form" id="log-form" novalidate>
    <div class="seg seg--wide" role="tablist">
      <button type="button" data-kind="game" class="on">A game</button>
      <button type="button" data-kind="visit">Just the stadium</button>
    </div>
    <p class="muted small" data-visit-note hidden>Don't remember the game? Log the venue now and add details later.</p>

    <div class="form-grid">
      <label class="field"><span>League</span><select name="league">${LEAGUES.map(l => `<option value="${l.id}">${l.name}</option>`).join('')}</select></label>
      <div class="field"><label for="log-venue">Venue</label><select name="venue" id="log-venue" required></select>
        <button type="button" class="link small" data-map>Find it on the map</button></div>
      <label class="field"><span>Date</span><input type="date" name="date" max="${today}" required></label>
      <label class="field" data-game><span>Start time (local)</span><input type="time" name="time"></label>
    </div>
    <div class="autofill" data-game data-autofill aria-live="polite">
      <p class="muted small">Pick the venue and date and we'll fill in the game for you.</p>
    </div>

    <div data-game>
      <div class="form-grid form-grid--match">
        <label class="field"><span>Away team</span><select name="away"></select></label>
        <label class="field field--score"><span>Score</span><input type="number" name="awayScore" min="0" max="200" inputmode="numeric"></label>
        <label class="field"><span>Home team</span><select name="home"></select></label>
        <label class="field field--score"><span>Score</span><input type="number" name="homeScore" min="0" max="200" inputmode="numeric"></label>
      </div>
      <div class="chips">
        <label class="chip"><input type="checkbox" name="neutral"><span>Neutral site</span></label>
        <label class="chip"><input type="checkbox" name="extra"><span data-extra-label>Overtime</span></label>
        <label class="chip" data-mlb><input type="checkbox" name="doubleheader"><span>Doubleheader</span></label>
        <label class="chip" data-mlb><input type="checkbox" name="openingDay"><span>Opening Day</span></label>
      </div>
    </div>

    <fieldset class="field"><legend>Went with</legend>
      <div class="chips">${getFriends().filter(f => (me.following || []).includes(f.username))
        .map(f => `<label class="chip"><input type="checkbox" name="with" value="${f.username}"><span>@${esc(f.username)}</span></label>`).join('')}</div>
    </fieldset>

    <fieldset class="field review-box"><legend>Your review <small class="muted">optional</small></legend>
      <div class="rating-row rating-row--main" data-game><span>Rate the game</span>${stars(gameRating, { name: 'game', editable: true })}</div>
      <textarea name="notes" rows="3" aria-label="Review" placeholder="How was it? Best moment, where you sat, what you ate…"></textarea>
    </fieldset>

    <fieldset class="field review-box"><legend>Rate the venue <small class="muted">optional</small></legend>
      <p class="muted small" data-last-rating></p>
      <div class="ratings ratings--inline">${venueRatingFields(rating)}</div>
    </fieldset>
    <p class="err" data-form-err></p>
    <div class="actions"><a class="btn btn--ghost" href="/profile">Cancel</a><button class="btn btn--primary" type="submit">${editing ? 'Save changes' : 'Fancrd it'}</button></div>
    <p class="muted small credits">Game details from <a href="https://github.com/nflverse/nflverse-data">nflverse</a> (CC BY 4.0), <a href="https://collegefootballdata.com">CollegeFootballData.com</a>, NBA results from <a href="https://github.com/fivethirtyeight/data/tree/master/nba-elo">FiveThirtyEight</a> (CC BY 4.0) and Wikipedia game logs (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>), NHL results from <a href="https://github.com/fivethirtyeight/data/tree/master/nhl-forecasts">FiveThirtyEight</a> (CC BY 4.0) and Wikipedia game logs, and Retrosheet. The information used here was obtained free of charge from and is copyrighted by Retrosheet. Interested parties may contact Retrosheet at <a href="https://www.retrosheet.org">www.retrosheet.org</a>.</p>
  </form>`;

  const form = root.querySelector('#log-form');
  const $ = n => form.elements[n];
  let kind = editing ? (editing.home ? 'game' : 'visit') : params.get('visit') ? 'visit' : 'game';

  const fillVenues = () => {
    const league = $('league').value;
    const list = VENUES.filter(v => venueLeagues(v).includes(league)).sort((a, b) => a.name.localeCompare(b.name));
    $('venue').innerHTML = list.map(v => `<option value="${v.id}">${esc(v.name)} — ${esc(v.city)}, ${esc(v.state)}</option>`).join('');
  };
  const fillTeams = () => {
    const league = $('league').value;
    const opts = Object.values(TEAMS).filter(t => t.league === league).sort((a, b) => a.name.localeCompare(b.name))
      .map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
    $('home').innerHTML = opts;
    $('away').innerHTML = '<option value="">Choose…</option>' + opts;
    syncHome();
  };
  // Home team defaults to the venue's tenant unless it's a neutral-site game
  // Under "Rate the venue": what the fan said about this venue before, so a new rating can differ
  const showLastRating = () => {
    const past = getVenueRatings().filter(r => r.venue === $('venue').value && r.id !== editing?.venueRatingId);
    const last = past[past.length - 1];
    form.querySelector('[data-last-rating]').innerHTML = last
      ? `You last rated it ${last.overall}★ on ${fmtDate(last.date)}${past.length > 1 ? ` (average ${(past.reduce((a, r) => a + r.overall, 0) / past.length).toFixed(1)} over ${past.length} ratings)` : ''}. Rate it again if your opinion has changed, or leave it blank.`
      : 'How was the stadium itself? You can rate it again on later visits.';
  };
  const syncHome = () => {
    showLastRating();
    const v = VENUE_BY_ID[$('venue').value];
    const tenant = v?.teams.find(t => TEAMS[t].league === $('league').value);
    if (tenant && !$('neutral').checked) $('home').value = tenant;
  };
  const syncKind = () => {
    form.querySelectorAll('[data-kind]').forEach(b => b.classList.toggle('on', b.dataset.kind === kind));
    form.querySelectorAll('[data-game]').forEach(el => { el.hidden = kind === 'visit'; });
    form.querySelector('[data-visit-note]').hidden = kind !== 'visit';
  };
  const syncLeague = () => {
    const mlb = $('league').value === 'MLB';
    form.querySelectorAll('[data-mlb]').forEach(el => { el.hidden = !mlb; });
    form.querySelector('[data-extra-label]').textContent = mlb ? 'Extra innings' : 'Overtime';
  };

  if (editing) $('league').value = editing.league || venueLeagues(VENUE_BY_ID[editing.venue])[0];
  else if (preVenue) $('league').value = venueLeagues(preVenue)[0];
  fillVenues();
  if (editing) $('venue').value = editing.venue;
  else if (preVenue) $('venue').value = preVenue.id;
  fillTeams();
  // /log?venue=..&date=..: from a plan's "Did you go?"
  if (!editing && /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') || '') && params.get('date') <= today) $('date').value = params.get('date');
  if (editing) {
    $('date').value = editing.date;
    $('notes').value = editing.notes || '';
    form.querySelectorAll('[name=with]').forEach(c => { c.checked = (editing.with || []).includes(c.value); });
    if (editing.home) {
      $('time').value = editing.time || '';
      for (const k of ['neutral', 'extra', 'doubleheader', 'openingDay']) $(k).checked = !!editing[k];
      $('away').value = editing.away;
      $('home').value = editing.home;
      $('awayScore').value = editing.awayScore ?? '';
      $('homeScore').value = editing.homeScore ?? '';
    }
  }
  syncKind();
  syncLeague();

  // Autofill: look up the game at this venue on this date and fill teams, score, time and flags
  const box = form.querySelector('[data-autofill]');
  const teamLabel = (id, name) => (id ? TEAMS[id].short : name || '?');
  const say = html => { box.innerHTML = `<p class="small">${html}</p>`; };
  let filled = false;   // the game fields hold an autofilled game, not the fan's own typing
  const clearFilled = () => {
    if (!filled) return;
    filled = false;
    $('away').value = ''; syncHome();
    for (const k of ['awayScore', 'homeScore', 'time']) $(k).value = '';
    for (const k of ['neutral', 'extra', 'doubleheader', 'openingDay']) $(k).checked = false;
  };
  const apply = g => {
    filled = true;
    $('away').value = g.away || '';
    if (g.home) $('home').value = g.home;
    $('awayScore').value = g.awayScore ?? '';
    $('homeScore').value = g.homeScore ?? '';
    $('time').value = g.time || '';
    for (const k of ['neutral', 'extra', 'doubleheader', 'openingDay']) $(k).checked = g[k];
    const missing = [[g.away, g.awayName], [g.home, g.homeName]].filter(([id]) => !id).map(([, n]) => n);
    const line = `${esc(teamLabel(g.away, g.awayName))} ${g.awayScore}, ${esc(teamLabel(g.home, g.homeName))} ${g.homeScore}${g.extra ? ($('league').value === 'MLB' ? ' (extra innings)' : ' (OT)') : ''}`;
    return `<b>✓ Filled in:</b> ${line}. Check it, then rate it.` + (missing.length
      ? ` <span class="muted">${missing.map(esc).join(' and ')} ${missing.length > 1 ? "aren't" : "isn't"} on Fancrd's team list yet, so pick ${missing.length > 1 ? 'those teams' : 'that team'} yourself.</span>` : '');
  };
  // Once the fan edits a filled field it's theirs: a later miss won't wipe it
  for (const k of ['away', 'home', 'awayScore', 'homeScore', 'time']) $(k).addEventListener('input', () => { filled = false; });
  let lookup = 0;
  const autofill = async () => {
    const league = $('league').value, date = $('date').value, venue = $('venue').value;
    if (!date || !venue || kind !== 'game') return;
    const n = ++lookup;
    const [games, cov] = await Promise.all([findGames(league, date, venue), coverage()]);
    if (n !== lookup) return;   // a newer lookup started while this one loaded
    const year = +date.slice(0, 4), [from, to] = cov[league] || [];
    if (games.length !== 1) clearFilled();
    if (!games.length) {
      say(from && (year < from || year > to)
        ? `<span class="muted">We don't have ${year} ${esc(league)} schedules yet. Fill in the game below.</span>`
        : `<span class="muted">No ${esc(league)} game found at this venue on that date. Check the date, or fill it in below.</span>`);
      return;
    }
    if (games.length === 1) { say(apply(games[0])); return; }
    // Doubleheader (or two games the same day): let the fan pick
    box.innerHTML = `<p class="small">Two games were played here that day. Which one?</p>
      <div class="chips">${games.map((g, i) => `<button type="button" class="btn btn--ghost btn--sm" data-pick="${i}">Game ${i + 1}: ${esc(teamLabel(g.away, g.awayName))} ${g.awayScore}, ${esc(teamLabel(g.home, g.homeName))} ${g.homeScore}</button>`).join('')}</div>`;
    box.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => say(apply(games[+b.dataset.pick]))));
  };

  $('league').addEventListener('change', () => { fillVenues(); fillTeams(); syncLeague(); autofill(); });
  $('venue').addEventListener('change', () => { syncHome(); autofill(); });
  // The map lists every league's venues; picking one in another league switches the league
  form.querySelector('[data-map]').addEventListener('click', () => openVenuePicker({
    onPick: v => {
      const leagues = venueLeagues(v);
      if (!leagues.includes($('league').value)) { $('league').value = leagues[0]; fillVenues(); fillTeams(); syncLeague(); }
      $('venue').value = v.id;
      syncHome();
      autofill();
    },
  }));
  $('date').addEventListener('change', autofill);
  $('neutral').addEventListener('change', syncHome);
  form.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => { kind = b.dataset.kind; syncKind(); autofill(); }));
  if (!editing && $('date').value) autofill();
  bindStars(form, (k, n) => { if (k === 'game') gameRating = n; else rating[k] = n; });
  bindVenueRating(form, rating);

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const err = form.querySelector('[data-form-err]');
    const date = $('date').value;
    if (!date) { err.textContent = 'Add the date you went.'; return; }
    if (date > today) { err.textContent = 'That date is in the future. Log it after the game!'; return; }
    if (missingOverall(rating)) { err.textContent = MISSING_OVERALL; return; }
    const log = { league: $('league').value, venue: $('venue').value, date, with: [...form.querySelectorAll('[name=with]:checked')].map(c => c.value),
      rating, gameRating: kind === 'game' ? gameRating : 0, notes: $('notes').value.trim() };
    if (kind === 'game') {
      if (!$('away').value) { err.textContent = 'Pick the away team.'; return; }
      if ($('away').value === $('home').value) { err.textContent = 'A team can’t play itself.'; return; }
      const hs = $('homeScore').value, as = $('awayScore').value;
      Object.assign(log, {
        time: $('time').value || '', home: $('home').value, away: $('away').value,
        homeScore: hs === '' ? null : +hs, awayScore: as === '' ? null : +as,
        neutral: $('neutral').checked, extra: $('extra').checked,
        doubleheader: $('doubleheader').checked, openingDay: $('openingDay').checked,
      });
    } else {
      // A stadium visit has no game: clear any game details an edited event had
      Object.assign(log, { time: '', home: null, away: null, homeScore: null, awayScore: null,
        neutral: false, extra: false, doubleheader: false, openingDay: false });
    }
    const before = new Set(evaluateBadges(getLogs(), me).filter(b => b.earned).map(b => b.id));
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    try { await (editing ? updateLog(editing.id, log) : addLog(log)); } catch (ex) { err.textContent = ex.message || 'Could not save. Please try again.'; button.disabled = false; return; }
    const unlocked = evaluateBadges(getLogs(), getProfile()).filter(b => b.earned && !before.has(b.id));
    navigate('/profile');
    toast(unlocked.length
      ? `<b>Badge${unlocked.length > 1 ? 's' : ''} unlocked!</b> ${unlocked.map(b => esc(b.name)).join(', ')}`
      : editing ? 'Saved. Your ticket stub is updated.' : 'Logged! Your ticket stub is on your profile.');
  });
}
