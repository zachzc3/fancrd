// Derived numbers for profiles and the passport.
import { VENUE_BY_ID } from './data/venues.js';

export function computeStats(logs) {
  const byYear = {}, venueCounts = {}, teams = new Set();
  logs.forEach(l => {
    const y = l.date.slice(0, 4);
    byYear[y] = (byYear[y] || 0) + 1;
    venueCounts[l.venue] = (venueCounts[l.venue] || 0) + 1;
    if (l.home) teams.add(l.home);
    if (l.away) teams.add(l.away);
  });
  const mostVisited = Object.entries(venueCounts).sort((a, b) => b[1] - a[1])[0];
  return {
    games: logs.length,
    venues: Object.keys(venueCounts).length,
    teams: teams.size,
    teamIds: [...teams],
    byYear,
    venueCounts,
    mostVisited: mostVisited ? { venue: VENUE_BY_ID[mostVisited[0]], count: mostVisited[1] } : null,
  };
}

// Favorite venues: highest average of every overall venue rating the fan has given there (a fan
// can rate a venue many times), ties broken by visit count
export function favoriteVenues(logs, ratings = [], n = 3) {
  const agg = {};
  const at = id => (agg[id] ||= { sum: 0, rated: 0, visits: 0 });
  logs.forEach(l => { at(l.venue).visits++; });
  ratings.forEach(r => { if (r.overall) { at(r.venue).sum += r.overall; at(r.venue).rated++; } });
  return Object.entries(agg)
    .map(([id, a]) => ({ venue: VENUE_BY_ID[id], avg: a.rated ? a.sum / a.rated : 0, visits: a.visits }))
    .sort((x, y) => y.avg - x.avg || y.visits - x.visits)
    .slice(0, n);
}

// Real venue ratings, averaged. Each fan counts once per venue (the average of their own ratings
// there), so rating a place after every visit doesn't outweigh everyone else.
const CATEGORIES = ['overall', 'food', 'seating', 'amenities', 'parking', 'transit'];
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
let community = {};
export function setCommunityRatings(rows) {
  const byVenue = {};
  rows.forEach(r => (((byVenue[r.venue_id] ||= {})[r.user_id] ||= []).push(r)));
  community = Object.fromEntries(Object.entries(byVenue).map(([venue, fans]) => {
    const lists = Object.values(fans);
    // Blank and N/A (0) categories don't count
    const avg = k => mean(lists.map(rs => mean(rs.map(r => r[k]).filter(x => x > 0))).filter(x => x > 0));
    return [venue, { ...Object.fromEntries(CATEGORIES.map(k => [k, avg(k)])), avg: avg('overall'), reviews: lists.length }];
  }));
}
const UNRATED = { avg: 0, reviews: 0 };
export const communityRating = venueId => community[venueId] || UNRATED;
export const byRating = (a, b) => communityRating(b.id).avg - communityRating(a.id).avg
  || communityRating(b.id).reviews - communityRating(a.id).reviews || (b.capacity || 0) - (a.capacity || 0);
