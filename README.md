# Fancrd

Stage 1 site (NFL, CFB, MLB). Served by GitHub Pages at the root of
fancrd.com. `preview/` only redirects old links to the homepage.

Accounts and saved data run on Supabase; `supabase/schema.sql` holds the tables and access rules. Signed-out visitors see a read-only sample fan.

## Run locally

From the repo root:

```bash
python -m http.server 8123
```

Then open http://localhost:8123/

## Layout

| Path | What it is |
|---|---|
| `index.html` | Page shell, header, fonts, Leaflet map library |
| `css/styles.css` | All styling (brand colors are the `:root` variables at the top) |
| `js/main.js` | Router (`#/profile`, `#/venues`, …), header, search |
| `js/store.js` | Data layer: Supabase client, sign-in, profiles, logs, follows, photos |
| `js/badges-engine.js` | Rules that decide when each badge is earned |
| `js/data/badges.js` | Generated from `Badges (cleaned).xlsx` |
| `js/data/venues.js` | Teams + venues (coordinates, capacity, surface are approximate) |
| `js/data/sample.js` | Sample fan, logs, friends, username blocklist |
| `js/views/` | One file per page |
| `js/components/` | Fancrd card, ticket stub, map, shared UI helpers |
| `js/autofill.js` | Looks up the game at a venue on a date for the log form |
| `data/games/` | Game files the autofill reads, built by `scripts/build_games.py` (see below) |
| `img/logos/` | Team logos, `<team id>.png`, 96px |

## Game autofill data

`python scripts/build_games.py C:/Users/zachc/Documents/Websites` rebuilds `data/games/<LEAGUE>/<year>.json` from the data the cross-era sims already downloaded, keeping only games at Fancrd venues:

| League | Source | Years |
|---|---|---|
| NFL | nflverse schedules (CC BY 4.0), from `nfl-cross-era-sim/raw/games.csv` | 1999–2026, with local start times |
| CFB | CollegeFootballData, from `cfb-cross-era-sim/history.json` | 1883–2026 |
| MLB | Retrosheet game logs, from `mlb-cross-era-sim/raw/gl1871_2025` | 1912–2025 (2026 once Retrosheet publishes it) |

The log page shows the attribution and Retrosheet's required notice. Rerun the script after a sim refreshes its data.

## Team logos

`img/logos/` holds each team's logo: NFL and CFB copied from the sims' `logos/` folders, MLB from ESPN's public logo CDN (`a.espncdn.com/i/teamlogos/mlb/500/<abbr>.png`, 96px). They are the teams' and leagues' trademarks, used without a license: the owner chose to accept that risk for launch.

## Before launch

- Replace sample data with a real sports data feed and verify venue details
- Custom email sender (Supabase's built-in one is rate limited) and an account deletion flow
- Photo moderation, a real username blocklist, and a hosted map tile provider
- Team logos are used without a league license (owner's call); revisit before any commercial push
