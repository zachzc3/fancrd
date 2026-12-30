// Fancrd's own badge artwork, drawn as SVG so every badge stays sharp at any size.
// Each badge is a stitched "patch": the frame shape and colour show how hard it is,
// the picture in the middle is the badge's own, and the ribbon names the league.
//   Easy: round, green · Medium: shield, blue · Hard: hexagon, purple
//   Extreme: sawtooth seal, red · Impossible: gold seal with a crown
// To give a new badge its own picture, add its id to BADGE_ICON with a name from ICONS.

const S = 'fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="#fff"';
const txt = (t, size = 46) => `<text x="50" y="${50 + size * 0.36}" text-anchor="middle" font-family="Oswald, Impact, sans-serif" font-weight="700" font-size="${size}" ${F}>${t}</text>`;

// Pictures, drawn on a 100 x 100 grid
const ICONS = {
  football: `<path ${S} d="M20 80 C12 50 50 12 80 20 C88 50 50 88 20 80 Z M36 64 L64 36 M42 50 l8 8 M50 42 l8 8"/>`,
  baseball: `<circle ${S} cx="50" cy="50" r="34"/><path ${S} stroke-width="5" d="M31 22 C44 38 44 62 31 78 M69 22 C56 38 56 62 69 78"/>`,
  hockey: `<path ${S} d="M24 14 L58 70 C60 74 64 76 68 76 H84 M76 14 L42 70 C40 74 36 76 32 76 H16"/><ellipse ${F} cx="50" cy="86" rx="12" ry="5"/>`,
  basketball: `<circle ${S} cx="50" cy="50" r="34"/><path ${S} stroke-width="5" d="M16 50 H84 M50 16 V84 M27 25 C41 39 41 61 27 75 M73 25 C59 39 59 61 73 75"/>`,
  stadium: `<path ${S} d="M12 58 C12 40 88 40 88 58 V72 C88 88 12 88 12 72 Z M12 58 C12 72 88 72 88 58 M28 44 V24 M72 44 V24"/><path ${F} d="M20 18 h16 v8 h-16 z M64 18 h16 v8 h-16 z"/>`,
  pins: `<path ${S} stroke-width="5" d="M30 84 C18 66 14 58 14 50 A16 16 0 0 1 46 50 C46 58 42 66 30 84 Z M70 84 C58 66 54 58 54 50 A16 16 0 0 1 86 50 C86 58 82 66 70 84 Z M50 56 C40 40 36 34 36 28 A14 14 0 0 1 64 28 C64 34 60 40 50 56 Z"/>`,
  calendarDiamond: `<rect ${S} x="12" y="18" width="76" height="70" rx="8"/><path ${S} d="M12 34 H88 M30 10 V24 M70 10 V24 M50 44 L66 60 L50 76 L34 60 Z"/>`,
  diamond: `<path ${S} d="M50 14 L86 50 L50 86 L14 50 Z"/><path ${F} d="M46 80 h8 v8 h-8 z M80 46 h8 v8 h-8 z M46 12 h8 v8 h-8 z M12 46 h8 v8 h-8 z"/><circle ${F} cx="50" cy="50" r="6"/>`,
  crown: `<path ${S} d="M16 70 L22 30 L38 50 L50 22 L62 50 L78 30 L84 70 Z M16 82 H84"/>`,
  crowd: `<circle ${S} stroke-width="5" cx="28" cy="40" r="9"/><circle ${S} stroke-width="5" cx="72" cy="40" r="9"/><circle ${S} stroke-width="5" cx="50" cy="32" r="11"/><path ${S} stroke-width="5" d="M12 76 C12 62 20 56 28 56 M88 76 C88 62 80 56 72 56 M30 84 C30 64 40 54 50 54 C60 54 70 64 70 84"/>`,
  train: `<rect ${S} x="22" y="14" width="56" height="60" rx="12"/><path ${S} d="M22 44 H78 M34 88 L40 74 M66 88 L60 74"/><circle ${F} cx="36" cy="60" r="5"/><circle ${F} cx="64" cy="60" r="5"/>`,
  rivals: `<path ${S} d="M22 22 L78 78 M78 22 L22 78 M16 34 L34 16 M66 84 L84 66 M84 34 L66 16 M34 84 L16 66"/>`,
  quad: `<rect ${S} x="22" y="22" width="56" height="56" rx="4"/><circle ${F} cx="22" cy="22" r="9"/><circle ${F} cx="78" cy="22" r="9"/><circle ${F} cx="22" cy="78" r="9"/><circle ${F} cx="78" cy="78" r="9"/>`,
  house: `<path ${S} d="M12 50 L50 18 L88 50 M24 40 V84 H76 V40 M42 84 V62 H58 V84"/>`,
  plane: `<path ${F} d="M50 8 C55 8 57 16 57 22 V40 L90 58 V67 L57 56 V75 L68 84 V91 L50 86 L32 91 V84 L43 75 V56 L10 67 V58 L43 40 V22 C43 16 45 8 50 8 Z"/>`,
  trophy: `<path ${S} d="M32 16 H68 V38 C68 52 60 60 50 60 C40 60 32 52 32 38 Z M32 24 H18 C18 38 24 46 34 46 M68 24 H82 C82 38 76 46 66 46 M50 60 V72 M34 86 H66 M40 72 H60 V86"/>`,
  pennant: `<path ${S} d="M24 12 V90"/><path ${F} d="M28 16 L86 34 L28 54 Z"/>`,
  twoBalls: `<circle ${S} stroke-width="5" cx="34" cy="58" r="22"/><path ${S} stroke-width="4" d="M20 42 C28 52 28 64 20 74 M48 42 C40 52 40 64 48 74"/><path ${S} stroke-width="5" d="M52 44 C46 26 70 10 86 14 C90 32 68 48 52 44 Z M62 34 L76 24"/>`,
  dayNight: `<circle ${S} cx="50" cy="50" r="34"/><path ${F} d="M50 16 A34 34 0 0 1 50 84 Z"/><path ${S} stroke-width="5" d="M30 38 l4 4 M26 52 h6 M30 64 l4 -4"/>`,
  ghost: `<path ${S} d="M26 88 V44 A24 24 0 0 1 74 44 V88 L66 80 L58 88 L50 80 L42 88 L34 80 Z"/><circle ${F} cx="40" cy="46" r="6"/><circle ${F} cx="60" cy="46" r="6"/>`,
  ticketStar: `<path ${S} d="M12 30 H88 V43 A8 8 0 0 0 88 57 V70 H12 V57 A8 8 0 0 0 12 43 Z"/><path ${F} d="M50 36 L54 46 L65 46 L56 53 L60 64 L50 57 L40 64 L44 53 L35 46 L46 46 Z"/>`,
  hourglass: `<path ${S} d="M26 12 H74 M26 88 H74 M30 12 C30 36 50 42 50 50 C50 58 30 64 30 88 M70 12 C70 36 50 42 50 50 C50 58 70 64 70 88"/><path ${F} d="M38 82 C38 70 50 64 50 60 C50 64 62 70 62 82 Z"/>`,
  homePlate: `<path ${S} d="M20 20 H80 V56 L50 86 L20 56 Z"/><path ${F} d="M50 30 L54 40 L65 40 L56 47 L60 58 L50 51 L40 58 L44 47 L35 40 L46 40 Z"/>`,
  wave: `<path ${S} d="M8 44 C20 28 32 28 44 44 C56 60 68 60 80 44 C84 38 88 36 92 36 M8 70 C20 54 32 54 44 70 C56 86 68 86 80 70 C84 64 88 62 92 62"/>`,
  bell: `<path ${S} d="M28 70 C28 48 32 24 50 20 C68 24 72 48 72 70 H80 V80 H20 V70 Z M50 10 V20 M46 40 L54 56"/>`,
  rose: `<path ${S} stroke-width="5" d="M50 46 C38 46 34 36 40 28 C46 20 60 22 62 32 C64 40 56 44 50 40 C46 36 50 30 54 32 M36 30 C30 46 40 56 50 56 C62 56 70 46 64 30 M50 56 V90 M50 74 C40 66 30 68 28 76 C38 80 46 78 50 74 M50 68 C58 60 70 62 72 70 C62 74 54 72 50 68"/>`,
  palm: `<path ${S} d="M52 90 C54 70 54 52 48 36 M48 36 C36 24 22 26 12 36 M48 36 C44 20 32 12 20 12 M48 36 C56 22 70 18 84 24 M48 36 C62 34 76 40 84 52 M48 36 C40 42 34 54 34 66"/>`,
  two: txt('×2', 50),
  briefcase: `<rect ${S} x="14" y="32" width="72" height="50" rx="6"/><path ${S} d="M38 32 V22 H62 V32 M14 54 H86"/><path ${F} d="M44 50 h12 v10 h-12 z"/>`,
  weekend: `<rect ${S} x="14" y="20" width="72" height="66" rx="6"/><path ${S} d="M14 38 H86 M32 12 V26 M68 12 V26 M50 38 V86"/><path ${F} d="M24 52 h16 v12 h-16 z M60 66 h16 v12 h-16 z"/>`,
  zero: txt('0', 70),
  check: `<circle ${S} cx="50" cy="50" r="34"/><path ${S} stroke-width="9" d="M33 51 L45 63 L68 37"/>`,
  personPlus: `<circle ${S} cx="40" cy="34" r="14"/><path ${S} d="M14 84 C14 64 26 56 40 56 C54 56 66 64 66 84 M78 30 V54 M66 42 H90"/>`,
  wall: `<path ${S} d="M10 30 H90 V84 H10 Z M10 48 H90 M10 66 H90 M30 48 V66 M50 30 V48 M70 48 V66 M50 66 V84"/><path ${F} d="M58 14 h24 v12 h-24 z"/>`,
  maple: `<path ${F} d="M50 8 L57 26 L70 20 L66 40 L86 34 L78 50 L90 58 L67 62 L71 77 L54 69 L53 92 L47 92 L46 69 L29 77 L33 62 L10 58 L22 50 L14 34 L34 40 L30 20 L43 26 Z"/>`,
  snowflake: `<path ${S} d="M50 10 V90 M15 30 L85 70 M15 70 L85 30 M40 14 L50 24 L60 14 M40 86 L50 76 L60 86 M14 44 L26 36 L20 24 M86 56 L74 64 L80 76 M14 56 L26 64 L20 76 M86 44 L74 36 L80 24"/>`,
  nine: txt('9', 70),
  twentySeven: txt('27', 60),
  ten: txt('10', 62),
  eighty: txt('80K', 40),
  fiveHundred: txt('500', 40),
  mountain: `<path ${S} d="M8 82 L38 32 L54 56 L64 42 L92 82 Z"/><path ${F} d="M38 32 L47 47 L40 44 L34 50 L30 45 Z"/>`,
  shamrock: `<circle ${F} cx="50" cy="28" r="15"/><circle ${F} cx="31" cy="52" r="15"/><circle ${F} cx="69" cy="52" r="15"/><path ${S} d="M50 48 C50 66 54 78 64 90"/>`,
  turf: `<rect ${S} x="14" y="20" width="72" height="60" rx="4"/><path ${S} stroke-width="4" d="M14 40 H86 M14 60 H86 M32 20 V80 M50 20 V80 M68 20 V80"/>`,
  grass: `<path ${S} d="M10 86 H90 M22 86 C22 64 28 52 36 40 M40 86 C40 58 46 42 54 28 M58 86 C60 62 66 50 76 40 M76 86 C76 72 80 64 88 58"/>`,
  stopwatch: `<circle ${S} cx="50" cy="56" r="32"/><path ${S} d="M42 12 H58 M50 12 V24 M50 56 V38 M50 56 L62 64 M78 26 L84 20"/>`,
  compass: `<circle ${S} cx="50" cy="50" r="36"/><path ${F} d="M50 16 L57 50 L50 84 L43 50 Z"/><path ${F} opacity=".6" d="M16 50 L50 43 L84 50 L50 57 Z"/>`,
  skull: `<path ${S} d="M26 64 C14 52 16 18 50 16 C84 18 86 52 74 64 V80 H26 Z M40 80 V70 M50 80 V70 M60 80 V70"/><circle ${F} cx="38" cy="46" r="8"/><circle ${F} cx="62" cy="46" r="8"/>`,
  sunrise: `<path ${S} d="M10 70 H90 M28 70 A22 22 0 0 1 72 70 M50 20 V34 M20 38 L29 47 M80 38 L71 47 M22 84 H78"/>`,
  moon: `<path ${F} d="M62 12 A38 38 0 1 0 88 66 A30 30 0 1 1 62 12 Z"/><path ${F} d="M74 26 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1 z"/>`,
  gift: `<rect ${S} x="16" y="38" width="68" height="46" rx="4"/><path ${S} d="M12 38 H88 M50 38 V84 M50 38 C40 22 26 22 30 32 C32 38 44 38 50 38 C56 38 68 38 70 32 C74 22 60 22 50 38"/>`,
  capitol: `<path ${S} d="M14 86 H86 M22 86 V64 H78 V86 M34 86 V70 M50 86 V70 M66 86 V70 M30 64 C30 42 70 42 70 64 M50 44 V30"/><path ${F} d="M44 22 h12 v8 h-12 z"/>`,
  dice: `<rect ${S} x="16" y="16" width="68" height="68" rx="12"/><circle ${F} cx="34" cy="34" r="6"/><circle ${F} cx="50" cy="50" r="6"/><circle ${F} cx="66" cy="66" r="6"/><circle ${F} cx="66" cy="34" r="6"/><circle ${F} cx="34" cy="66" r="6"/>`,
  friends: `<circle ${S} stroke-width="6" cx="32" cy="34" r="11"/><circle ${S} stroke-width="6" cx="68" cy="34" r="11"/><path ${S} stroke-width="6" d="M12 80 C12 62 22 54 32 54 C42 54 50 60 50 70 C50 60 58 54 68 54 C78 54 88 62 88 80"/>`,
  pirate: `<path ${S} d="M30 56 C20 46 22 18 50 16 C78 18 80 46 70 56 V66 H30 Z M18 70 L82 90 M82 70 L18 90"/><circle ${F} cx="40" cy="40" r="7"/><circle ${F} cx="60" cy="40" r="7"/>`,
  laurel: `<path ${S} stroke-width="5" d="M32 86 C14 72 10 46 22 22 M68 86 C86 72 90 46 78 22 M22 70 l-10 2 M18 56 l-10 0 M18 42 l-8 -4 M78 70 l10 2 M82 56 l10 0 M82 42 l8 -4"/><path ${F} d="M50 26 L56 40 L71 41 L59 50 L63 65 L50 57 L37 65 L41 50 L29 41 L44 40 Z"/>`,
  neutral: `<path ${S} d="M50 10 L84 22 V50 C84 70 70 84 50 90 C30 84 16 70 16 50 V22 Z"/><path ${F} d="M44 30 h12 v14 h14 v12 h-14 v14 h-12 v-14 h-14 v-12 h14 z"/>`,
  wind: `<path ${S} d="M10 38 H62 A12 12 0 1 0 50 26 M10 56 H78 A12 12 0 1 1 66 68 M10 74 H44"/>`,
  keystone: `<path ${S} d="M26 16 H74 L86 40 L70 86 H30 L14 40 Z"/>`,
  wing: `<path ${S} d="M14 74 C30 30 60 16 88 16 C82 30 72 38 60 40 C72 42 76 46 74 52 C62 54 54 52 48 50 C56 58 56 64 52 70 C38 70 28 70 14 74 Z"/>`,
  cat: `<path ${S} d="M20 86 V40 L22 14 L40 30 H60 L78 14 L80 40 V86 Z"/><circle ${F} cx="38" cy="50" r="6"/><circle ${F} cx="62" cy="50" r="6"/><path ${S} stroke-width="4" d="M50 62 V68 M50 68 L42 74 M50 68 L58 74 M8 60 L30 64 M8 72 L30 70 M92 60 L70 64 M92 72 L70 70"/>`,
  leaf: `<path ${S} d="M18 84 C18 40 50 18 86 14 C82 50 60 82 18 84 Z M18 84 L62 40"/>`,
  hoop: `<path ${S} d="M16 18 H84 V46 H16 Z M34 46 V36 H66 V46"/><ellipse ${S} cx="50" cy="54" rx="22" ry="6"/><path ${S} stroke-width="4" d="M30 56 L36 86 M70 56 L64 86 M42 60 L44 86 M58 60 L56 86 M34 72 H66"/>`,
  court: `<rect ${S} x="10" y="24" width="80" height="52" rx="4"/><path ${S} stroke-width="5" d="M50 24 V76 M10 40 H24 V60 H10 M90 40 H76 V60 H90"/><circle ${S} stroke-width="5" cx="50" cy="50" r="10"/>`,
  columns: `<path ${S} d="M12 34 L50 14 L88 34 Z M14 86 H86 M18 78 H82 M24 40 V78 M40 40 V78 M60 40 V78 M76 40 V78"/>`,
  arena: `<ellipse ${S} cx="50" cy="34" rx="36" ry="12"/><path ${S} d="M14 34 V70 C14 78 30 84 50 84 C70 84 86 78 86 70 V34 M26 44 V76 M42 47 V82 M58 47 V82 M74 44 V76"/>`,
  vs: txt('VS', 50),
  door: `<path ${S} d="M24 88 V14 H70 V88 M10 88 H90 M24 14 L60 22 V84 L24 88"/><circle ${F} cx="52" cy="54" r="4"/>`,
  heart: `<path ${F} d="M50 86 C20 64 10 48 12 34 C14 20 28 12 40 16 C46 18 50 24 50 24 C50 24 54 18 60 16 C72 12 86 20 88 34 C90 48 80 64 50 86 Z"/>`,
  loneStar: `<circle ${S} cx="50" cy="50" r="38"/><path ${F} d="M50 18 L58 40 L82 40 L63 54 L70 78 L50 64 L30 78 L37 54 L18 40 L42 40 Z"/>`,
  north: `<circle ${S} cx="50" cy="50" r="36"/><path ${F} d="M50 14 L64 58 L50 50 L36 58 Z"/><path ${F} d="M40 72 h5 l10 12 v-12 h5 v20 h-5 l-10 -12 v12 h-5 z"/>`,
  bolt: `<path ${F} d="M58 6 L20 56 H46 L38 94 L82 38 H54 Z"/>`,
  flame: `<path ${F} d="M50 92 C28 92 18 76 20 60 C22 44 34 36 36 20 C46 28 50 38 48 48 C54 44 58 36 58 28 C74 40 82 54 80 66 C78 82 66 92 50 92 Z"/><path fill="#000" opacity=".25" d="M50 90 C40 90 34 82 36 72 C38 64 44 60 46 52 C52 58 56 64 56 70 C60 68 62 64 62 60 C66 66 66 74 64 80 C60 88 56 90 50 90 Z"/>`,
  arrow: `<path ${S} d="M14 86 L74 26 M52 22 H78 V48 M14 86 L22 70 M14 86 L30 78"/>`,
};

// Each of Zach's badges, with its own picture
export const BADGE_ICON = {
  'it-just-means-more': 'pins', 'grand-slam': 'diamond', 'calendar-grand-slam': 'calendarDiamond',
  'basically-a-city': 'eighty', 'subway-series': 'train', 'quadrangle-of-hate': 'quad',
  'no-place-like-home': 'house', 'planes-trains-and-automobiles': 'plane', 'first-win': 'trophy',
  'opening-day-ace': 'pennant', 'two-sport-athlete': 'twoBalls', 'split-ticket': 'dayNight',
  'sunday-scaries': 'ghost', 'season-ticket': 'ticketStar', 'it-s-not-a-phase': 'hourglass',
  'home-field-advantage-nfl': 'homePlate', 'home-field-advantage-cfb': 'homePlate', 'home-field-advantage-mlb': 'homePlate',
  'west-coast-best-coast': 'wave', 'metlife-maniac': 'stadium', 'new-york-s-true-team': 'rivals',
  'revolutionary': 'bell', 'yellow-rose-of-texas': 'rose', 'sunshine-and-gridiron': 'palm',
  '2-for-the-price-of-one': 'two', 'isn-t-it-work-right-now': 'briefcase', 'weekend-warrior': 'weekend',
  'shutout': 'zero', 'first-timer': 'check', 'mr-popular': 'personPlus', 'green-monster-or-green-ivy': 'wall',
  'canadian-crossing': 'maple', 'midwest-diamond': 'diamond', 'cold-weather-ball': 'snowflake',
  '9-innings-strong': 'nine', '27-outs-for-the-win': 'twentySeven', 'mile-high-clubber': 'mountain',
  'luck-of-the-irish': 'shamrock', 'turf-titan': 'turf', 'grass-purist': 'grass',
  'more-bang-for-your-buck': 'stopwatch', '4-corners': 'compass', 'will-the-real-death-valley-stand-up': 'skull',
  'crack-of-dawn': 'sunrise', 'primetime': 'moon', 'holiday-sports': 'gift', 'red-kingdom': 'crown',
  'a-capitol-idea': 'capitol', 'viva-las-vegas': 'dice', 'you-got-a-friend-in-me': 'friends',
  'pirate-haven': 'pirate', 'nick-saban-lifetime-achievement': 'laurel', 'today-i-am-switzerland': 'neutral',
  'windy-city-wizard': 'wind', 'keystone-klub': 'keystone', 's-t-e-a-g-l-e-s-steagles': 'wing',
  'big-kitty-club': 'cat', 'green-thumb': 'leaf', 'the-grand-daddy-of-them-all': 'rose',
  'nothing-but-net': 'hoop', 'triple-double': 'ten', 'full-court-press': 'court', 'old-school': 'columns',
  'the-mecca': 'arena', 'beat-la': 'vs', 'hallway-series': 'door', 'california-love': 'heart',
  'lone-star-hoops': 'loneStar', 'we-the-north': 'north', 'buzzer-beater': 'bolt', 'bucket-fest': 'flame',
  'court-and-field': 'twoBalls',
};
const LEAGUE_ICON = { NFL: 'football', CFB: 'football', MLB: 'baseball', NBA: 'basketball', NHL: 'hockey' };

// Frame colours: [main, darker rim]
const TIERS = {
  easy: ['#2e8b57', '#1c5a37'],
  medium: ['#2f63b5', '#1d3f75'],
  hard: ['#7b3fb8', '#4f2578'],
  extreme: ['#d0102a', '#86091a'],
  impossible: ['#d4a017', '#8a6508'],
};

function seal(points, outer, inner, cx = 60, cy = 58) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI * i) / points - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}"/>`;
}
const FRAMES = {
  easy: '<circle cx="60" cy="58" r="52"/>',
  medium: '<path d="M60 4 L108 18 V58 C108 88 86 106 60 114 C34 106 12 88 12 58 V18 Z"/>',
  hard: '<polygon points="60,4 108,31 108,85 60,112 12,85 12,31"/>',
  extreme: seal(16, 56, 48),
  impossible: seal(24, 52, 47, 60, 62),
};

const LEAGUE_LABEL = l => {
  const parts = String(l || '').split(/[\/ ]/).filter(x => /^(NFL|CFB|MLB|NBA|NHL)$/.test(x));
  return parts.length ? parts.join(' · ') : 'FAN';
};

// The badge as an SVG string. b: a badge from js/data/badges.js
export function badgeArt(b, { size = 96, title = true } = {}) {
  const tier = String(b.difficulty || 'medium').toLowerCase();
  const [main, rim] = TIERS[tier] || TIERS.medium;
  const frame = FRAMES[tier] || FRAMES.medium;
  const icon = ICONS[BADGE_ICON[b.id]] || ICONS[LEAGUE_ICON[String(b.league).split('/')[0]]] || ICONS.check;
  const label = LEAGUE_LABEL(b.league);
  const stitch = 'transform="translate(60 58) scale(.84) translate(-60 -58)"';
  return `<svg class="badge-art" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${title ? (b.name || '').replace(/"/g, '&quot;') : ''}">
    <g fill="${rim}" transform="translate(0 3)">${frame}</g>
    <g fill="${main}" stroke="${rim}" stroke-width="4">${frame}</g>
    <g fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.6" stroke-dasharray="6 5" ${stitch}>${frame}</g>
    <path fill="rgba(255,255,255,.12)" d="M20 44 C26 20 46 10 60 10 C80 10 96 22 100 40 C86 30 34 30 20 44 Z"/>
    ${tier === 'impossible' ? `<path fill="#fff4c2" stroke="${rim}" stroke-width="2.5" stroke-linejoin="round" d="M40 16 L38 2 L49 10 L60 0 L71 10 L82 2 L80 16 Z"/>` : ''}
    <g transform="translate(31 20) scale(.58)">${icon}</g>
    <path fill="#151515" d="M16 84 H104 L98 92 L104 100 H16 L22 92 Z"/>
    <text x="60" y="96" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="10" letter-spacing="1.5" fill="#fff">${label}</text>
  </svg>`;
}
