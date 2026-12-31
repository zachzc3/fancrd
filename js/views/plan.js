// /plan: mark a game you plan to go to. The fans you follow see it on their pages.
import { navigate } from '../router.js';
import { addPlan, getProfile, isSignedIn, plansAvailable } from '../store.js';
import { VENUES, VENUE_BY_ID, TEAMS, LEAGUES, venueLeagues } from '../data/venues.js';
import { esc, toast } from '../components/ui.js';
import { openVenuePicker } from '../components/venue-map.js';
import { planError } from '../components/plans.js';

export function renderPlan(root) {
  if (!isSignedIn()) {
    root.innerHTML = `<section class="empty"><h1>Planning to go?</h1>
      <p class="muted">Create a free account to mark the games you're going to and see which friends will be there.</p>
      <p><a class="btn btn--primary" href="/join">Create your Fancrd</a></p>
      <p class="muted small">Already have one? <a href="/signin">Sign in</a></p></section>`;
    return;
  }
  if (!plansAvailable()) {
    root.innerHTML = `<section class="empty"><h1>Planning to go</h1>
      <p class="muted">This is almost ready. It switches on once the site's database is updated.</p>
      <p><a class="btn btn--ghost" href="/profile">Back to your profile</a></p></section>`;
    return;
  }
  const params = new URLSearchParams(location.search);
  const preVenue = VENUE_BY_ID[params.get('venue')];
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
  const favs = getProfile().favoriteTeams || [];

  root.innerHTML = `
  <section class="page-head"><h1>I'm planning to go</h1>
    <p class="muted">Mark a game on your calendar. The fans you follow will see it on your profile and the venue page, and you'll see who else is going.</p></section>
  <form class="form card-form" id="plan-form" novalidate>
    <div class="form-grid">
      <label class="field"><span>League</span><select name="league">${LEAGUES.map(l => `<option value="${l.id}">${l.name}</option>`).join('')}</select></label>
      <div class="field"><label for="plan-venue">Venue</label><select name="venue" id="plan-venue" required></select>
        <button type="button" class="link small" data-map>Find it on the map</button></div>
      <label class="field"><span>Date</span><input type="date" name="date" min="${day(0)}" max="${day(730)}" required></label>
      <label class="field"><span>Start time (local) <small class="muted">optional</small></span><input type="time" name="time"></label>
    </div>
    <div class="form-grid form-grid--2">
      <label class="field"><span>Home team</span><select name="home"></select></label>
      <label class="field"><span>Opponent <small class="muted">optional</small></span><select name="away"></select></label>
    </div>
    <p class="err" data-form-err></p>
    <div class="actions"><a class="btn btn--ghost" href="/profile">Cancel</a><button class="btn btn--primary" type="submit">I'm going</button></div>
    <p class="muted small">Only fans you follow can see your plans. After the game, log it in one tap.</p>
  </form>`;

  const form = root.querySelector('#plan-form');
  const $ = n => form.elements[n];
  const fillVenues = () => {
    const league = $('league').value;
    $('venue').innerHTML = VENUES.filter(v => venueLeagues(v).includes(league)).sort((a, b) => a.name.localeCompare(b.name))
      .map(v => `<option value="${v.id}">${esc(v.name)} — ${esc(v.city)}, ${esc(v.state)}</option>`).join('');
  };
  const fillTeams = () => {
    const league = $('league').value;
    const opts = Object.values(TEAMS).filter(t => t.league === league).sort((a, b) => a.name.localeCompare(b.name))
      .map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
    $('home').innerHTML = '<option value="">Not a game (just visiting)</option>' + opts;
    $('away').innerHTML = '<option value="">Not sure yet</option>' + opts;
    syncHome();
  };
  const syncHome = () => {
    const v = VENUE_BY_ID[$('venue').value];
    const tenant = v?.teams.find(t => TEAMS[t]?.league === $('league').value);
    $('home').value = tenant || '';
  };
  // Start where the fan is most likely headed: the picked venue, else a favorite team's league
  const startLeague = preVenue ? venueLeagues(preVenue)[0] : TEAMS[favs[0]]?.league;
  if (startLeague) $('league').value = startLeague;
  fillVenues();
  if (preVenue) $('venue').value = preVenue.id;
  else {
    const home = Object.values(VENUE_BY_ID).find(v => v.teams?.includes(favs.find(t => TEAMS[t]?.league === $('league').value)));
    if (home && [...$('venue').options].some(o => o.value === home.id)) $('venue').value = home.id;
  }
  fillTeams();

  $('league').addEventListener('change', () => { fillVenues(); fillTeams(); });
  $('venue').addEventListener('change', syncHome);
  form.querySelector('[data-map]').addEventListener('click', () => openVenuePicker({
    onPick: v => {
      const leagues = venueLeagues(v);
      if (!leagues.includes($('league').value)) { $('league').value = leagues[0]; fillVenues(); fillTeams(); }
      $('venue').value = v.id;
      syncHome();
    },
  }));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const err = form.querySelector('[data-form-err]');
    const date = $('date').value;
    if (!date) { err.textContent = 'Add the date of the game.'; return; }
    if (date < day(0)) { err.textContent = 'That date has passed. Log the game instead.'; return; }
    if (date > day(730)) { err.textContent = 'Pick a date in the next two years.'; return; }
    if ($('away').value && $('away').value === $('home').value) { err.textContent = 'A team can’t play itself.'; return; }
    if ($('away').value && !$('home').value) { err.textContent = 'Pick the home team too.'; return; }
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    try {
      await addPlan({ league: $('league').value, venue: $('venue').value, date, time: $('time').value, home: $('home').value || null, away: $('away').value || null });
    } catch (ex) { err.textContent = planError(ex); button.disabled = false; return; }
    navigate('/profile');
    toast("You're going! The fans you follow can see it.");
  });
}
