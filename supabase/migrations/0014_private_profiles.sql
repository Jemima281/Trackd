-- Private profiles: only you, your friends and people in your groups can see
-- a private account's Dex, activity and XP history. The profile itself (name,
-- photo) stays visible so people can still find you and send a request.

alter table public.profiles add column if not exists is_private boolean not null default false;

create or replace function public.can_view(owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select owner = (select auth.uid())
    or not coalesce((select p.is_private from public.profiles p where p.id = owner), false)
    or exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester = owner and f.addressee = (select auth.uid()))
          or (f.addressee = owner and f.requester = (select auth.uid())))
    )
    or exists (
      select 1 from public.group_members a
      join public.group_members b on b.group_id = a.group_id
      where a.user_id = owner and b.user_id = (select auth.uid())
    );
$$;
grant execute on function public.can_view(uuid) to anon, authenticated;

drop policy if exists "Entries are viewable by everyone" on public.entries;
drop policy if exists "Entries are viewable unless private" on public.entries;
create policy "Entries are viewable unless private" on public.entries
  for select using (public.can_view(user_id));

drop policy if exists "Activity is viewable by everyone" on public.activity;
drop policy if exists "Activity is viewable unless private" on public.activity;
create policy "Activity is viewable unless private" on public.activity
  for select using (public.can_view(user_id));

drop policy if exists "XP history is viewable by everyone" on public.xp_events;
drop policy if exists "XP history is viewable unless private" on public.xp_events;
create policy "XP history is viewable unless private" on public.xp_events
  for select using (public.can_view(user_id));

-- The global leaderboard only lists public accounts (and you).
create or replace function public.global_leaderboard(
  period text default 'all',
  category text default null,
  genre text default null,
  max_rows int default 100
)
returns table (place bigint, user_id uuid, username text, display_name text, avatar_url text, xp bigint)
language sql
stable
set search_path = ''
as $$
  with totals as (
    select e.user_id, sum(e.xp)::bigint as xp
    from public.entries e
    where (period = 'all' or genre is not null)
      and (category is null or e.media_type = category)
      and (genre is null or e.genres @> array[genre])
    group by e.user_id
    union all
    select ev.user_id, sum(ev.delta)::bigint
    from public.xp_events ev
    where period = 'week' and genre is null
      and (category is null or ev.media_type = category)
      and ev.created_at >= date_trunc('week', now())
    group by ev.user_id
  ),
  ranked as (
    select t.user_id, t.xp, rank() over (order by t.xp desc) as place
    from totals t
    join public.profiles p on p.id = t.user_id
    where t.xp > 0 and (not p.is_private or p.id = (select auth.uid()))
  )
  select r.place, r.user_id, pr.username, pr.display_name, pr.avatar_url, r.xp
  from ranked r
  join public.profiles pr on pr.id = r.user_id
  where r.place <= least(greatest(max_rows, 1), 200) or r.user_id = (select auth.uid())
  order by r.place, pr.username;
$$;
