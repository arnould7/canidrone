-- CanIDrone database schema for Supabase (applied to project "canidrone", Paris region).
-- Safe to run once on a new project. Security model:
--   * grants decide which roles can reach a table over the API (anon = logged out, authenticated = logged in)
--   * row level security policies decide which rows each user can read or change.

-- ---------- tables ----------
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  residence text check (char_length(residence) <= 2),
  map_view text check (map_view in ('general', 'personal')),
  notify_expiry boolean not null default true,   -- email before a certificate expires
  notify_rules boolean not null default true,    -- email when rules change in a saved country
  created_at timestamptz default now()
);
create table if not exists drones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) <= 60),
  model_id text check (char_length(model_id) <= 60),
  weight_g numeric not null check (weight_g > 0 and weight_g <= 25000),
  cls text check (cls in ('C0','C1','C2','C3','C4')), camera boolean default true,
  created_at timestamptz default now()
);
create table if not exists certs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  type text not null check (char_length(type) <= 40), number text check (char_length(number) <= 60), expires date,
  created_at timestamptz default now()
);
create table if not exists trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  country_iso2 text not null check (char_length(country_iso2) = 2),
  start_date date, end_date date, drone_id uuid references drones on delete set null,
  created_at timestamptz default now()
);
create table if not exists spots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  author_name text check (char_length(author_name) <= 60),
  title text not null check (char_length(title) between 2 and 80),
  description text check (char_length(description) <= 1000),
  type text check (type in ('beach','coast','mountain','city','lake','forest','desert','heritage','other')),
  legal text check (legal in ('allowed','check','restricted')) default 'check',
  rating int check (rating between 1 and 5),
  access text check (char_length(access) <= 200), best_time text check (char_length(best_time) <= 80),
  video_url text check (video_url = '' or video_url ~ '^https://'),
  lat double precision not null check (lat between -90 and 90), lng double precision not null check (lng between -180 and 180),
  country_iso2 text check (char_length(country_iso2) <= 2), place_name text check (char_length(place_name) <= 120),
  hidden boolean not null default false,
  created_at timestamptz default now()
);
create table if not exists spot_photos (
  id uuid primary key default gen_random_uuid(),
  spot_id uuid not null references spots on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  path text not null check (char_length(path) <= 300), created_at timestamptz default now()
);
create table if not exists likes (user_id uuid not null references auth.users on delete cascade, spot_id uuid not null references spots on delete cascade, primary key (user_id, spot_id));
create table if not exists favorites (user_id uuid not null references auth.users on delete cascade, spot_id uuid not null references spots on delete cascade, primary key (user_id, spot_id));
create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  spot_id uuid not null references spots on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  author_name text check (char_length(author_name) <= 60), body text not null check (char_length(body) between 1 and 500),
  hidden boolean not null default false, created_at timestamptz default now()
);
create table if not exists reports (
  spot_id uuid not null references spots on delete cascade, user_id uuid not null references auth.users on delete cascade,
  reason text check (char_length(reason) <= 300), created_at timestamptz default now(), primary key (spot_id, user_id)
);

-- indexes for the columns the security rules filter on
create index if not exists drones_user_idx on drones (user_id);
create index if not exists certs_user_idx on certs (user_id);
create index if not exists trips_user_idx on trips (user_id);
create index if not exists trips_drone_idx on trips (drone_id);
create index if not exists spots_user_idx on spots (user_id);
create index if not exists spot_photos_spot_idx on spot_photos (spot_id);
create index if not exists spot_photos_user_idx on spot_photos (user_id);
create index if not exists likes_spot_idx on likes (spot_id);
create index if not exists favorites_spot_idx on favorites (spot_id);
create index if not exists comments_spot_idx on comments (spot_id);
create index if not exists comments_user_idx on comments (user_id);
create index if not exists reports_user_idx on reports (user_id);

-- ---------- public list of spots with counts ----------
create or replace view spot_list with (security_invoker = true) as
  select s.*, (select count(*) from likes l where l.spot_id = s.id) as like_count,
         coalesce((select array_agg(p.path order by p.created_at) from spot_photos p where p.spot_id = s.id), '{}') as photo_paths
  from spots s where not s.hidden;

-- ---------- auto-hide a spot after 3 reports ----------
create or replace function hide_reported() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from reports where spot_id = new.spot_id) >= 3 then
    update spots set hidden = true where id = new.spot_id;
  end if;
  return new;
end $$;
revoke all on function hide_reported() from public, anon, authenticated;
drop trigger if exists trg_hide_reported on reports;
create trigger trg_hide_reported after insert on reports for each row execute function hide_reported();

-- ---------- delete my account (GDPR) ----------
-- The website first removes the user's photo files through the Storage API, then calls this.
create or replace function delete_my_account() returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;

-- ---------- who can reach what (grants) ----------
revoke all on profiles, drones, certs, trips, spots, spot_photos, likes, favorites, comments, reports, spot_list from anon, authenticated;
-- logged-out visitors: read the public spot data only
grant select on spots, spot_photos, likes, comments, spot_list to anon;
-- logged-in users: everything, still limited by the row rules below
grant select, insert, update, delete on profiles, drones, certs, trips, spots, spot_photos, likes, favorites, comments to authenticated;
grant select on spot_list to authenticated;
grant insert, update on reports to authenticated;

-- ---------- row level security ----------
alter table profiles enable row level security;
alter table drones enable row level security;
alter table certs enable row level security;
alter table trips enable row level security;
alter table spots enable row level security;
alter table spot_photos enable row level security;
alter table likes enable row level security;
alter table favorites enable row level security;
alter table comments enable row level security;
alter table reports enable row level security;

-- private data: owner only
create policy "own profile" on profiles for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "own drones" on drones for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own certs" on certs for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own trips" on trips for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own favorites" on favorites for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "add own reports" on reports for insert to authenticated with check (user_id = (select auth.uid()));
create policy "update own reports" on reports for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "see own reports" on reports for select to authenticated using (user_id = (select auth.uid()));
-- public data: everyone reads, owner writes
create policy "read visible spots" on spots for select to anon, authenticated using (not hidden or user_id = (select auth.uid()));
create policy "insert own spots" on spots for insert to authenticated with check (user_id = (select auth.uid()) and hidden = false);
create policy "update own spots" on spots for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and hidden = false);
create policy "delete own spots" on spots for delete to authenticated using (user_id = (select auth.uid()));
create policy "read photos" on spot_photos for select to anon, authenticated using (true);
create policy "add photos to own spots" on spot_photos for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from spots s where s.id = spot_id and s.user_id = (select auth.uid())));
create policy "delete own photos" on spot_photos for delete to authenticated using (user_id = (select auth.uid()));
create policy "read likes" on likes for select to anon, authenticated using (true);
create policy "own likes" on likes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "unlike" on likes for delete to authenticated using (user_id = (select auth.uid()));
create policy "read comments" on comments for select to anon, authenticated using (not hidden);
create policy "add comments" on comments for insert to authenticated with check (user_id = (select auth.uid()) and hidden = false);
create policy "delete own comments" on comments for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- photo storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('spot-photos', 'spot-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'spot-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own photo files" on storage.objects for delete to authenticated
  using (bucket_id = 'spot-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "list own photo files" on storage.objects for select to authenticated
  using (bucket_id = 'spot-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- Premium status + flight logbook (migration "premium_and_flights") ----------
-- premium: written only by the payment webhook (service role); each user reads their own row
create table if not exists premium (
  user_id uuid primary key references auth.users on delete cascade,
  plan text not null check (plan in ('pass','year','founder','gift')),
  status text not null check (status in ('trialing','active','canceled','expired')),
  current_period_end timestamptz,
  founder boolean not null default false,
  stripe_customer_id text check (char_length(stripe_customer_id) <= 100),
  stripe_subscription_id text check (char_length(stripe_subscription_id) <= 100),
  updated_at timestamptz default now()
);
alter table premium enable row level security;
revoke all on premium from anon, authenticated;
grant select on premium to authenticated;
create policy "see own premium" on premium for select to authenticated using (user_id = (select auth.uid()));
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
create or replace function private.is_premium() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from premium p where p.user_id = auth.uid() and p.status <> 'expired'
                 and (p.current_period_end is null or p.current_period_end > now()));
$$;
revoke all on function private.is_premium() from public, anon;
grant execute on function private.is_premium() to authenticated;
create table if not exists flights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  flown_on date not null, country_iso2 text check (char_length(country_iso2) <= 2), place text check (char_length(place) <= 80),
  drone_id uuid references drones on delete set null, minutes int check (minutes between 1 and 600), notes text check (char_length(notes) <= 300),
  created_at timestamptz default now()
);
create index if not exists flights_user_idx on flights (user_id);
create index if not exists flights_drone_idx on flights (drone_id);
alter table flights enable row level security;
revoke all on flights from anon, authenticated;
grant select, insert, update, delete on flights to authenticated;
create policy "read own flights" on flights for select to authenticated using (user_id = (select auth.uid()));
create policy "premium adds flights" on flights for insert to authenticated with check (user_id = (select auth.uid()) and (select private.is_premium()));
create policy "premium edits flights" on flights for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select private.is_premium()));
create policy "delete own flights" on flights for delete to authenticated using (user_id = (select auth.uid()));
