# Country waves (progress)

All 235 countries and territories now have a full, checked page (Dec 2026).
Each wave is a file `tools/waveN_*.py`, merged with `python3 tools/merge_wave.py <file>`; new sentences are then
translated (see README, "Languages"). Shared sentences for the last wave live in `tools/world_lib.py`.

| Wave | File | Countries | Date |
|---|---|---|---|
| 1 | wave1_europe.py | EU/EEA + UK, CH and others | Dec 2026 |
| 2 | wave2_holidays.py | MX VN ID LK BR DO CR NZ ZA | 15 Dec 2026 |
| 3 | wave3_tourism.py | TR PH PE CO MV MU AR CL KR SG MY HK IL JO GE MC EG IN KE TN | 15 Dec 2026 |
| 4 | wave4_world.py | the 167 remaining countries and territories | 15 Dec 2026 |

**Verified: 235 / 235.**

How wave 4 was researched: the official page of each civil aviation authority when one exists, cross-checked with two
travel guides updated in 2026 (Drone Traveller, Drone Laws). Where only the guides say something, the page says so
("guides report…"). Countries with no published rules get an "ask the authority" checklist; uninhabited territories a
short page. Territories that use their parent country's rules reuse its checklist (US territories → FAA, Norfolk Island → CASA).

To re-check: the daily agent (agent/AGENT.md) and the link check (all official links were tested on 15 Dec 2026).
