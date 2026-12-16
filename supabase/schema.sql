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

-- ---------- Community (migration "social") ----------
-- Anyone can read; posting needs a free account with a public pilot name (handle).
-- Posts are one table for the five kinds: experience reports per country, flights (the feed), questions,
-- answers to questions and comments on flights or experiences. Hidden automatically after 3 reports.

-- Fix: a reported (hidden) spot could be made visible again by its author through an update
drop policy if exists "update own spots" on spots;
create policy "update own spots" on spots for update to authenticated
  using (user_id = (select auth.uid()) and not hidden) with check (user_id = (select auth.uid()) and hidden = false);

create table if not exists pilots (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 300),
  home text check (home ~ '^[A-Z]{2}$'),
  drones text[] not null default '{}' check (cardinality(drones) <= 10),
  created_at timestamptz not null default now()
);

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('exp', 'flight', 'question', 'answer', 'comment')),
  parent_id uuid references posts on delete cascade,
  country text check (country ~ '^[A-Z]{2}$'),
  title text not null default '' check (char_length(title) <= 120),
  body text not null default '' check (char_length(body) <= 3000),
  drone text not null default '' check (char_length(drone) <= 60),
  trip_month date,
  customs text check (customs in ('smooth', 'asked', 'declared', 'seized', 'none')),
  media_url text check (media_url is null or (char_length(media_url) <= 300 and media_url ~ '^https://')),
  photo_path text check (photo_path is null or char_length(photo_path) <= 200),
  spot_id uuid references spots on delete set null,
  place text not null default '' check (char_length(place) <= 80),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  check ((kind in ('answer', 'comment')) = (parent_id is not null)),
  check (kind in ('answer', 'comment') or country is not null),
  check (char_length(body) > 0 or char_length(title) > 0 or media_url is not null or photo_path is not null)
);
create index if not exists posts_user_idx on posts (user_id);
create index if not exists posts_parent_idx on posts (parent_id);
create index if not exists posts_country_kind_idx on posts (country, kind, created_at desc);
create index if not exists posts_kind_idx on posts (kind, created_at desc);
create index if not exists posts_spot_idx on posts (spot_id);

create table if not exists reactions (
  post_id uuid not null references posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(), primary key (post_id, user_id)
);
create index if not exists reactions_user_idx on reactions (user_id);
create table if not exists follows (
  follower uuid not null default auth.uid() references auth.users on delete cascade,
  followee uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(), primary key (follower, followee), check (follower <> followee)
);
create index if not exists follows_followee_idx on follows (followee);
-- drone passport: one stamp per country flown (added with each flight or experience, or by hand)
create table if not exists stamps (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  country text not null check (country ~ '^[A-Z]{2}$'),
  first_on date not null default current_date, primary key (user_id, country)
);
create table if not exists post_reports (
  post_id uuid not null references posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  reason text check (char_length(reason) <= 300), created_at timestamptz default now(), primary key (post_id, user_id)
);
create index if not exists post_reports_user_idx on post_reports (user_id);

-- ---------- checks done by the database itself ----------
-- before a post: max 20 per hour per person, replies stay under the right kind of post and inherit its country
create or replace function private.posts_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare pk text; pc text;
begin
  if (select count(*) from posts where user_id = new.user_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate' using errcode = 'P0001';
  end if;
  new.hidden := false; new.created_at := now();
  if new.parent_id is not null then
    select kind, country into pk, pc from posts where id = new.parent_id and not hidden;
    if pk is null or (new.kind = 'answer' and pk <> 'question') or (new.kind = 'comment' and pk not in ('flight', 'exp')) then
      raise exception 'parent' using errcode = 'P0001';
    end if;
    new.country := pc;
  end if;
  return new;
end $$;
revoke all on function private.posts_guard() from public, anon, authenticated;
drop trigger if exists trg_posts_guard on posts;
create trigger trg_posts_guard before insert on posts for each row execute function private.posts_guard();

-- after a flight or an experience: a stamp in the drone passport
create or replace function private.posts_stamp() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind in ('flight', 'exp') and new.country is not null then
    insert into stamps (user_id, country, first_on) values (new.user_id, new.country, coalesce(new.trip_month, current_date))
    on conflict (user_id, country) do update set first_on = least(stamps.first_on, excluded.first_on);
  end if;
  return new;
end $$;
revoke all on function private.posts_stamp() from public, anon, authenticated;
drop trigger if exists trg_posts_stamp on posts;
create trigger trg_posts_stamp after insert on posts for each row execute function private.posts_stamp();

-- 3 reports from 3 different people: the post is hidden until reviewed
create or replace function private.hide_reported_post() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from post_reports where post_id = new.post_id) >= 3 then
    update posts set hidden = true where id = new.post_id;
  end if;
  return new;
end $$;
revoke all on function private.hide_reported_post() from public, anon, authenticated;
drop trigger if exists trg_hide_reported_post on post_reports;
create trigger trg_hide_reported_post after insert on post_reports for each row execute function private.hide_reported_post();

-- ---------- public list of posts with author and counts ----------
create or replace view post_list with (security_invoker = true) as
  select p.id, p.user_id, p.kind, p.parent_id, p.country, p.title, p.body, p.drone, p.trip_month, p.customs, p.media_url, p.photo_path,
         p.spot_id, p.place, p.created_at, a.handle, a.display_name,
         (select count(*) from reactions r where r.post_id = p.id) as like_count,
         (select count(*) from posts c where c.parent_id = p.id and not c.hidden) as reply_count
  from posts p join pilots a on a.user_id = p.user_id where not p.hidden;
-- counts for a pilot's profile page
create or replace view pilot_stats with (security_invoker = true) as
  select a.user_id, a.handle,
         (select count(*) from posts p where p.user_id = a.user_id and not p.hidden and p.kind in ('flight', 'exp')) as posts,
         (select count(*) from stamps s where s.user_id = a.user_id) as countries,
         (select count(*) from follows f where f.followee = a.user_id) as followers,
         (select count(*) from follows f where f.follower = a.user_id) as following,
         (select count(*) from reactions r join posts p on p.id = r.post_id where p.user_id = a.user_id and not p.hidden) as likes
  from pilots a;

-- ---------- who can reach what ----------
revoke all on pilots, posts, reactions, follows, stamps, post_reports, post_list, pilot_stats from anon, authenticated;
grant select on pilots, posts, reactions, follows, stamps, post_list, pilot_stats to anon, authenticated;
grant insert, delete on pilots, posts, reactions, follows, stamps to authenticated;
grant update (handle, display_name, bio, home, drones) on pilots to authenticated;
grant update (title, body, drone, trip_month, customs, media_url, place) on posts to authenticated;
grant insert on post_reports to authenticated;
grant select on post_reports to authenticated;

alter table pilots enable row level security;
alter table posts enable row level security;
alter table reactions enable row level security;
alter table follows enable row level security;
alter table stamps enable row level security;
alter table post_reports enable row level security;

create policy "read pilots" on pilots for select to anon, authenticated using (true);
create policy "create own pilot" on pilots for insert to authenticated with check (user_id = (select auth.uid()));
create policy "edit own pilot" on pilots for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own pilot" on pilots for delete to authenticated using (user_id = (select auth.uid()));

create policy "read visible posts" on posts for select to anon, authenticated using (not hidden or user_id = (select auth.uid()));
create policy "post as yourself" on posts for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from pilots a where a.user_id = (select auth.uid())));
create policy "edit own visible posts" on posts for update to authenticated
  using (user_id = (select auth.uid()) and not hidden) with check (user_id = (select auth.uid()));
create policy "delete own posts" on posts for delete to authenticated using (user_id = (select auth.uid()));

create policy "read reactions" on reactions for select to anon, authenticated using (true);
create policy "react as yourself" on reactions for insert to authenticated with check (user_id = (select auth.uid()));
create policy "remove own reaction" on reactions for delete to authenticated using (user_id = (select auth.uid()));

create policy "read follows" on follows for select to anon, authenticated using (true);
create policy "follow as yourself" on follows for insert to authenticated with check (follower = (select auth.uid()));
create policy "unfollow" on follows for delete to authenticated using (follower = (select auth.uid()));

create policy "read stamps" on stamps for select to anon, authenticated using (true);
create policy "add own stamps" on stamps for insert to authenticated with check (user_id = (select auth.uid()));
create policy "remove own stamps" on stamps for delete to authenticated using (user_id = (select auth.uid()));

create policy "report as yourself" on post_reports for insert to authenticated with check (user_id = (select auth.uid()));
create policy "see own post reports" on post_reports for select to authenticated using (user_id = (select auth.uid()));
-- Photos of flights go in the existing public bucket "spot-photos", in the folder <user id>/posts/ (same upload rules).

-- ---------- Premium badge on public profiles (migration "pilot_premium_badge") ----------
-- Written only by the payment webhook (service role): members cannot set it themselves.
alter table pilots add column if not exists is_premium boolean not null default false;
revoke insert on pilots from authenticated;
grant insert (user_id, handle, display_name, bio, home, drones) on pilots to authenticated;
create or replace view post_list with (security_invoker = true) as
  select p.id, p.user_id, p.kind, p.parent_id, p.country, p.title, p.body, p.drone, p.trip_month, p.customs, p.media_url, p.photo_path,
         p.spot_id, p.place, p.created_at, a.handle, a.display_name,
         (select count(*) from reactions r where r.post_id = p.id) as like_count,
         (select count(*) from posts c where c.parent_id = p.id and not c.hidden) as reply_count,
         a.is_premium
  from posts p join pilots a on a.user_id = p.user_id where not p.hidden;

-- ---------- Moderation (migration "moderation") ----------
-- Hidden after 5 reports from 5 different people (posts and spots). The site's admins see hidden and reported
-- content and can put it back (the old reports are then marked as cleared) or delete it.
create table if not exists admins (email text primary key check (email = lower(email)));
alter table admins enable row level security;
revoke all on admins from anon, authenticated;
insert into admins (email) values ('canidrone@gmail.com') on conflict do nothing;

create or replace function private.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from auth.users u join admins a on a.email = lower(u.email)
                 where u.id = auth.uid() and u.email_confirmed_at is not null);
$$;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

alter table post_reports add column if not exists cleared boolean not null default false;
alter table reports add column if not exists cleared boolean not null default false;

create or replace function private.hide_reported_post() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from post_reports where post_id = new.post_id and not cleared) >= 5 then
    update posts set hidden = true where id = new.post_id;
  end if;
  return new;
end $$;
create or replace function hide_reported() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from reports where spot_id = new.spot_id and not cleared) >= 5 then
    update spots set hidden = true where id = new.spot_id;
  end if;
  return new;
end $$;
revoke all on function hide_reported() from public, anon, authenticated;

-- admins read everything that was hidden or reported
create policy "admins read all posts" on posts for select to authenticated using ((select private.is_admin()));
create policy "admins read all post reports" on post_reports for select to authenticated using ((select private.is_admin()));
create policy "admins read all spots" on spots for select to authenticated using ((select private.is_admin()));
create policy "admins read all spot reports" on reports for select to authenticated using ((select private.is_admin()));

-- admin actions: put back (clears the reports) or delete
create or replace function public.mod_restore(kind text, target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  if kind = 'post' then
    update posts set hidden = false where id = target;
    update post_reports set cleared = true where post_id = target;
  elsif kind = 'spot' then
    update spots set hidden = false where id = target;
    update reports set cleared = true where spot_id = target;
  else raise exception 'kind'; end if;
end $$;
create or replace function public.mod_delete(kind text, target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  if kind = 'post' then delete from posts where id = target;
  elsif kind = 'spot' then delete from spots where id = target;
  else raise exception 'kind'; end if;
end $$;
revoke all on function public.mod_restore(text, uuid), public.mod_delete(text, uuid) from public, anon;
grant execute on function public.mod_restore(text, uuid), public.mod_delete(text, uuid) to authenticated;
create or replace function public.am_i_admin() returns boolean language sql stable security definer set search_path = public as $$ select private.is_admin(); $$;
revoke all on function public.am_i_admin() from public, anon;
grant execute on function public.am_i_admin() to authenticated;
