import { getLogs, getProfile, getFollowingLogs, isSignedIn } from '../store.js';
import { SAMPLE_USER, SAMPLE_LOGS } from '../data/sample.js';
import { VENUES, VENUE_BY_ID, TEAMS, LEAGUES } from '../data/venues.js';
import { computeStats, communityRating, byRating } from '../stats.js';
import { evaluateBadges, DIFFICULTY_ORDER } from '../badges-engine.js';
import { esc, iconSvg } from '../components/ui.js';
import { fancrdCard, bindCards } from '../components/card.js';
import { badgeArt } from '../components/badge-art.js';
import { ticketStub, bindStubs } from '../components/stub.js';
import { venueCard } from '../components/venue-card.js';
import { nearMeSection, bindNearMe } from '../components/near-me.js';
import { hydratePhotos } from '../photos.js';
import { RIVALRIES } from '../data/rivalries.js';
import { rivalryCard, bindRivalries } from './rivalries.js';
import { plansSection, bindPlans } from '../components/plans.js';
import { seasonYears, seasonName } from './season.js';
import { navigate } from '../router.js';

const HOME_RIVALRIES = ['the-game', 'bears-packers', 'lakers-celtics'];
const HEADLINE = '<h1>Visit. Watch it. <span class="red">Fancrd it.</span></h1>';

export function renderHome(root) {
  if (isSignedIn()) renderFanHome(root); else renderWelcome(root);
}

// Signed out: what Fancrd is, a way to try it, and one thing to do next
function renderWelcome(root) {
  const badges = evaluateBadges([], getProfile());
  // One badge from each difficulty, then one more
  const shown = [...DIFFICULTY_ORDER.map(d => badges.find(b => b.difficulty === d)).filter(Boolean)];
  shown.push(badges.find(b => !shown.includes(b)));

  root.innerHTML = `
  <section class="hero">
    <div class="hero__copy">
      ${HEADLINE}
      <p class="lead">Log every game you've been to, rate every stadium, and collect badges from Lambeau to the Rose Bowl.</p>
      <div class="hero__cta">
        <a class="btn btn--primary btn--lg" href="/join">Create your Fancrd</a>
        <a class="btn btn--ghost btn--lg" href="#try" data-try>Try it first</a>
      </div>
      <p class="muted small">Free · ${LEAGUES.map(l => l.name).join(' · ')}</p>
    </div>
    <div class="hero__sample">
      ${fancrdCard(SAMPLE_USER, computeStats(SAMPLE_LOGS), { size: 'fc--lg' })}
      <p class="muted small">Sample card. Tap ⟲ to flip it, or <a href="/profile">see the full sample profile</a>.</p>
    </div>
  </section>

  <section class="try-it" id="try">
    <div><h2>Which games were you at?</h2>
      <p class="muted">Pick a team and a season, then check off the games. No account needed.</p></div>
    <form class="season-controls" data-try-form>
      <label class="field"><span>Team</span><select name="team" required><option value="">Choose a team</option>${LEAGUES.map(l =>
        `<optgroup label="${esc(l.name)}">${Object.values(TEAMS).filter(t => t.league === l.id).sort((a, b) => a.name.localeCompare(b.name))
          .map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label class="field"><span>Season</span><select name="season" disabled><option value="">Choose a team first</option></select></label>
      <button class="btn btn--primary" type="submit">Show the games</button>
    </form>
  </section>

  <section class="features">
    <a class="feature" href="/season">${iconSvg('baseball')}<h3>Log every game</h3><p>Date, teams, score, who you went with. Your ticket-stub collection builds itself.</p></a>
    <a class="feature" href="/venues">${iconSvg('pennant')}<h3>Rate the venue</h3><p>Food, seats, parking, transit. Help the next fan know before they go.</p></a>
    <a class="feature" href="/recap">${iconSvg('trophy')}<h3>Card your year</h3><p>Every game and every new stadium, on one page you can share. See a sample year.</p></a>
  </section>

  <section class="section">
    <div class="section__head"><h2>${badges.length} badges to collect</h2><a href="/badges">See them all →</a></div>
    <div class="home-badges">${shown.map(b => `<a href="/badges">${badgeArt(b, { size: 96 })}<b>${esc(b.name)}</b><small class="muted">${esc(b.description)}</small></a>`).join('')}</div>
  </section>

  <section class="final-cta">
    <h2>Your seat. Your card.</h2>
    <a class="btn btn--primary btn--lg" href="/join">Create your Fancrd</a>
  </section>`;

  bindCards(root);
  root.querySelector('[data-try]').addEventListener('click', e => {
    e.preventDefault();
    root.querySelector('#try').scrollIntoView({ behavior: 'smooth', block: 'center' });
    form.elements.team.focus({ preventScroll: true });
  });
  const form = root.querySelector('[data-try-form]');
  const { team, season } = form.elements;
  const fillSeasons = async () => {
    const picked = team.value;
    const league = TEAMS[picked]?.league;
    const years = league ? await seasonYears(league) : [];
    if (picked !== team.value) return;
    season.disabled = !years.length;
    season.innerHTML = years.map(y => `<option value="${y}">${seasonName(league, y)}</option>`).join('') || '<option value="">Choose a team first</option>';
  };
  team.addEventListener('change', fillSeasons);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const p = { league: TEAMS[team.value].league, team: team.value };
    if (season.value) p.season = season.value;
    navigate('/season?' + new URLSearchParams(p));
  });
}

// The latest games from fans you follow
function followingFeed() {
  const items = getFollowingLogs();
  if (!items.length) return '<li class="muted">Follow fans to see their games here. Search for someone at the top of the page.</li>';
  return items.map(l => `<li>
    <a class="avatar" href="/u/${esc(l.fan.username)}" style="--c1:${TEAMS[l.fan.favoriteTeams[0]]?.colors[0] || '#e30a0a'}">${iconSvg(l.fan.icon)}</a>
    <div><a href="/u/${esc(l.fan.username)}"><b>${esc(l.fan.displayName)}</b></a> logged <a href="/venue/${esc(l.venue)}">${esc(VENUE_BY_ID[l.venue]?.name)}</a></div>
  </li>`).join('');
}

function renderFanHome(root) {
  const me = getProfile();
  const logs = getLogs();
  const featured = VENUES.filter(v => !v.more).sort(byRating).slice(0, 8);
  const rated = featured.every(v => communityRating(v.id).reviews);

  root.innerHTML = `
  <section class="hero">
    <div class="hero__copy">
      ${HEADLINE}
      <p class="lead">Your seat. Your card. Where were you this week?</p>
      <div class="hero__cta"><a class="btn btn--primary btn--lg" href="/log">Log a game</a><a class="btn btn--ghost btn--lg" href="/profile">View my Fancrd</a></div>
      <p class="small"><a href="/season">Log a whole season at once →</a> &nbsp; <a href="/recap">My year in review →</a></p>
    </div>
    <div class="hero__sample">${fancrdCard(me, computeStats(logs), { size: 'fc--lg' })}</div>
  </section>

  <div class="two-col">
    <section class="section">
      <div class="section__head"><h2>Friends' activity</h2></div>
      <ul class="feed">${followingFeed()}</ul>
    </section>
    <section class="section">
      <div class="section__head"><h2>${esc(me.displayName)}'s latest</h2><a href="/profile">Profile →</a></div>
      <div class="stub-list">${logs.slice(0, 3).map(ticketStub).join('') || '<p class="muted">No games yet. <a href="/log">Log your first one</a>.</p>'}</div>
    </section>
  </div>

  ${plansSection({ where: 'home', limit: 4 })}
  ${nearMeSection()}

  <section class="section">
    <div class="section__head"><h2>${rated ? 'Top rated venues' : 'Venues to visit'}</h2><a href="/venues">All venues →</a></div>
    <div class="venue-grid">${featured.map(v => venueCard(v, { visited: logs.some(l => l.venue === v.id) })).join('')}</div>
  </section>

  <section class="section">
    <div class="section__head"><h2>Rivalry polls</h2><a href="/rivalries">All ${RIVALRIES.length} →</a></div>
    <div class="rivalry-grid rivalry-grid--home" data-rivalries>${HOME_RIVALRIES.map(id => rivalryCard(RIVALRIES.find(r => r.id === id), { compact: true })).join('')}</div>
  </section>`;

  bindCards(root);
  bindStubs(root, id => getLogs().find(l => l.id === id));
  bindPlans(root);
  hydratePhotos(root);
  bindNearMe(root);
  const rv = root.querySelector('[data-rivalries]');
  bindRivalries(rv, id => {
    const tmp = document.createElement('div');
    tmp.innerHTML = rivalryCard(RIVALRIES.find(r => r.id === id), { compact: true });
    rv.querySelector(`#r-${id}`).replaceWith(tmp.firstElementChild);
    hydratePhotos(rv);
  });
}
