# CanIDrone

Drone rules worldwide for travellers (English + French): an interactive world map, a checklist
per country × drone with a step-by-step guide from today to the flight, user accounts (drones, certificates,
trips, saved spots), a community map of drone spots, and a community: experience reports and questions per country,
a flight feed, public pilot profiles with a drone passport.

| Path | What |
| --- | --- |
| `data/countries.json` | Verified country rules (bilingual), EU common rules |
| `data/drones.json` | Drone models (weight, EU class) |
| `data/world.json` | Map shapes and country names (made by `tools/make_world.js`) |
| `src/` | Stylesheet and scripts (checker, guide, community, map, spots, account, data layer) |
| `data/guide_detail.json` | Premium screen-by-screen detail of official forms, key `ISO:step` (filled in waves) |
| `vendor/` | Leaflet and Supabase client |
| `supabase/schema.sql` | Database, security rules, photo storage, community (pilots, posts, reactions, follows, stamps, reports) |
| `build.py` | Generates the site into `docs/` (`python3 build.py`) |
| `agent/` | Instructions and journal for the daily AI agent |
| `SETUP.md` | Step-by-step setup (French) |

Hosting: GitHub Pages, branch `main`, folder `/docs`. Without Supabase config the site runs in demo mode.

- `tools/make_travel.py` → `data/travel.json`: customs warnings and temporary restrictions (hand-checked against France Diplomatie and GOV.UK), emergency numbers (libphonenumber), UK travel-advice links and main cities for the flying weather.

## Languages (en, fr + es, de, it, pt)

English and French are written directly in `build.py` / `src/*.js`. Spanish, German, Italian and Portuguese pages are rendered in English and then translated sentence by sentence with `i18n/<lang>.json` (country names become `{C}`, numbers `{N}`, drone names `{D}`). The same templates are used in the browser for content built by JavaScript (`src/i18n.js`, packs in `assets/lang/`).

To translate new sentences: `I18N_COLLECT=1 python3 build.py` lists what is missing in `i18n/static_missing.json`; add the translations to `i18n/raw/<lang>_<n>.tsv` (ids from `i18n/src_ids_<n>.json`) and run `python3 tools/i18n_merge.py`. A missing translation simply shows the English sentence.

## Admin page (admin.html)

Reserved to the addresses in the database table `admins` (today canidrone@gmail.com, email confirmed).
The link appears in "Mon compte" when you are signed in with it. Tabs: dashboard, accounts (search, block
publishing, give or remove Premium, delete), all content (hide, put back, delete), reports, rule errors sent
by visitors, announcement banner, the AI agent's pull requests and journal, Premium members, log of every
admin action. Every action is checked by the database (functions `admin_*`, `mod_*` in `supabase/schema.sql`),
not by the page. In demo mode (empty `src/config.js`) it shows only the data of the current browser.
