-- The weekly "not signed yet" email (Linear BRA-115). "Just log it" (BRA-110) lets a member log a result
-- now and ask later; this brings them back to ask. Once a week, only to members with results logged 3+
-- days ago that nobody has been asked to sign: up to three titles, each linking to its ask. On by default,
-- with its own switch in Settings → Email. Additive: one column, one table, five functions.

alter table public.email_prefs add column if not exists unsigned_weekly boolean not null default true;

-- The member's own switch for this email alone.
create or replace function public.save_unsigned_reminder(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Log in again.' using errcode = '42501'; end if;
  insert into public.email_prefs (user_id, unsigned_weekly) values (auth.uid(), coalesce(p_on, true))
  on conflict (user_id) do update set unsigned_weekly = excluded.unsigned_weekly, updated_at = now();
end $$;
revoke execute on function public.save_unsigned_reminder(boolean) from anon, public;
grant execute on function public.save_unsigned_reminder(boolean) to authenticated;

-- One row per member per week (Monday, UTC) the email went out.
create table if not exists public.unsigned_reminder_sends (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, week)
);
alter table public.unsigned_reminder_sends enable row level security;
revoke all on public.unsigned_reminder_sends from anon, authenticated;

-- Who gets this week's email, and what's in it: results still drafts, logged 3+ days ago, with no open
-- ask. Up to three, oldest first, and how many in all. Paged by id. Service role only.
create or replace function public.unsigned_reminder_recipients(p_after uuid default null, p_limit int default 200)
returns table (user_id uuid, email text, first_name text, total int, items jsonb)
language sql stable security definer set search_path = public as $$
  with due as (
    select m.owner_id, m.id, m.title, m.project_id, m.created_at
    from public.milestones m
    where m.status = 'draft' and m.created_at <= now() - interval '3 days'
      and not exists (select 1 from public.milestone_vouches v where v.milestone_id = m.id and v.state = 'asked' and v.expires_at > now())
  ), people as (
    select p.id, u.email::text as email, p.first_name
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.onboarded and u.email_confirmed_at is not null and (p_after is null or p.id > p_after)
      and coalesce((select e.unsigned_weekly from public.email_prefs e where e.user_id = p.id), true)
      and not exists (select 1 from public.unsigned_reminder_sends s where s.user_id = p.id and s.week = date_trunc('week', now())::date)
      and exists (select 1 from due d where d.owner_id = p.id)
  )
  select p.id, p.email, p.first_name,
    (select count(*)::int from due d where d.owner_id = p.id),
    (select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'project_id', x.project_id) order by x.created_at)
       from (select d.* from due d where d.owner_id = p.id order by d.created_at limit 3) x)
  from people p
  order by p.id limit least(greatest(p_limit, 1), 500)
$$;
revoke execute on function public.unsigned_reminder_recipients(uuid, int) from anon, authenticated, public;
grant execute on function public.unsigned_reminder_recipients(uuid, int) to service_role;

-- Claim this week's send before emailing (true when this run owns it); a failed send hands it back.
create or replace function public.claim_unsigned_reminder(p_user uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare claimed boolean := false;
begin
  insert into public.unsigned_reminder_sends (user_id, week) values (p_user, date_trunc('week', now())::date)
  on conflict do nothing returning true into claimed;
  return coalesce(claimed, false);
end $$;
create or replace function public.release_unsigned_reminder(p_user uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.unsigned_reminder_sends where user_id = p_user and week = date_trunc('week', now())::date
$$;
revoke execute on function public.claim_unsigned_reminder(uuid), public.release_unsigned_reminder(uuid) from anon, authenticated, public;
grant execute on function public.claim_unsigned_reminder(uuid), public.release_unsigned_reminder(uuid) to service_role;

-- So the app (and the health check) can tell this step has run.
create or replace function public.unsigned_reminder_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.unsigned_reminder_ready() to anon, authenticated;
