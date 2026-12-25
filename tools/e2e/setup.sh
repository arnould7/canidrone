set -e
B=/usr/lib/postgresql/16/bin; D=/home/claude/e2e/pg
id pguser >/dev/null 2>&1 || useradd -m pguser
rm -rf $D; mkdir -p $D; chown pguser $D; chmod 755 /home/claude /home/claude/e2e
su pguser -c "$B/initdb -D $D -U postgres -A trust >/dev/null && $B/pg_ctl -D $D -o '-p 5544 -k /tmp' -l /tmp/pg.log -w start" | tail -1
P="psql -h 127.0.0.1 -p 5544 -U postgres -v ON_ERROR_STOP=1 -q"
$P <<'S'
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;
create schema auth; create schema storage; create schema if not exists extensions; create extension if not exists pgcrypto;
create table auth.users(id uuid primary key default gen_random_uuid(), email text unique, encrypted_password text, email_confirmed_at timestamptz, last_sign_in_at timestamptz, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}', created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims',true)::json->>'sub','')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claims',true)::json->>'role' $$;
create function auth.jwt() returns jsonb language sql stable as $$ select current_setting('request.jwt.claims',true)::jsonb $$;
grant usage on schema auth, storage, public to anon, authenticated, service_role;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid default auth.uid(), created_at timestamptz default now(), unique(bucket_id,name)); alter table storage.objects enable row level security;
create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n,'/'))[1:array_length(string_to_array(n,'/'),1)-1] $$;
grant select, insert, delete on storage.objects to authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
S
$P -f /home/claude/canidrone/supabase/schema.sql
S=$(printf 'x%.0s' {1..40})
cat > pgrst.conf <<C
db-uri = "postgres://authenticator@127.0.0.1:5544/postgres"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "$S"
server-port = 5545
server-host = "127.0.0.1"
C
(setsid ./postgrest pgrst.conf >/tmp/pgrst.log 2>&1 &)
sleep 3; curl -s 127.0.0.1:5545/spot_list; echo; tail -2 /tmp/pgrst.log
