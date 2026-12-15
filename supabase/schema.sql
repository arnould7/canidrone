-- CanIDrone database schema for Supabase.
-- Paste the whole file into Supabase > SQL Editor > New query, then Run. Safe to run once on a new project.

-- ---------- tables ----------
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  residence text check (char_length(residence) <= 2),
  map_view text check (map_view in ('general', 'personal')),
  created_at timestamptz default now()
);
-- for databases created before this column existed
alter table profiles add column if not exists map_view text check (map_view in ('general', 'personal'));
create table if not exists drones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) <= 60),
  model_id text, weight_g numeric not null check (weight_g > 0 and weight_g <= 25000),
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
  country_iso2 text, place_name text check (char_length(place_name) <= 120),
  hidden boolean not null default false,
  created_at timestamptz default now()
);
create table if not exists spot_photos (
  id uuid primary key default gen_random_uuid(),
  spot_id uuid not null references spots on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  path text not null, created_at timestamptz default now()
);
create table if not exists likes (user_id uuid references auth.users on delete cascade, spot_id uuid references spots on delete cascade, primary key (user_id, spot_id));
create table if not exists favorites (user_id uuid references auth.users on delete cascade, spot_id uuid references spots on delete cascade, primary key (user_id, spot_id));
create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  spot_id uuid not null references spots on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  author_name text, body text not null check (char_length(body) between 1 and 500),
  hidden boolean not null default false, created_at timestamptz default now()
);
create table if not exists reports (
  spot_id uuid references spots on delete cascade, user_id uuid references auth.users on delete cascade,
  reason text, created_at timestamptz default now(), primary key (spot_id, user_id)
);

-- ---------- public list of spots with counts ----------
create or replace view spot_list with (security_invoker = true) as
  select s.*, (select count(*) from likes l where l.spot_id = s.id) as like_count,
         coalesce((select array_agg(p.path order by p.created_at) from spot_photos p where p.spot_id = s.id), '{}') as photo_paths
  from spots s where not s.hidden;

-- ---------- auto-hide after 3 reports ----------
create or replace function hide_reported() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from reports where spot_id = new.spot_id) >= 3 then
    update spots set hidden = true where id = new.spot_id;
  end if;
  return new;
end $$;
drop trigger if exists trg_hide_reported on reports;
create trigger trg_hide_reported after insert on reports for each row execute function hide_reported();

-- ---------- delete my account (GDPR) ----------
create or replace function delete_my_account() returns void language plpgsql security definer set search_path = public as $$
begin
  delete from storage.objects where bucket_id = 'spot-photos' and owner = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;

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
create policy "own profile" on profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "own drones" on drones for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own certs" on certs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own trips" on trips for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own favorites" on favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own reports" on reports for insert with check (user_id = auth.uid());
-- public data: everyone reads, owner writes
create policy "read visible spots" on spots for select using (not hidden or user_id = auth.uid());
create policy "insert own spots" on spots for insert with check (user_id = auth.uid());
create policy "update own spots" on spots for update using (user_id = auth.uid()) with check (user_id = auth.uid() and hidden = false);
create policy "delete own spots" on spots for delete using (user_id = auth.uid());
create policy "read photos" on spot_photos for select using (true);
create policy "add photos" on spot_photos for insert with check (user_id = auth.uid());
create policy "delete own photos" on spot_photos for delete using (user_id = auth.uid());
create policy "read likes" on likes for select using (true);
create policy "own likes" on likes for insert with check (user_id = auth.uid());
create policy "unlike" on likes for delete using (user_id = auth.uid());
create policy "read comments" on comments for select using (not hidden);
create policy "add comments" on comments for insert with check (user_id = auth.uid());
create policy "delete own comments" on comments for delete using (user_id = auth.uid());

-- ---------- photo storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('spot-photos', 'spot-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'spot-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own photo files" on storage.objects for delete to authenticated
  using (bucket_id = 'spot-photos' and owner = auth.uid());
