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
grant select, insert, update on reports to authenticated; -- select is needed to report a spot (upsert) and for the admin page; the policies only show your own reports, or all of them to an admin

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

-- ---------- Admin console (migration "admin_console") ----------
-- Only the accounts listed in "admins" (canidrone@gmail.com, email confirmed) get in. Every admin action goes
-- through a function that checks private.is_admin() and writes a line in admin_log.

-- journal of admin actions
create table if not exists admin_log (
  id bigint generated always as identity primary key,
  admin_email text not null,
  action text not null check (char_length(action) <= 40),
  target text check (char_length(target) <= 200),
  detail text check (char_length(detail) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists admin_log_created_idx on admin_log (created_at desc);
alter table admin_log enable row level security;
revoke all on admin_log from anon, authenticated;
grant select on admin_log to authenticated;
create policy "admins read the log" on admin_log for select to authenticated using ((select private.is_admin()));

create or replace function private.admin_check(act text, tgt text, det text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  insert into admin_log (admin_email, action, target, detail)
  values ((select lower(email) from auth.users where id = auth.uid()), act, left(tgt, 200), left(det, 500));
end $$;
revoke all on function private.admin_check(text, text, text) from public, anon, authenticated;

-- ---------- blocked accounts: they keep their account but can no longer publish ----------
create table if not exists bans (
  user_id uuid primary key references auth.users on delete cascade,
  reason text not null default '' check (char_length(reason) <= 300),
  created_at timestamptz not null default now()
);
alter table bans enable row level security;
revoke all on bans from anon, authenticated;
grant select on bans to authenticated;
create policy "see own ban" on bans for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));

create or replace function private.can_publish() returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from bans where user_id = auth.uid());
$$;
revoke all on function private.can_publish() from public, anon;
grant execute on function private.can_publish() to authenticated;

drop policy if exists "insert own spots" on spots;
create policy "insert own spots" on spots for insert to authenticated
  with check (user_id = (select auth.uid()) and hidden = false and (select private.can_publish()));
drop policy if exists "update own spots" on spots;
create policy "update own spots" on spots for update to authenticated
  using (user_id = (select auth.uid()) and not hidden) with check (user_id = (select auth.uid()) and hidden = false and (select private.can_publish()));
drop policy if exists "add photos to own spots" on spot_photos;
create policy "add photos to own spots" on spot_photos for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.can_publish()) and exists (select 1 from spots s where s.id = spot_id and s.user_id = (select auth.uid())));
drop policy if exists "add comments" on comments;
create policy "add comments" on comments for insert to authenticated
  with check (user_id = (select auth.uid()) and hidden = false and (select private.can_publish()));
drop policy if exists "create own pilot" on pilots;
create policy "create own pilot" on pilots for insert to authenticated with check (user_id = (select auth.uid()) and (select private.can_publish()));
drop policy if exists "edit own pilot" on pilots;
create policy "edit own pilot" on pilots for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select private.can_publish()));
drop policy if exists "post as yourself" on posts;
create policy "post as yourself" on posts for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.can_publish()) and exists (select 1 from pilots a where a.user_id = (select auth.uid())));
drop policy if exists "edit own visible posts" on posts;
create policy "edit own visible posts" on posts for update to authenticated
  using (user_id = (select auth.uid()) and not hidden) with check (user_id = (select auth.uid()) and (select private.can_publish()));
drop policy if exists "add own stamps" on stamps;
create policy "add own stamps" on stamps for insert to authenticated with check (user_id = (select auth.uid()) and (select private.can_publish()));
drop policy if exists "upload own photos" on storage.objects;
create policy "upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'spot-photos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.can_publish()));

-- a clear error for blocked accounts (the rule above still refuses the row)
create or replace function private.posts_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare pk text; pc text;
begin
  if exists (select 1 from bans where user_id = new.user_id) then
    raise exception 'banned' using errcode = 'P0001';
  end if;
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

-- admins read every comment and can remove any photo file (to clean up what they delete)
create policy "admins read all comments" on comments for select to authenticated using ((select private.is_admin()));
create policy "admins see photo files" on storage.objects for select to authenticated using (bucket_id = 'spot-photos' and (select private.is_admin()));
create policy "admins delete photo files" on storage.objects for delete to authenticated using (bucket_id = 'spot-photos' and (select private.is_admin()));

-- ---------- errors reported on the rules (form on every country page, replaces the email link) ----------
create table if not exists rule_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users on delete set null,
  iso text check (iso ~ '^[A-Z]{2}$'),
  page text not null default '' check (char_length(page) <= 300),
  message text not null check (char_length(message) between 5 and 2000),
  source_url text check (source_url is null or (char_length(source_url) <= 500 and source_url ~ '^https?://')),
  email text check (email is null or (char_length(email) <= 200 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  status text not null default 'new' check (status in ('new', 'done', 'rejected')),
  sender text,
  created_at timestamptz not null default now()
);
create index if not exists rule_reports_status_idx on rule_reports (status, created_at desc);
create index if not exists rule_reports_sender_idx on rule_reports (sender, created_at desc);
create index if not exists rule_reports_user_idx on rule_reports (user_id);
alter table rule_reports enable row level security;
revoke all on rule_reports from anon, authenticated;
grant insert (iso, page, message, source_url, email) on rule_reports to anon, authenticated;
grant select on rule_reports to authenticated;
create policy "anyone sends a rule report" on rule_reports for insert to anon, authenticated with check (status = 'new');
create policy "admins read rule reports" on rule_reports for select to authenticated using ((select private.is_admin()));

-- max 5 per hour from the same sender (account + network address, stored only as a hash), 300 per day in all
create or replace function private.rule_reports_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare h json; ip text;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  ip := coalesce(h->>'cf-connecting-ip', nullif(split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1), ''), '');
  new.user_id := auth.uid(); new.status := 'new'; new.created_at := now();
  new.sender := md5(coalesce(auth.uid()::text, '') || '|' || ip);
  if (select count(*) from rule_reports where sender = new.sender and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from rule_reports where created_at > now() - interval '1 day') >= 300 then
    raise exception 'rate' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.rule_reports_guard() from public, anon, authenticated;
drop trigger if exists trg_rule_reports_guard on rule_reports;
create trigger trg_rule_reports_guard before insert on rule_reports for each row execute function private.rule_reports_guard();

-- ---------- site settings (the announcement banner) ----------
create table if not exists site_settings (
  key text primary key check (key ~ '^[a-z_]{2,30}$'),
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table site_settings enable row level security;
revoke all on site_settings from anon, authenticated;
grant select on site_settings to anon, authenticated;
create policy "read public settings" on site_settings for select to anon, authenticated using (key = 'banner');

-- ---------- admin functions ----------
create or replace function public.admin_stats() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'confirmed', (select count(*) from auth.users where email_confirmed_at is not null),
    'active7', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'signups', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'n', (select count(*) from auth.users u where u.created_at::date = d::date)) order by d), '[]'::jsonb)
                from generate_series(current_date - 29, current_date, interval '1 day') d),
    'pilots', (select count(*) from pilots),
    'posts', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from posts group by kind) x),
    'posts_hidden', (select count(*) from posts where hidden),
    'spots', (select count(*) from spots),
    'spots_hidden', (select count(*) from spots where hidden),
    'photos', (select count(*) from spot_photos) + (select count(*) from posts where photo_path is not null),
    'comments', (select count(*) from comments),
    'reports_open', (select count(distinct post_id) from post_reports where not cleared) + (select count(distinct spot_id) from reports where not cleared),
    'rule_reports_new', (select count(*) from rule_reports where status = 'new'),
    'premium', (select coalesce(jsonb_object_agg(plan, n), '{}'::jsonb) from (select plan, count(*) n from premium
                where status <> 'expired' and (current_period_end is null or current_period_end > now()) group by plan) x),
    'trialing', (select count(*) from premium where status = 'trialing' and (current_period_end is null or current_period_end > now())),
    'founders', (select count(*) from premium where founder),
    'bans', (select count(*) from bans));
end $$;

create or replace function public.admin_users(q text default '', lim int default 50, off int default 0)
returns table (id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, confirmed boolean, provider text,
               handle text, display_name text, posts bigint, spots bigint, premium_plan text, premium_status text,
               premium_until timestamptz, banned boolean, ban_reason text, is_admin boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not private.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  return query
  select u.id, u.email::text, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
         coalesce(u.raw_app_meta_data->>'provider', 'email'), a.handle, a.display_name,
         (select count(*) from posts p where p.user_id = u.id), (select count(*) from spots s where s.user_id = u.id),
         pr.plan, pr.status, pr.current_period_end, b.user_id is not null, b.reason,
         exists (select 1 from admins ad where ad.email = lower(u.email))
  from auth.users u
  left join pilots a on a.user_id = u.id
  left join premium pr on pr.user_id = u.id
  left join bans b on b.user_id = u.id
  where coalesce(q, '') = '' or u.email ilike '%' || q || '%' or a.handle ilike '%' || q || '%'
        or a.display_name ilike '%' || q || '%' or u.id::text = q
  order by u.created_at desc
  limit least(greatest(coalesce(lim, 50), 1), 200) offset greatest(coalesce(off, 0), 0);
end $$;

create or replace function public.admin_ban(target uuid, why text default '') returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('ban', target::text, why);
  if exists (select 1 from auth.users u join admins a on a.email = lower(u.email) where u.id = target) then
    raise exception 'self' using errcode = 'P0001';
  end if;
  insert into bans (user_id, reason) values (target, left(coalesce(why, ''), 300))
  on conflict (user_id) do update set reason = excluded.reason;
end $$;

create or replace function public.admin_unban(target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('unban', target::text);
  delete from bans where user_id = target;
end $$;

-- The website first removes the account's photo files through the Storage API, then calls this
create or replace function public.admin_delete_user(target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('delete_user', target::text, (select email from auth.users where id = target));
  if exists (select 1 from auth.users u join admins a on a.email = lower(u.email) where u.id = target) then
    raise exception 'self' using errcode = 'P0001';
  end if;
  delete from auth.users where id = target;
end $$;

-- Premium given by hand (until = null: no end date)
create or replace function public.admin_set_premium(target uuid, until timestamptz default null) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('premium_on', target::text, coalesce(until::date::text, 'no end'));
  if not exists (select 1 from auth.users where id = target) then raise exception 'user' using errcode = 'P0001'; end if;
  insert into premium (user_id, plan, status, current_period_end, updated_at) values (target, 'gift', 'active', until, now())
  on conflict (user_id) do update set plan = 'gift', status = 'active', current_period_end = excluded.current_period_end, updated_at = now();
  update pilots set is_premium = true where user_id = target;
end $$;

create or replace function public.admin_remove_premium(target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('premium_off', target::text);
  update premium set status = 'expired', current_period_end = now(), updated_at = now() where user_id = target;
  update pilots set is_premium = false where user_id = target;
end $$;

create or replace function public.admin_premium_list() returns table (user_id uuid, email text, handle text, plan text, status text,
  current_period_end timestamptz, founder boolean, stripe_customer_id text, updated_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not private.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  return query select p.user_id, u.email::text, a.handle, p.plan, p.status, p.current_period_end, p.founder, p.stripe_customer_id, p.updated_at
  from premium p join auth.users u on u.id = p.user_id left join pilots a on a.user_id = p.user_id
  order by p.updated_at desc limit 1000;
end $$;

-- hide without waiting for reports, put back, delete (posts, spots, spot comments)
create or replace function public.admin_hide(kind text, target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('hide_' || kind, target::text);
  if kind = 'post' then update posts set hidden = true where id = target;
  elsif kind = 'spot' then update spots set hidden = true where id = target;
  elsif kind = 'comment' then update comments set hidden = true where id = target;
  else raise exception 'kind'; end if;
end $$;
create or replace function public.mod_restore(kind text, target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('restore_' || kind, target::text);
  if kind = 'post' then
    update posts set hidden = false where id = target;
    update post_reports set cleared = true where post_id = target;
  elsif kind = 'spot' then
    update spots set hidden = false where id = target;
    update reports set cleared = true where spot_id = target;
  elsif kind = 'comment' then update comments set hidden = false where id = target;
  else raise exception 'kind'; end if;
end $$;
create or replace function public.mod_delete(kind text, target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('delete_' || kind, target::text,
    case kind when 'post' then (select left(coalesce(nullif(title, ''), body), 200) from posts where id = target)
              when 'spot' then (select title from spots where id = target)
              when 'comment' then (select left(body, 200) from comments where id = target) end);
  if kind = 'post' then delete from posts where id = target;
  elsif kind = 'spot' then delete from spots where id = target;
  elsif kind = 'comment' then delete from comments where id = target;
  else raise exception 'kind'; end if;
end $$;

create or replace function public.admin_rule_report(target uuid, new_status text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('rule_report_' || new_status, target::text);
  if new_status not in ('new', 'done', 'rejected') then raise exception 'status'; end if;
  update rule_reports set status = new_status where id = target;
end $$;

-- banner: { active, level ('info' | 'warn'), fr, en, link }
create or replace function public.admin_set_banner(v jsonb) returns void language plpgsql security definer set search_path = public as $$
declare lnk text := coalesce(v->>'link', '');
begin
  perform private.admin_check('banner', coalesce(v->>'active', 'false'), left(coalesce(v->>'fr', ''), 200));
  if char_length(coalesce(v->>'fr', '')) > 300 or char_length(coalesce(v->>'en', '')) > 300 or char_length(lnk) > 300
     or (lnk <> '' and lnk !~ '^https://') or coalesce(v->>'level', 'info') not in ('info', 'warn') then
    raise exception 'banner' using errcode = 'P0001';
  end if;
  insert into site_settings (key, value, updated_at)
  values ('banner', jsonb_build_object('active', coalesce((v->>'active')::boolean, false), 'level', coalesce(v->>'level', 'info'),
          'fr', coalesce(v->>'fr', ''), 'en', coalesce(v->>'en', ''), 'link', lnk, 'v', extract(epoch from now())::bigint), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

revoke all on function public.admin_stats(), public.admin_users(text, int, int), public.admin_ban(uuid, text), public.admin_unban(uuid),
  public.admin_delete_user(uuid), public.admin_set_premium(uuid, timestamptz), public.admin_remove_premium(uuid), public.admin_premium_list(),
  public.admin_hide(text, uuid), public.mod_restore(text, uuid), public.mod_delete(text, uuid), public.admin_rule_report(uuid, text),
  public.admin_set_banner(jsonb) from public, anon;
grant execute on function public.admin_stats(), public.admin_users(text, int, int), public.admin_ban(uuid, text), public.admin_unban(uuid),
  public.admin_delete_user(uuid), public.admin_set_premium(uuid, timestamptz), public.admin_remove_premium(uuid), public.admin_premium_list(),
  public.admin_hide(text, uuid), public.mod_restore(text, uuid), public.mod_delete(text, uuid), public.admin_rule_report(uuid, text),
  public.admin_set_banner(jsonb) to authenticated;

-- ---------- migration "admin_log_emails": the journal shows the account's email, not only its ID ----------
create or replace function public.admin_ban(target uuid, why text default '') returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('ban', target::text, concat_ws(' – ', (select email from auth.users where id = target), nullif(why, '')));
  if exists (select 1 from auth.users u join admins a on a.email = lower(u.email) where u.id = target) then
    raise exception 'self' using errcode = 'P0001';
  end if;
  insert into bans (user_id, reason) values (target, left(coalesce(why, ''), 300))
  on conflict (user_id) do update set reason = excluded.reason;
end $$;
create or replace function public.admin_unban(target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('unban', target::text, (select email from auth.users where id = target));
  delete from bans where user_id = target;
end $$;
create or replace function public.admin_set_premium(target uuid, until timestamptz default null) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('premium_on', target::text, concat_ws(' · ', (select email from auth.users where id = target), coalesce(until::date::text, 'no end')));
  if not exists (select 1 from auth.users where id = target) then raise exception 'user' using errcode = 'P0001'; end if;
  insert into premium (user_id, plan, status, current_period_end, updated_at) values (target, 'gift', 'active', until, now())
  on conflict (user_id) do update set plan = 'gift', status = 'active', current_period_end = excluded.current_period_end, updated_at = now();
  update pilots set is_premium = true where user_id = target;
end $$;
create or replace function public.admin_remove_premium(target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('premium_off', target::text, (select email from auth.users where id = target));
  update premium set status = 'expired', current_period_end = now(), updated_at = now() where user_id = target;
  update pilots set is_premium = false where user_id = target;
end $$;
create or replace function public.admin_rule_report(target uuid, new_status text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform private.admin_check('rule_report_' || new_status, target::text, (select concat_ws(' – ', iso, left(message, 150)) from rule_reports where id = target));
  if new_status not in ('new', 'done', 'rejected') then raise exception 'status'; end if;
  update rule_reports set status = new_status where id = target;
end $$;

-- ---------- Visits (migration "visit_counter") ----------
-- Counts only, one line per day and per page / origin / country. No cookie, no identifier, no IP address: nothing about a person is stored.
-- "visit" = someone arrives from outside the site; "page" = a page is opened. Visitors can only add 1 through count_visit; only admins read.
create table if not exists visits (
  day date not null default current_date,
  kind text not null check (kind in ('visit', 'page', 'from', 'country', 'lang')),
  key text not null check (char_length(key) between 1 and 120),
  n int not null default 0,
  primary key (day, kind, key)
);
alter table visits enable row level security;
revoke all on visits from public, anon, authenticated;

create or replace function private.add_visit(k text, v text) returns void language plpgsql security definer set search_path = public as $$
begin
  update visits set n = n + 1 where day = current_date and kind = k and key = v;
  if found then return; end if;
  -- a flood of made-up addresses cannot fill the table
  if (select count(*) from visits where day = current_date and kind = k) >= 2500 then return; end if;
  insert into visits (day, kind, key, n) values (current_date, k, v, 1) on conflict (day, kind, key) do update set n = visits.n + 1;
end $$;
revoke all on function private.add_visit(text, text) from public, anon, authenticated;

create or replace function public.count_visit(p_path text, p_from text default null, p_new boolean default false) returns void language plpgsql security definer set search_path = public as $$
declare
  c text; h text; l text;
begin
  if p_path is null or p_path !~ '^/[a-z0-9/_.-]{0,110}$' then return; end if;
  l := coalesce(substring(p_path from '^/(fr|es|de|it|pt|br)/'), 'en');
  perform private.add_visit('page', p_path);
  if not coalesce(p_new, false) then return; end if;
  perform private.add_visit('visit', 'all');
  perform private.add_visit('lang', l);
  h := lower(coalesce(p_from, ''));
  perform private.add_visit('from', case when h ~ '^[a-z0-9.-]{3,80}$' then h else 'direct' end);
  begin c := upper(current_setting('request.headers', true)::json ->> 'cf-ipcountry'); exception when others then c := null; end;
  perform private.add_visit('country', case when c ~ '^[A-Z]{2}$' then c else '??' end);
end $$;
revoke all on function public.count_visit(text, text, boolean) from public;
grant execute on function public.count_visit(text, text, boolean) to anon, authenticated;

create or replace function public.admin_visits(days int default 30) returns jsonb language plpgsql security definer set search_path = public as $$
declare since date := current_date - (least(greatest(coalesce(days, 30), 1), 365) - 1);
begin
  if not private.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date,
               'n', (select coalesce(sum(n), 0) from visits where day = d::date and kind = 'visit'),
               'p', (select coalesce(sum(n), 0) from visits where day = d::date and kind = 'page')) order by d), '[]'::jsonb)
             from generate_series(since, current_date, interval '1 day') d),
    'top', (select coalesce(jsonb_object_agg(kind, l), '{}'::jsonb) from (
              select kind, jsonb_agg(jsonb_build_object('key', key, 'n', n) order by n desc, key) l from (
                select kind, key, sum(n) n, row_number() over (partition by kind order by sum(n) desc, key) r
                from visits where day >= since and kind <> 'visit' group by kind, key) a
              where r <= 15 group by kind) b));
end $$;
revoke all on function public.admin_visits(int) from public, anon;
grant execute on function public.admin_visits(int) to authenticated;

-- ---------- Email when a rule changes (migration "rule_alerts") ----------
-- A visitor asks for it on the page of a country. supabase/functions/rule-alerts reads the public feed of changes once a day and writes to them.
create table if not exists rule_alerts (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  iso text not null check (iso ~ '^[A-Z]{2}$'),
  lang text not null default 'en' check (lang in ('en', 'fr', 'es', 'de', 'it', 'pt', 'br')),
  token uuid not null default gen_random_uuid() unique, -- in the "stop" link of the emails
  created_at timestamptz not null default now(),
  primary key (user_id, iso)
);
alter table rule_alerts enable row level security;
revoke all on rule_alerts from anon, authenticated;
grant select (user_id, iso, lang, created_at), delete on rule_alerts to authenticated;
grant insert (iso, lang) on rule_alerts to authenticated;
drop policy if exists "see own alerts" on rule_alerts;
create policy "see own alerts" on rule_alerts for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "add own alerts" on rule_alerts;
create policy "add own alerts" on rule_alerts for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "remove own alerts" on rule_alerts;
create policy "remove own alerts" on rule_alerts for delete to authenticated using (user_id = (select auth.uid()));

create or replace function private.rule_alerts_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from rule_alerts where user_id = new.user_id) >= 60 then raise exception 'rate' using errcode = 'P0001'; end if;
  return new;
end $$;
drop trigger if exists trg_rule_alerts_guard on rule_alerts;
create trigger trg_rule_alerts_guard before insert on rule_alerts for each row execute function private.rule_alerts_guard();

-- the changes already seen in the feed, and who was written to: nobody gets the same change twice, nor a change older than the request
create table if not exists private.rule_changes (id text primary key, iso text not null, seen_at timestamptz not null default now());
create table if not exists private.alert_sent (user_id uuid not null references auth.users on delete cascade, change_id text not null, sent_at timestamptz not null default now(), primary key (user_id, change_id));
create table if not exists private.alert_runs (at timestamptz primary key default now(), sent int not null default 0);
revoke all on private.rule_changes, private.alert_sent, private.alert_runs from public, anon, authenticated;

-- changes: [{"id": "...", "iso": "JP"}]. Returns the emails to send, at most "most", and books them. The very first call only takes note of the feed.
create or replace function public.alerts_take(changes jsonb, most int default 80) returns jsonb language plpgsql security definer set search_path = public as $$
declare first boolean; r jsonb;
begin
  if not pg_try_advisory_xact_lock(7319001) then return '[]'::jsonb; end if;
  if exists (select 1 from private.alert_runs where at > now() - interval '10 minutes') then return '[]'::jsonb; end if;
  insert into private.alert_runs default values;
  delete from private.alert_runs where at < now() - interval '90 days';
  first := not exists (select 1 from private.rule_changes);
  insert into private.rule_changes (id, iso, seen_at) select x ->> 'id', x ->> 'iso', case when first then 'epoch'::timestamptz else now() end from jsonb_array_elements(changes) x
    where x ->> 'iso' ~ '^[A-Z]{2}$' and char_length(x ->> 'id') between 5 and 200 on conflict (id) do nothing;
  if first then return '[]'::jsonb; end if;
  with due as (
    select a.user_id, u.email, a.iso, a.lang, a.token, c.id
    from rule_alerts a join auth.users u on u.id = a.user_id and u.email_confirmed_at is not null
      join private.rule_changes c on c.iso = a.iso and c.seen_at > a.created_at and c.seen_at > now() - interval '14 days'
    where not exists (select 1 from private.alert_sent s where s.user_id = a.user_id and s.change_id = c.id)
      and c.id in (select x ->> 'id' from jsonb_array_elements(changes) x) -- a change taken off the site since is not announced
    order by c.seen_at, a.created_at limit least(greatest(coalesce(most, 80), 0), 100)),
  booked as (insert into private.alert_sent (user_id, change_id) select user_id, id from due on conflict do nothing returning user_id, change_id)
  select coalesce(jsonb_agg(jsonb_build_object('user', d.user_id, 'email', d.email, 'iso', d.iso, 'lang', d.lang, 'token', d.token, 'change', d.id)), '[]'::jsonb) into r
    from due d join booked b on b.user_id = d.user_id and b.change_id = d.id;
  return r;
end $$;
-- an email that could not be sent goes back in the list for the next day
create or replace function public.alerts_failed(rows jsonb) returns void language sql security definer set search_path = public as $$
  delete from private.alert_sent s using jsonb_array_elements(rows) x where s.user_id = (x ->> 'user')::uuid and s.change_id = x ->> 'change'; $$;
revoke all on function public.alerts_take(jsonb, int), public.alerts_failed(jsonb) from public, anon, authenticated;
grant execute on function public.alerts_take(jsonb, int), public.alerts_failed(jsonb) to service_role;

-- the "stop" link of an email works without signing in; it can only remove that one alert
create or replace function public.stop_alert(t uuid) returns text language plpgsql security definer set search_path = public as $$
declare i text;
begin
  delete from rule_alerts where token = t returning iso into i;
  return i;
end $$;
revoke all on function public.stop_alert(uuid) from public;
grant execute on function public.stop_alert(uuid) to anon, authenticated;

-- ---------- Visitors, steps and origins (migration "audience") ----------
-- How many people come, and how many go as far as an account. Still no cookie and nothing written on the visitor's device.
-- During the day a visitor is one line of private.visit_today: a code made from the address, the browser and a secret drawn at random that day.
-- The code cannot be turned back into an address, and both the lines and the secret are deleted the next day: only the totals of "visits" stay.
-- The same person on two days counts as two visitors; two people behind the same box with the same browser count as one.
alter table visits drop constraint if exists visits_kind_check;
alter table visits add constraint visits_kind_check check (kind in ('visit', 'page', 'from', 'country', 'lang', 'visitor', 'device', 'step', 'signup_from'));

create table if not exists private.visit_salt (day date primary key, salt bytea not null);
create table if not exists private.visit_today (h bytea primary key, day date not null default current_date, src text not null, steps text[] not null default '{}');
revoke all on private.visit_salt, private.visit_today from public, anon, authenticated;

create or replace function private.is_robot(ua text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(ua, '') = '' or ua ~* '(bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|curl|wget|python|monitor|scan)'; $$;

-- the line of today's visitor, created the first time; null when the browser says nothing about itself
create or replace function private.visitor(p_from text) returns bytea language plpgsql security definer set search_path = public, extensions as $$
declare q json; ip text; ua text; s bytea; code bytea; o text;
begin
  begin q := current_setting('request.headers', true)::json; exception when others then return null; end;
  ip := coalesce(q ->> 'cf-connecting-ip', nullif(split_part(coalesce(q ->> 'x-forwarded-for', ''), ',', 1), ''));
  ua := q ->> 'user-agent';
  if ip is null or ua is null then return null; end if;
  select salt into s from private.visit_salt where day = current_date;
  if s is null then
    delete from private.visit_salt where day < current_date;
    delete from private.visit_today where day < current_date;
    insert into private.visit_salt values (current_date, gen_random_bytes(32)) on conflict (day) do nothing;
    select salt into s from private.visit_salt where day = current_date;
  end if;
  code := digest(s || convert_to(ip || '|' || ua, 'UTF8'), 'sha256');
  if exists (select 1 from private.visit_today where h = code) then return code; end if;
  if (select count(*) from private.visit_today) >= 50000 then return null; end if;
  o := lower(coalesce(p_from, '')); if o !~ '^[a-z0-9.-]{3,80}$' then o := 'direct'; end if;
  insert into private.visit_today (h, src) values (code, o) on conflict (h) do nothing;
  if found then
    perform private.add_visit('visitor', 'all');
    perform private.add_visit('device', case when ua ~* '(ipad|tablet)' then 'tablet' when ua ~* '(mobi|iphone|android)' then 'phone' else 'computer' end);
  end if;
  return code;
end $$;

-- one visitor counts once per step and per day
create or replace function private.add_step(code bytea, step text) returns void language plpgsql security definer set search_path = public as $$
declare o text;
begin
  if code is null then return; end if;
  update private.visit_today set steps = steps || step where h = code and not (step = any (steps)) returning src into o;
  if o is null then return; end if;
  perform private.add_visit('step', step);
  if step = 'signup' then perform private.add_visit('signup_from', o); end if;
end $$;

create or replace function public.count_visit(p_path text, p_from text default null, p_new boolean default false) returns void language plpgsql security definer set search_path = public as $$
declare
  c text; h text; l text; ua text; code bytea;
begin
  if p_path is null or p_path !~ '^/[a-z0-9/_.-]{0,110}$' then return; end if;
  begin ua := current_setting('request.headers', true)::json ->> 'user-agent'; exception when others then ua := null; end;
  if ua is not null and private.is_robot(ua) then return; end if;
  l := coalesce(substring(p_path from '^/(fr|es|de|it|pt|br)/'), 'en');
  perform private.add_visit('page', p_path);
  if p_path !~ '/embed[.]html$' then -- the map shown on another site is not a visitor of ours
    code := private.visitor(p_from);
    if p_path ~ '/countries/' then perform private.add_step(code, 'country'); end if;
    if p_path ~ '/account[.]html$' then perform private.add_step(code, 'account'); end if;
  end if;
  if not coalesce(p_new, false) then return; end if;
  perform private.add_visit('visit', 'all');
  perform private.add_visit('lang', l);
  h := lower(coalesce(p_from, ''));
  perform private.add_visit('from', case when h ~ '^[a-z0-9.-]{3,80}$' then h else 'direct' end);
  begin c := upper(current_setting('request.headers', true)::json ->> 'cf-ipcountry'); exception when others then c := null; end;
  perform private.add_visit('country', case when c ~ '^[A-Z]{2}$' then c else '??' end);
end $$;

-- called by the page when the visitor does one of these
create or replace function public.count_step(p_step text) returns void language plpgsql security definer set search_path = public as $$
declare ua text;
begin
  if p_step is null or p_step not in ('checklist', 'signup', 'alert') then return; end if;
  begin ua := current_setting('request.headers', true)::json ->> 'user-agent'; exception when others then ua := null; end;
  if private.is_robot(ua) then return; end if;
  perform private.add_step(private.visitor(null), p_step);
end $$;

revoke all on function private.is_robot(text), private.visitor(text), private.add_step(bytea, text) from public, anon, authenticated;
revoke all on function public.count_step(text) from public;
grant execute on function public.count_step(text) to anon, authenticated;

-- "before" = the same number of days just before, to see whether the site grows
create or replace function public.admin_visits(days int default 30) returns jsonb language plpgsql security definer set search_path = public as $$
declare k int := least(greatest(coalesce(days, 30), 1), 365); since date := current_date - (k - 1); prev date := since - k; start date;
begin
  if not private.is_admin() then raise exception 'not admin' using errcode = '42501'; end if;
  select min(day) into start from visits where kind = 'visitor';
  return jsonb_build_object(
    'start', start, -- first day with visitors; earlier days only have visits
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date,
               'n', (select coalesce(sum(n), 0) from visits where day = d::date and kind = 'visit'),
               'p', (select coalesce(sum(n), 0) from visits where day = d::date and kind = 'page'),
               'u', case when d::date >= start then (select coalesce(sum(n), 0) from visits where day = d::date and kind = 'visitor') end,
               'a', (select count(*) from auth.users u where u.created_at::date = d::date)) order by d), '[]'::jsonb)
             from generate_series(since, current_date, interval '1 day') d),
    'before', jsonb_build_object(
      'n', (select coalesce(sum(n), 0) from visits where day >= prev and day < since and kind = 'visit'),
      'u', case when prev >= start then (select coalesce(sum(n), 0) from visits where day >= prev and day < since and kind = 'visitor') end,
      'a', (select count(*) from auth.users where created_at::date >= prev and created_at::date < since)),
    'accounts', (select jsonb_build_object('all', count(*), 'new', count(*) filter (where created_at::date >= since), 'counted', count(*) filter (where created_at::date >= greatest(since, start)), 'confirmed', count(*) filter (where created_at::date >= greatest(since, start) and email_confirmed_at is not null)) from auth.users),
    'alerts', (select count(*) from rule_alerts),
    'top', (select coalesce(jsonb_object_agg(kind, l), '{}'::jsonb) from (
              select kind, jsonb_agg(jsonb_build_object('key', key, 'n', n) order by n desc, key) l from (
                select kind, key, sum(n) n, row_number() over (partition by kind order by sum(n) desc, key) r from (
                  select kind, key, n from visits where day >= since and kind not in ('visit', 'visitor')
                  union all -- the page of a country in every language, together
                  select 'rules', substring(key from '/countries/([a-z0-9-]+)[.]html$'), n from visits where day >= since and kind = 'page' and key ~ '/countries/[a-z0-9-]+[.]html$') v
                group by kind, key) a
              where r <= 15 group by kind) b));
end $$;
revoke all on function public.admin_visits(int) from public, anon;
grant execute on function public.admin_visits(int) to authenticated;

-- ---------- Every day (migration "daily_jobs", only on Supabase: needs pg_cron and pg_net) ----------
-- create extension if not exists pg_cron; create extension if not exists pg_net;
-- select cron.schedule('forget-visitors', '5 0 * * *', $$delete from private.visit_today where day < current_date; delete from private.visit_salt where day < current_date$$);
-- select cron.schedule('rule-alerts', '40 8 * * *', $$select net.http_post(url := 'https://<project>.supabase.co/functions/v1/rule-alerts', body := '{}'::jsonb)$$);
