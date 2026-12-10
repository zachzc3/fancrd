"""Build the game files the log form autofills from: data/games/<LEAGUE>/<year>.json.

Usage: python scripts/build_games.py <Websites dir>   (the folder holding the cross-era sims)

Reads the data the sims already downloaded:
  NFL  nfl-cross-era-sim/raw/games.csv              nflverse schedules, 1999 on (CC BY 4.0)
  MLB  mlb-cross-era-sim/raw/gl1871_2025/*.txt      Retrosheet game logs (free with Retrosheet's notice)
  CFB  cfb-cross-era-sim/history.json                CollegeFootballData, every FBS game since 1869

Only games played at a Fancrd venue (js/data/venues.js) are kept, filed by the calendar year of the
game date, so the browser fetches one small file per lookup. Each game is an array:
  [MM-DD, venue id, away, home, away score, home score, local start time or '', flags, away name, home name]
away/home are Fancrd team ids ('' when the team isn't in js/data/venues.js; the names then say who it was).
flags: 1 neutral site, 2 overtime / extra innings, 4 doubleheader, 8 a team's opening day (MLB),
       16 game 2 of a doubleheader.
After a sim refreshes its data, run this again and commit data/games.
"""
import csv, json, math, os, re, sys, glob, datetime as dt
from zoneinfo import ZoneInfo

SIMS = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'games')

venues_js = open(os.path.join(ROOT, 'js', 'data', 'venues.js'), encoding='utf8').read()
VENUES = {m[0]: dict(state=m[1], lat=float(m[2]), lng=float(m[3])) for m in
          re.findall(r"V\('([\w-]+)', (?:'[^']*'|\"[^\"]*\"), '[^']*', '(\w\w)', ([\d.-]+), ([\d.-]+)", venues_js)}
TEAMS = dict(re.findall(r"T\('([\w-]+)', '([^']*)'", venues_js))
assert len(VENUES) > 80 and len(TEAMS) > 80, 'could not read js/data/venues.js'

STATE_TZ = dict(AZ='America/Phoenix', CA='America/Los_Angeles', OR='America/Los_Angeles', WA='America/Los_Angeles',
                NV='America/Los_Angeles', CO='America/Denver', UT='America/Denver', NM='America/Denver')
for s in 'IL WI MN MO TX LA AL TN IA NE KS OK AR MS'.split(): STATE_TZ[s] = 'America/Chicago'
ET = ZoneInfo('America/New_York')

games = {}   # (league, year) -> list
def add(league, date, venue, away, home, ascore, hscore, time='', flags=0, aname='', hname=''):
    assert venue in VENUES, venue
    games.setdefault((league, date[:4]), []).append(
        [date[5:], venue, away or '', home or '', ascore, hscore, time, flags, aname if not away else '', hname if not home else ''])

# ---------- NFL (nflverse) ----------
NFL_STADIUM = dict(ATL97='mercedes-benz', BAL00='mt-bank', BOS00='gillette', BUF00='highmark', CAR00='bank-of-america',
    CHI98='soldier-field', CIN00='paycor', CLE00='huntington-bank-field', DAL00='att-stadium', DEN00='empower-field',
    DET00='ford-field', GNB00='lambeau', HOU00='nrg', IND00='lucas-oil', JAX00='everbank', KAN00='arrowhead',
    VEG00='allegiant', LAX01='sofi', MIA00='hard-rock', MIN01='us-bank', NOR00='superdome', NYC01='metlife',
    PHI00='lincoln-financial', PIT00='acrisure', SFO01='levis', SEA00='lumen', TAM00='raymond-james', NAS00='nissan',
    WAS00='northwest', PHO00='state-farm', BRG00='tiger-stadium', MIN98='huntington-bank-stadium')
NFL_TEAM = {c: 'nfl-' + c.lower() for c in 'ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LV LAC NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS MIA MIN'.split()}
NFL_TEAM.update(LA='nfl-lar', STL='nfl-lar', OAK='nfl-lv', SD='nfl-lac')
for r in csv.DictReader(open(os.path.join(SIMS, 'nfl-cross-era-sim', 'raw', 'games.csv'), encoding='utf8')):
    v = NFL_STADIUM.get(r['stadium_id'])
    # A site that closed and reopened under the same id (Jacksonville played one game in London as JAX00)
    if not v or r['away_score'] == '' or 'Tottenham' in r['stadium']: continue
    t = ''
    if r['gametime']:
        h, m = map(int, r['gametime'].split(':'))
        y, mo, d = map(int, r['gameday'].split('-'))
        t = dt.datetime(y, mo, d, h, m, tzinfo=ET).astimezone(ZoneInfo(STATE_TZ.get(VENUES[v]['state'], 'America/New_York'))).strftime('%H:%M')
    a, h = NFL_TEAM.get(r['away_team']), NFL_TEAM.get(r['home_team'])
    assert a and h, (r['away_team'], r['home_team'])
    flags = (1 if r['location'] == 'Neutral' else 0) | (2 if r['overtime'] == '1' else 0)
    add('NFL', r['gameday'], v, a, h, int(r['away_score']), int(r['home_score']), t, flags)

# ---------- MLB (Retrosheet) ----------
MLB_PARK = dict(ANA01='angel-stadium', ARL03='globe-life', ATL03='truist', BAL12='camden-yards', BOS07='fenway',
    CHI11='wrigley', CHI12='rate-field', CIN09='great-american', CLE08='progressive', DEN02='coors', DET05='comerica',
    HOU03='daikin', KAN06='kauffman', LOS03='dodger-stadium', MIA02='loandepot', MIL06='american-family',
    MIN04='target-field', NYC20='citi-field', NYC21='yankee-stadium', SAC01='sutter-health', PHI13='citizens-bank',
    PHO01='chase-field', PIT08='pnc', SAN02='petco', SEA03='t-mobile', SFO03='oracle', STL10='busch',
    STP01='tropicana', TOR02='rogers-centre', WAS11='nationals-park')
MLB_TEAM = {}
for ids, team in [('ANA CAL LAA', 'laa'), ('ARI', 'ari'), ('ATL MLN BSN', 'atl'), ('BAL SLA MLA', 'bal'), ('BOS', 'bos'),
                  ('CHN', 'chc'), ('CHA', 'cws'), ('CIN', 'cin'), ('CLE', 'cle'), ('COL', 'col'), ('DET', 'det'),
                  ('HOU', 'hou'), ('KCA', 'kc'), ('LAN BRO', 'lad'), ('FLO MIA', 'mia'), ('MIL SE1', 'mil'),
                  ('MIN WS1', 'min'), ('NYN', 'nym'), ('NYA', 'nyy'), ('OAK KC1 PHA ATH', 'ath'), ('PHI', 'phi'),
                  ('PIT', 'pit'), ('SDN', 'sd'), ('SFN NY1', 'sf'), ('SEA', 'sea'), ('SLN', 'stl'), ('TBA', 'tb'),
                  ('TEX WS2', 'tex'), ('TOR', 'tor'), ('WAS MON', 'wsh')]:
    for i in ids.split(): MLB_TEAM[i] = 'mlb-' + team
gl_dir = os.path.join(SIMS, 'mlb-cross-era-sim', 'raw', 'gl1871_2025')
files = sorted(glob.glob(os.path.join(gl_dir, 'gl[0-9][0-9][0-9][0-9].txt'))) + \
        [os.path.join(gl_dir, f) for f in ('glwc.txt', 'gldv.txt', 'gllc.txt', 'glws.txt') if os.path.exists(os.path.join(gl_dir, f))]
for f in files:
    post = not re.search(r'gl\d{4}\.txt$', f)
    for r in csv.reader(open(f, encoding='latin-1')):
        v = MLB_PARK.get(r[16])
        if not v: continue
        date = f'{r[0][:4]}-{r[0][4:6]}-{r[0][6:8]}'
        a, h = MLB_TEAM.get(r[3]), MLB_TEAM.get(r[6])
        flags = (2 if r[11] and int(r[11]) > 54 else 0)
        if r[1] in ('1', '2'): flags |= 4 | (16 if r[1] == '2' else 0)
        if not post and (r[5] == '1' or r[8] == '1'): flags |= 8
        add('MLB', date, v, a, h, int(r[9]), int(r[10]), '', flags, r[3], r[6])

# ---------- CFB (CollegeFootballData via the CFB sim) ----------
CFB_NAME = {'Michigan': 'cfb-mich', 'Penn State': 'cfb-psu', 'Ohio State': 'cfb-osu', 'Texas A&M': 'cfb-tamu',
    'Tennessee': 'cfb-tenn', 'LSU': 'cfb-lsu', 'Alabama': 'cfb-bama', 'Texas': 'cfb-tex', 'Georgia': 'cfb-uga',
    'Florida': 'cfb-uf', 'Clemson': 'cfb-clem', 'Notre Dame': 'cfb-nd', 'Wisconsin': 'cfb-wis', 'Nebraska': 'cfb-neb',
    'Iowa': 'cfb-iowa', 'Minnesota': 'cfb-minn', 'Michigan State': 'cfb-msu', 'UCLA': 'cfb-ucla', 'Stanford': 'cfb-stan',
    'Oregon': 'cfb-ore', 'Auburn': 'cfb-aub', 'South Carolina': 'cfb-sc', 'Florida State': 'cfb-fsu',
    'East Carolina': 'cfb-ecu', 'Kent State': 'cfb-kent', 'Toledo': 'cfb-tol', 'Miami': 'cfb-mia', 'Pittsburgh': 'cfb-pitt'}
H = json.load(open(os.path.join(SIMS, 'cfb-cross-era-sim', 'history.json'), encoding='utf8'))
d0 = dt.date.fromisoformat(H['d0'])
def km(a, b):
    p = math.pi / 180
    x = math.sin((b[0] - a[0]) * p / 2) ** 2 + math.cos(a[0] * p) * math.cos(b[0] * p) * math.sin((b[1] - a[1]) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))
# A CFBD venue within 300 m of a Fancrd venue is that venue (covers renamed stadiums and NFL parks hosting
# bowls). Neighbours further away are other stadiums (Shell Energy Stadium beside Daikin Park); the
# exclusions are demolished stadiums CFBD places on or beside today's site.
NOT_SAME = {'Georgia Dome', 'BREC Memorial Stadium'}
vmap = {}
for i, (name, city, state, lat, lng, country) in enumerate(H['venues']):
    if lat is None or name in NOT_SAME: continue
    best = min(VENUES, key=lambda k: km((lat, lng), (VENUES[k]['lat'], VENUES[k]['lng'])))
    if km((lat, lng), (VENUES[best]['lat'], VENUES[best]['lng'])) < 0.3: vmap[i] = best
tname = {k: v[0] for k, v in H['teams'].items()}
assert all(n in tname.values() for n in CFB_NAME), [n for n in CFB_NAME if n not in tname.values()]
for g in H['games']:
    v = vmap.get(g[8])
    if not v: continue
    date = (d0 + dt.timedelta(g[1])).isoformat()
    hn, an = tname.get(g[2], ''), tname.get(g[3], '')
    ot = len(g) > 13 and g[13] is not None and g[13] >= 0
    add('CFB', date, v, CFB_NAME.get(an), CFB_NAME.get(hn), g[5], g[4], '', (1 if g[6] else 0) | (2 if ot else 0), an, hn)

# ---------- write ----------
n = 0
for (league, year), G in sorted(games.items()):
    os.makedirs(os.path.join(OUT, league), exist_ok=True)
    G.sort(key=lambda r: (r[0], r[1], r[7] & 16))
    with open(os.path.join(OUT, league, f'{year}.json'), 'w', encoding='utf8') as fh:
        json.dump(G, fh, separators=(',', ':'), ensure_ascii=False)
    n += len(G)
index = {}
for league, year in games: index.setdefault(league, []).append(int(year))
json.dump({k: [min(v), max(v)] for k, v in index.items()}, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
print(n, 'games in', len(games), 'files;', {k: [min(v), max(v)] for k, v in index.items()})
