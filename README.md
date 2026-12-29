# CanIDrone

Drone rules worldwide for travellers (7 languages): choose a country, get its rules and a step-by-step checklist
for your drone, plus the experiences and questions of other pilots on each country page. "Where to go" ranks the countries for a drone.
Accounts keep drones and certificates.

Removed on purpose on 25/12/2026 to keep the site simple: one page per drone × country (near-duplicates), flight feed, pilot profiles,
followers, drone passport, spot map, "My trips", weather (Open-Meteo is free only for sites without ads), "My situation" on the map. The database tables still exist.

| Path | What |
| --- | --- |
| `PRODUCT.md`, `DESIGN.md` | What the site is for, and how it looks (read both before changing a page) |
| `data/countries.json` | Verified country rules (bilingual), EU common rules, glossary |
| `data/drones.json` | Drone models (weight, EU class, battery energy) |
| `data/travel.json`, `data/airlines.json`, `data/customs_sheet.json` | Customs warnings, temporary restrictions, emergency numbers, airlines, customs sheets |
| `data/guide_detail.json` | Official forms, screen by screen, key `ISO:step` |
| `data/maps/`, `data/shapes.svg`, `data/globe50.json` | Country charts, silhouettes, fine borders: made by `tools/make_charts.mjs` from Natural Earth |
| `data/icons.svg` | Lucide icons used by the site: made by `tools/make_icons.py` |
| `src/` | Stylesheet and scripts. `checker.js` = the answer and the forms, `guide.js` = the checklist, `trip.js`, `planner.js`, `worldmap.js` (home), `globe.js`, `social.js` (pilots' messages), `store.js` (accounts), `ui.js` (windows, icons, names), `sw.js` (offline) |
| `vendor/` | Supabase client, d3-geo, B612 fonts (OFL), licences |
| `supabase/schema.sql` | Database, security rules, photo storage, pilots' messages |
| `build.py` | Generates the site into `docs/` (`python3 build.py`, about 5 seconds) |
| `tools/check_answers.py` | Checks that each page says the same answer as the scripts. Run it after any change to a rule |
| `tools/audit_static.py` | Broken links, missing titles, leftovers of translation |
| `tools/e2e/` | Full journeys with a local database (see its README) |
| `agent/` | Instructions and journal for the AI agent |
| `SETUP.md` | Step-by-step setup (French) |

**The answer of a country page** ("Yes, after 2 steps.", "Start at least 4 weeks before you leave.") is computed twice with the same rules:
`answer()` in `build.py` for the page as it is sent, `FL.answer` in `src/checker.js` for the visitor's own drone. The delay of each step
comes from its `time` text (`start_days` in `build.py`), or is 4 weeks when the visitor has to write to an authority; `lead` (days) in the data overrides it.
In `extras`, `early` marks a rule to settle before leaving: give it a `title`, and `need: true` if every visitor has to do it.

**Weight of the pages**: each country page carries only its own rules; `assets/data/core-<lang>.js` (index, names, drones) is on every page,
`rules-<lang>.js` only on the planner and the trip. The Supabase library is downloaded only when it is needed.

## Being found (search engines and AI assistants)

- Each country page answers in whole sentences that can be quoted alone (`faq_items`), says when it was checked, and links its neighbours (`near_block`). Its search description is the answer itself.
- `glue()` puts several sentences in one string (descriptions, questions); each one is translated on its own.
- Three lists made from the data: `drone-laws-by-country.html`, `countries-where-drones-are-banned.html`, `drone-on-a-plane.html` (linked from the footer, not from the menu).
- `llms.txt`: the answer for each country in one line, for AI assistants. Google does not use it. `robots.txt` lets every robot in.
- `tools/make_share.py` → `data/og/`: the picture shown when a country is shared. Run it when an answer changes.
- `.github/workflows/indexnow.yml` tells Bing which pages changed after each publication. `TEXT_DATE` in `build.py` is the date of the last change to all the texts.

Hosting: GitHub Pages, branch `main`, folder `/docs`. Without Supabase config the site runs in demo mode.

- `tools/make_travel.py` → `data/travel.json`: customs warnings and temporary restrictions (hand-checked against France Diplomatie and GOV.UK), emergency numbers (libphonenumber) and UK travel-advice links.

## Visitors and email alerts

- **Visitors** (`src/visit.js`, end of `supabase/schema.sql`): people per day, how far they go (country page, account page, account), where they come from. No cookie: a code that changes every day, deleted the next day. Shown in the admin page, first tab. A device where the admin page was opened is not counted.
- **Email alerts** (`src/alert.js`, `supabase/functions/rule-alerts/`): "Email me if the rules change" on each country page. Once a day the function reads `changes.xml` and writes to the accounts that asked for that country, in their language. So **an entry added to `data/changes.json` is an email sent**: one entry per real change, never two entries for the same country with the same date, and correcting the text of an entry sends nothing.
- Tests: `tools/e2e/audience.py` (database) and `node --experimental-strip-types tools/e2e/alerts.mjs` (emails, with a fake mail service).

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
