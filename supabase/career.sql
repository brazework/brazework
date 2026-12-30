-- Step 133: the career engine. Run after opportunities.sql. Additive and safe to run again.
--
-- A member says where they're headed (goals.sql). Torch works out what teams there ask for, which of it their
-- signed work already shows, the one thing to do this week, and who to show their best result to. Those people
-- don't have to be on Brazework: the member sends the message themselves, and the link in it opens the proof.
--
-- What may be seen, and by whom:
--   - A plan and its introductions are the member's alone.
--   - An introduction's link carries a token nobody can guess. Opening it shows only the public proof page, and
--     tells the member it was opened. The person who opened it can say they'd like to talk, without an account:
--     their name, email and words go to that member only.
--   - Brazework's admins see totals, never a message, a name or an address.

create table if not exists public.career_plans (
  uid uuid primary key references public.profiles (id) on delete cascade,
  -- What was read (the goal and the signed work), so the page can say when a plan is out of date.
  basis text not null default '' check (char_length(basis) <= 120),
  plan jsonb check (plan is null or (jsonb_typeof(plan) = 'object' and pg_column_size(plan) <= 40000)),
  made_at timestamptz,
  move_done_at timestamptz,
  -- Times Torch worked one out today: each costs money, so there's a limit.
  run_day date not null default current_date,
  runs int not null default 0
);

create table if not exists public.career_intros (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  uid uuid not null references public.profiles (id) on delete cascade,
  milestone_id text not null references public.milestones (id) on delete cascade,
  company text not null check (char_length(company) between 2 and 80),
  url text not null default '' check (char_length(url) <= 500 and (url = '' or url like 'https://%')),
  why text not null default '' check (char_length(why) <= 300),
  note text not null default '' check (char_length(note) <= 700),
  state text not null default 'draft' check (state in ('draft', 'sent', 'yes', 'no')),
  sent_at timestamptz,
  opens int not null default 0,
  opened_at timestamptz,
  answered_at timestamptz,
  answer_name text not null default '' check (char_length(answer_name) <= 80),
  answer_email text not null default '' check (char_length(answer_email) <= 254),
  answer_words text not null default '' check (char_length(answer_words) <= 600),
  created_at timestamptz not null default now()
);
create index if not exists career_intros_uid_idx on public.career_intros (uid, created_at desc);

alter table public.career_plans enable row level security;
alter table public.career_intros enable row level security;
revoke all on public.career_plans, public.career_intros from anon, authenticated;
grant select on public.career_plans, public.career_intros to authenticated;
drop policy if exists "your plan" on public.career_plans;
create policy "your plan" on public.career_plans for select to authenticated using (uid = auth.uid());
drop policy if exists "members only" on public.career_plans;
create policy "members only" on public.career_plans as restrictive for select to authenticated using ((select public.is_member()));
drop policy if exists "your introductions" on public.career_intros;
create policy "your introductions" on public.career_intros for select to authenticated using (uid = auth.uid());
drop policy if exists "members only" on public.career_intros;
create policy "members only" on public.career_intros as restrictive for select to authenticated using ((select public.is_member()));

-- One more notification: someone who opened your proof wants to talk.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'like', 'comment', 'follow', 'connect_request', 'connect_accepted', 'community_request', 'community_approved',
  'milestone_request', 'milestone_verified', 'milestone_declined', 'mention', 'company_view', 'proof_shared',
  'school_club_waiting', 'school_club_decided', 'sponsor_message', 'plan_signed', 'plan_declined',
  'proof_sent', 'proof_answered', 'record_asked', 'intro_answered'));

insert into public.app_config (key, value) values ('limit_career_plans_per_day', '3') on conflict (key) do nothing;

-- ---------- The member ----------
-- Torch may work out a plan: true while today's runs last.
create or replace function public.take_career_plan() returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int;
begin
  if me is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  insert into public.career_plans as p (uid, runs) values (me, 1)
    on conflict (uid) do update set runs = case when p.run_day = current_date then p.runs + 1 else 1 end, run_day = current_date
    returning runs into n;
  return n <= public.config_int('limit_career_plans_per_day', 3);
end $$;

-- Keep the plan. Its introductions replace the ones never sent; sent ones stay. Each has to carry one of the
-- member's own results that's signed now and public, or it isn't kept.
create or replace function public.save_career_plan(p_basis text, p_plan jsonb, p_intros jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int;
begin
  if me is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  update public.career_plans set basis = left(coalesce(p_basis, ''), 120), plan = p_plan, made_at = now(), move_done_at = null where uid = me and runs > 0;
  if not found then raise exception 'Ask Torch for a plan first.' using errcode = 'P0001'; end if;
  delete from public.career_intros where uid = me and state = 'draft';
  insert into public.career_intros (uid, milestone_id, company, url, why, note)
    select me, m.id, left(btrim(x.company), 80), case when x.url like 'https://%' then left(x.url, 500) else '' end, left(coalesce(x.why, ''), 300), left(coalesce(x.note, ''), 700)
    from (select * from jsonb_to_recordset(case when jsonb_typeof(p_intros) = 'array' then p_intros else '[]' end) as t(company text, url text, why text, note text, result text) limit 4) x
    join public.milestones m on m.id = x.result and m.owner_id = me and m.status = 'verified' and not m.private
    join public.projects p on p.id = m.project_id and not p.private
    where char_length(btrim(coalesce(x.company, ''))) >= 2
      and not exists (select 1 from public.career_intros s where s.uid = me and s.state <> 'draft' and lower(s.company) = lower(btrim(x.company)));
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.finish_career_move(p_done boolean) returns void
language sql security definer set search_path = public as $$
  update public.career_plans set move_done_at = case when p_done then now() end where uid = auth.uid();
$$;

-- "I sent it": the member's own word, so the list keeps it and shows what came of it.
create or replace function public.send_career_intro(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.career_intros set state = 'sent', sent_at = coalesce(sent_at, now()), note = left(btrim(coalesce(p_note, note)), 700)
    where id = p_id and uid = auth.uid() and state = 'draft';
  if not found then raise exception 'That message isn''t waiting to be sent.' using errcode = 'P0001'; end if;
end $$;

create or replace function public.drop_career_intro(p_id uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.career_intros where id = p_id and uid = auth.uid() and state <> 'yes';
$$;

-- ---------- Whoever opens the link ----------
-- What the proof page says above the proof. Nothing for a token that doesn't go with this result.
create or replace function public.career_intro_for(p_token uuid, p_milestone text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('company', i.company, 'first', p.first_name, 'mine', i.uid is not distinct from auth.uid(), 'answered', i.answered_at is not null)
  from public.career_intros i join public.profiles p on p.id = i.uid
  where i.token = p_token and i.milestone_id = p_milestone
$$;

-- Counted once in half an hour, and never for the member's own look. A link somebody opened was sent.
create or replace function public.open_career_intro(p_token uuid) returns void
language sql security definer set search_path = public as $$
  update public.career_intros set opens = opens + 1, opened_at = now(), sent_at = coalesce(sent_at, now()), state = case when state = 'draft' then 'sent' else state end
  where token = p_token and uid is distinct from auth.uid() and (opened_at is null or opened_at < now() - interval '30 minutes');
$$;

-- Their answer, once, with no account.
create or replace function public.answer_career_intro(p_token uuid, p_yes boolean, p_name text, p_email text, p_words text) returns void
language plpgsql security definer set search_path = public as $$
declare i public.career_intros; e text := lower(btrim(coalesce(p_email, ''))); n text := left(btrim(coalesce(p_name, '')), 80);
begin
  select * into i from public.career_intros where token = p_token for update;
  if i.id is null then raise exception 'This link isn''t working any more.' using errcode = 'P0001'; end if;
  if i.uid is not distinct from auth.uid() then raise exception 'This is your own link.' using errcode = 'P0001'; end if;
  if i.answered_at is not null then raise exception 'This one was already answered.' using errcode = 'P0001'; end if;
  if p_yes and (char_length(n) < 2 or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(e) > 254) then
    raise exception 'Add your name and email, so they can write back.' using errcode = 'P0001';
  end if;
  update public.career_intros set state = case when p_yes then 'yes' else 'no' end, answered_at = now(), sent_at = coalesce(sent_at, now()),
    answer_name = case when p_yes then n else '' end, answer_email = case when p_yes then e else '' end, answer_words = left(btrim(coalesce(p_words, '')), 600) where id = i.id;
  if p_yes then insert into public.notifications (user_id, kind, community_name, snippet) values (i.uid, 'intro_answered', i.company, n); end if;
end $$;

-- ---------- Do people want it? ----------
-- Totals for Brazework's admins, counted from what people outside did. Test accounts are left out.
create or replace function public.admin_demand() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_forge_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  return (
    with real_people as (select u.id from auth.users u where u.email !~* '\.(test|example|invalid)$' and u.email !~* '@example\.'),
    i as (select c.* from public.career_intros c join real_people r on r.id = c.uid where c.state <> 'draft')
    select jsonb_build_object(
      'members', (select count(*) from real_people r join public.profiles p on p.id = r.id),
      'signed', (select count(*) from public.milestones m join real_people r on r.id = m.owner_id where m.status = 'verified'),
      'members_signed', (select count(distinct m.owner_id) from public.milestones m join real_people r on r.id = m.owner_id where m.status = 'verified'),
      'sent', (select count(*) from i), 'opened', (select count(*) from i where opens > 0),
      'wants', (select count(*) from i where state = 'yes'), 'companies', (select count(distinct lower(company)) from i where opens > 0),
      'planning', (select count(*) from public.career_plans c join real_people r on r.id = c.uid where c.plan is not null)));
end $$;

revoke execute on function public.take_career_plan(), public.save_career_plan(text, jsonb, jsonb), public.finish_career_move(boolean), public.send_career_intro(uuid, text),
  public.drop_career_intro(uuid), public.career_intro_for(uuid, text), public.open_career_intro(uuid), public.answer_career_intro(uuid, boolean, text, text, text), public.admin_demand() from public, anon;
grant execute on function public.take_career_plan(), public.save_career_plan(text, jsonb, jsonb), public.finish_career_move(boolean), public.send_career_intro(uuid, text),
  public.drop_career_intro(uuid), public.admin_demand() to authenticated;
grant execute on function public.career_intro_for(uuid, text), public.open_career_intro(uuid), public.answer_career_intro(uuid, boolean, text, text, text) to anon, authenticated;

create or replace function public.career_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.career_ready() to authenticated;
