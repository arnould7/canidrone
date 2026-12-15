# CanIDrone

Drone rules worldwide for travellers (English + French): an interactive world map, a checklist
per country × drone, user accounts (drones, certificates, trips, saved spots) and a community
map of drone spots with photos and videos.

| Path | What |
| --- | --- |
| `data/countries.json` | Verified country rules (bilingual), EU common rules |
| `data/drones.json` | Drone models (weight, EU class) |
| `data/world.json` | Map shapes and country names (made by `tools/make_world.js`) |
| `src/` | Stylesheet and scripts (checker, map, spots, account, data layer) |
| `vendor/` | Leaflet and Supabase client |
| `supabase/schema.sql` | Database, security rules, photo storage |
| `build.py` | Generates the site into `docs/` (`python3 build.py`) |
| `agent/` | Instructions and journal for the daily AI agent |
| `SETUP.md` | Step-by-step setup (French) |

Hosting: GitHub Pages, branch `main`, folder `/docs`. Without Supabase config the site runs in demo mode.

- `tools/make_travel.py` → `data/travel.json`: customs warnings and temporary restrictions (hand-checked against France Diplomatie and GOV.UK), emergency numbers (libphonenumber), UK travel-advice links and main cities for the flying weather.
