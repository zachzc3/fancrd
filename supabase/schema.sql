-- Fancrd Stage 1 database. Run once in a new Supabase project (SQL Editor).
-- The site's browser code can be read by anyone, so every access rule lives here.
-- Venue and team reference data stays in js/data/venues.js for now, hence the text ids.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Public profile: the Fancrd card. Visible to everyone.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique
    check (username ~ '^[a-z0-9_]{3,20}$')
    -- Placeholder list; replace with a maintained blocklist before launch.
    check (username !~ '(admin|moderator|fancrd|official|support|staff)'),
  username_changed_at timestamptz,
  display_name text not null check (char_length(display_name) between 1 and 30),
  favorite_teams text[] not null default '{}' check (cardinality(favorite_teams) <= 3),
  icon text not null default 'baseball',
  card_font text not null default 'classic',
  photo_path text,
  back_photo_path text,
  -- Set only by the site owner after review; the site hides unapproved photos from others.
  photos_approved boolean not null default false,
  displayed_badges text[] not null default '{}' check (cardinality(displayed_badges) <= 10),
  is_private boolean not null default false,
  created_at timestamptz not null default now()
);

-- Private settings: readable and editable only by their owner.
create table public.private_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  home_city text,
  home_lat double precision check (home_lat between -90 and 90),
  home_lng double precision check (home_lng between -180 and 180),
  weekly_email boolean not null default true
);

-- A logged game, or a stadium visit when home_team and away_team are empty.
create table public.logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  league text,
  venue_id text not null,
  game_date date not null check (game_date <= current_date + 1),
  start_time time,
  home_team text,
  away_team text,
  home_score smallint check (home_score >= 0),
  away_score smallint check (away_score >= 0),
  neutral boolean not null default false,
  extra boolean not null default false,
  doubleheader boolean not null default false,
  opening_day boolean not null default false,
  rating_overall smallint check (rating_overall between 1 and 5),
  rating_food smallint check (rating_food between 1 and 5),
  rating_seating smallint check (rating_seating between 1 and 5),
  rating_amenities smallint check (rating_amenities between 1 and 5),
  rating_parking smallint check (rating_parking between 1 and 5),
  rating_transit smallint check (rating_transit between 1 and 5),
  notes text check (char_length(notes) <= 2000),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((home_team is null) = (away_team is null)),
  check (home_team is distinct from away_team or home_team is null)
);
create index logs_user_date_idx on public.logs (user_id, game_date desc);
create index logs_venue_idx on public.logs (venue_id);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

-- "Attended with" tags. A tagged fan can remove themselves.
create table public.log_companions (
  log_id uuid not null references public.logs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (log_id, user_id)
);
create index log_companions_user_idx on public.log_companions (user_id);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- Create a fan's rows at sign-up. Bad usernames fail the sign-up via the checks above.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  -- Google sign-ups arrive without a username; they get a placeholder and choose one later
  chosen text := coalesce(
    lower(meta ->> 'username'),
    'fan_' || substr(replace(new.id::text, '-', ''), 1, 12)
  );
begin
  insert into public.profiles (id, username, display_name, favorite_teams)
  values (
    new.id,
    chosen,
    left(coalesce(
      nullif(trim(meta ->> 'display_name'), ''),
      nullif(trim(meta ->> 'full_name'), ''),
      nullif(trim(meta ->> 'name'), ''),
      chosen
    ), 30),
    case when meta ->> 'favorite_team' is null then '{}'::text[] else array[meta ->> 'favorite_team'] end
  );
  insert into public.private_profiles (user_id, weekly_email)
  values (new.id, coalesce((meta ->> 'weekly_email')::boolean, true));
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Username may change once every 30 days; new photos go back to unapproved.
create function public.guard_profile_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.username is distinct from old.username then
    if old.username_changed_at is not null and now() - old.username_changed_at < interval '30 days' then
      raise exception 'You can only change your username once every 30 days.';
    end if;
    new.username_changed_at := now();
  end if;
  if new.photo_path is distinct from old.photo_path
     or new.back_photo_path is distinct from old.back_photo_path then
    new.photos_approved := false;
  end if;
  return new;
end $$;

create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger logs_touch_updated_at
  before update on public.logs
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Access rules
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.private_profiles enable row level security;
alter table public.logs enable row level security;
alter table public.follows enable row level security;
alter table public.log_companions enable row level security;

revoke all on public.profiles, public.private_profiles, public.logs, public.follows, public.log_companions
  from anon, authenticated;

grant select on public.profiles, public.logs, public.follows, public.log_companions to anon, authenticated;
-- Column list: fans can't approve their own photos or edit the cooldown timestamp.
grant update (username, display_name, favorite_teams, icon, card_font, photo_path, back_photo_path,
              displayed_badges, is_private)
  on public.profiles to authenticated;
grant select, update on public.private_profiles to authenticated;
grant insert, update, delete on public.logs to authenticated;
grant insert, delete on public.follows, public.log_companions to authenticated;

create policy "Profiles are public" on public.profiles
  for select using (true);
create policy "Fans edit their own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Fans read their own settings" on public.private_profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Fans edit their own settings" on public.private_profiles
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Private fans' logs are owner-only until follow requests exist; a plain follow must not unlock them.
create policy "Logs follow the owner's privacy" on public.logs
  for select using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = user_id and not p.is_private)
  );
create policy "Fans add their own logs" on public.logs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Fans edit their own logs" on public.logs
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Fans delete their own logs" on public.logs
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Follows are public" on public.follows
  for select using (true);
create policy "Fans follow as themselves" on public.follows
  for insert to authenticated with check ((select auth.uid()) = follower_id);
create policy "Fans unfollow as themselves" on public.follows
  for delete to authenticated using ((select auth.uid()) = follower_id);

-- Companion rows are visible only when the log itself is (the logs policy applies inside this check).
create policy "Tags follow the log's privacy" on public.log_companions
  for select using (exists (select 1 from public.logs l where l.id = log_id));
create policy "Log owners tag companions" on public.log_companions
  for insert to authenticated with check (
    exists (select 1 from public.logs l where l.id = log_id and l.user_id = (select auth.uid()))
  );
create policy "Owners or tagged fans remove tags" on public.log_companions
  for delete to authenticated using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.logs l where l.id = log_id and l.user_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- Photo storage: {user id}/{file name}, 5 MB max, images only
-- ---------------------------------------------------------------------------

-- A public bucket means an unapproved photo can still be opened by anyone with its exact URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Fans upload to their own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Fans replace their own photos" on storage.objects
  for update to authenticated using (
    bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Fans delete their own photos" on storage.objects
  for delete to authenticated using (
    bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- Game reviews and venue ratings (also supabase/migrations/2026-12-12-reviews-and-venue-ratings.sql)
-- ---------------------------------------------------------------------------
alter table public.logs add column if not exists game_rating smallint check (game_rating between 1 and 5);

create table if not exists public.venue_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  venue_id text not null,
  -- The visit this rating came from, if any (one rating per visit)
  log_id uuid unique references public.logs (id) on delete cascade,
  rated_on date not null default current_date check (rated_on <= current_date + 1),
  overall smallint not null check (overall between 1 and 5),
  food smallint check (food between 0 and 5),   -- 0 = N/A
  seating smallint check (seating between 0 and 5),   -- 0 = N/A
  amenities smallint check (amenities between 0 and 5),   -- 0 = N/A
  parking smallint check (parking between 0 and 5),   -- 0 = N/A
  transit smallint check (transit between 0 and 5),   -- 0 = N/A
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists venue_ratings_venue_idx on public.venue_ratings (venue_id);
create index if not exists venue_ratings_user_idx on public.venue_ratings (user_id, venue_id, rated_on);

alter table public.venue_ratings enable row level security;
grant select on public.venue_ratings to anon, authenticated;
grant insert, update, delete on public.venue_ratings to authenticated;

create policy "Venue ratings follow the owner's privacy" on public.venue_ratings
  for select using (
    (select auth.uid()) = user_id
    or exists (select 1 from public.profiles p where p.id = user_id and not p.is_private)
  );
create policy "Fans add their own venue ratings" on public.venue_ratings
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (log_id is null or exists (select 1 from public.logs l where l.id = log_id and l.user_id = (select auth.uid())))
  );
create policy "Fans edit their own venue ratings" on public.venue_ratings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (log_id is null or exists (select 1 from public.logs l where l.id = log_id and l.user_id = (select auth.uid())))
  );
create policy "Fans delete their own venue ratings" on public.venue_ratings
  for delete to authenticated using ((select auth.uid()) = user_id);


-- ---------------------------------------------------------------------------
-- Planning to go (also supabase/migrations/2026-12-30-plans.sql)
-- ---------------------------------------------------------------------------
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  league text,
  venue_id text not null,
  game_date date not null check (game_date between current_date - 1 and current_date + 730),
  start_time time,
  home_team text,
  away_team text,
  created_at timestamptz not null default now(),
  unique (user_id, venue_id, game_date),
  check (home_team is distinct from away_team or home_team is null)
);
create index if not exists plans_user_idx on public.plans (user_id, game_date);
create index if not exists plans_venue_idx on public.plans (venue_id, game_date);

alter table public.plans enable row level security;
revoke all on public.plans from anon, authenticated;
grant select, insert, delete on public.plans to authenticated;

create policy "Plans are shared with the fans the planner follows" on public.plans
  for select to authenticated using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.follows f join public.profiles p on p.id = f.follower_id
      where f.follower_id = plans.user_id and f.followee_id = (select auth.uid()) and not p.is_private
    )
  );
create policy "Fans add their own plans" on public.plans
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Fans remove their own plans" on public.plans
  for delete to authenticated using ((select auth.uid()) = user_id);
