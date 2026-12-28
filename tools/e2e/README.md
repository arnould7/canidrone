Local end-to-end tests. Nothing touches the live database.

Without a database:
- demo.py <lang>: walks through every page in demo mode, reports script errors and sentences still in English

With a real Postgres and supabase/schema.sql, fake accounts:
- setup.sh: starts the database (PostgreSQL 16) and rest.py, a small stand-in for PostgREST that keeps the real roles and row-level security (pip install psycopg2-binary)
- server.py <docs> 8080: serves the site with a small stand-in for Supabase auth and storage
- reset.sh: puts the test data back
- scen.py fr/ pc|tel: full journeys (account, search, trip, messages, admin)
- crawl.py <url> <pages> <out|email> pc,tel: clicks every element and reports the ones without effect
