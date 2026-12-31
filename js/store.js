// Data layer. Signed-in fans read and write Supabase; signed-out visitors see the read-only
// sample fan. Views read synchronously from the cache here; every write is async and throws
// on failure so the view can show the error. Access rules live in supabase/schema.sql.
import { SAMPLE_USER, SAMPLE_LOGS, SAMPLE_FRIENDS, SAMPLE_FRIEND_LOGS } from './data/sample.js';
import { computeStats, setCommunityRatings } from './stats.js';
import { evaluateBadges } from './badges-engine.js';
import { VENUE_BY_ID } from './data/venues.js';
import { samplePlans, sampleFriendPlans } from './data/sample-plans.js';

const SUPABASE_URL = 'https://zscqnmvjczyuzlulrnea.supabase.co';
// Publishable key: designed to be public. Never put a secret key in this repo.
const SUPABASE_KEY = 'sb_publishable_v7-Aesc4KdqqLYm_UqQQXw_piubhUYh';
const SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.58.0/+esm';
// Emailed links and Google come back to the homepage: it's the address Supabase is set to allow
const HOME_URL = location.origin + '/';
const PENDING_HOME_KEY = 'fancrd.pendingHome';

let db = null;
let session = null;
let me = null;
let logs = [];
let following = [];
let followingLogs = [];
let venueRatings = [];   // the signed-in fan's venue ratings, oldest first
let plans = [];          // the signed-in fan's plans to go, soonest first
let friendPlans = [];    // plans shared by fans they follow
let plansOn = true;      // false until the plans table exists (supabase/migrations/2026-12-30-plans.sql)
let recoveringPassword = false;
let demo = false;        // signed out on a page that shows the sample fan (see DEMO routes in main.js)
// Supabase's PKCE flow doesn't reliably say a sign-in came from a reset email, so the browser that
// asked for the reset remembers it (PKCE links only work in that browser anyway)
const RESET_KEY = 'fancrd-reset-requested';
const RESET_WINDOW = 24 * 60 * 60 * 1000;

const listeners = new Set();
const notify = () => listeners.forEach(fn => fn());
export const onChange = fn => listeners.add(fn);

const check = ({ data, error }) => {
  if (error) throw error;
  return data;
};
const photoUrl = path => (path ? db.storage.from('photos').getPublicUrl(path).data.publicUrl : null);

// Other fans' uploads stay hidden until the site owner approves them
function rowToFan(row) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    favoriteTeams: row.favorite_teams || [],
    icon: row.icon,
    cardFont: row.card_font,
    photo: row.photos_approved ? photoUrl(row.photo_path) : null,
    backPhoto: row.photos_approved ? photoUrl(row.back_photo_path) : null,
    displayedBadges: row.displayed_badges || [],
    isPrivate: row.is_private,
  };
}

function rowToLog(row, { showPhoto = false } = {}) {
  // One rating per visit (log_id is unique), so Supabase may send an object rather than a list
  const vr = Array.isArray(row.venue_ratings) ? row.venue_ratings[0] : row.venue_ratings;
  return {
    id: row.id,
    league: row.league,
    // An id merged into another venue reads as that venue
    venue: VENUE_BY_ID[row.venue_id]?.id ?? row.venue_id,
    date: row.game_date,
    time: (row.start_time || '').slice(0, 5),
    home: row.home_team,
    away: row.away_team,
    homeScore: row.home_score,
    awayScore: row.away_score,
    neutral: row.neutral,
    extra: row.extra,
    doubleheader: row.doubleheader,
    openingDay: row.opening_day,
    gameRating: row.game_rating || 0,
    // The venue rating given on this visit, if any (venue_ratings.log_id)
    rating: ratingOf(vr),
    venueRatingId: vr?.id || null,
    notes: row.notes || '',
    photo: showPhoto ? photoUrl(row.photo_path) : null,
    with: (row.log_companions || []).map(c => c.profiles?.username).filter(Boolean),
  };
}

const RATING_KEYS = ['overall', 'food', 'seating', 'amenities', 'parking', 'transit'];
// A category marked N/A is 0 in the database and -1 here (0 here means not rated)
const ratingOf = row => ({ ...Object.fromEntries(RATING_KEYS.map(k => [k, row?.[k] === 0 ? -1 : row?.[k] || 0])), note: row?.note || '' });
function rowToVenueRating(row) {
  return { id: row.id, venue: VENUE_BY_ID[row.venue_id]?.id ?? row.venue_id, logId: row.log_id, date: row.rated_on, ...ratingOf(row) };
}
const venueRatingRow = r => ({ ...Object.fromEntries(RATING_KEYS.map(k => [k, r[k] === -1 ? 0 : r[k] || null])), note: r.note?.trim() || null });

function logToRow(log) {
  const row = {
    league: log.league || null,
    venue_id: log.venue,
    game_date: log.date,
    start_time: log.time || null,
    home_team: log.home || null,
    away_team: log.away || null,
    home_score: log.homeScore ?? null,
    away_score: log.awayScore ?? null,
    neutral: !!log.neutral,
    extra: !!log.extra,
    doubleheader: !!log.doubleheader,
    opening_day: !!log.openingDay,
    game_rating: log.gameRating || null,
    notes: log.notes || null,
  };
  return row;
}

const byNewest = (a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || ''));
const LOG_SELECT = '*, log_companions(profiles(username)), venue_ratings(*)';

function fanWithStats(fan, fanLogs) {
  const stats = computeStats(fanLogs);
  const badges = evaluateBadges(fanLogs, { ...fan, following: [] }).filter(b => b.earned).length;
  return { ...fan, stats: { ...stats, badges } };
}

async function loadAccount() {
  const uid = session.user.id;
  const [profile, priv, ownLogs, follows, ownRatings] = await Promise.all([
    db.from('profiles').select('*').eq('id', uid).single().then(check),
    db.from('private_profiles').select('*').eq('user_id', uid).single().then(check),
    db.from('logs').select(LOG_SELECT).eq('user_id', uid).then(check),
    db.from('follows').select('profiles!follows_followee_id_fkey(*)').eq('follower_id', uid).then(check),
    db.from('venue_ratings').select('*').eq('user_id', uid).order('rated_on').order('created_at').then(check),
  ]);
  venueRatings = ownRatings.map(rowToVenueRating);

  const followees = follows.map(f => f.profiles).filter(Boolean);
  const followeeLogs = followees.length
    ? await db.from('logs').select('*').in('user_id', followees.map(f => f.id)).then(check)
    : [];

  following = followees.map(row => fanWithStats(
    rowToFan(row),
    followeeLogs.filter(l => l.user_id === row.id).map(l => rowToLog(l)),
  ));
  const nameOf = Object.fromEntries(following.map(f => [f.id, f]));
  followingLogs = followeeLogs
    .map(l => ({ ...rowToLog(l), fan: nameOf[l.user_id] }))
    .sort(byNewest)
    .slice(0, 8);

  await loadPlans(uid, nameOf);
  logs = ownLogs.map(l => rowToLog(l, { showPhoto: true })).sort(byNewest);
  me = {
    ...rowToFan(profile),
    // A fan always sees their own uploads, approved or not
    photo: photoUrl(profile.photo_path),
    backPhoto: photoUrl(profile.back_photo_path),
    joined: profile.created_at.slice(0, 10),
    usernameChangedAt: profile.username_changed_at,
    home: priv.home_lat != null ? { city: priv.home_city, lat: priv.home_lat, lng: priv.home_lng } : null,
    weeklyEmail: priv.weekly_email,
    following: following.map(f => f.username),
  };
}

const rowToPlan = row => ({
  id: row.id, league: row.league, venue: VENUE_BY_ID[row.venue_id]?.id ?? row.venue_id, date: row.game_date,
  time: (row.start_time || '').slice(0, 5), home: row.home_team, away: row.away_team,
});
const bySoonest = (a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''));
const isoDay = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toLocaleDateString('en-CA'); };

// Own plans from the last 60 days on (past ones ask "did you go?"), and the plans the fans they
// follow share with them (the table's access rule decides which). Missing table: the feature stays off.
async function loadPlans(uid, nameOf) {
  try {
    const rows = await db.from('plans').select('*').gte('game_date', isoDay(-60)).order('game_date').then(check);
    plans = rows.filter(r => r.user_id === uid).map(rowToPlan).sort(bySoonest);
    friendPlans = rows.filter(r => r.user_id !== uid && nameOf[r.user_id]).map(r => ({ ...rowToPlan(r), fan: nameOf[r.user_id] })).sort(bySoonest);
    plansOn = true;
  } catch (err) {
    console.warn('Plans are off:', err?.message || err);
    plans = []; friendPlans = []; plansOn = false;
  }
}

// Location chosen on the sign-up form, saved once the emailed link confirms the account
async function applyPendingHome() {
  let home = null;
  try { home = JSON.parse(localStorage.getItem(PENDING_HOME_KEY)); } catch { /* ignore */ }
  if (!home) return;
  await db.from('private_profiles')
    .update({ home_city: home.city, home_lat: home.lat, home_lng: home.lng })
    .eq('user_id', session.user.id).then(check);
  try { localStorage.removeItem(PENDING_HOME_KEY); } catch { /* ignore */ }
}

function clearAccount() {
  me = null;
  logs = [];
  following = [];
  followingLogs = [];
  venueRatings = [];
  plans = [];
  friendPlans = [];
}

// Every public venue rating, for the averages on venue pages and rankings. The site still works
// without them, so a slow or failed load just leaves venues unrated.
async function loadCommunityRatings() {
  const rows = [];
  try {
    for (let from = 0; ; from += 1000) {
      const page = await db.from('venue_ratings').select('user_id, venue_id, overall, food, seating, amenities, parking, transit')
        .order('id').range(from, from + 999).then(check);
      rows.push(...page);
      if (page.length < 1000) break;
    }
    setCommunityRatings(rows.map(r => ({ ...r, venue_id: VENUE_BY_ID[r.venue_id]?.id ?? r.venue_id })));
  } catch (err) { console.warn('Venue ratings are off:', err?.message || err); }
}
const atMost = (ms, work) => Promise.race([work, new Promise(r => setTimeout(r, ms))]);

async function refresh() {
  if (!session) { clearAccount(); return; }
  await applyPendingHome();
  await loadAccount();
}

// Loads the client and any existing session. If Supabase can't load, the site still
// renders in signed-out mode rather than failing entirely.
export async function initStore() {
  try {
    const { createClient } = await import(SUPABASE_JS);
    // Read before the client consumes ?code= from the address
    const asked = Number(localStorage.getItem(RESET_KEY));
    const fromResetLink = new URLSearchParams(location.search).has('code') && asked && Date.now() - asked < RESET_WINDOW;
    db = createClient(SUPABASE_URL, SUPABASE_KEY, {
      // pkce returns ?code= rather than #tokens, which stay out of the address after sign-in
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
    });
    // Listen before the first getSession: a reset link's PASSWORD_RECOVERY event fires while the
    // client starts up, and a listener added after that missed it (the fan was signed in instead
    // of being asked for a new password)
    db.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') recoveringPassword = true;
      const changed = next?.user?.id !== session?.user?.id;
      session = next;
      if (!changed && event !== 'PASSWORD_RECOVERY') return;
      // Supabase warns against awaiting its calls inside this callback
      setTimeout(() => refresh().catch(console.error).finally(notify), 0);
    });
    session = (await db.auth.getSession()).data.session;
    if (fromResetLink && session) {
      recoveringPassword = true;
      localStorage.removeItem(RESET_KEY);
    }
    await Promise.all([refresh(), atMost(3000, loadCommunityRatings())]);
  } catch (err) {
    console.error('Could not reach Supabase', err);
    session = null;
    clearAccount();
  }
}

export const accountsAvailable = () => !!db;
export const isSignedIn = () => !!(session && me);
export const isRecoveringPassword = () => recoveringPassword;

// Signed out, the sample fan appears only on the demo pages; everywhere else a visitor has no games
const GUEST = { username: '', displayName: 'Guest', favoriteTeams: [], following: [], displayedBadges: [], home: null, icon: 'baseball' };
export const setDemo = on => { demo = on; };
export const isDemo = () => demo && !isSignedIn();
export const getProfile = () => me || (demo ? SAMPLE_USER : GUEST);
export const getLogs = () => (isSignedIn() ? logs : demo ? [...SAMPLE_LOGS].sort(byNewest) : []);
export const getFriends = () => (isSignedIn() ? following : demo ? sampleFriends() : []);
export const getFollowingLogs = () => followingLogs;
// Planning to go. Friends' plans are upcoming only; your own include the last 60 days.
export const plansAvailable = () => !isSignedIn() || plansOn;
export const getPlans = () => (isSignedIn() ? plans : demo ? samplePlans() : []);
export const getFriendPlans = () => (isSignedIn() ? friendPlans : demo ? sampleFriendPlans() : []).filter(p => p.date >= isoDay());
// Sample mode: the sample visits' ratings stand in for venue ratings
export const getVenueRatings = () => (isSignedIn() ? venueRatings : !demo ? []
  : SAMPLE_LOGS.filter(l => l.rating?.overall).map(l => ({ id: 'r-' + l.id, venue: l.venue, logId: l.id, date: l.date, ...l.rating }))
    .sort((a, b) => a.date.localeCompare(b.date)));

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

export async function isUsernameTaken(username) {
  const rows = await db.from('profiles').select('id').eq('username', username).limit(1).then(check);
  return rows.length > 0;
}

// Returns true when the fan must confirm by email before they have a session
export async function signUp({ email, password, username, displayName, favoriteTeam, weeklyEmail, home }) {
  if (home) {
    try { localStorage.setItem(PENDING_HOME_KEY, JSON.stringify(home)); } catch { /* location can be set later */ }
  }
  const { data } = await db.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: HOME_URL,
      data: { username, display_name: displayName, favorite_team: favoriteTeam || null, weekly_email: weeklyEmail },
    },
  }).then(result => { if (result.error) throw result.error; return result; });
  return !data.session;
}

// Takes an email or a username. A username goes through the username-sign-in edge function
// (supabase/functions), which finds the email server-side and returns a session.
export async function signIn(login, password) {
  if (login.includes('@')) {
    const { error } = await db.auth.signInWithPassword({ email: login, password });
    if (error) throw error;
    return;
  }
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/username-sign-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
      body: JSON.stringify({ username: login, password }),
    });
  } catch {
    throw new Error('Couldn’t reach the sign-in service. Try your email instead.');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    if (res.status === 404) throw new Error('Username sign-in isn’t available yet. Use your email.');
    throw new Error(body.error || 'Something went wrong. Please try again.');
  }
  const { error } = await db.auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
  if (error) throw error;
}

// Whether Google sign-in is switched on in Supabase, so the button only shows when it works
export async function googleEnabled() {
  if (!db) return false;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
    return !!(await res.json()).external?.google;
  } catch {
    return false;
  }
}

export async function signInWithGoogle() {
  const { error } = await db.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: HOME_URL },
  });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await db.auth.signOut();
  if (error) throw error;
}

export async function sendPasswordReset(email) {
  const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: HOME_URL });
  if (error) throw error;
  localStorage.setItem(RESET_KEY, String(Date.now()));
}

export async function setNewPassword(password) {
  const { error } = await db.auth.updateUser({ password });
  if (error) throw error;
  recoveringPassword = false;
  localStorage.removeItem(RESET_KEY);
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

async function uploadPhoto(file, prefix) {
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
  if (!ext) throw new Error('Photos must be JPG, PNG or WebP.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Photos must be 5 MB or smaller.');
  const path = `${session.user.id}/${prefix}-${Date.now()}.${ext}`;
  const { error } = await db.storage.from('photos').upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}

export async function saveProfile(patch) {
  const row = {};
  if ('username' in patch && patch.username !== me.username) row.username = patch.username;
  if ('displayName' in patch) row.display_name = patch.displayName;
  if ('favoriteTeams' in patch) row.favorite_teams = patch.favoriteTeams;
  if ('icon' in patch) row.icon = patch.icon;
  if ('cardFont' in patch) row.card_font = patch.cardFont;
  if ('displayedBadges' in patch) row.displayed_badges = patch.displayedBadges;
  if ('isPrivate' in patch) row.is_private = patch.isPrivate;
  if (patch.photoFile) row.photo_path = await uploadPhoto(patch.photoFile, 'front');
  else if (patch.photo === null && me.photo) row.photo_path = null;
  if (patch.backPhotoFile) row.back_photo_path = await uploadPhoto(patch.backPhotoFile, 'back');
  if (Object.keys(row).length) {
    await db.from('profiles').update(row).eq('id', session.user.id).then(check);
  }
  await refresh();
  notify();
}

// ---------------------------------------------------------------------------
// Logs
// ---------------------------------------------------------------------------

async function setCompanions(logId, usernames) {
  await db.from('log_companions').delete().eq('log_id', logId).then(check);
  const ids = following.filter(f => usernames.includes(f.username)).map(f => f.id);
  if (ids.length) {
    await db.from('log_companions').insert(ids.map(user_id => ({ log_id: logId, user_id }))).then(check);
  }
}

export async function addLog(log) {
  const row = await db.from('logs')
    .insert({ ...logToRow(log), user_id: session.user.id })
    .select('id').single().then(check);
  if (log.with?.length) await setCompanions(row.id, log.with);
  if (log.rating?.overall) await saveVisitRating({ id: row.id, venue: log.venue, date: log.date }, log.rating);
  await Promise.all([refresh(), loadCommunityRatings()]);
  notify();
  return row.id;
}

// Adds, changes or (with no overall stars) removes the venue rating given on a visit
async function saveVisitRating(log, rating, existingId = null) {
  if (!rating?.overall) {
    if (existingId) await db.from('venue_ratings').delete().eq('id', existingId).then(check);
    return;
  }
  const row = { ...venueRatingRow(rating), venue_id: log.venue, rated_on: log.date };
  if (existingId) await db.from('venue_ratings').update(row).eq('id', existingId).then(check);
  else await db.from('venue_ratings').insert({ ...row, user_id: session.user.id, log_id: log.id }).then(check);
}

// A venue rating not tied to a visit, from the venue page
export async function addVenueRating({ venue, date, ...rating }) {
  await db.from('venue_ratings').insert({ ...venueRatingRow(rating), user_id: session.user.id, venue_id: venue, rated_on: date }).then(check);
  await Promise.all([refresh(), loadCommunityRatings()]);
  notify();
}

export async function removeVenueRating(id) {
  await db.from('venue_ratings').delete().eq('id', id).then(check);
  await Promise.all([refresh(), loadCommunityRatings()]);
  notify();
}

// The season checklist saves many games at once: one insert, one delete, one reload
export async function saveLogBatch({ add = [], remove = [] }) {
  if (add.length) await db.from('logs').insert(add.map(l => ({ ...logToRow(l), user_id: session.user.id }))).then(check);
  if (remove.length) await db.from('logs').delete().in('id', remove).then(check);
  await Promise.all([refresh(), loadCommunityRatings()]);
  notify();
}

export async function updateLog(id, patch) {
  const existing = logs.find(l => l.id === id);
  const row = logToRow({ ...existing, ...patch });
  if (patch.photoFile) row.photo_path = await uploadPhoto(patch.photoFile, `log-${id}`);
  await db.from('logs').update(row).eq('id', id).then(check);
  if ('with' in patch) await setCompanions(id, patch.with || []);
  if ('rating' in patch || 'venue' in patch || 'date' in patch) {
    const merged = { ...existing, ...patch, id };
    await saveVisitRating(merged, merged.rating, existing.venueRatingId);
  }
  await Promise.all([refresh(), loadCommunityRatings()]);
  notify();
}

export async function removeLog(id) {
  await db.from('logs').delete().eq('id', id).then(check);
  await Promise.all([refresh(), loadCommunityRatings()]);
  notify();
}

export async function addPlan(plan) {
  await db.from('plans').insert({
    user_id: session.user.id, league: plan.league || null, venue_id: plan.venue, game_date: plan.date,
    start_time: plan.time || null, home_team: plan.home || null, away_team: plan.away || null,
  }).then(check);
  await loadPlans(session.user.id, Object.fromEntries(following.map(f => [f.id, f])));
  notify();
}

export async function removePlan(id) {
  await db.from('plans').delete().eq('id', id).then(check);
  plans = plans.filter(p => p.id !== id);
  notify();
}

// ---------------------------------------------------------------------------
// Other fans
// ---------------------------------------------------------------------------

// Sample friends with logs get stats worked out from them, like real fans; the rest keep summaries
let sampleFriendsCache = null;
function sampleFriends() {
  return (sampleFriendsCache ||= SAMPLE_FRIENDS.map(f => (SAMPLE_FRIEND_LOGS[f.username] ? fanWithStats(f, SAMPLE_FRIEND_LOGS[f.username]) : f)));
}
export const getSampleFan = username => sampleFriends().find(f => f.username === username);
export const getSampleFanLogs = username => [...(SAMPLE_FRIEND_LOGS[username] || [])].sort(byNewest);
export const sampleFansWithLogs = () => sampleFriends().filter(f => SAMPLE_FRIEND_LOGS[f.username]);

export async function fetchFan(username) {
  if (!db) return null;
  const rows = await db.from('profiles').select('*').eq('username', username).limit(1).then(check);
  if (!rows.length) return null;
  const fanLogs = (await db.from('logs').select(LOG_SELECT).eq('user_id', rows[0].id).then(check))
    .map(l => rowToLog(l))
    .sort(byNewest);
  const ratings = (await db.from('venue_ratings').select('*').eq('user_id', rows[0].id).order('rated_on').then(check)).map(rowToVenueRating);
  return { fan: fanWithStats(rowToFan(rows[0]), fanLogs), logs: fanLogs, ratings };
}

export async function follow(fanId) {
  await db.from('follows').insert({ follower_id: session.user.id, followee_id: fanId }).then(check);
  await refresh();
  notify();
}

export async function unfollow(fanId) {
  await db.from('follows').delete().eq('follower_id', session.user.id).eq('followee_id', fanId).then(check);
  await refresh();
  notify();
}

export async function searchFans(query) {
  if (!db) return [];
  // Strip the characters PostgREST filters treat specially
  const q = query.replace(/[%_,()*\\]/g, ' ').trim();
  if (q.length < 2) return [];
  const rows = await db.from('profiles')
    .select('username, display_name')
    .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
    .limit(5).then(check);
  return rows.map(r => ({ username: r.username, displayName: r.display_name }));
}

// ---------------------------------------------------------------------------
// Leaderboards
// ---------------------------------------------------------------------------

// The fans the leaderboards rank, each with their logs. Signed out: the sample user and sample friends.
// Following: you and the fans you follow, from what's already loaded. Everyone: every public profile
// with its logs, read page by page (the database only returns public fans' logs, so private fans
// never appear). Reading every log in the browser is fine while the site is small; past MAX_LOG_ROWS
// the boards only count the rows read, and a database view would be the next step.
const PAGE = 1000;
const MAX_LOG_ROWS = 20000;
export const leaderboardCapacity = MAX_LOG_ROWS;

export async function fetchLeaderboardFans(scope = 'everyone') {
  if (!isSignedIn()) {
    return [{ fan: SAMPLE_USER, logs: SAMPLE_LOGS, isMe: true },
      ...sampleFriends().map(f => ({ fan: f, logs: SAMPLE_FRIEND_LOGS[f.username] || [] }))];
  }
  const mine = { fan: me, logs, isMe: true };
  if (scope === 'following') {
    const byFan = {};
    followingLogs.forEach(l => { (byFan[l.fan?.id] ||= []).push(l); });
    return [mine, ...following.filter(f => !f.isPrivate).map(f => ({ fan: f, logs: byFan[f.id] || [] }))];
  }
  const fans = [];
  for (let from = 0; ; from += PAGE) {
    const rows = await db.from('profiles').select('*').eq('is_private', false).order('id').range(from, from + PAGE - 1).then(check);
    fans.push(...rows.map(rowToFan));
    if (rows.length < PAGE) break;
  }
  const byUser = {};
  let read = 0;
  for (let from = 0; from < MAX_LOG_ROWS; from += PAGE) {
    const rows = await db.from('logs')
      .select('id, user_id, league, venue_id, game_date, start_time, home_team, away_team, home_score, away_score, neutral, extra, doubleheader, opening_day')
      .order('id').range(from, from + PAGE - 1).then(check);
    rows.forEach(r => { (byUser[r.user_id] ||= []).push(rowToLog(r)); });
    read += rows.length;
    if (rows.length < PAGE) break;
  }
  const entries = fans.filter(f => f.id !== me.id).map(f => ({ fan: f, logs: byUser[f.id] || [] }));
  return Object.assign([mine, ...entries], { truncated: read >= MAX_LOG_ROWS });
}
