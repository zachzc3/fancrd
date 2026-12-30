// Stadium bucket lists: sets of venues a fan can work through ("all 30 MLB ballparks", "every SEC stadium").
// A list names teams; its venues are those teams' current homes, so a stadium shared by two teams
// (MetLife, SoFi) counts once. College lists use each conference's members for the 2026 season.
import { TEAMS, VENUES } from './venues.js';

const ids = (league, codes) => codes.split(' ').map(c => `${league}-${c}`);
const cfb = codes => ids('cfb', codes);
const byLeague = league => Object.values(TEAMS).filter(t => t.league === league).map(t => t.id);

// icon: a picture from components/badge-art.js
export const BUCKET_GROUPS = [
  { id: 'leagues', name: 'Every stadium in a league', lists: [
    { id: 'mlb-all', name: 'Every MLB ballpark', league: 'MLB', icon: 'baseball', teams: byLeague('MLB') },
    { id: 'nfl-all', name: 'Every NFL stadium', league: 'NFL', icon: 'football', teams: byLeague('NFL') },
    { id: 'nba-all', name: 'Every NBA arena', league: 'NBA', icon: 'basketball', teams: byLeague('NBA') },
    { id: 'nhl-all', name: 'Every NHL arena', league: 'NHL', icon: 'hockey', teams: byLeague('NHL') },
  ] },
  { id: 'cfb', name: 'College football conferences', lists: [
    { id: 'cfb-sec', name: 'SEC stadiums', league: 'CFB', teams: cfb('bama arkansas aub uf uga kentucky lsu mississippi-state missouri oklahoma ole-miss sc tenn tex tamu vanderbilt') },
    { id: 'cfb-big-ten', name: 'Big Ten stadiums', league: 'CFB', teams: cfb('illinois indiana iowa maryland mich msu minn neb northwestern osu ore psu purdue rutgers ucla usc washington wis') },
    { id: 'cfb-acc', name: 'ACC stadiums', league: 'CFB', teams: cfb('boston-college california clem duke fsu georgia-tech louisville mia nc-state north-carolina pitt smu stan syracuse virginia virginia-tech wake-forest') },
    { id: 'cfb-big-12', name: 'Big 12 stadiums', league: 'CFB', teams: cfb('arizona arizona-state baylor byu cincinnati colorado houston iowa-state kansas kansas-state oklahoma-state tcu texas-tech ucf utah west-virginia') },
    { id: 'cfb-ivy', name: 'Ivy League stadiums', league: 'CFB', teams: cfb('brown columbia cornell dartmouth harvard pennsylvania princeton yale') },
  ] },
  { id: 'mlb-div', name: 'MLB divisions', lists: [
    { id: 'mlb-al-east', name: 'AL East ballparks', league: 'MLB', teams: ids('mlb', 'bal bos nyy tb tor') },
    { id: 'mlb-al-central', name: 'AL Central ballparks', league: 'MLB', teams: ids('mlb', 'cws cle det kc min') },
    { id: 'mlb-al-west', name: 'AL West ballparks', league: 'MLB', teams: ids('mlb', 'hou laa ath sea tex') },
    { id: 'mlb-nl-east', name: 'NL East ballparks', league: 'MLB', teams: ids('mlb', 'atl mia nym phi wsh') },
    { id: 'mlb-nl-central', name: 'NL Central ballparks', league: 'MLB', teams: ids('mlb', 'chc cin mil pit stl') },
    { id: 'mlb-nl-west', name: 'NL West ballparks', league: 'MLB', teams: ids('mlb', 'ari col lad sd sf') },
  ] },
  { id: 'nfl-div', name: 'NFL divisions', lists: [
    { id: 'nfl-afc-east', name: 'AFC East stadiums', league: 'NFL', teams: ids('nfl', 'buf mia ne nyj') },
    { id: 'nfl-afc-north', name: 'AFC North stadiums', league: 'NFL', teams: ids('nfl', 'bal cin cle pit') },
    { id: 'nfl-afc-south', name: 'AFC South stadiums', league: 'NFL', teams: ids('nfl', 'hou ind jax ten') },
    { id: 'nfl-afc-west', name: 'AFC West stadiums', league: 'NFL', teams: ids('nfl', 'den kc lv lac') },
    { id: 'nfl-nfc-east', name: 'NFC East stadiums', league: 'NFL', teams: ids('nfl', 'dal nyg phi was') },
    { id: 'nfl-nfc-north', name: 'NFC North stadiums', league: 'NFL', teams: ids('nfl', 'chi det gb min') },
    { id: 'nfl-nfc-south', name: 'NFC South stadiums', league: 'NFL', teams: ids('nfl', 'atl car no tb') },
    { id: 'nfl-nfc-west', name: 'NFC West stadiums', league: 'NFL', teams: ids('nfl', 'ari lar sf sea') },
  ] },
  { id: 'nba-conf', name: 'NBA conferences', lists: [
    { id: 'nba-east', name: 'Eastern Conference arenas', league: 'NBA', teams: ids('nba', 'atl bos bkn cha chi cle det ind mia mil nyk orl phi tor was') },
    { id: 'nba-west', name: 'Western Conference arenas', league: 'NBA', teams: ids('nba', 'dal den gsw hou lac lal mem min nop okc phx por sac sas uta') },
  ] },
  { id: 'nhl-div', name: 'NHL divisions', lists: [
    { id: 'nhl-atlantic', name: 'Atlantic Division arenas', league: 'NHL', teams: ids('nhl', 'bos buf det fla mtl ott tbl tor') },
    { id: 'nhl-metropolitan', name: 'Metropolitan Division arenas', league: 'NHL', teams: ids('nhl', 'car cbj njd nyi nyr phi pit wsh') },
    { id: 'nhl-central', name: 'Central Division arenas', league: 'NHL', teams: ids('nhl', 'chi col dal min nsh stl uta wpg') },
    { id: 'nhl-pacific', name: 'Pacific Division arenas', league: 'NHL', teams: ids('nhl', 'ana cgy edm lak sea sjs van veg') },
  ] },
];

const homeOf = teamId => VENUES.find(v => !v.former && v.teams.includes(teamId))?.id;
const GROUP_ICON = { cfb: 'stadium', 'mlb-div': 'pennant', 'nfl-div': 'pennant', 'nba-conf': 'pennant', 'nhl-div': 'pennant' };
for (const g of BUCKET_GROUPS) for (const l of g.lists) {
  l.group = g.id;
  l.icon ||= GROUP_ICON[g.id];
  l.venues = [...new Set(l.teams.map(homeOf).filter(Boolean))];
  // Medal tier by size: a division is a weekend trip or two, a whole league is years of travel
  l.difficulty = l.venues.length <= 6 ? 'Medium' : l.venues.length <= 18 ? 'Hard' : 'Extreme';
}
export const BUCKET_LISTS = BUCKET_GROUPS.flatMap(g => g.lists);
export const BUCKET_BY_ID = Object.fromEntries(BUCKET_LISTS.map(l => [l.id, l]));

// Progress on every list from a fan's logs: { ...list, have: [venue ids], left: [venue ids], done }
export function bucketProgress(logs) {
  const seen = new Set(logs.map(l => l.venue));
  return BUCKET_LISTS.map(l => {
    const have = l.venues.filter(v => seen.has(v));
    return { ...l, have, left: l.venues.filter(v => !seen.has(v)), done: have.length === l.venues.length };
  });
}

// Lists the fan has started and not finished, fewest stadiums to go first
export const closestToDone = progress => progress.filter(p => p.have.length && !p.done)
  .sort((a, b) => a.left.length - b.left.length || b.have.length / b.venues.length - a.have.length / a.venues.length);

export const listsWithVenue = id => BUCKET_LISTS.filter(l => l.venues.includes(id));
