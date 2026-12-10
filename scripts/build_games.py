"""Build the game files the log form autofills from: data/games/<LEAGUE>/<year>.json.

Usage: python scripts/build_games.py <Websites dir>   (the folder holding the cross-era sims)

Reads the data the sims already downloaded:
  NFL  nfl-cross-era-sim/raw/games.csv              nflverse schedules, 1999 on (CC BY 4.0)
  MLB  mlb-cross-era-sim/raw/gl1871_2025/*.txt      Retrosheet game logs (free with Retrosheet's notice)
  CFB  cfb-cross-era-sim/history.json                CollegeFootballData, every FBS game since 1869
  NBA  nba-cross-era-sim/games.json                  FiveThirtyEight (CC BY 4.0) to June 2023, then Wikipedia
                                                     game logs (CC BY-SA 4.0)

Only games played at a Fancrd venue (js/data/venues.js and the generated js/data/venues-cfb.js) are kept, filed by the calendar year of the
game date, so the browser fetches one small file per lookup. Each game is an array:
  [MM-DD, venue id, away, home, away score, home score, local start time or '', flags, away name, home name]
away/home are Fancrd team ids ('' when the team isn't in js/data/venues.js; the names then say who it was).
flags: 1 neutral site, 2 overtime / extra innings, 4 doubleheader, 8 a team's opening day (MLB),
       16 game 2 of a doubleheader.
After a sim refreshes its data, run scripts/build_venues.py, then this, and commit data/games.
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
# Plus the generated college stadiums (run scripts/build_venues.py first)
cfb_js = open(os.path.join(ROOT, 'js', 'data', 'venues-cfb.js'), encoding='utf8').read()
for vid, name, city, state, lat, lng, teams in json.loads(re.search(r'CFB_VENUES = (.*);', cfb_js).group(1)):
    VENUES[vid] = dict(state=state, lat=lat, lng=lng)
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
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_venues import cfb_maps
H = json.load(open(os.path.join(SIMS, 'cfb-cross-era-sim', 'history.json'), encoding='utf8'))
d0 = dt.date.fromisoformat(H['d0'])
venue_id, team_id, *_ = cfb_maps(H)
tname = {k: v[0] for k, v in H['teams'].items()}
for g in H['games']:
    v = venue_id.get(g[8])
    if not v: continue
    date = (d0 + dt.timedelta(g[1])).isoformat()
    hn, an = tname.get(g[2], ''), tname.get(g[3], '')
    ot = len(g) > 13 and g[13] is not None and g[13] >= 0
    add('CFB', date, v, team_id.get(g[3]), team_id.get(g[2]), g[5], g[4], '', (1 if g[6] else 0) | (2 if ot else 0), an, hn)

# ---------- NBA (FiveThirtyEight to June 2023, then Wikipedia game logs, via the NBA sim) ----------
# games.json has no arena, so a home game is placed in the home team's current arena from the day the
# team moved in. Team codes are franchises (OKC includes Seattle, BKN New Jersey). Neutral-site games
# (the 2020 bubble, games abroad) are skipped, as are the Hornets' 2005-07 Katrina seasons in Oklahoma City.
NBA_ARENA = {
    'ATL': [('state-farm-arena', '1999-09-01')], 'BOS': [('td-garden', '1995-09-01')],
    'BKN': [('barclays-center', '2012-09-01')], 'CHA': [('spectrum-center', '2005-09-01')],
    'CHI': [('united-center', '1994-08-01')], 'CLE': [('rocket-arena', '1994-09-01')],
    'DAL': [('american-airlines-center', '2001-07-01')], 'DEN': [('ball-arena', '1999-09-01')],
    'DET': [('little-caesars-arena', '2017-09-01')], 'GSW': [('chase-center', '2019-09-01')],
    'HOU': [('toyota-center', '2003-09-01')], 'IND': [('gainbridge-fieldhouse', '1999-11-06')],
    'LAC': [('crypto-com-arena', '1999-10-01', '2024-07-01'), ('intuit-dome', '2024-07-01')],
    'LAL': [('crypto-com-arena', '1999-10-01')], 'MEM': [('fedexforum', '2004-09-01')],
    'MIA': [('kaseya-center', '2000-01-02')], 'MIL': [('fiserv-forum', '2018-09-01')],
    'MIN': [('target-center', '1990-09-01')],
    'NOP': [('smoothie-king-center', '2002-09-01', '2005-07-01'), ('smoothie-king-center', '2007-07-01')],
    'NYK': [('madison-square-garden', '1968-02-14')], 'OKC': [('paycom-center', '2008-09-01')],
    'ORL': [('kia-center', '2010-09-01')], 'PHI': [('xfinity-mobile-arena', '1996-09-01')],
    'PHX': [('mortgage-matchup-center', '1992-06-01')], 'POR': [('moda-center', '1995-09-01')],
    'SAC': [('golden-1-center', '2016-09-01')], 'SAS': [('frost-bank-center', '2002-09-01')],
    'TOR': [('scotiabank-arena', '1999-02-20')], 'UTA': [('delta-center', '1991-09-01')],
    'WAS': [('capital-one-arena', '1997-12-02')],
}
nba_names = {t['id']: t['nm'] for t in json.load(open(os.path.join(SIMS, 'nba-cross-era-sim', 'teams.json'), encoding='utf8'))}
nba_team = lambda c: 'nba-' + c.lower() if c in NBA_ARENA else None
for season, date, home, away, hs, as_, neutral, *_ in json.load(open(os.path.join(SIMS, 'nba-cross-era-sim', 'games.json'), encoding='utf8')):
    if neutral: continue
    v = next((r[0] for r in NBA_ARENA.get(home, []) if r[1] <= date and (len(r) < 3 or date < r[2])), None)
    if not v: continue
    add('NBA', date, v, nba_team(away), nba_team(home), as_, hs, '', 0, nba_names.get(away, away), nba_names.get(home, home))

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
