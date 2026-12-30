import { GENERATED_FRIEND_LOGS } from './sample-friend-logs.js';

// Sample data for the preview. Not real users; scores are illustrative.

export const SAMPLE_USER = {
  username: 'samrivera',
  displayName: 'Sam Rivera',
  joined: '2025-11-10',
  home: { city: 'Chicago, IL', lat: 41.8781, lng: -87.6298 },
  favoriteTeams: ['mlb-chc', 'nfl-chi', 'cfb-nd'],
  icon: 'batter',
  photo: null,
  backPhoto: null,
  cardFont: 'classic',
  displayedBadges: [],
  usernameChangedAt: null,
  following: ['jordanp', 'mkim', 'tdavis', 'alexg', 'priya', 'chrisw', 'nate', 'lena', 'marco', 'deshawn', 'ella', 'bigtom'],
};

const r = (overall, food, seating, amenities, parking, transit) => ({ overall, food, seating, amenities, parking, transit });

export const SAMPLE_LOGS = [
  { id: 's1', league: 'MLB', date: '2014-08-16', time: '13:20', venue: 'wrigley', home: 'mlb-chc', away: 'mlb-mil', homeScore: 2, awayScore: 0, with: ['jordanp'], gameRating: 4, rating: r(5, 4, 4, 3, 2, 5), notes: 'First game with Dad in the bleachers.' },
  { id: 's2', league: 'MLB', date: '2023-07-15', time: '18:10', venue: 'comerica', home: 'mlb-det', away: 'mlb-chc', homeScore: 3, awayScore: 2, with: [], gameRating: 3, rating: r(4, 4, 4, 4, 3, 3), notes: '' },
  { id: 's3', league: 'NFL', date: '2023-11-23', time: '12:30', venue: 'ford-field', home: 'nfl-det', away: 'nfl-gb', homeScore: 22, awayScore: 29, with: ['mkim'], gameRating: 4, rating: r(5, 4, 5, 5, 3, 3), notes: 'Thanksgiving football indoors. Loud.' },
  { id: 's4', league: 'MLB', date: '2024-08-10', time: '13:10', venue: 'rate-field', home: 'mlb-cws', away: 'mlb-chc', homeScore: 3, awayScore: 6, with: ['jordanp', 'tdavis'], gameRating: 5, rating: r(3, 4, 3, 3, 5, 4), notes: 'Crosstown. Cubs fans everywhere.' },
  { id: 's5', league: 'CFB', date: '2024-09-28', time: '11:00', venue: 'notre-dame', home: 'cfb-nd', away: 'cfb-stan', homeScore: 31, awayScore: 24, with: ['alexg'], gameRating: 5, rating: r(5, 3, 4, 4, 2, 2), notes: 'Touchdown Jesus in person.' },
  { id: 's6', league: 'NFL', date: '2024-09-29', time: '12:00', venue: 'soldier-field', home: 'nfl-chi', away: 'nfl-lar', homeScore: 24, awayScore: 18, with: ['alexg'], gameRating: 4, rating: r(3, 3, 3, 2, 2, 4), notes: 'Back-to-back football weekend.' },
  { id: 's7', league: 'CFB', date: '2024-11-30', time: '14:30', venue: 'kyle-field', home: 'cfb-tamu', away: 'cfb-tex', homeScore: 17, awayScore: 24, with: ['priya'], gameRating: 3, rating: r(5, 4, 3, 4, 2, 2), notes: '100,000+ people. Basically a city.' },
  { id: 's8', league: 'MLB', date: '2025-04-12', time: '13:10', venue: 'fenway', home: 'mlb-bos', away: 'mlb-nyy', homeScore: 4, awayScore: 5, extra: true, with: ['chrisw'], gameRating: 4, rating: r(5, 4, 2, 3, 1, 5), notes: '10 innings, 41 degrees.' },
  { id: 's9', league: 'MLB', date: '2025-04-13', time: '13:35', venue: 'yankee-stadium', home: 'mlb-nyy', away: 'mlb-tor', homeScore: 6, awayScore: 2, with: ['chrisw'], gameRating: 5, rating: r(4, 3, 4, 4, 2, 5), notes: '' },
  { id: 's10', league: 'MLB', date: '2025-07-04', time: '18:05', venue: 'wrigley', home: 'mlb-chc', away: 'mlb-cws', homeScore: 7, awayScore: 4, with: ['jordanp'], gameRating: 5, rating: r(5, 4, 4, 3, 2, 5), notes: 'Fireworks after.' },
  { id: 's20', league: 'NHL', date: '2025-01-03', time: '', venue: 'united-center', home: 'nhl-chi', away: 'nhl-mtl', homeScore: 4, awayScore: 2, with: ['jordanp'], gameRating: 4, rating: r(4, 4, 4, 3, 2, 5), notes: 'First Hawks game. Loudest anthem in sports.' },
  { id: 's11', league: 'CFB', date: '2025-08-30', time: '11:00', venue: 'mercedes-benz', home: 'cfb-bama', away: 'cfb-fsu', homeScore: 27, awayScore: 20, neutral: true, with: [], gameRating: 4, rating: r(4, 4, 4, 5, 3, 4), notes: 'Neutral-site kickoff game.' },
  { id: 's12', league: 'CFB', date: '2025-10-18', time: '16:30', venue: 'rose-bowl', home: 'cfb-ucla', away: 'cfb-ore', homeScore: 20, awayScore: 34, with: ['lena'], gameRating: 3, rating: r(5, 3, 3, 3, 3, 2), notes: 'Sunset over the San Gabriels.' },
  { id: 's13', league: 'NFL', date: '2025-10-19', time: '17:20', venue: 'sofi', home: 'nfl-lar', away: 'nfl-chi', homeScore: 20, awayScore: 23, extra: true, with: ['lena'], gameRating: 4, rating: r(4, 4, 5, 5, 2, 2), notes: 'Overtime winner. Bears!' },
  { id: 's18', league: 'NFL', date: '2024-12-16', time: '19:00', venue: 'us-bank', home: 'nfl-min', away: 'nfl-chi', homeScore: 30, awayScore: 12, with: ['nate'], gameRating: 3, rating: r(5, 4, 5, 4, 3, 4), notes: 'Monday night. Rough one, great building.' },
  { id: 's19', league: 'NFL', date: '2025-01-05', time: '12:00', venue: 'lambeau', home: 'nfl-gb', away: 'nfl-chi', homeScore: 22, awayScore: 24, with: ['nate'], gameRating: 5, rating: r(5, 4, 3, 3, 2, 2), notes: 'Beat the Packers at Lambeau. Finished the NFC North.' },
  { id: 's14', league: 'NFL', date: '2025-12-21', time: '12:00', venue: 'arrowhead', home: 'nfl-kc', away: 'nfl-den', homeScore: 27, awayScore: 0, with: ['bigtom'], gameRating: 5, rating: r(5, 5, 3, 3, 3, 1), notes: 'Coldest I have ever been.' },
  { id: 's15', league: 'MLB', date: '2026-04-03', time: '13:20', venue: 'wrigley', home: 'mlb-chc', away: 'mlb-pit', homeScore: 3, awayScore: 1, openingDay: true, with: ['jordanp', 'mkim'], gameRating: 5, rating: r(5, 4, 4, 3, 2, 5), notes: 'Opening Day!' },
  { id: 's16', league: 'MLB', date: '2026-05-27', time: '13:10', venue: 'wrigley', home: 'mlb-chc', away: 'mlb-stl', homeScore: 4, awayScore: 6, doubleheader: true, with: [], gameRating: 4, rating: r(4, 4, 4, 3, 2, 5), notes: 'Played hooky. Game 1.' },
  { id: 's17', league: 'MLB', date: '2026-05-27', time: '19:05', venue: 'wrigley', home: 'mlb-chc', away: 'mlb-stl', homeScore: 8, awayScore: 3, doubleheader: true, with: [], gameRating: 3, rating: r(5, 4, 4, 3, 2, 5), notes: 'Game 2. Worth it.' },
];

// People the sample user follows. Their stats are worked out from SAMPLE_FRIEND_LOGS below.
const F = (username, displayName, team, icon, cardFont, games, venues, teams, badges) =>
  ({ username, displayName, favoriteTeams: [team], icon, cardFont, stats: { games, venues, teams, badges } });

export const SAMPLE_FRIENDS = [
  F('jordanp', 'Jordan P.', 'mlb-chc', 'pitcher', 'slab', 64, 21, 38, 19),
  F('mkim', 'Michelle Kim', 'nfl-det', 'football', 'classic', 41, 17, 29, 14),
  F('tdavis', 'Tyler Davis', 'mlb-cws', 'batter', 'arcade', 23, 9, 18, 8),
  F('alexg', 'Alex G.', 'cfb-nd', 'helmet', 'marker', 77, 33, 51, 27),
  F('priya', 'Priya S.', 'cfb-tex', 'pennant', 'classic', 38, 19, 30, 13),
  F('chrisw', 'Chris W.', 'mlb-bos', 'baseball', 'slab', 112, 46, 60, 34),
  F('nate', 'Nate Olson', 'nfl-gb', 'foam', 'classic', 52, 12, 26, 11),
  F('lena', 'Lena Park', 'cfb-ucla', 'trophy', 'marker', 29, 15, 24, 10),
  F('marco', 'Marco R.', 'mlb-lad', 'batter', 'arcade', 88, 30, 47, 22),
  F('deshawn', 'DeShawn M.', 'nfl-kc', 'football', 'slab', 45, 22, 35, 16),
  F('ella', 'Ella J.', 'cfb-uga', 'pennant', 'classic', 33, 11, 22, 9),
  F('bigtom', 'Big Tom', 'nfl-kc', 'foam', 'arcade', 150, 58, 71, 41),
];

// Placeholder list; replace with a maintained blocklist before launch.
export const BLOCKED_USERNAME_WORDS = ['admin', 'administrator', 'moderator', 'fancrd', 'official', 'support', 'staff'];

// Game logs for the sample friends, so fan vs. fan and the leaderboards have something to work with.
// Games the sample user went with them are copied from SAMPLE_LOGS; the rest are real games.
const shared = (ids, extra = {}) => SAMPLE_LOGS.filter(l => ids.includes(l.id))
  .map(l => ({ ...l, id: `${extra.prefix}-${l.id}`, with: ['samrivera'], notes: '' }));
const g = (id, league, date, venue, away, home, awayScore, homeScore, gameRating, more = {}) =>
  ({ id, league, date, time: '', venue, home, away, homeScore, awayScore, with: [], gameRating, rating: r(4, 4, 4, 3, 3, 3), notes: '', ...more });

// The other sample friends: real games picked by scripts/make_sample_fans.py, plus the games they went to with the sample user
const SHARED_WITH_SAM = { tdavis: ['s4'], mkim: ['s3', 's15'], priya: ['s7'], chrisw: ['s8', 's9'], nate: ['s18', 's19'], lena: ['s12', 's13'], bigtom: ['s14'] };
const generated = Object.fromEntries(Object.entries(GENERATED_FRIEND_LOGS).map(([u, rows]) => [u, [
  ...shared(SHARED_WITH_SAM[u] || [], { prefix: u }),
  ...rows.map(([league, date, venue, away, home, awayScore, homeScore, flags], i) =>
    g(`${u}-${i}`, league, date, venue, away, home, awayScore, homeScore, 3 + ((i * 7 + u.length) % 3), { neutral: !!(flags & 1), extra: !!(flags & 2) })),
]]));

export const SAMPLE_FRIEND_LOGS = {
  ...generated,
  jordanp: [
    ...shared(['s1', 's4', 's10', 's15', 's20'], { prefix: 'jp' }),
    g('jp1', 'MLB', '2025-03-27', 'chase-field', 'mlb-chc', 'mlb-ari', 10, 6, 4, { openingDay: true }),
    g('jp2', 'MLB', '2025-05-09', 'citi-field', 'mlb-chc', 'mlb-nym', 2, 7, 3),
    g('jp3', 'MLB', '2025-05-23', 'great-american', 'mlb-chc', 'mlb-cin', 13, 6, 5),
    g('jp4', 'MLB', '2025-07-20', 'wrigley', 'mlb-bos', 'mlb-chc', 6, 1, 2),
    g('jp5', 'MLB', '2025-08-29', 'coors', 'mlb-chc', 'mlb-col', 11, 7, 4),
    g('jp6', 'NBA', '2025-03-29', 'united-center', 'nba-dal', 'nba-chi', 120, 119, 5),
    g('jp7', 'NFL', '2024-11-17', 'soldier-field', 'nfl-gb', 'nfl-chi', 20, 19, 2),
    g('jp8', 'NFL', '2024-01-07', 'lambeau', 'nfl-chi', 'nfl-gb', 9, 17, 3),
  ],
  alexg: [
    ...shared(['s5', 's6'], { prefix: 'ag' }),
    g('ag1', 'CFB', '2025-01-09', 'hard-rock', 'cfb-nd', 'cfb-psu', 27, 24, 5, { neutral: true }),
    g('ag2', 'CFB', '2025-01-20', 'mercedes-benz', 'cfb-osu', 'cfb-nd', 34, 23, 4, { neutral: true }),
    g('ag3', 'CFB', '2025-09-13', 'notre-dame', 'cfb-tamu', 'cfb-nd', 41, 40, 5),
    g('ag4', 'CFB', '2025-09-27', 'razorback-stadium-fayetteville', 'cfb-nd', 'cfb-arkansas', 56, 13, 4),
    g('ag5', 'CFB', '2025-10-18', 'notre-dame', 'cfb-usc', 'cfb-nd', 24, 34, 5),
    g('ag6', 'CFB', '2025-11-01', 'alumni-stadium-chestnut-hill-ma-chestnut-hill', 'cfb-nd', 'cfb-boston-college', 25, 10, 3),
    g('ag7', 'CFB', '2025-11-15', 'acrisure', 'cfb-nd', 'cfb-pitt', 37, 15, 4),
    g('ag8', 'CFB', '2025-11-29', 'stanford', 'cfb-nd', 'cfb-stan', 49, 20, 4),
  ],
};
