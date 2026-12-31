// Looks up the game played at a venue on a date, from the files scripts/build_games.py writes.
// Row: [MM-DD, venue, away, home, away score, home score, local time, flags, away name, home name, crowd?]
const FLAG = { neutral: 1, extra: 2, doubleheader: 4, openingDay: 8, game2: 16 };
const files = {};
let range = null;

const load = (league, year) => {
  const key = `${league}/${year}`;
  if (!files[key]) files[key] = fetch(`/data/games/${key}.json`).then(r => (r.ok ? r.json() : []))
    .catch(() => { delete files[key]; return []; });
  return files[key];
};

// Years we have per league: { NFL: [1999, 2026], ... }
export async function coverage() {
  if (!range) range = fetch('/data/games/index.json').then(r => r.json()).catch(() => { range = null; return {}; });
  return range;
}

const toGame = r => ({
  away: r[2], home: r[3], awayScore: r[4], homeScore: r[5], time: r[6], awayName: r[8], homeName: r[9],
  neutral: !!(r[7] & FLAG.neutral), extra: !!(r[7] & FLAG.extra),
  doubleheader: !!(r[7] & FLAG.doubleheader), openingDay: !!(r[7] & FLAG.openingDay), game2: !!(r[7] & FLAG.game2),
  crowd: r[10] || null,
});

// Seasons that cross New Year (NFL, CFB, NBA) are named for the year they start: July through June
export const crossesYear = league => league !== 'MLB';

// Every game a team played in a season, oldest first, each with its date and venue
export async function teamSeason(league, team, season) {
  const parts = crossesYear(league)
    ? [[season, r => r[0] >= '07-01'], [season + 1, r => r[0] < '07-01']]
    : [[season, () => true]];
  const out = [];
  for (const [year, keep] of parts) {
    for (const r of await load(league, year)) {
      if ((r[2] === team || r[3] === team) && keep(r)) out.push({ ...toGame(r), date: `${year}-${r[0]}`, venue: r[1] });
    }
  }
  return out;
}

export async function findGames(league, date, venue) {
  const [year, md] = [date.slice(0, 4), date.slice(5)];
  const rows = await load(league, year);
  return rows.filter(r => r[0] === md && r[1] === venue).map(toGame);
}
