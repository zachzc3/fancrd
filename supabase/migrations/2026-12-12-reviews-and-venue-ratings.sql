-- Splits a Fancrd from its ratings. A log is a game you attended; on it you can rate the game
-- (game_rating) and write a review (notes). Venues are rated separately in venue_ratings: once
-- after a visit, or any time from the venue page, so a fan's opinion can change over time.
-- Safe to run once on the live project; it copies the old per-log venue ratings across.

alter table public.logs add column if not exists game_rating smallint check (game_rating between 1 and 5);

create table if not exists public.venue_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  venue_id text not null,
  -- The visit this rating came from, if any (one rating per visit)
  log_id uuid unique references public.logs (id) on delete cascade,
  rated_on date not null default current_date check (rated_on <= current_date + 1),
  overall smallint not null check (overall between 1 and 5),
  food smallint check (food between 1 and 5),
  seating smallint check (seating between 1 and 5),
  amenities smallint check (amenities between 1 and 5),
  parking smallint check (parking between 1 and 5),
  transit smallint check (transit between 1 and 5),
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

-- Copy ratings already saved on logs. A log rated only by category gets their rounded average overall.
insert into public.venue_ratings (user_id, venue_id, log_id, rated_on, overall, food, seating, amenities, parking, transit)
select user_id, venue_id, id, game_date,
       coalesce(rating_overall, round((coalesce(rating_food, 0) + coalesce(rating_seating, 0) + coalesce(rating_amenities, 0)
         + coalesce(rating_parking, 0) + coalesce(rating_transit, 0))::numeric
         / nullif((rating_food is not null)::int + (rating_seating is not null)::int + (rating_amenities is not null)::int
         + (rating_parking is not null)::int + (rating_transit is not null)::int, 0))::smallint),
       rating_food, rating_seating, rating_amenities, rating_parking, rating_transit
from public.logs
where coalesce(rating_overall, rating_food, rating_seating, rating_amenities, rating_parking, rating_transit) is not null
on conflict (log_id) do nothing;
-- The old logs.rating_* columns are left in place (no longer read or written) and can be dropped later.
