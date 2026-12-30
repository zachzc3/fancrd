// Classic rivalries for the "Who wins the next one?" polls on #/rivalries.
// a and b are team ids from js/data/venues.js. site is a venue id for rivalries played at a
// neutral site; otherwise the photo comes from team a's home venue.
export const RIVALRIES = [
  { id: 'the-game', name: 'The Game', a: 'cfb-osu', b: 'cfb-mich', blurb: 'First played in 1897 and usually the last game of the regular season.' },
  { id: 'bears-packers', name: 'Bears vs. Packers', a: 'nfl-gb', b: 'nfl-chi', blurb: "The NFL's oldest rivalry, first played in 1921." },
  { id: 'yankees-red-sox', name: 'Yankees vs. Red Sox', a: 'mlb-bos', b: 'mlb-nyy', blurb: "Baseball's best-known feud, sharpened by the 1920 sale of Babe Ruth to New York." },
  { id: 'lakers-celtics', name: 'Lakers vs. Celtics', a: 'nba-bos', b: 'nba-lal', blurb: 'Two of the winningest franchises in the NBA, who have met in the Finals more than any other pair.' },
  { id: 'iron-bowl', name: 'Iron Bowl', a: 'cfb-bama', b: 'cfb-aub', blurb: "Alabama and Auburn, named for Birmingham's steel industry." },
  { id: 'nd-usc', name: 'Notre Dame vs. USC', a: 'cfb-nd', b: 'cfb-usc', blurb: 'A coast-to-coast rivalry since 1926. The winner keeps the Jeweled Shillelagh.' },
  { id: 'red-river', name: 'Red River Rivalry', a: 'cfb-tex', b: 'cfb-oklahoma', blurb: 'Played each October in Dallas, in the middle of the State Fair of Texas.' },
  { id: 'army-navy', name: 'Army–Navy Game', a: 'cfb-army', b: 'cfb-navy', blurb: 'First played in 1890, and now the last regular-season game in college football.' },
  { id: 'cubs-cardinals', name: 'Cubs vs. Cardinals', a: 'mlb-chc', b: 'mlb-stl', blurb: 'National League neighbors since the 1890s, about 300 miles apart.' },
  { id: 'cowboys-eagles', name: 'Cowboys vs. Eagles', a: 'nfl-phi', b: 'nfl-dal', blurb: 'NFC East rivals since 1960.' },
  { id: 'dodgers-giants', name: 'Dodgers vs. Giants', a: 'mlb-lad', b: 'mlb-sf', blurb: 'Started in New York and moved west with both teams in 1958.' },
  { id: 'ravens-steelers', name: 'Ravens vs. Steelers', a: 'nfl-pit', b: 'nfl-bal', blurb: 'AFC North rivals since the Ravens arrived in 1996.' },
  { id: 'chiefs-raiders', name: 'Chiefs vs. Raiders', a: 'nfl-kc', b: 'nfl-lv', blurb: "Rivals since the AFL's first season in 1960." },
  { id: 'palmetto-bowl', name: 'Palmetto Bowl', a: 'cfb-clem', b: 'cfb-sc', blurb: "South Carolina's in-state rivalry, usually the last game of the regular season." },
  { id: 'florida-georgia', name: 'Florida vs. Georgia', a: 'cfb-uga', b: 'cfb-uf', site: 'everbank', blurb: 'Played in Jacksonville almost every year since 1933.' },
  { id: 'egg-bowl', name: 'Egg Bowl', a: 'cfb-ole-miss', b: 'cfb-mississippi-state', blurb: 'Ole Miss and Mississippi State play for a golden egg, usually on Thanksgiving weekend.' },
  { id: 'apple-cup', name: 'Apple Cup', a: 'cfb-washington', b: 'cfb-washington-state', blurb: "Washington's in-state rivalry, across the Cascades." },
  { id: 'big-game', name: 'The Big Game', a: 'cfb-stan', b: 'cfb-california', blurb: 'Stanford and Cal play for the Stanford Axe.' },
  { id: 'holy-war', name: 'Holy War', a: 'cfb-utah', b: 'cfb-byu', blurb: "Utah's in-state rivalry, about 45 miles apart." },
  { id: 'canadiens-maple-leafs', name: 'Canadiens vs. Maple Leafs', a: 'nhl-mtl', b: 'nhl-tor', blurb: "Canada's two biggest hockey cities, rivals since the NHL's first season in 1917." },
  { id: 'bruins-canadiens', name: 'Bruins vs. Canadiens', a: 'nhl-bos', b: 'nhl-mtl', blurb: 'Original Six rivals who have met in the playoffs more often than any other pair.' },
  { id: 'battle-of-alberta', name: 'Battle of Alberta', a: 'nhl-edm', b: 'nhl-cgy', blurb: 'Edmonton and Calgary, about 180 miles apart.' },
  { id: 'penguins-flyers', name: 'Penguins vs. Flyers', a: 'nhl-pit', b: 'nhl-phi', blurb: 'Pennsylvania rivals since both joined the NHL in the 1967 expansion.' },
  { id: 'bulls-pistons', name: 'Bulls vs. Pistons', a: 'nba-chi', b: 'nba-det', blurb: "Born in the late-'80s playoff fights between Jordan's Bulls and the Bad Boys." },
];
