-- Step 146: Torch checks the work (Josh, 2026-12-31: "the agentic LinkedIn, built on verification").
-- Before anyone signs, Torch reads what the milestone points at: the photos, the links, the GitHub
-- commit or pull request, and the project's own words. It says, claim by claim, what it saw, what it
-- couldn't see, and where. It never signs: a person who saw the work does that, and the sign page shows
-- them what Torch checked so they sign with open eyes. Nothing here ranks or rejects anyone.
-- Run after torch-work.sql. Additive and safe to run again. To undo: drop table public.torch_checks, public.torch_check_runs; drop function public.take_torch_check(text), public.save_torch_check(text, jsonb, int, int), public.vouch_torch_check(text), public.torch_checks_ready();
create table if not exists public.torch_checks (
  milestone_id text primary key references public.milestones (id) on delete cascade,
  uid uuid not null references public.profiles (id) on delete cascade,
  state text not null default 'working' check (state in ('working', 'ready', 'failed')),
  found jsonb,
  tokens_in int not null default 0,
  tokens_out int not null default 0,
  started_at timestamptz not null default now(),
  checked_at timestamptz
);
create table if not exists public.torch_check_runs (uid uuid not null, at timestamptz not null default now());
create index if not exists torch_check_runs_uid on public.torch_check_runs (uid, at);
alter table public.torch_checks enable row level security;
alter table public.torch_check_runs enable row level security;
revoke all on public.torch_checks, public.torch_check_runs from anon, authenticated;
grant select on public.torch_checks to authenticated;
-- Readable exactly when its milestone is (the milestones policy runs inside this check).
drop policy if exists "read torch checks" on public.torch_checks;
create policy "read torch checks" on public.torch_checks for select to authenticated
  using (exists (select 1 from public.milestones m where m.id = milestone_id));
-- Members only, like every table signed-in accounts can read (members-only.sql).
drop policy if exists "members only" on public.torch_checks;
create policy "members only" on public.torch_checks as restrictive for select to authenticated using ((select public.is_member()));

-- Only the owner asks, on their own milestone that isn't revoked or disputed; once per change of the milestone's
-- words or evidence, and a few times a day.
create or replace function public.take_torch_check(p_milestone text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m public.milestones; c public.torch_checks;
begin
  if me is null then raise exception 'Log in again.' using errcode = '42501'; end if;
  select * into m from public.milestones where id = p_milestone and owner_id = me;
  if m.id is null then raise exception 'Not one of your milestones.' using errcode = '42501'; end if;
  if m.status in ('revoked', 'disputed') then raise exception 'This one can''t be checked now.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('torch_check:' || me, 0));
  select * into c from public.torch_checks where milestone_id = p_milestone;
  if c.milestone_id is not null and c.state = 'working' and c.started_at > now() - interval '3 minutes' then return false; end if;
  if (select count(*) from public.torch_check_runs where uid = me and at > now() - interval '1 day') >= public.config_int('limit_torch_checks_per_day', 12) then return false; end if;
  delete from public.torch_check_runs where uid = me and at < now() - interval '2 days';
  insert into public.torch_check_runs (uid) values (me);
  insert into public.torch_checks (milestone_id, uid) values (p_milestone, me)
    on conflict (milestone_id) do update set uid = excluded.uid, state = 'working', started_at = now();
  return true;
end $$;
create or replace function public.save_torch_check(p_milestone text, p_found jsonb, p_in int, p_out int) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.torch_checks c set state = case when p_found is null then 'failed' else 'ready' end, found = coalesce(p_found, c.found),
    tokens_in = c.tokens_in + greatest(p_in, 0), tokens_out = c.tokens_out + greatest(p_out, 0), checked_at = case when p_found is null then c.checked_at else now() end
  where c.milestone_id = p_milestone and c.uid = auth.uid() and c.state = 'working';
end $$;
-- What the signer sees on the sign page: Torch's reading of this milestone, or null. The link is the proof of who's asking.
create or replace function public.vouch_torch_check(p_token_hash text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when c.state = 'ready' then c.found || jsonb_build_object('checked_at', c.checked_at) end
  from public.milestone_vouches v join public.torch_checks c on c.milestone_id = v.milestone_id
  where p_token_hash ~ '^[0-9a-f]{64}$' and v.token_hash = p_token_hash
$$;
create or replace function public.torch_checks_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
revoke execute on function public.take_torch_check(text), public.save_torch_check(text, jsonb, int, int), public.vouch_torch_check(text), public.torch_checks_ready() from public, anon;
grant execute on function public.take_torch_check(text), public.save_torch_check(text, jsonb, int, int), public.torch_checks_ready() to authenticated;
grant execute on function public.vouch_torch_check(text) to anon, authenticated;
