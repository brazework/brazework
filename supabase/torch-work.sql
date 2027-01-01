-- Step 137: what Torch gets done on its own. Run after matches.sql. Additive and safe to run again.
--
-- When someone shows a piece of work, Torch reads it once and leaves drafts for them: a write-up, the result worth
-- signing, what it shows, and what it fits. Nothing here is public and nothing is sent: only its owner reads it, and each
-- part does something only when they press it. One row a project, so a new reading replaces the last.
-- Once a day (api/cron/torch) it looks again for that work, without asking Claude, and says so only when there's something new.

create table if not exists public.torch_work (
  id uuid primary key default gen_random_uuid(),
  uid uuid not null references public.profiles (id) on delete cascade,
  project_id text not null unique references public.projects (id) on delete cascade,
  fingerprint text not null default '' check (char_length(fingerprint) <= 80),
  state text not null default 'working' check (state in ('working', 'ready', 'failed')),
  found jsonb not null default '{}' check (jsonb_typeof(found) = 'object' and pg_column_size(found) <= 20000),
  -- What they did with each part: {"writeup": "used", "result": "asked", ...}. "hidden" puts the whole thing away.
  used jsonb not null default '{}' check (jsonb_typeof(used) = 'object' and pg_column_size(used) <= 2000),
  tokens_in int not null default 0,
  tokens_out int not null default 0,
  started_at timestamptz not null default now(),
  looked_at timestamptz not null default now()
);
create index if not exists torch_work_uid_idx on public.torch_work (uid, started_at desc);
create index if not exists torch_work_looked_idx on public.torch_work (looked_at) where state = 'ready';
-- Every reading, so a day's limit holds even when a project is deleted and made again.
create table if not exists public.torch_work_runs (uid uuid not null references public.profiles (id) on delete cascade, at timestamptz not null default now());
create index if not exists torch_work_runs_idx on public.torch_work_runs (uid, at);

alter table public.torch_work enable row level security;
alter table public.torch_work_runs enable row level security; -- no policies: only the functions below
revoke all on public.torch_work, public.torch_work_runs from anon, authenticated;
grant select on public.torch_work to authenticated;
drop policy if exists "your own" on public.torch_work;
create policy "your own" on public.torch_work for select to authenticated using (uid = auth.uid());
drop policy if exists "members only" on public.torch_work;
create policy "members only" on public.torch_work as restrictive for select to authenticated using ((select public.is_member()));

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'like', 'comment', 'follow', 'connect_request', 'connect_accepted', 'community_request', 'community_approved',
  'milestone_request', 'milestone_verified', 'milestone_declined', 'mention', 'company_view', 'proof_shared',
  'school_club_waiting', 'school_club_decided', 'sponsor_message', 'plan_signed', 'plan_declined',
  'proof_sent', 'proof_answered', 'record_asked', 'intro_answered', 'match_asked', 'match_yes', 'torch_found',
  -- The next step's kinds too (torch-introductions.sql), so running this one again never fails on them.
  'match_offered', 'intro_times', 'intro_set', 'intro_nudge'));
insert into public.app_config (key, value) values ('limit_torch_work_per_day', '6') on conflict (key) do nothing;

-- Starts a reading of your own project. False when this exact work was read already, one is under way, or today's are used up.
create or replace function public.take_torch_work(p_project text, p_print text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); w public.torch_work;
begin
  if me is null or not public.is_member() or not exists (select 1 from public.projects where id = p_project and owner_id = me) then raise exception 'Not one of your projects.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('torch_work:' || me, 0));
  select * into w from public.torch_work where project_id = p_project;
  if w.id is not null and ((w.fingerprint = p_print and w.state <> 'failed') or (w.state = 'working' and w.started_at > now() - interval '3 minutes')) then return false; end if;
  if (select count(*) from public.torch_work_runs where uid = me and at > now() - interval '1 day') >= public.config_int('limit_torch_work_per_day', 6) then return false; end if;
  delete from public.torch_work_runs where uid = me and at < now() - interval '2 days';
  insert into public.torch_work_runs (uid) values (me);
  insert into public.torch_work (uid, project_id, fingerprint) values (me, p_project, left(p_print, 80))
    on conflict (project_id) do update set uid = excluded.uid, fingerprint = excluded.fingerprint, state = 'working', started_at = now();
  return true;
end $$;
-- What came of it. Null leaves the last drafts and marks it failed, so a later look can try again.
create or replace function public.save_torch_work(p_project text, p_found jsonb, p_in int, p_out int) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.torch_work w set state = case when p_found is null then 'failed' else 'ready' end, found = coalesce(p_found, w.found), used = case when p_found is null then w.used else '{}' end,
    tokens_in = w.tokens_in + greatest(p_in, 0), tokens_out = w.tokens_out + greatest(p_out, 0), looked_at = now()
  where w.project_id = p_project and w.uid = auth.uid() and w.state = 'working';
end $$;
create or replace function public.use_torch_work(p_project text, p_part text, p_how text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_part not in ('writeup', 'result', 'fit', 'question', 'all') or p_how !~ '^[a-z]{2,20}$' then raise exception 'Not a part of it.' using errcode = '22023'; end if;
  update public.torch_work set used = used || jsonb_build_object(p_part, p_how) where project_id = p_project and uid = auth.uid();
end $$;

-- The daily look, for the server only: work that's ready and wasn't looked at today, with what companies are working on now
-- when that person asked to be found.
create or replace function public.torch_work_due(p_limit int) returns table (project_id text, uid uuid, title text, found jsonb, account_type text, needs jsonb)
language sql stable security definer set search_path = public as $$
  select w.project_id, w.uid, p.title, w.found, f.account_type,
    case when exists (select 1 from public.match_settings s where s.uid = w.uid and s.findable) then coalesce((
      select jsonb_agg(jsonb_build_object('id', n.id, 'company', o.name, 'title', n.title, 'needs', n.needs)) from (select * from public.company_needs where state = 'open' and created_at > w.looked_at order by created_at desc limit 40) n
      join public.organizations o on o.id = n.org_id and o.type = 'company' and o.verification_status = 'verified'
      where not exists (select 1 from public.organization_admins a where a.org_id = n.org_id and a.uid = w.uid)), '[]') else '[]'::jsonb end
  from public.torch_work w join public.projects p on p.id = w.project_id join public.profiles f on f.id = w.uid
  where w.state = 'ready' and w.looked_at < now() - interval '20 hours' and not (w.used ? 'all')
  order by w.looked_at limit least(greatest(p_limit, 1), 500)
$$;
create or replace function public.torch_work_looked(p_project text, p_fits jsonb, p_new int, p_first text) returns void
language plpgsql security definer set search_path = public as $$
declare w public.torch_work;
begin
  update public.torch_work t set looked_at = now(), found = case when p_new > 0 then jsonb_set(t.found, '{fits}', p_fits) else t.found end where t.project_id = p_project returning * into w;
  if w.id is not null and p_new > 0 then
    insert into public.notifications (user_id, kind, community_name, snippet) select w.uid, 'torch_found', left(p_first, 120), title from public.projects where id = p_project;
  end if;
end $$;
create or replace function public.torch_work_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

revoke execute on function public.take_torch_work(text, text), public.save_torch_work(text, jsonb, int, int), public.use_torch_work(text, text, text), public.torch_work_due(int), public.torch_work_looked(text, jsonb, int, text) from public, anon, authenticated;
grant execute on function public.take_torch_work(text, text), public.save_torch_work(text, jsonb, int, int), public.use_torch_work(text, text, text), public.torch_work_ready() to authenticated;
grant execute on function public.torch_work_due(int), public.torch_work_looked(text, jsonb, int, text) to service_role;
