-- Final categories: anime, manga (incl. manhwa and manhua), movie, tv, book,
-- game (video games and visual novels). Comics move to books, music goes.

alter table public.entries drop constraint if exists entries_media_type_check;

-- Moving rows between categories isn't new activity or XP, so the history
-- triggers are paused while it happens.
alter table public.entries disable trigger user;
update public.entries set media_type = 'manga' where media_type = 'manhwa';
update public.entries set media_type = 'book' where media_type = 'comic';
update public.entries set media_type = 'game' where media_type = 'vn';
delete from public.entries where media_type = 'music';
alter table public.entries enable trigger user;

update public.xp_events set media_type = 'manga' where media_type = 'manhwa';
update public.xp_events set media_type = 'book' where media_type = 'comic';
update public.xp_events set media_type = 'game' where media_type = 'vn';
delete from public.xp_events where media_type = 'music';

alter table public.entries
  add constraint entries_media_type_check
  check (media_type in ('anime', 'manga', 'movie', 'tv', 'book', 'game'));

-- Global leaderboard: everyone on Shuin, top 100 (up to 200), plus the
-- caller's own place wherever they are. Same XP rules as the friends board.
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
    where t.xp > 0
  )
  select r.place, r.user_id, pr.username, pr.display_name, pr.avatar_url, r.xp
  from ranked r
  join public.profiles pr on pr.id = r.user_id
  where r.place <= least(greatest(max_rows, 1), 200) or r.user_id = (select auth.uid())
  order by r.place, pr.username;
$$;
grant execute on function public.global_leaderboard(text, text, text, int) to anon, authenticated;
