// Game-day stats for a logged visit: how your team did, the weather at the venue and the crowd.
// Weather comes from Open-Meteo (open-meteo.com, CC BY 4.0), looked up in the visitor's browser and
// cached; crowds come from the game files (data/games, index 10) where the source has them.
import { VENUE_BY_ID, TEAMS } from './data/venues.js';
import { findGames } from './autofill.js';
import { esc, teamChip, miniLogo } from './components/ui.js';

// ---------- record ----------

// 'W', 'L' or 'T' for a team in a logged game; null when it didn't play or there's no score
export function resultFor(log, team) {
  if (!log.home || log.homeScore == null || log.awayScore == null) return null;
  if (team !== log.home && team !== log.away) return null;
  const mine = team === log.home ? log.homeScore : log.awayScore;
  const theirs = team === log.home ? log.awayScore : log.homeScore;
  return mine > theirs ? 'W' : mine < theirs ? 'L' : 'T';
}

// The fan's team in a game: the first favorite team that played in it
export const fanTeam = (log, favorites = []) => favorites.find(t => t === log.home || t === log.away) || null;

const tally = () => ({ w: 0, l: 0, t: 0 });
const bump = (rec, r) => { if (r === 'W') rec.w++; else if (r === 'L') rec.l++; else if (r === 'T') rec.t++; };
export const recordText = r => `${r.w}–${r.l}${r.t ? `–${r.t}` : ''}`;
export const played = r => r.w + r.l + r.t;

// Your record in the stands: overall for your favorite teams, per team, and how home teams did
// with you there. streak is your teams' current run, newest game first.
export function fanRecord(logs, favorites = []) {
  const all = tally(), home = tally(), byTeam = {};
  const games = logs.filter(l => l.home && l.homeScore != null && l.awayScore != null)
    .sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
  const runs = [];
  for (const l of games) {
    if (!l.neutral) bump(home, resultFor(l, l.home));
    const team = fanTeam(l, favorites);
    if (!team) continue;
    const r = resultFor(l, team);
    bump(all, r);
    bump(byTeam[team] ||= tally(), r);
    runs.push(r);
  }
  let streak = null;
  if (runs.length && runs[0] !== 'T') {
    let n = 0;
    while (n < runs.length && runs[n] === runs[0]) n++;
    streak = { result: runs[0], count: n };
  }
  return { all, home, streak, byTeam: favorites.filter(t => byTeam[t]).map(t => ({ team: t, ...byTeam[t] })) };
}

// ---------- crowd ----------

// The attendance for a logged game, from the game files: null when the source has none
export async function crowdFor(log) {
  if (!log.home || !log.league) return null;
  try {
    const games = await findGames(log.league, log.date, log.venue);
    const g = games.find(x => x.home === log.home && x.away === log.away && (log.homeScore == null || x.homeScore === log.homeScore))
      || games.find(x => x.home === log.home && x.away === log.away);
    return g?.crowd || null;
  } catch { return null; }
}

// "88% full" against the venue's listed capacity; null when it can't say
export function crowdShare(crowd, venueId) {
  const cap = VENUE_BY_ID[venueId]?.capacity;
  if (!crowd || !cap) return null;
  return Math.min(100, Math.round((crowd / cap) * 100));
}

// ---------- weather ----------

// Fixed roofs: no weather inside. Arenas (NBA) count too, and any venue named a dome.
const ROOFED = new Set(['ford-field', 'superdome', 'mercedes-benz', 'us-bank', 'allegiant', 'sofi', 'tropicana']);
// Retractable roofs: outside weather, with a note that the roof may have been shut
const RETRACTABLE = new Set(['att-stadium', 'nrg', 'state-farm', 'lucas-oil', 'chase-field', 'daikin', 'loandepot',
  'american-family', 'globe-life', 'rogers-centre', 't-mobile']);

export function roofOf(log) {
  const v = VENUE_BY_ID[log.venue];
  if (!v) return 'open';
  if (log.league === 'NBA' || log.league === 'NHL' || ROOFED.has(v.id) || /dome\b/i.test(v.name) || (!v.surface && v.teams?.some(t => ['NBA', 'NHL'].includes(TEAMS[t]?.league)))) return 'indoor';
  return RETRACTABLE.has(v.id) ? 'retractable' : 'open';
}

const SKY = [
  [[0], 'Clear', '☀️'], [[1], 'Mostly clear', '🌤️'], [[2], 'Partly cloudy', '⛅'], [[3], 'Cloudy', '☁️'],
  [[45, 48], 'Fog', '🌫️'], [[51, 53, 55, 56, 57], 'Drizzle', '🌦️'], [[61, 63, 65, 66, 67, 80, 81, 82], 'Rain', '🌧️'],
  [[71, 73, 75, 77, 85, 86], 'Snow', '🌨️'], [[95, 96, 99], 'Thunderstorms', '⛈️'],
];
export const sky = code => {
  const s = SKY.find(([codes]) => codes.includes(code));
  return s ? { label: s[1], icon: s[2] } : { label: '', icon: '🌡️' };
};

const CACHE_KEY = 'fancrd.weather.v1';
let cache = null;
const readCache = () => {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch { cache = {}; }
  return cache;
};
const saveCache = () => { try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* full or blocked */ } };

// Typical start hours when a log has no time
const DEFAULT_HOUR = { MLB: 19, NBA: 19, NFL: 13, CFB: 12 };
const inflight = {};

// Weather at the venue for the hours of the game. Past games use Open-Meteo's archive, which runs
// back to 1940 and lags a few days; recent and upcoming dates (up to 15 days out) use its forecast.
// Returns { temp, high, low, code, wind, rain, hour } in °F, mph and inches, or null.
export async function weatherFor({ venue, date, time, league }) {
  const v = VENUE_BY_ID[venue];
  if (!v || !date || date < '1940-01-01') return null;
  const today = new Date();
  const ymd = d => d.toISOString().slice(0, 10);
  const daysAgo = (today - new Date(date + 'T12:00:00Z')) / 864e5;
  if (daysAgo < -15) return null;
  const hour = time ? +time.slice(0, 2) : DEFAULT_HOUR[league] ?? 13;
  const key = `${venue}|${date}|${hour}`;
  const c = readCache();
  // Archive answers don't change; forecasts are kept for 3 hours
  if (c[key] && (c[key].final || Date.now() - c[key].at < 3 * 36e5)) return c[key].w;
  if (inflight[key]) return inflight[key];
  const archive = daysAgo > 6;
  const params = new URLSearchParams({
    latitude: v.lat.toFixed(3), longitude: v.lng.toFixed(3), timezone: 'auto',
    hourly: 'temperature_2m,precipitation,weather_code,wind_speed_10m',
    temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch',
    start_date: date, end_date: date,
  });
  const url = `https://${archive ? 'archive-api' : 'api'}.open-meteo.com/v1/${archive ? 'archive' : 'forecast'}?${params}`;
  inflight[key] = fetch(url).then(r => (r.ok ? r.json() : null)).then(j => {
    const h = j?.hourly;
    if (!h?.time?.length) return null;
    // The game window: start hour and the next three
    const idx = h.time.map((t, i) => [+t.slice(11, 13), i]).filter(([hr]) => hr >= hour && hr <= hour + 3).map(([, i]) => i);
    const at = idx[0];
    if (at == null || h.temperature_2m[at] == null) return null;
    const temps = idx.map(i => h.temperature_2m[i]).filter(x => x != null);
    // The worst sky in the window, so a storm in the 3rd inning shows
    const codes = idx.map(i => h.weather_code[i]).filter(x => x != null);
    const w = {
      temp: Math.round(h.temperature_2m[at]), high: Math.round(Math.max(...temps)), low: Math.round(Math.min(...temps)),
      code: codes.length ? Math.max(...codes) : null,
      wind: Math.round(h.wind_speed_10m[at] ?? 0),
      rain: Math.round(idx.reduce((a, i) => a + (h.precipitation[i] || 0), 0) * 100) / 100,
      hour, forecast: !archive && daysAgo < 0,
    };
    c[key] = { w, at: Date.now(), final: archive };
    saveCache();
    return w;
  }).catch(() => null).finally(() => { delete inflight[key]; });
  return inflight[key];
}

// One line for a weather result: "41°F, cloudy, wind 12 mph"
export function weatherLine(w) {
  if (!w) return '';
  const s = sky(w.code);
  return [`${w.temp}°F`, s.label.toLowerCase(), w.wind >= 5 ? `wind ${w.wind} mph` : '', w.rain >= 0.05 ? `${w.rain}" of rain` : '']
    .filter(Boolean).join(', ').replace(/^./, ch => ch.toUpperCase());
}

// ---------- the panel on a ticket stub ----------

const startWord = league => ({ MLB: 'first pitch', NBA: 'tip-off', NHL: 'puck drop', NFL: 'kickoff', CFB: 'kickoff' }[league] || 'the start');

// Markup with placeholders; fillGameDay looks the weather and crowd up and fills them in
export function gameDayPanel(log, favorites = []) {
  const team = fanTeam(log, favorites);
  const r = team ? resultFor(log, team) : log.home ? resultFor(log, log.home) : null;
  const who = team ? TEAMS[team]?.short : TEAMS[log.home]?.short;
  const roof = roofOf(log);
  return `<div class="gameday" data-gameday>
    ${r ? `<div class="gameday__cell"><span class="gameday__k">${team ? 'Your team' : 'Home team'}</span>
      <b class="gameday__v gameday__v--${r.toLowerCase()}">${r === 'W' ? 'Win' : r === 'L' ? 'Loss' : 'Tie'}</b><small>${miniLogo(team || log.home)} ${esc(who || '')}</small></div>` : ''}
    <div class="gameday__cell" data-weather><span class="gameday__k">Weather</span>
      ${roof === 'indoor' ? '<b class="gameday__v">Indoors</b><small>Under a roof</small>' : '<b class="gameday__v gameday__v--wait">…</b><small>Looking it up</small>'}</div>
    ${log.home ? '<div class="gameday__cell" data-crowd><span class="gameday__k">Crowd</span><b class="gameday__v gameday__v--wait">…</b><small></small></div>' : ''}
  </div>`;
}

export async function fillGameDay(root, log) {
  const el = root.querySelector('[data-gameday]');
  if (!el) return;
  const wcell = el.querySelector('[data-weather]');
  const roof = roofOf(log);
  const jobs = [];
  if (roof !== 'indoor') jobs.push(weatherFor(log).then(w => {
    if (!w) { wcell.innerHTML = '<span class="gameday__k">Weather</span><b class="gameday__v">—</b><small>Not available</small>'; return; }
    const s = sky(w.code);
    wcell.innerHTML = `<span class="gameday__k">Weather${roof === 'retractable' ? ' outside' : ''}</span>
      <b class="gameday__v">${s.icon} ${w.temp}°F</b>
      <small>${esc(s.label)}${w.wind >= 5 ? ` · wind ${w.wind} mph` : ''}${w.rain >= 0.05 ? ` · ${w.rain}" rain` : ''}${log.time ? '' : ` · around ${w.hour > 12 ? w.hour - 12 + ' PM' : w.hour + ' AM'}`}</small>`;
    wcell.title = `At ${startWord(log.league)}${w.high !== w.low ? `, ${w.low}–${w.high}°F over the game` : ''}${roof === 'retractable' ? '. The roof may have been closed.' : ''}`;
  }));
  const ccell = el.querySelector('[data-crowd]');
  if (ccell) jobs.push(crowdFor(log).then(n => {
    const share = crowdShare(n, log.venue);
    ccell.innerHTML = n
      ? `<span class="gameday__k">Crowd</span><b class="gameday__v">${n.toLocaleString('en-US')}</b><small>${share ? `${share}% of capacity` : 'Announced'}</small>`
      : `<span class="gameday__k">Crowd</span><b class="gameday__v">—</b><small>${log.league === 'CFB' ? 'Not recorded' : 'Not tracked yet'}</small>`;
  }));
  await Promise.all(jobs);
}

// ---------- "In the stands" on a profile ----------

const pct = r => (played(r) ? Math.round(((r.w + r.t / 2) / played(r)) * 1000) / 10 : 0);

export function standsSection(logs, favorites = [], { mine = true } = {}) {
  const rec = fanRecord(logs, favorites);
  const games = logs.filter(l => l.home).length;
  if (!games) return '';
  const you = mine ? 'you' : 'them';
  const teamRows = rec.byTeam.map(t => `<li><span class="stands__team">${teamChip(t.team, { size: 'sm' })}${esc(TEAMS[t.team]?.name || '')}</span>
    <b>${recordText(t)}</b><small class="muted">${pct(t)}%</small></li>`).join('');
  const streak = rec.streak && rec.streak.count > 1
    ? `<small class="stands__streak stands__streak--${rec.streak.result.toLowerCase()}">${rec.streak.count} ${rec.streak.result === 'W' ? 'wins' : 'losses'} in a row</small>` : '';
  return `<section class="section stands" data-stands>
    <div class="section__head"><h2>In the stands</h2></div>
    <div class="stands__grid">
      <div class="stands__big">${played(rec.all)
        ? `<span class="eyebrow">${mine ? 'Your' : 'Their'} teams with ${you} there</span><b>${recordText(rec.all)}</b>${streak}`
        : `<span class="eyebrow">Home teams with ${you} there</span><b>${recordText(rec.home)}</b><small class="muted">${mine ? 'Pick favorite teams to track your own record' : ''}</small>`}</div>
      ${teamRows ? `<ul class="stands__teams">${teamRows}</ul>` : ''}
      <div class="stands__facts">
        ${played(rec.all) ? `<div><span class="eyebrow">Home teams</span><b>${recordText(rec.home)}</b><small class="muted">with ${you} in the building</small></div>` : ''}
        <div data-fact="crowd"><span class="eyebrow">Biggest crowd</span><b class="muted">…</b><small></small></div>
        <div data-fact="cold"><span class="eyebrow">Coldest game</span><b class="muted">…</b><small></small></div>
        <div data-fact="hot"><span class="eyebrow">Hottest game</span><b class="muted">…</b><small></small></div>
      </div>
    </div>
    <p class="muted small">Weather from <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>. Crowds are the announced attendance, where it was recorded.</p>
  </section>`;
}


const shortVenue = id => VENUE_BY_ID[id]?.name || '';
const fact = (el, key, big, small, href) => {
  const box = el.querySelector(`[data-fact="${key}"]`);
  if (!box) return;
  if (!big) { box.remove(); return; }
  box.querySelector('b').className = '';
  box.querySelector('b').innerHTML = big;
  box.querySelector('small').innerHTML = href ? `<a href="${href}">${small}</a>` : small;
};

// Looks up crowds and weather for the fan's games (outdoor ones, newest 25) and fills the facts
export async function fillStands(root, logs) {
  const el = root.querySelector('[data-stands]');
  if (!el) return;
  const games = logs.filter(l => l.home);
  const crowds = await Promise.all(games.map(async l => ({ l, n: await crowdFor(l) })));
  const top = crowds.filter(x => x.n).sort((a, b) => b.n - a.n)[0];
  fact(el, 'crowd', top && top.n.toLocaleString('en-US'), top && `${esc(shortVenue(top.l.venue))}, ${top.l.date.slice(0, 4)}`, top && `#/venue/${top.l.venue}`);
  const outdoor = logs.filter(l => roofOf(l) === 'open').slice(0, 25);
  const weather = (await Promise.all(outdoor.map(async l => ({ l, w: await weatherFor(l) })))).filter(x => x.w);
  if (weather.length < 2) { fact(el, 'cold'); fact(el, 'hot'); return; }
  weather.sort((a, b) => a.w.temp - b.w.temp);
  const [cold, hot] = [weather[0], weather[weather.length - 1]];
  fact(el, 'cold', `${cold.w.temp}°F`, `${esc(shortVenue(cold.l.venue))}, ${cold.l.date.slice(0, 4)}`, `#/venue/${cold.l.venue}`);
  fact(el, 'hot', `${hot.w.temp}°F`, `${esc(shortVenue(hot.l.venue))}, ${hot.l.date.slice(0, 4)}`, `#/venue/${hot.l.venue}`);
}
