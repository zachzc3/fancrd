"""NHL games for the log form's autofill, from the NHL cross-era sim (zachzc3/nhl-cross-era-sim).

The sim's games.json holds every NHL game since 1917-18: FiveThirtyEight's nhl_elo.csv (CC BY 4.0) to the 2023
Final, then Wikipedia team-season game logs (CC BY-SA 4.0). It has no arena or start time per game, so each home
game is placed at the home team's arena for that season (the sim's arenas.json tenancies), with the mid-season
moves below set by date. Neutral-site games (outdoor games, games abroad, the 2020 bubble) are left out.
Only seasons from 1979-80 on, the years Fancrd has NHL arenas for.

Used by build_games.py; or on its own, to rebuild just the NHL files:
  python scripts/nhl_games.py <folder holding nhl-cross-era-sim>
"""
import datetime as dt, json, os, sys

# The sim's arena names -> Fancrd venue ids (js/data/venues.js)
ARENA = {
    'Madison Square Garden': 'madison-square-garden', 'United Center': 'united-center', 'TD Garden': 'td-garden',
    'Xfinity Mobile Arena': 'xfinity-mobile-arena', 'Scotiabank Arena': 'scotiabank-arena', 'Capital One Arena': 'capital-one-arena',
    'Ball Arena': 'ball-arena', 'Crypto.com Arena': 'crypto-com-arena', 'American Airlines Center': 'american-airlines-center',
    'Little Caesars Arena': 'little-caesars-arena', 'Delta Center': 'delta-center', 'SAP Center': 'sap-center',
    'Rogers Arena': 'gm-place', 'Prudential Center': 'prudential-center', 'Climate Pledge Arena': 'keyarena',
    'Scotiabank Saddledome': 'scotiabank-saddledome', 'Honda Center': 'honda-center', 'Enterprise Center': 'enterprise-center',
    'Canadian Tire Centre': 'canadian-tire-centre', 'Bell Centre': 'bell-centre', 'Benchmark International Arena': 'benchmark-international-arena',
    'KeyBank Center': 'keybank-center', 'Bridgestone Arena': 'bridgestone-arena', 'Amerant Bank Arena': 'amerant-bank-arena',
    'Lenovo Center': 'lenovo-center', 'Grand Casino Arena': 'grand-casino-arena', 'Nationwide Arena': 'nationwide-arena',
    'PPG Paints Arena': 'ppg-paints-arena', 'Canada Life Centre': 'canada-life-centre', 'Rogers Place': 'rogers-place',
    'T-Mobile Arena': 't-mobile-arena', 'UBS Arena': 'ubs-arena',
    'Boston Garden': 'boston-garden', 'Chicago Stadium': 'chicago-stadium', 'Spectrum (arena)': 'the-spectrum', 'Kia Forum': 'the-forum',
    'Buffalo Memorial Auditorium': 'buffalo-memorial-auditorium', 'Nassau Coliseum': 'nassau-coliseum', 'Omni Coliseum': 'omni-coliseum',
    'Capital Centre (Maryland)': 'capital-centre', 'McNichols Sports Arena': 'mcnichols-arena', 'Meadowlands Arena': 'meadowlands-arena',
    'Miami Arena': 'miami-arena', 'Reunion Arena': 'reunion-arena', 'Tropicana Field': 'tropicana', 'State Farm Arena': 'state-farm-arena',
    'Mortgage Matchup Center': 'mortgage-matchup-center', 'Barclays Center': 'barclays-center',
    'Montreal Forum': 'montreal-forum', 'Detroit Olympia': 'detroit-olympia', 'Maple Leaf Gardens': 'maple-leaf-gardens',
    'St. Louis Arena': 'st-louis-arena', 'Civic Arena (Pittsburgh)': 'civic-arena-pittsburgh', 'Met Center': 'met-center',
    'Pacific Coliseum': 'pacific-coliseum', 'Northlands Coliseum': 'northlands-coliseum', 'Colisée de Québec': 'colisee-de-quebec',
    'Winnipeg Arena': 'winnipeg-arena', 'MassMutual Center': 'massmutual-center', 'Joe Louis Arena': 'joe-louis-arena',
    'PeoplesBank Arena': 'hartford-civic-center', 'Stampede Corral': 'stampede-corral', 'Cow Palace': 'cow-palace',
    'Expo Hall': 'expo-hall-tampa', 'TD Place Arena': 'td-place-arena', 'Greensboro Complex': 'greensboro-coliseum',
    'First Horizon Coliseum': 'greensboro-coliseum', 'Desert Diamond Arena': 'desert-diamond-arena', 'Mullett Arena': 'mullett-arena',
}
# Moves in the middle of a season: (team, season, first date in the new arena, old arena, new arena)
MOVES = [
    ('CAR', 1980, '1980-02-06', 'massmutual-center', 'hartford-civic-center'),   # Hartford Civic Center reopened
    ('DET', 1980, '1979-12-27', 'detroit-olympia', 'joe-louis-arena'),
    ('MTL', 1996, '1996-03-16', 'montreal-forum', 'bell-centre'),
    ('OTT', 1996, '1996-01-17', 'td-place-arena', 'canadian-tire-centre'),
    ('WSH', 1998, '1997-12-05', 'capital-centre', 'capital-one-arena'),
    ('TOR', 1999, '1999-02-20', 'maple-leaf-gardens', 'scotiabank-arena'),
    ('UTA', 2004, '2003-12-27', 'mortgage-matchup-center', 'desert-diamond-arena'),
]
FIRST_SEASON = 1980


def nhl_rows(sim_dir):
    """Yields (date, venue, away id, home id, away score, home score, flags) for every NHL home game Fancrd can place."""
    G = json.load(open(os.path.join(sim_dir, 'games.json'), encoding='utf8'))
    arenas = json.load(open(os.path.join(sim_dir, 'arenas.json'), encoding='utf8'))['a']
    # (team, season) -> venue: the arena whose tenancy covers the season; where two overlap (an old record of the
    # 1925 Garden, the Islanders' Brooklyn years), the newer tenancy wins
    home = {}
    for a in sorted(arenas, key=lambda a: min(f for f, l, n in a['ten'].values())):
        if a['id'] not in ARENA: continue
        for team, (f, l, n) in a['ten'].items():
            for s in range(max(f, FIRST_SEASON), l + 1):
                if (team, s) not in home or f >= home[(team, s)][1]: home[(team, s)] = (ARENA[a['id']], f)
    d0 = dt.date.fromisoformat(G['d0'])
    for i, s in enumerate(G['s']):
        if s < FIRST_SEASON: continue
        x = G['x'][i]
        if (x // 10) % 10: continue                              # neutral site
        h, a = G['t'][G['h'][i]], G['t'][G['a'][i]]
        date = (d0 + dt.timedelta(days=G['d'][i])).isoformat()
        v = home.get((h, s), (None,))[0]
        for team, season, day, old, new in MOVES:
            if team == h and season == s: v = new if date >= day else old
        if not v: continue
        yield date, v, 'nhl-' + a.lower(), 'nhl-' + h.lower(), G['as'][i], G['hs'][i], 2 if x % 10 else 0


if __name__ == '__main__':
    ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    OUT = os.path.join(ROOT, 'data', 'games')
    files = {}
    for date, v, a, h, as_, hs, flags in nhl_rows(os.path.join(sys.argv[1], 'nhl-cross-era-sim')):
        files.setdefault(date[:4], []).append([date[5:], v, a, h, as_, hs, '', flags, '', ''])
    os.makedirs(os.path.join(OUT, 'NHL'), exist_ok=True)
    for year, G in files.items():
        G.sort(key=lambda r: (r[0], r[1]))
        json.dump(G, open(os.path.join(OUT, 'NHL', f'{year}.json'), 'w', encoding='utf8'), separators=(',', ':'))
    index = json.load(open(os.path.join(OUT, 'index.json')))
    index['NHL'] = [int(min(files)), int(max(files))]
    json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
    print(sum(map(len, files.values())), 'NHL games in', len(files), 'files;', index['NHL'])
