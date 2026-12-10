-- Invite links: everyone gets a personal link (shuin.io/invite/<code>).
-- Whoever opens it and signs up (or is already signed in) becomes friends
-- with the person who shared it, straight away — sharing the link is the
-- inviter's "yes". Referrals record who brought whom in.

create table if not exists public.invite_codes (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  code text not null unique default substr(md5(random()::text || clock_timestamp()::text), 1, 8),
  created_at timestamptz not null default now()
);

create table if not exists public.referrals (
  invitee uuid primary key references public.profiles (id) on delete cascade,
  inviter uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (invitee <> inviter)
);
create index if not exists referrals_inviter_idx on public.referrals (inviter);

alter table public.invite_codes enable row level security;
alter table public.referrals enable row level security;

drop policy if exists "See your own invite code" on public.invite_codes;
create policy "See your own invite code" on public.invite_codes
  for select using ((select auth.uid()) = user_id);

drop policy if exists "See your own referrals" on public.referrals;
create policy "See your own referrals" on public.referrals
  for select using ((select auth.uid()) in (inviter, invitee));

-- Your link (made on first use) and how many people joined through it.
create or replace function public.my_invite()
returns table (code text, invited bigint)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  insert into public.invite_codes (user_id) values (auth.uid()) on conflict do nothing;
  return query
    select c.code, (select count(*) from public.referrals r where r.inviter = auth.uid())
    from public.invite_codes c where c.user_id = auth.uid();
end;
$$;

-- A fresh link; the old one stops working.
create or replace function public.reset_invite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  fresh text;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  insert into public.invite_codes (user_id) values (auth.uid())
  on conflict (user_id) do update
    set code = substr(md5(random()::text || clock_timestamp()::text), 1, 8), created_at = now()
  returning code into fresh;
  return fresh;
end;
$$;

-- Who sent the link, for the landing page (works logged out).
create or replace function public.preview_invite(link_code text)
returns table (username text, display_name text, avatar_url text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, p.display_name, p.avatar_url
  from public.invite_codes c
  join public.profiles p on p.id = c.user_id
  where c.code = lower(trim(link_code));
$$;

-- Use a link: become friends with whoever shared it. Returns their username.
create or replace function public.accept_invite(link_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  them uuid;
  their_name text;
begin
  if me is null then raise exception 'Not logged in'; end if;
  select c.user_id, p.username into them, their_name
  from public.invite_codes c join public.profiles p on p.id = c.user_id
  where c.code = lower(trim(link_code));
  if them is null then raise exception 'That invite link is not valid'; end if;
  if them = me then raise exception 'That''s your own invite link'; end if;

  -- A pending request either way becomes a friendship; otherwise make one.
  update public.friendships set status = 'accepted'
  where least(requester, addressee) = least(me, them)
    and greatest(requester, addressee) = greatest(me, them);
  if not found then
    insert into public.friendships (requester, addressee, status)
    values (them, me, 'accepted')
    on conflict do nothing;
  end if;

  -- Credit the first person who brought this account in.
  insert into public.referrals (invitee, inviter) values (me, them) on conflict do nothing;
  return their_name;
end;
$$;

revoke all on function public.my_invite() from public, anon;
revoke all on function public.reset_invite() from public, anon;
revoke all on function public.accept_invite(text) from public, anon;
grant execute on function public.my_invite() to authenticated;
grant execute on function public.reset_invite() to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.preview_invite(text) to anon, authenticated;
