// App shell: page routes, header state, global search.
import { currentPath, navigate, onNavigate, startRouter, upgradeOldLink } from './router.js';
import { pendingBanner, bindPending } from './components/pending-games.js';
import { renderPrivacy, renderTerms } from './views/legal.js';
import { setDemo, initStore, onChange, isSignedIn, signOut, getProfile, searchFans, isRecoveringPassword } from './store.js';
import { VENUES, TEAMS } from './data/venues.js';
import { esc, closeModal, toast, miniLogo, venueLogos } from './components/ui.js';
import { renderHome } from './views/home.js';
import { renderProfile, renderFriendProfile } from './views/profile.js';
import { renderPassport } from './views/passport.js';
import { renderVenues, renderVenue } from './views/venues.js';
import { renderRankings } from './views/rankings.js';
import { renderSignIn, renderJoin, renderNewPassword } from './views/auth.js';
import { renderLog } from './views/log.js';
import { renderSeason } from './views/season.js';
import { renderCredits } from './views/credits.js';
import { renderRecap } from './views/recap.js';
import { renderRivalries } from './views/rivalries.js';
import { renderBadges } from './views/badges.js';
import { renderPlan } from './views/plan.js';
import { renderBucketLists } from './views/bucket-lists.js';
import { renderCompare } from './views/compare.js';
import { renderLeaderboards } from './views/leaderboards.js';

const app = document.getElementById('app');

const ROUTES = [
  [/^\/?$/, renderHome, ''],
  [/^\/profile$/, renderProfile, 'profile'],
  [/^\/u\/([\w-]+)$/, renderFriendProfile, 'profile'],
  [/^\/passport$/, renderPassport, 'passport'],
  [/^\/venues$/, renderVenues, 'venues'],
  [/^\/venue\/([\w-]+)$/, renderVenue, 'venues'],
  [/^\/rankings$/, renderRankings, 'rankings'],
  [/^\/leaderboards$/, renderLeaderboards, 'rankings'],
  [/^\/signin$/, renderSignIn, ''],
  [/^\/join$/, renderJoin, ''],
  [/^\/log$/, renderLog, ''],
  [/^\/plan$/, renderPlan, ''],
  [/^\/(?:season|log\/season)$/, renderSeason, ''],
  [/^\/privacy$/, renderPrivacy, ''],
  [/^\/terms$/, renderTerms, ''],
  [/^\/credits$/, renderCredits, ''],
  [/^\/recap(?:\/(\d{4}))?$/, renderRecap, 'profile'],
  [/^\/badges$/, renderBadges, 'passport'],
  [/^\/bucket-lists$/, renderBucketLists, 'passport'],
  [/^\/compare(?:\/([\w-]+))?$/, renderCompare, 'profile'],
  [/^\/rivalries(?:\/(NFL|CFB|MLB|NBA|NHL))?$/, renderRivalries, 'rankings'],
];

// Signed-out visitors see the sample fan on these pages only, always with a "sample" notice
const DEMO = new Set([renderProfile, renderPassport, renderRecap, renderBucketLists, renderCompare, renderLeaderboards]);
// These two have no notice of their own
const DEMO_NOTICE = new Set([renderPassport, renderRecap]);

let cleanup = null;
function route() {
  const path = currentPath();
  closeModal();
  cleanup?.();
  cleanup = null;
  if (isRecoveringPassword()) {
    app.innerHTML = '';
    renderNewPassword(app);
    return;
  }
  for (const [re, view, nav] of ROUTES) {
    const m = path.match(re);
    if (m) {
      document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === nav));
      app.innerHTML = '';
      setDemo(DEMO.has(view));
      cleanup = view(app, ...m.slice(1)) || null;
      if (!isSignedIn() && DEMO_NOTICE.has(view)) app.insertAdjacentHTML('afterbegin', '<a class="next-up" href="/join"><span class="eyebrow">This is a sample fan</span><b>Create your own Fancrd →</b></a>');
      if (isSignedIn() && (view === renderProfile || view === renderHome)) { app.insertAdjacentHTML('afterbegin', pendingBanner()); bindPending(app); }
      const h1 = app.querySelector('h1')?.textContent.trim();
      document.title = path === '/' || !h1 ? 'Fancrd — Your digital fan passport' : `${h1} · Fancrd`;
      window.scrollTo(0, 0);
      return;
    }
  }
  setDemo(false);
  document.title = 'Page not found · Fancrd';
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.remove('active'));
  app.innerHTML = '<section class="empty"><h1>Out of bounds</h1><p><a href="/">Back to the home screen</a></p></section>';
}

function renderAuthNav() {
  const el = document.querySelector('.nav-auth');
  el.innerHTML = isSignedIn()
    ? `<button class="link" type="button" data-signout>Sign out @${esc(getProfile().username)}</button>`
    : '<a href="/signin">Sign in</a><a href="/join">Create account</a>';
  // Visitors can try the season checklist before making an account
  document.querySelector('[data-log]').href = isSignedIn() ? '/log' : '/season';
  el.querySelector('[data-signout]')?.addEventListener('click', async () => {
    try {
      await signOut();
      navigate('/');
      toast('Signed out');
    } catch {
      toast('Could not sign out. Please try again.');
    }
  });
}

// Global search across venues, teams and fans
const searchInput = document.querySelector('.search input');
const searchResults = document.querySelector('.search__results');
const fanRow = p => `<a href="/u/${esc(p.username)}"><span class="tag">Fan</span>${esc(p.displayName)} <small>@${esc(p.username)}</small></a>`;
let searchRun = 0;
searchInput.addEventListener('input', async () => {
  const run = ++searchRun;
  const raw = searchInput.value.trim();
  const q = raw.toLowerCase();
  if (q.length < 2) { searchResults.hidden = true; return; }
  const venues = VENUES.filter(v => `${v.name} ${v.city} ${v.state}`.toLowerCase().includes(q)).slice(0, 5)
    .map(v => `<a href="/venue/${v.id}"><span class="tag">Venue</span>${venueLogos(v)} ${esc(v.name)} <small>${esc(v.city)}, ${esc(v.state)}</small></a>`);
  const teams = Object.values(TEAMS).filter(t => t.name.toLowerCase().includes(q)).slice(0, 5)
    .map(t => {
      // A team with no current or past home venue on file (a few small or defunct college programs)
      // goes to its season checklist instead
      const v = VENUES.find(x => x.teams.includes(t.id)) || VENUES.find(x => (x.pastTeams || []).includes(t.id));
      const href = v ? `/venue/${v.id}` : `/season?league=${t.league}&team=${t.id}`;
      return `<a href="${href}"><span class="tag">${t.league}</span>${miniLogo(t.id)} ${esc(t.name)} <small>${esc(v ? v.name : 'Season checklist')}</small></a>`;
    });
  const draw = fans => {
    const rows = [...venues, ...teams, ...fans];
    searchResults.innerHTML = rows.length ? rows.join('') : '<div class="muted pad">No matches</div>';
    searchResults.hidden = false;
  };
  draw([]);
  let real = [];
  try { real = await searchFans(raw); } catch { /* venues and teams still show */ }
  if (run === searchRun) draw(real.map(fanRow));
});
searchResults.addEventListener('click', () => { searchResults.hidden = true; searchInput.value = ''; });
document.addEventListener('click', e => { if (!e.target.closest('.search')) searchResults.hidden = true; });

// Light / dark switch. The page starts in the theme the script in index.html picked; a tap
// flips it and remembers the choice on this device.
const themeBtn = document.querySelector('.theme-toggle');
const setThemeLabel = () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  themeBtn.setAttribute('aria-label', `Switch to ${next} mode`);
  themeBtn.title = `Switch to ${next} mode`;
};
const applyTheme = t => {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#f5f3ee' : '#1d1d1d');
  setThemeLabel();
};
setThemeLabel();
themeBtn.addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('fancrd.theme', t); } catch { /* storage blocked: still switches for this visit */ }
  applyTheme(t);
});
// Follow the device's setting as it changes, until you pick one yourself
window.matchMedia?.('(prefers-color-scheme: light)').addEventListener?.('change', e => {
  let saved = null;
  try { saved = localStorage.getItem('fancrd.theme'); } catch { /* ignore */ }
  if (!saved) applyTheme(e.matches ? 'light' : 'dark');
});

// Mobile nav
const toggle = document.querySelector('.nav-toggle');
toggle.addEventListener('click', () => {
  const open = document.body.classList.toggle('nav-open');
  toggle.setAttribute('aria-expanded', open);
});
onNavigate(() => { document.body.classList.remove('nav-open'); toggle.setAttribute('aria-expanded', false); });

onChange(() => { renderAuthNav(); route(); });
startRouter();
onNavigate(route);

// An email link that failed (used twice, expired) comes back as ?error=…#error=…, which the
// router would read as a page name. Clean the address and explain on the sign-in page instead.
const authError = (() => {
  const p = new URLSearchParams(location.search);
  const h = new URLSearchParams(location.hash.slice(1));
  const code = p.get('error_code') || h.get('error_code');
  if (!code && !p.get('error') && !h.get('error')) return null;
  history.replaceState(null, '', '/signin');
  return code === 'otp_expired'
    ? 'That email link has expired or was already used. Request a new one below.'
    : (p.get('error_description') || h.get('error_description') || 'That email link didn’t work. Please try again.');
})();

upgradeOldLink();
await initStore();
renderAuthNav();
route();
if (authError) toast(esc(authError));
