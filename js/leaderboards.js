// Leaderboard numbers for one fan, worked out from their logs, and the boards that rank them.
import { bucketProgress } from './data/bucket-lists.js';
import { fanTeam, resultFor } from './game-stats.js';

// Longest run of wins for the fan's favorite teams with them in the building, oldest game first.
// A loss or a tie ends the run.
function longestWinStreak(logs, favorites = []) {
  const games = logs.filter(l => l.home && l.homeScore != null && l.awayScore != null)
    .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  let best = 0, run = 0;
  for (const l of games) {
    const team = fanTeam(l, favorites);
    if (!team) continue;
    run = resultFor(l, team) === 'W' ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

// Longest run of calendar years in a row with at least one game logged
function longestYearRun(logs) {
  const years = [...new Set(logs.map(l => +l.date.slice(0, 4)))].sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  for (const y of years) {
    run = prev !== null && y === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = y;
  }
  return best;
}

export function boardStats(fan, logs) {
  const buckets = bucketProgress(logs);
  return {
    venues: new Set(logs.map(l => l.venue)).size,
    events: logs.length,
    buckets: buckets.filter(p => p.done).length,
    // Ties on finished lists go to whoever is further along the rest
    bucketTie: buckets.reduce((sum, p) => sum + p.have.length / p.venues.length, 0),
    streak: longestWinStreak(logs, fan.favoriteTeams),
    years: longestYearRun(logs),
  };
}

export const BOARDS = [
  { id: 'venues', name: 'Most stadiums', about: 'Different venues with a game logged', unit: n => (n === 1 ? 'venue' : 'venues') },
  { id: 'buckets', name: 'Most bucket lists finished', about: 'Every stadium on a list visited', unit: n => (n === 1 ? 'list' : 'lists'), tie: 'bucketTie' },
  { id: 'streak', name: 'Longest win streak in person', about: 'Favorite teams winning, games in a row with the fan there', unit: n => (n === 1 ? 'win' : 'wins') },
  { id: 'years', name: 'Most years in a row', about: 'Calendar years in a row with at least one game', unit: n => (n === 1 ? 'year' : 'years') },
  { id: 'events', name: 'Most events', about: 'Games and visits logged', unit: n => (n === 1 ? 'event' : 'events') },
];

// Ranked rows for one board: fans with nothing to count are left off, ties share a rank
export function rankBoard(entries, board) {
  const rows = entries.filter(e => e.stats[board.id] > 0)
    .sort((a, b) => b.stats[board.id] - a.stats[board.id]
      || (board.tie ? b.stats[board.tie] - a.stats[board.tie] : 0)
      || a.fan.displayName.localeCompare(b.fan.displayName));
  let rank = 0, prev = null;
  return rows.map((e, i) => {
    const v = e.stats[board.id];
    if (v !== prev) { rank = i + 1; prev = v; }
    return { ...e, rank, value: v };
  });
}
