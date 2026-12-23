// Venue photo settings for js/photos.js. After changing anything here, bump CACHE_KEY in
// js/photos.js so browsers that already looked a venue up look it up again.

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
  'memorial-coliseum-portland': 'Veterans Memorial Coliseum (Portland, Oregon)',
  'the-summit': 'Lakewood Church Central Campus',
};

// A specific Wikimedia Commons file for a venue, when the automatic pick isn't a good photo.
// Use the file name as it appears after "File:" on Commons, with underscores.
export const PHOTO_FILES = {
  'coors': 'Coors_Field_panorama_2022.jpg',
  'citi-field': 'Citi_Field_baseball_stadium_-_July_2024.jpg',
  'the-summit': 'The_Summit,_exterior,_Houston.jpg',
  'memorial-coliseum-portland': 'Veterans_Memorial_Coliseum_in_2013_-_Portland,_Oregon.jpg',
};

// Venues to show without a photo (no free photo exists, or every candidate is wrong)
export const NO_PHOTO = [];

// Photos saved in the repo by scripts/fetch_venue_photos.py. Each entry:
// { src, w, h, author, license, licenseUrl, page }. Empty until the script runs.
export const LOCAL_PHOTOS = {};
