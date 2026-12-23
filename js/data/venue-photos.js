// Venue photo settings for js/photos.js.

// Wikipedia article for venues whose name alone finds the wrong article (or a disambiguation page).
// A title that turns out not to exist falls back to the article nearest the venue's coordinates.
export const WIKI_TITLES = {
  'nissan': 'Nissan Stadium (Nashville)',
  'rose-bowl': 'Rose Bowl (stadium)',
  'tiger-stadium': 'Tiger Stadium (LSU)',
  'nebraska-memorial': 'Memorial Stadium (Lincoln)',
  'memorial-stadium-berkeley': 'California Memorial Stadium',
  'memorial-stadium-champaign': 'Memorial Stadium (Champaign)',
  'memorial-stadium-lawrence': 'David Booth Kansas Memorial Stadium',
  'memorial-stadium-columbia': 'Faurot Field',
  'memorial-stadium-clemson': 'Memorial Stadium (Clemson)',
  'memorial-stadium-baltimore': 'Memorial Stadium (Baltimore)',
  'memorial-stadium-minneapolis': 'Memorial Stadium (Minnesota)',
  'memorial-stadium-terre-haute': 'Memorial Stadium (Terre Haute)',
  'spartan': 'Spartan Stadium (East Lansing, Michigan)',
  'spartan-stadium-san-jose': 'CEFCU Stadium',
  'war-memorial-stadium-little-rock': 'War Memorial Stadium (Arkansas)',
  'war-memorial-stadium-laramie': 'War Memorial Stadium (Wyoming)',
  'alumni-stadium-amherst': 'Warren McGuirk Alumni Stadium',
  'alumni-stadium-chestnut-hill': 'Alumni Stadium',
  'cardinal-stadium-louisville': 'L&N Federal Credit Union Stadium',
  'cardinal-stadium-beaumont': 'Provost Umphrey Stadium',
  'bobcat-stadium-bozeman': 'Bobcat Stadium (Montana State)',
  'bobcat-stadium-san-marcos': 'UFCU Stadium',
};

// A specific Wikimedia Commons file for a venue, when the automatic pick isn't a good photo.
// Use the file name as it appears after "File:" on Commons, with underscores.
export const PHOTO_FILES = {};

// Venues to show without a photo (no free photo exists, or every candidate is wrong)
export const NO_PHOTO = [];

// Photos saved in the repo by scripts/fetch_venue_photos.py. Each entry:
// { src, w, h, author, license, licenseUrl, page }. Empty until the script runs.
export const LOCAL_PHOTOS = {};
