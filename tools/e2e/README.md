Local end-to-end tests: real Postgres + PostgREST with supabase/schema.sql, fake accounts, nothing touches the live database.
- setup.sh: starts the database and PostgREST (needs PostgreSQL 16 and the postgrest binary)
- server.py <docs> 8080: serves the site with a small stand-in for Supabase auth and storage
- reset.sh: puts the test data back
- scen.py fr/ pc|tel: full journeys (account, community, spots, admin)
- crawl.py <url> <pages> <out|email> pc,tel: clicks every element and reports the ones without effect
