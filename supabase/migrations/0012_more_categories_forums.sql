-- 1. New categories: comics, visual novels, music.
alter table public.entries drop constraint if exists entries_media_type_check;
alter table public.entries
  add constraint entries_media_type_check
  check (media_type in ('anime', 'manga', 'manhwa', 'movie', 'tv', 'book', 'comic', 'vn', 'music'));

-- 2. A discussion for every piece of media: posts and one level of replies.
create table if not exists public.media_posts (
  id bigint generated always as identity primary key,
  media_key text not null check (char_length(media_key) between 3 and 80),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  parent_id bigint references public.media_posts (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  spoiler boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists media_posts_media_idx on public.media_posts (media_key, created_at desc);
create index if not exists media_posts_parent_idx on public.media_posts (parent_id);
create index if not exists media_posts_user_idx on public.media_posts (user_id, created_at desc);

create table if not exists public.media_post_likes (
  post_id bigint not null references public.media_posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists media_post_likes_user_idx on public.media_post_likes (user_id);

alter table public.media_posts enable row level security;
alter table public.media_post_likes enable row level security;

drop policy if exists "Posts are public" on public.media_posts;
create policy "Posts are public" on public.media_posts for select using (true);
drop policy if exists "Post as yourself" on public.media_posts;
create policy "Post as yourself" on public.media_posts for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Delete your own posts" on public.media_posts;
create policy "Delete your own posts" on public.media_posts for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Likes are public" on public.media_post_likes;
create policy "Likes are public" on public.media_post_likes for select using (true);
drop policy if exists "Like as yourself" on public.media_post_likes;
create policy "Like as yourself" on public.media_post_likes for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Unlike your own likes" on public.media_post_likes;
create policy "Unlike your own likes" on public.media_post_likes for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Replies stay in the same discussion, only one level deep, and everyone gets
-- a sensible posting limit (30 an hour) to keep spam out.
create or replace function public.check_media_post()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent public.media_posts;
begin
  if new.parent_id is not null then
    select * into parent from public.media_posts where id = new.parent_id;
    if parent.id is null or parent.media_key <> new.media_key or parent.parent_id is not null then
      raise exception 'Replies must answer a top-level post in the same discussion';
    end if;
  end if;
  if (select count(*) from public.media_posts
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Slow down: 30 posts an hour at most';
  end if;
  new.body := btrim(new.body);
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists media_posts_check on public.media_posts;
create trigger media_posts_check before insert on public.media_posts
  for each row execute function public.check_media_post();

-- Post counts for a set of media (for "💬 12" badges).
create or replace function public.media_post_counts(keys text[])
returns table (media_key text, posts bigint)
language sql
stable
set search_path = ''
as $$
  select p.media_key, count(*) from public.media_posts p
  where p.media_key = any (keys[1:100])
  group by p.media_key;
$$;
grant execute on function public.media_post_counts(text[]) to anon, authenticated;
