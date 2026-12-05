-- Run after who-looked.sql and media.sql. An existing view has no named timestamp.
create table if not exists public.profile_view_sharing (
  member_id uuid primary key references public.profiles (id) on delete cascade,
  enabled_at timestamptz
);
alter table public.profile_view_sharing enable row level security;
revoke all on public.profile_view_sharing from public, anon, authenticated;

alter table public.profile_views add column if not exists named_viewed_at timestamptz;
create index if not exists profile_views_named_idx
  on public.profile_views (profile_id, named_viewed_at desc) where named_viewed_at is not null;

create or replace function public.my_profile_view_sharing() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select enabled_at is not null from public.profile_view_sharing where member_id = auth.uid()
  ), false);
$$;

create or replace function public.set_profile_view_sharing(p_on boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if p_on is null then raise exception 'Choose a visibility setting.' using errcode = '22023'; end if;
  insert into public.profile_view_sharing (member_id, enabled_at)
  values (me, case when p_on then statement_timestamp() end)
  on conflict (member_id) do update set enabled_at =
    case when p_on then coalesce(profile_view_sharing.enabled_at, excluded.enabled_at) end;
  return p_on;
end;
$$;

-- The browser calls this after the profile becomes visible. Record the daily view and its
-- optional named timestamp in one transaction, using the same UTC day as the legacy recorder.
create or replace function public.share_profile_visit(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.record_profile_view(p_profile);
  update public.profile_views v
     set named_viewed_at = greatest(v.named_viewed_at, statement_timestamp())
    from public.profile_view_sharing s
   where v.profile_id = p_profile
     and v.viewer = auth.uid()
     and v.day = (now() at time zone 'utc')::date
     and s.member_id = v.viewer
     and s.enabled_at <= statement_timestamp()
     and not exists (
       select 1 from public.message_blocks b
        where (b.blocker = v.viewer and b.blocked = v.profile_id)
           or (b.blocked = v.viewer and b.blocker = v.profile_id)
     );
end;
$$;

-- Only the owner of the viewed profile can read these rows. Revocation and blocking hide
-- the name, and starting a new opt-in period does not revive the previous one.
create or replace function public.my_named_profile_viewers(p_since timestamptz)
returns table (id uuid, first_name text, last_name text, headline text, avatar_path text, viewed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.first_name, p.last_name, p.headline, p.avatar_path, visits.viewed_at
    from (
      select v.viewer, max(v.named_viewed_at) as viewed_at
        from public.profile_views v
        join public.profile_view_sharing s on s.member_id = v.viewer
       where v.profile_id = auth.uid()
         and v.named_viewed_at >= greatest(p_since, now() - interval '1 year')
         and v.named_viewed_at >= s.enabled_at
         and not exists (
           select 1 from public.message_blocks b
            where (b.blocker = v.viewer and b.blocked = v.profile_id)
               or (b.blocked = v.viewer and b.blocker = v.profile_id)
         )
       group by v.viewer
    ) visits
    join public.profiles p on p.id = visits.viewer
   order by visits.viewed_at desc, p.id
   limit 20;
$$;

revoke execute on function public.my_profile_view_sharing(), public.set_profile_view_sharing(boolean),
  public.share_profile_visit(uuid), public.my_named_profile_viewers(timestamptz) from public, anon;
grant execute on function public.my_profile_view_sharing(), public.set_profile_view_sharing(boolean),
  public.share_profile_visit(uuid), public.my_named_profile_viewers(timestamptz) to authenticated;
