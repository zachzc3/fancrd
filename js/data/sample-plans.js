// Sample "planning to go" entries for signed-out visitors: the sample fan's and their friends'.
// Dates are worked out from today so the sample never goes stale, each in its league's season.
import { SAMPLE_FRIENDS } from './sample.js';

const SEASON = { MLB: [[4, 1], [9, 28]], NBA: [[10, 22], [4, 12]], NFL: [[9, 10], [1, 4]], CFB: [[9, 1], [11, 29]] };
const inSeason = (league, d) => {
  const [[m1, d1], [m2, d2]] = SEASON[league];
  const md = (d.getMonth() + 1) * 100 + d.getDate(), a = m1 * 100 + d1, b = m2 * 100 + d2;
  return a <= b ? md >= a && md <= b : md >= a || md <= b;
};
// The first date at least `days` ahead that's in season and on one of the given weekdays (0 = Sunday)
function nextDate(league, days, weekdays) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  for (let i = 0; i < 400 && !(inSeason(league, d) && weekdays.includes(d.getDay())); i++) d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

const fan = u => SAMPLE_FRIENDS.find(f => f.username === u);
let cached = null;
function build() {
  const nba = nextDate('NBA', 6, [5, 6]), mlb = nextDate('MLB', 20, [6]), nfl = nextDate('NFL', 10, [0]), cfb = nextDate('CFB', 30, [6]);
  return {
    mine: [
      { id: 'p1', league: 'NBA', venue: 'united-center', date: nba, time: '19:00', home: 'nba-chi', away: null },
      { id: 'p2', league: 'MLB', venue: 'wrigley', date: mlb, time: '13:20', home: 'mlb-chc', away: null },
    ],
    friends: [
      { id: 'fp1', league: 'NBA', venue: 'united-center', date: nba, time: '19:00', home: 'nba-chi', away: null, fan: fan('jordanp') },
      { id: 'fp2', league: 'MLB', venue: 'wrigley', date: mlb, time: '13:20', home: 'mlb-chc', away: null, fan: fan('jordanp') },
      { id: 'fp3', league: 'MLB', venue: 'wrigley', date: mlb, time: '13:20', home: 'mlb-chc', away: null, fan: fan('mkim') },
      { id: 'fp4', league: 'NFL', venue: 'arrowhead', date: nfl, time: '12:00', home: 'nfl-kc', away: null, fan: fan('bigtom') },
      { id: 'fp5', league: 'CFB', venue: 'notre-dame', date: cfb, time: '15:30', home: 'cfb-nd', away: null, fan: fan('alexg') },
      { id: 'fp6', league: 'MLB', venue: 'fenway', date: nextDate('MLB', 40, [5]), time: '19:10', home: 'mlb-bos', away: null, fan: fan('chrisw') },
    ],
  };
}
export const samplePlans = () => (cached ||= build()).mine;
export const sampleFriendPlans = () => (cached ||= build()).friends;
