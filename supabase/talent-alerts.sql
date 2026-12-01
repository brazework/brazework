-- Saved searches and the Friday alert for recruiters (the signed week, step 1). Run after
-- campus-admins-b.sql. Additive and safe to re-run.
--
-- An admin of a verified company or school saves a /talent search (its filters, never results). Each
-- Friday, /api/cron/talent-alerts emails them the people who match it and had work signed that week,
-- ranked by /talent's own code (web/src/lib/talent.ts, web/src/lib/talent-alert.ts).
--
-- - talent_searches: the admin's own saved searches, at most 20. Read your own; change them only
--   through the functions below, which check you still administer a verified organization.
-- - talent_alert_sends: one row per search per week, so a cron that runs twice never emails twice.
--   Service role only.
-- - talent_alert_due(): searches to email this week (alert on, owner confirmed and still a verified
--   org's admin, not sent yet). Service role only.
-- - talent_rows_for(): what mcp_talent_rows() (tool-talent.sql) returns, for a user id instead of a
--   token: public signed work under the milestones read policy, run as that admin. Service role only.

create table if not exists public.talent_searches (
  id uuid primary key default gen_random_uuid(),
  uid uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  filters jsonb not null default '{}'::jsonb,
  alert boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists talent_searches_uid on public.talent_searches (uid);
alter table public.talent_searches enable row level security;
revoke all on public.talent_searches from anon, authenticated;
grant select on public.talent_searches to authenticated;
drop policy if exists "your saved searches" on public.talent_searches;
create policy "your saved searches" on public.talent_searches for select to authenticated using (uid = auth.uid());
-- Like every table members read (members-only.sql): only finished, confirmed accounts.
drop policy if exists "members only" on public.talent_searches;
create policy "members only" on public.talent_searches as restrictive for select to authenticated using ((select public.is_member()));

create table if not exists public.talent_alert_sends (
  search_id uuid not null references public.talent_searches (id) on delete cascade,
  week date not null,
  people int not null default 0,
  sent_at timestamptz not null default now(),
  primary key (search_id, week)
);
alter table public.talent_alert_sends enable row level security;
revoke all on public.talent_alert_sends from anon, authenticated;

-- Admin of a verified company or school (not Brazework's own org), as /talent checks.
create or replace function public.talent_admin(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.organization_admins a join public.organizations o on o.id = a.org_id
                  where a.uid = p_uid and o.verification_status = 'verified' and o.type <> 'forge')
$$;
revoke execute on function public.talent_admin(uuid) from anon, authenticated, public;

-- Only the filters /talent has, each checked; anything else is dropped.
create or replace function public.talent_clean_filters(p jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare r jsonb := '{}'::jsonb; v text;
begin
  v := btrim(coalesce(p->>'q', ''));
  if v <> '' then r := r || jsonb_build_object('q', left(regexp_replace(v, '\s+', ' ', 'g'), 120)); end if;
  v := coalesce(p->>'club', '');
  if v ~ '^[0-9a-f-]{36}$' then r := r || jsonb_build_object('club', v); end if;
  v := coalesce(p->>'open', '');
  if v ~ '^[a-z_]{1,20}$' then r := r || jsonb_build_object('open', v); end if;
  v := coalesce(p->>'min', '');
  if v in ('3', '5') then r := r || jsonb_build_object('min', v::int); end if;
  v := coalesce(p->>'year', '');
  if v ~ '^(19|20|21)\d\d$' then r := r || jsonb_build_object('year', v::int); end if;
  if p->>'level' = 'backed' then r := r || jsonb_build_object('level', 'backed'); end if;
  return r;
end $$;

create or replace function public.save_talent_search(p_name text, p_filters jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare f jsonb := public.talent_clean_filters(coalesce(p_filters, '{}'::jsonb)); n text := left(btrim(coalesce(p_name, '')), 80); id uuid;
begin
  if auth.uid() is null then raise exception 'Log in again.' using errcode = '42501'; end if;
  if not public.talent_admin(auth.uid()) then raise exception 'Saved searches are for admins of a verified company or school.' using errcode = '42501'; end if;
  if f = '{}'::jsonb then raise exception 'Search for something or pick a filter first.' using errcode = 'P0001'; end if;
  select s.id into id from public.talent_searches s where s.uid = auth.uid() and s.filters = f;
  if id is not null then return id; end if;
  if (select count(*) from public.talent_searches where uid = auth.uid()) >= 20 then
    raise exception 'You have 20 saved searches. Remove one first.' using errcode = 'P0001';
  end if;
  if n = '' then n := coalesce(nullif(f->>'q', ''), 'Saved search'); end if;
  insert into public.talent_searches (uid, name, filters) values (auth.uid(), n, f) returning talent_searches.id into id;
  return id;
end $$;

create or replace function public.set_talent_alert(p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.talent_searches set alert = coalesce(p_on, true) where id = p_id and uid = auth.uid();
  if not found then raise exception 'That saved search isn''t yours.' using errcode = '42501'; end if;
end $$;

create or replace function public.delete_talent_search(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.talent_searches where id = p_id and uid = auth.uid();
  if not found then raise exception 'That saved search isn''t yours.' using errcode = '42501'; end if;
end $$;

revoke execute on function public.save_talent_search(text, jsonb), public.set_talent_alert(uuid, boolean), public.delete_talent_search(uuid) from anon, public;
grant execute on function public.save_talent_search(text, jsonb), public.set_talent_alert(uuid, boolean), public.delete_talent_search(uuid) to authenticated;

-- This week's alerts to send: paged by search id. The week starts on Monday (UTC), as the digest's.
create or replace function public.talent_alert_due(p_after uuid default null, p_limit int default 200)
returns table (search_id uuid, uid uuid, email text, first_name text, name text, filters jsonb)
language sql stable security definer set search_path = public as $$
  select s.id, s.uid, u.email::text, p.first_name, s.name, s.filters
    from public.talent_searches s
    join public.profiles p on p.id = s.uid
    join auth.users u on u.id = s.uid
   where s.alert and u.email_confirmed_at is not null and public.talent_admin(s.uid)
     and not exists (select 1 from public.talent_alert_sends x where x.search_id = s.id and x.week = date_trunc('week', now())::date)
     and (p_after is null or s.id > p_after)
   order by s.id limit least(greatest(p_limit, 1), 500)
$$;
revoke execute on function public.talent_alert_due(uuid, int) from anon, authenticated, public;
grant execute on function public.talent_alert_due(uuid, int) to service_role;

create or replace function public.talent_rows_for(p_uid uuid, p_backed boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare org jsonb; r jsonb;
begin
  select jsonb_build_object('name', o.name, 'type', o.type) into org
    from public.organization_admins a join public.organizations o on o.id = a.org_id
   where a.uid = p_uid and o.verification_status = 'verified' and o.type <> 'forge' limit 1;
  if org is null then return null; end if;
  -- As the admin, so can_read_project() answers for them, as the read policy does.
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
  with rows as (
    select m.id, m.owner_id, m.community_id, m.community_name, m.title, m.reviewer_name, m.reviewer_role, m.reviewed_at, false as backed, null::jsonb as backing, m.project_id
      from public.milestones m
     where m.status = 'verified' and not m.private and public.can_read_project(m.project_id)
    union all
    select m.id, m.owner_id, m.community_id, m.community_name, m.title, m.reviewer_name, m.reviewer_role, m.reviewed_at, true,
           (select jsonb_build_object('kind', b.kind, 'repo_full_name', b.repo_full_name, 'ref', b.ref) from public.milestone_backings b where b.milestone_id = m.id limit 1), m.project_id
      from public.milestones m
     where p_backed and m.status = 'logged' and not m.private and public.can_read_project(m.project_id) and public.milestone_backed(m.id)
  ), capped as (select * from rows order by reviewed_at desc nulls last limit 1500)
  select jsonb_build_object('org', org,
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'owner_id', c.owner_id, 'community_id', c.community_id, 'community_name', coalesce(c.community_name, ''),
              'title', c.title, 'reviewer_name', coalesce(c.reviewer_name, ''), 'reviewer_role', c.reviewer_role, 'reviewed_at', c.reviewed_at, 'backed', c.backed, 'backing', c.backing,
              'projects', (select jsonb_build_object('title', p.title, 'tags', p.tags, 'tools', p.tools) from public.projects p where p.id = c.project_id))) from capped c), '[]'),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'first_name', p.first_name, 'last_name', p.last_name, 'headline', coalesce(p.headline, ''), 'field', coalesce(p.field, ''),
              'open_to', p.open_to, 'grad_year', p.grad_year))
              from public.profiles p where p.id in (select owner_id from capped)), '[]'))
  into r;
  perform set_config('request.jwt.claim.sub', '', true);
  return r;
end $$;
revoke execute on function public.talent_rows_for(uuid, boolean) from anon, authenticated, public;
grant execute on function public.talent_rows_for(uuid, boolean) to service_role;

create or replace function public.talent_alerts_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.talent_alerts_ready() to authenticated;
