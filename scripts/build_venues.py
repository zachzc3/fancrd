"""Build js/data/venues-cfb.js: every college football stadium and FBS team beyond the hand-picked list.

Usage: python scripts/build_venues.py <Websites dir>   (the folder holding the cross-era sims)

Source: cfb-cross-era-sim/history.json (CollegeFootballData). Writes:
  js/data/venues-cfb.js   CFB_TEAMS, CFB_VENUES (stadiums that hosted an FBS game since 1980) and
                          CFB_TENANTS (new home teams for venues already in js/data/venues.js) and CFB_HOSTS
                          (those venues that hosted a college game since 1980)
  img/logos/cfb-*.png     96px logos for the new teams, from cfb-cross-era-sim/logos/<CFBD id>.png
scripts/build_games.py imports cfb_maps() from here, so run this first, then build_games.py.
"""
import json, math, os, re, sys, datetime as dt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SINCE = 1980

# The hand-picked CFB teams already in js/data/venues.js, by CollegeFootballData name
CFB_NAME = {'Michigan': 'cfb-mich', 'Penn State': 'cfb-psu', 'Ohio State': 'cfb-osu', 'Texas A&M': 'cfb-tamu',
    'Tennessee': 'cfb-tenn', 'LSU': 'cfb-lsu', 'Alabama': 'cfb-bama', 'Texas': 'cfb-tex', 'Georgia': 'cfb-uga',
    'Florida': 'cfb-uf', 'Clemson': 'cfb-clem', 'Notre Dame': 'cfb-nd', 'Wisconsin': 'cfb-wis', 'Nebraska': 'cfb-neb',
    'Iowa': 'cfb-iowa', 'Minnesota': 'cfb-minn', 'Michigan State': 'cfb-msu', 'UCLA': 'cfb-ucla', 'Stanford': 'cfb-stan',
    'Oregon': 'cfb-ore', 'Auburn': 'cfb-aub', 'South Carolina': 'cfb-sc', 'Florida State': 'cfb-fsu',
    'East Carolina': 'cfb-ecu', 'Kent State': 'cfb-kent', 'Toledo': 'cfb-tol', 'Miami': 'cfb-mia', 'Pittsburgh': 'cfb-pitt'}
# Demolished stadiums CollegeFootballData places on or beside today's site
NOT_SAME = {'Georgia Dome', 'BREC Memorial Stadium'}


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower().replace('&', ' and ').replace("'", '')).strip('-')


def km(a, b):
    p = math.pi / 180
    x = math.sin((b[0] - a[0]) * p / 2) ** 2 + math.cos(a[0] * p) * math.cos(b[0] * p) * math.sin((b[1] - a[1]) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))


def fancrd_venues():
    src = open(os.path.join(ROOT, 'js', 'data', 'venues.js'), encoding='utf8').read()
    v = {m[0]: dict(state=m[1], lat=float(m[2]), lng=float(m[3])) for m in
         re.findall(r"V\('([\w-]+)', (?:'[^']*'|\"[^\"]*\"), '[^']*', '(\w\w)', ([\d.-]+), ([\d.-]+)", src)}
    assert len(v) > 80, 'could not read js/data/venues.js'
    return v


def cfb_maps(H):
    """CFBD venue index -> Fancrd venue id, CFBD team id -> Fancrd team id, plus the new rows."""
    d0 = dt.date.fromisoformat(H['d0'])
    used, active = set(), set()
    for g in H['games']:
        if (d0 + dt.timedelta(g[1])).year >= SINCE:
            used.add(g[8])
            active.update((g[2], g[3]))
    fancrd = fancrd_venues()

    # Teams: the hand-picked ones keep their ids; every other FBS program that has played since SINCE
    # gets cfb-<name>
    team_id, new_teams = {}, []
    for tid, (name, c1, c2, home, fbs, _) in H['teams'].items():
        if name in CFB_NAME: team_id[tid] = CFB_NAME[name]
        elif fbs and tid in active:
            team_id[tid] = 'cfb-' + slug(name)
            new_teams.append((tid, name, c1, c2))
    assert len(set(team_id.values())) == len(team_id), 'two teams share an id'

    # Venues: a CFBD venue within 300 m of a Fancrd venue is that venue (renamed stadiums, NFL parks
    # hosting bowls). The rest become new venues, one per name and city (CFBD lists some twice), when
    # any of their entries hosted a game since SINCE.
    target, rows = {}, {}
    for i, (name, city, state, lat, lng, country) in enumerate(H['venues']):
        if lat is None: continue
        if name not in NOT_SAME:
            best = min(fancrd, key=lambda k: km((lat, lng), (fancrd[k]['lat'], fancrd[k]['lng'])))
            if km((lat, lng), (fancrd[best]['lat'], fancrd[best]['lng'])) < 0.3:
                target[i] = best
                continue
        vid = target[i] = slug(f'{name} {city}')
        assert vid not in fancrd, vid
        if vid not in rows or i in used:
            rows[vid] = dict(name=name, city=city, state=state if country == 'US' else country,
                             lat=round(lat, 4), lng=round(lng, 4), teams=[])
    keep = {target[i] for i in used if i in target}
    venue_id = {i: v for i, v in target.items() if v in fancrd or v in keep}
    new_venues = {v: r for v, r in rows.items() if v in keep}
    # A team plays at its home venue
    tenants = {}
    for tid, t in H['teams'].items():
        vid = venue_id.get(t[3])
        if tid not in team_id or not vid: continue
        if vid in new_venues: new_venues[vid]['teams'].append(team_id[tid])
        elif team_id[tid] not in CFB_NAME.values(): tenants.setdefault(vid, []).append(team_id[tid])
    hosts = sorted({target[i] for i in used if target.get(i) in fancrd})
    return venue_id, team_id, new_venues, new_teams, tenants, hosts


def short(name):
    words = [w for w in re.split(r'[\s-]+', name) if w and w[0].isalnum()]
    if len(words) == 1: return name[:4].upper()
    return ''.join(w[0] for w in words)[:4].upper()


if __name__ == '__main__':
    sims = sys.argv[1]
    H = json.load(open(os.path.join(sims, 'cfb-cross-era-sim', 'history.json'), encoding='utf8'))
    venue_id, team_id, new_venues, new_teams, tenants, hosts = cfb_maps(H)

    col = lambda c, d: '#' + c if c and c != 'null' else d
    teams = [[team_id[tid], name, short(name), col(c1, '#333333'), col(c2, '#ffffff')] for tid, name, c1, c2 in new_teams]
    teams.sort(key=lambda t: t[1])
    venues = [[vid, v['name'], v['city'], v['state'], v['lat'], v['lng'], v['teams']] for vid, v in new_venues.items()]
    venues.sort(key=lambda v: (v[3], v[2], v[1]))
    out = os.path.join(ROOT, 'js', 'data', 'venues-cfb.js')
    with open(out, 'w', encoding='utf8', newline='\n') as f:
        f.write('// Generated by scripts/build_venues.py from CollegeFootballData. Do not edit by hand.\n')
        f.write('// Teams: [id, name, short, color, color2]. Venues: [id, name, city, state, lat, lng, home teams].\n')
        f.write('export const CFB_TEAMS = ' + json.dumps(teams, ensure_ascii=False, separators=(',', ':')) + ';\n')
        f.write('export const CFB_VENUES = ' + json.dumps(venues, ensure_ascii=False, separators=(',', ':')) + ';\n')
        f.write('// New home teams for venues already in venues.js\n')
        f.write('export const CFB_TENANTS = ' + json.dumps(tenants, separators=(',', ':')) + ';\n')
        f.write(f'// Venues already in venues.js that hosted a college game since {SINCE} (bowls, neutral sites)\n')
        f.write('export const CFB_HOSTS = ' + json.dumps(hosts, separators=(',', ':')) + ';\n')

    from PIL import Image
    logos, n = os.path.join(sims, 'cfb-cross-era-sim', 'logos'), 0
    for tid, *_ in new_teams:
        src, dst = os.path.join(logos, f'{tid}.png'), os.path.join(ROOT, 'img', 'logos', team_id[tid] + '.png')
        if not os.path.exists(src): continue
        im = Image.open(src).convert('RGBA')
        im.thumbnail((96, 96))
        im.save(dst, optimize=True)
        n += 1
    print(len(teams), 'teams,', len(venues), 'venues,', n, 'logos; tenants', tenants)
