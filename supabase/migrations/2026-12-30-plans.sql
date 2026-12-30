-- "Planning to go": a fan marks a game or venue visit they plan to attend, and the fans they follow
-- see it on their profile, the venue page and the home page.
-- Who sees a plan: the planner, and fans the planner follows. Following is one-way and needs no
-- approval, so a plan is shared only with people the planner chose to follow, never with anyone who
-- follows them. Private fans' plans stay owner-only, like their logs.
-- Safe to run once on the live project: it only adds a table; nothing existing changes.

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
