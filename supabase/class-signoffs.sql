-- Step 119: class projects, signed by the professor at the start and at the end (Linear BRA-9). Run after
-- first-session-funnel.sql. Additive and safe to run again.
--
-- A class project (projects.community_id is a community of type 'class', school-portal.sql) asks its
-- professor, the class's owner, to sign twice. Both go through the sign-off flow's rules: the team never
-- picks the address (the server emails the professor's confirmed address, which no student can read),
-- one email per ask, the link is the proof (no account needed, only its sha256 is stored, single use,
-- 14 days), and the professor signs only what the page showed them.
--
-- 1. At the start: the team's plan (class_plans). A start has no results yet, so the project sign-off
--    (two or more results, FIX-227) can't carry it: the plan is its own ask. Someone on the team writes
--    what they'll build (request_class_plan); the professor opens /plan/<token> signed out
--    (class_plan_preview) and signs or declines exactly that text (answer_class_plan). The signed text
--    is kept as it was signed, so a later edit can't change what they signed. One signed plan per
--    project and class; the team is notified (new notification kinds plan_signed and plan_declined).
-- 2. At the end: the result, through the existing project sign-off. request_class_result is
--    request_vouch (every rule as before) addressed to the professor, with the ask marked as the class's
--    (milestone_vouches.class_id). One email covers several results (lib/vouch-ask.ts), and the
--    professor signs each one they saw at /vouch/<token>. Two changes to answering (answer_vouch_row):
--    a class ask is signed only while the class's professor is still the person it went to, and a
--    professor's class sign-offs don't count toward (or stop at) the 8-a-month cap per address, which
--    exists for unknown addresses and would stop a professor at the end of term.
-- 3. Where both show: the project (class_signoffs), the class (class_signoff_board), the school's
--    numbers (school_overview: plans_signed, results_signed), the dean's evidence export (school_evidence
--    gets a last column, signoff: 'plan', 'result' or '', and a row per signed plan) and the public
--    showcase (public_school_showcase: a public project's signed plan, and "signed at the end" on its
--    results). A milestone its student keeps private stays private everywhere it did before.
--
-- Wording in the app: this helps as evidence for ABET. It is not ABET approval and doesn't replace a
-- program's own assessment.

-- ---------- The professor's address (internal) ----------
-- The class's owner, by the confirmed email they sign in with. Nobody but these functions reads it.
create or replace function public.class_professor_email(p_class text) returns text
language sql stable security definer set search_path = public as $$
  select lower(u.email) from public.communities c join auth.users u on u.id = c.owner_id
   where c.id = p_class and c.type = 'class' and u.email_confirmed_at is not null
$$;

-- For the server only: who to email about a class project's ask (lib/class-signoff.ts).
create or replace function public.class_ask_recipient(p_project text)
returns table (email text, professor text, class_name text, course text)
language sql stable security definer set search_path = public as $$
  select public.class_professor_email(c.id), btrim(coalesce(pf.first_name, '') || ' ' || coalesce(pf.last_name, '')), c.name, c.course
    from public.projects p
    join public.communities c on c.id = p.community_id and c.type = 'class'
    left join public.profiles pf on pf.id = c.owner_id
   where p.id = p_project
$$;

-- ---------- 1. The plan, at the start ----------
create table if not exists public.class_plans (
  id bigint generated always as identity primary key,
  project_id text not null references public.projects (id) on delete cascade,
  class_id text not null references public.communities (id) on delete cascade,
  requested_by uuid references public.profiles (id) on delete set null,
  -- The professor asked, and the address the link went to (never readable by the team).
  signer_id uuid references public.profiles (id) on delete set null,
  email text not null check (char_length(email) between 6 and 254),
  -- What the professor was shown, kept as it was: the project's title then, and the plan.
  title text not null check (char_length(title) between 1 and 120),
  plan text not null check (char_length(plan) between 40 and 2000),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  state text not null default 'asked' check (state in ('asked', 'signed', 'declined', 'expired', 'withdrawn')),
  signer_name text not null default '' check (char_length(signer_name) <= 80),
  signer_title text not null default '' check (char_length(signer_title) <= 80),
  note text not null default '' check (char_length(note) <= 600),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  answered_at timestamptz
);
create index if not exists class_plans_project_idx on public.class_plans (project_id, created_at desc);
create index if not exists class_plans_class_idx on public.class_plans (class_id) where state = 'signed';
create index if not exists class_plans_requester_idx on public.class_plans (requested_by, created_at);
create index if not exists class_plans_signer_idx on public.class_plans (signer_id);
create unique index if not exists class_plans_one_signed on public.class_plans (project_id, class_id) where state = 'signed';
alter table public.class_plans enable row level security;
-- Nobody reads or writes it directly: the functions below are the only way in.
revoke all on public.class_plans from anon, authenticated;

-- Someone on the team asks. Returns the ask's id; the server made the link and passes only its hash,
-- then emails the professor (class_ask_recipient). Nobody on the team ever sees the link or the address.
create or replace function public.request_class_plan(p_project text, p_plan text, p_token_hash text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  p public.projects;
  c public.communities;
  addr text;
  txt text := btrim(coalesce(p_plan, ''));
  new_id bigint;
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into p from public.projects where id = p_project for update;
  if p.id is null then raise exception 'That project no longer exists.' using errcode = 'P0001'; end if;
  select * into c from public.communities where id = p.community_id and type = 'class';
  if c.id is null then raise exception 'Only a class project asks its professor to sign the plan.' using errcode = 'P0001'; end if;
  if not (p.owner_id = me or exists (select 1 from public.project_members where project_id = p.id and uid = me and role in ('admin', 'member'))) then
    raise exception 'Only the project''s team can ask for this.' using errcode = '42501';
  end if;
  if c.owner_id = me then raise exception 'You teach this class, so you can''t ask yourself.' using errcode = 'P0001'; end if;
  addr := public.class_professor_email(c.id);
  if addr is null then raise exception 'Your professor hasn''t confirmed their email on Brazework yet, so they can''t be asked.' using errcode = 'P0001'; end if;
  if public.on_project_team(p.id, c.owner_id) then raise exception 'Your professor is on this project''s team, so they can''t sign it.' using errcode = 'P0001'; end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  if char_length(txt) < 40 then raise exception 'Say what you''ll build in a few sentences, so they know what they''re signing.' using errcode = 'P0001'; end if;
  if char_length(txt) > 2000 then raise exception 'Keep the plan under 2,000 characters.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.class_plans where project_id = p.id and class_id = c.id and state = 'signed') then
    raise exception 'Your plan is signed already.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.class_plans where project_id = p.id and class_id = c.id and state = 'asked' and expires_at > now()) then
    raise exception 'You''ve asked already. Wait for them to answer.' using errcode = 'P0001';
  end if;
  -- The same 10 asks a week as asking someone to sign a milestone (vouches.sql), counted together.
  if (select count(*) from public.milestone_vouches where requested_by = me and created_at > now() - interval '7 days')
     + (select count(*) from public.class_plans where requested_by = me and created_at > now() - interval '7 days') >= 10 then
    raise exception 'You''ve sent 10 asks this week. Try again in a few days.' using errcode = 'P0001';
  end if;
  update public.class_plans set state = 'expired' where project_id = p.id and state = 'asked' and expires_at <= now();
  insert into public.class_plans (project_id, class_id, requested_by, signer_id, email, title, plan, token_hash)
  values (p.id, c.id, me, c.owner_id, addr, left(p.title, 120), txt, p_token_hash) returning id into new_id;
  return new_id;
end $$;

-- What the person with the link sees: the plan as it was asked, whose and for which class. Nothing if
-- the link is unknown.
create or replace function public.class_plan_preview(p_token_hash text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v public.class_plans; c public.communities; who public.profiles;
begin
  if coalesce(p_token_hash, '') !~ '^[0-9a-f]{64}$' then return null; end if;
  select * into v from public.class_plans where token_hash = p_token_hash;
  if v.id is null then return null; end if;
  select * into c from public.communities where id = v.class_id;
  select * into who from public.profiles where id = v.requested_by;
  return jsonb_build_object(
    'state', case when v.state = 'asked' and v.expires_at <= now() then 'expired'
                  when v.state = 'asked' and public.class_professor_email(v.class_id) is distinct from lower(v.email) then 'withdrawn'
                  else v.state end,
    'email', v.email,
    'member', btrim(coalesce(who.first_name, '') || ' ' || coalesce(who.last_name, '')),
    'project', v.title, 'plan', v.plan,
    'class', coalesce(c.name, ''), 'course', coalesce(c.course, ''), 'term', coalesce(c.term, ''),
    'signer', v.signer_name, 'signed_at', v.answered_at, 'expires_at', v.expires_at);
end $$;

-- The professor's answer, by the link. Signing puts their name, role and the date on the plan.
create or replace function public.answer_class_plan(p_token_hash text, p_sign boolean, p_name text, p_title text, p_note text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v public.class_plans;
  c public.communities;
  p public.projects;
  nm text := btrim(coalesce(p_name, ''));
  tt text := btrim(coalesce(p_title, ''));
  nt text := btrim(coalesce(p_note, ''));
begin
  if coalesce(p_token_hash, '') !~ '^[0-9a-f]{64}$' then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  select * into v from public.class_plans where token_hash = p_token_hash for update;
  if v.id is null then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  if v.state in ('signed', 'declined') then raise exception 'This link has already been used.' using errcode = 'P0001'; end if;
  if v.state <> 'asked' then raise exception 'This ask was closed. If they still need your signature, they can send a new one.' using errcode = 'P0001'; end if;
  if v.expires_at <= now() then raise exception 'This link has expired. Ask them to send a new one.' using errcode = 'P0001'; end if;
  -- Only the professor: the class's owner now, at the address the ask went to.
  if public.class_professor_email(v.class_id) is distinct from lower(v.email) then
    raise exception 'Only the class''s professor can sign this, and the class has a new one. Ask the team to send a new link.' using errcode = 'P0001';
  end if;
  select * into c from public.communities where id = v.class_id;
  select * into p from public.projects where id = v.project_id for update;
  if p.id is null or p.community_id is distinct from v.class_id then
    raise exception 'This project is no longer in the class.' using errcode = 'P0001';
  end if;

  if not coalesce(p_sign, false) then
    update public.class_plans set state = 'declined', answered_at = now(), note = left(nt, 600) where id = v.id;
    insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, community_id, community_name, snippet, project_id)
    select distinct u, null::uuid, 'Your professor', '', 'plan_declined', c.id, c.name, left(p.title, 140), p.id
      from unnest(array[v.requested_by, p.owner_id]) u where u is not null;
    return 'declined';
  end if;

  if char_length(nm) not between 2 and 80 or nm ~ '[<>]' then raise exception 'Add your name.' using errcode = 'P0001'; end if;
  if char_length(tt) > 80 or tt ~ '[<>]' then raise exception 'Keep your role short.' using errcode = 'P0001'; end if;
  if char_length(nt) > 600 then raise exception 'Keep your note under 600 characters.' using errcode = 'P0001'; end if;
  update public.class_plans set state = 'signed', signer_name = nm, signer_title = tt, note = nt, answered_at = now() where id = v.id;
  update public.class_plans set state = 'withdrawn' where project_id = v.project_id and id <> v.id and state = 'asked';
  -- The team hears it: whoever asked, the owner and the teammates who build it.
  insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, community_id, community_name, snippet, project_id)
  select distinct u, null::uuid, nm, '', 'plan_signed', c.id, c.name, left(p.title, 140), p.id
    from (select v.requested_by as u union select p.owner_id
          union select pm.uid from public.project_members pm where pm.project_id = p.id and pm.role in ('admin', 'member')) t
   where u is not null;
  return 'signed';
end $$;

-- ---------- 2. The result, at the end ----------
alter table public.milestone_vouches add column if not exists class_id text references public.communities (id) on delete set null;
create index if not exists milestone_vouches_class_idx on public.milestone_vouches (class_id) where class_id is not null;
grant select (class_id) on public.milestone_vouches to authenticated;

-- An ask to sign one result, addressed to the class's professor: request_vouch with every rule it has
-- (your own milestone, waiting for proof, with evidence, nobody on the team, 3 open asks, 10 a week),
-- marked as the class's. The milestone must be logged on the class, so it counts where the class's work
-- counts (the class page, the school's numbers, the export).
create or replace function public.request_class_result(p_milestone text, p_token_hash text) returns bigint
language plpgsql security definer set search_path = public as $$
declare m public.milestones; p public.projects; c public.communities; addr text; new_id bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into m from public.milestones where id = p_milestone;
  if m.id is null or m.owner_id <> auth.uid() then raise exception 'You can only ask about your own milestones.' using errcode = '42501'; end if;
  select * into p from public.projects where id = m.project_id;
  select * into c from public.communities where id = p.community_id and type = 'class';
  if c.id is null then raise exception 'Only a class project asks its professor to sign the result.' using errcode = 'P0001'; end if;
  if m.community_id is distinct from c.id then raise exception 'Log it on the class first, so it counts for the class.' using errcode = 'P0001'; end if;
  if c.owner_id = auth.uid() then raise exception 'You teach this class, so you can''t ask yourself.' using errcode = 'P0001'; end if;
  addr := public.class_professor_email(c.id);
  if addr is null then raise exception 'Your professor hasn''t confirmed their email on Brazework yet, so they can''t be asked.' using errcode = 'P0001'; end if;
  new_id := public.request_vouch(m.id, addr, 'professor', p_token_hash);
  update public.milestone_vouches set class_id = c.id where id = new_id;
  return new_id;
end $$;

-- answer_vouch_row as in personal-email-signers.sql, with two changes for a class's ask (class_id set):
-- only the class's professor signs it (the ask's address must still be the professor's), and those
-- signatures neither count toward nor stop at the 8-a-month cap per address.
create or replace function public.answer_vouch_row(p_id bigint, p_vouch boolean, p_name text, p_title text, p_saw text, p_knows_from text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v public.milestone_vouches;
  m public.milestones;
  nm text := btrim(coalesce(p_name, ''));
  tt text := btrim(coalesce(p_title, ''));
  sw text := btrim(coalesce(p_saw, ''));
  kf text := btrim(coalesce(p_knows_from, ''));
  label text;
  tail text;
begin
  select * into v from public.milestone_vouches where id = p_id for update;
  if v.id is null then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  if v.state <> 'asked' then raise exception 'This link has already been used.' using errcode = 'P0001'; end if;
  if v.expires_at <= now() then
    update public.milestone_vouches set state = 'expired' where id = v.id;
    raise exception 'This link has expired. Ask them to send a new one.' using errcode = 'P0001';
  end if;
  if v.class_id is not null and public.class_professor_email(v.class_id) is distinct from lower(v.email) then
    raise exception 'Only the class''s professor can sign this, and the class has a new one. Ask the team to send a new link.' using errcode = 'P0001';
  end if;
  select * into m from public.milestones where id = v.milestone_id for update;
  if m.id is null then raise exception 'That milestone no longer exists.' using errcode = 'P0001'; end if;

  if not p_vouch then
    update public.milestone_vouches set state = 'declined', answered_at = now() where id = v.id;
    insert into public.verification_events (milestone_id, community_id, actor_id, actor_role, action, note)
    values (m.id, m.community_id, null, v.relationship, 'vouch_declined', split_part(v.email, '@', 2));
    insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, community_id, community_name, snippet)
    values (m.owner_id, null, 'Someone at ' || split_part(v.email, '@', 2), '', 'milestone_declined', m.community_id, '', left(m.title, 140));
    return 'declined';
  end if;

  if char_length(nm) not between 2 and 80 or nm ~ '[<>]' then raise exception 'Add your name.' using errcode = 'P0001'; end if;
  if char_length(tt) > 80 or tt ~ '[<>]' then raise exception 'Keep your role short.' using errcode = 'P0001'; end if;
  if char_length(sw) not between 20 and 600 then raise exception 'Say what you saw them do, in a sentence or two.' using errcode = 'P0001'; end if;
  if char_length(kf) not between 3 and 300 then raise exception 'Say how you know their work.' using errcode = 'P0001'; end if;
  if m.status not in ('draft', 'pending') then raise exception 'This milestone isn''t waiting for proof any more.' using errcode = 'P0001'; end if;
  if v.class_id is null and (select count(*) from public.milestone_vouches where lower(email) = lower(v.email) and state = 'vouched'
                              and class_id is null and answered_at > now() - interval '30 days') >= 8 then
    raise exception 'This address has vouched 8 times this month, which is the limit.' using errcode = 'P0001';
  end if;

  tail := ' · ' || split_part(v.email, '@', 2) || case public.vouch_email_kind(v.email)
    when 'work' then ' (company not verified)'
    when 'personal' then ' (personal email)'
    else '' end;
  label := left(left(nm || case when tt <> '' then ', ' || tt else '' end, greatest(2, 160 - char_length(tail))) || tail, 160);
  update public.milestone_vouches set state = 'vouched', voucher_name = nm, voucher_title = tt, saw = sw, knows_from = kf, answered_at = now() where id = v.id;
  update public.milestone_vouches set state = 'withdrawn' where milestone_id = m.id and id <> v.id and state = 'asked';
  update public.milestones set status = 'verified', reviewer_id = null, reviewer_name = nm, reviewer_role = v.relationship,
    vouched_by = label, review_note = left(sw, 300), reviewed_at = now() where id = m.id;
  insert into public.verification_events (milestone_id, community_id, actor_id, actor_role, action, note)
  values (m.id, m.community_id, null, v.relationship, 'vouched', label);
  insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, community_id, community_name, snippet)
  values (m.owner_id, null, nm, '', 'milestone_verified', m.community_id, '', left(m.title, 140));
  return 'vouched';
end $$;

-- vouch_preview as in capstone-sponsors.sql, plus 'class': the class a professor's end-of-project ask is
-- for, so the page says so.
create or replace function public.vouch_preview(p_token_hash text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v public.milestone_vouches := public.vouch_by_hash(p_token_hash); m public.milestones; p public.profiles; pr public.projects;
begin
  if v.id is null then return null; end if;
  select * into m from public.milestones where id = v.milestone_id;
  if v.relationship = 'sponsor' and m.private then
    return jsonb_build_object('state', 'withdrawn', 'email', v.email, 'relationship', v.relationship, 'member', '', 'project', '',
      'title', '', 'detail', '', 'evidence', '', 'evidence_items', '[]'::jsonb, 'achieved_on', null, 'expires_at', v.expires_at);
  end if;
  select * into p from public.profiles where id = v.requested_by;
  select * into pr from public.projects where id = m.project_id;
  return jsonb_build_object(
    'state', case when v.state = 'asked' and v.expires_at <= now() then 'expired' else v.state end,
    'email', v.email, 'relationship', v.relationship,
    'member', btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')),
    'project', coalesce(pr.title, ''),
    'title', m.title, 'detail', m.detail, 'evidence', m.evidence, 'evidence_items', m.evidence_items,
    'achieved_on', m.achieved_on, 'expires_at', v.expires_at,
    'class', case when v.class_id is not null then (select c.name from public.communities c where c.id = v.class_id) end);
end $$;

-- ---------- 3. Where both signatures show ----------
-- The project page: the plan and the result, for anyone who can read the project. A result its student
-- keeps private reads "Private milestone" to anyone but its student and the class's faculty.
create or replace function public.class_signoffs(p_project text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.projects; c public.communities; pl public.class_plans; faculty boolean; team boolean;
begin
  if me is null or not public.is_member() then return null; end if;
  select * into p from public.projects where id = p_project;
  if p.id is null or not public.can_read_project(p.id) then return null; end if;
  select * into c from public.communities where id = p.community_id and type = 'class';
  if c.id is null then return null; end if;
  faculty := public.my_rank(c.id) >= 3;
  team := p.owner_id = me or exists (select 1 from public.project_members where project_id = p.id and uid = me and role in ('admin', 'member'));
  select * into pl from public.class_plans where project_id = p.id and class_id = c.id
   order by (state = 'signed') desc, id desc limit 1;
  return jsonb_build_object(
    'class', jsonb_build_object('id', c.id, 'name', c.name, 'course', c.course, 'term', c.term),
    'professor', (select btrim(coalesce(first_name, '') || ' ' || coalesce(last_name, '')) from public.profiles where id = c.owner_id),
    'team', team and c.owner_id <> me,
    'faculty', faculty,
    'plan', case when pl.id is null then null else jsonb_build_object(
      'state', case when pl.state = 'asked' and pl.expires_at <= now() then 'expired' else pl.state end,
      'asked_at', pl.created_at, 'expires_at', pl.expires_at, 'title', pl.title, 'plan', pl.plan,
      'signer', pl.signer_name, 'signer_title', pl.signer_title, 'signed_at', pl.answered_at, 'note', pl.note) end,
    'result', (
      select jsonb_build_object(
        'signed', count(*) filter (where v.state = 'vouched'),
        'waiting', count(*) filter (where v.state = 'asked' and v.expires_at > now() and m.status in ('draft', 'pending')),
        'signer', (array_agg(v.voucher_name order by v.answered_at desc) filter (where v.state = 'vouched'))[1],
        'signed_at', max(v.answered_at) filter (where v.state = 'vouched'),
        'items', coalesce(jsonb_agg(jsonb_build_object(
                   'title', case when m.owner_id = me or faculty or not m.private then m.title else 'Private milestone' end,
                   'private', m.private, 'signed_at', v.answered_at) order by v.answered_at) filter (where v.state = 'vouched'), '[]'::jsonb),
        -- Your own results already waiting on a class ask, so the form doesn't offer them twice.
        'asked', coalesce(jsonb_agg(m.id) filter (where v.state = 'asked' and v.expires_at > now() and m.owner_id = me), '[]'::jsonb))
        from public.milestone_vouches v join public.milestones m on m.id = v.milestone_id
       where v.class_id = c.id and m.project_id = p.id));
end $$;

-- The class page: each project the reader can read, with both signatures. The class's members and its
-- school's admins may ask; a project the reader can't read isn't listed.
create or replace function public.class_signoff_board(p_cid text)
returns table (project_id text, project text, plan_state text, plan_signer text, plan_signed_at timestamptz,
               results_signed integer, results_waiting integer, result_signer text, result_signed_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not exists (select 1 from public.communities c where c.id = p_cid and c.type = 'class'
                 and (public.my_rank(c.id) >= 1 or public.runs_school(c.school_domain))) then
    raise exception 'Only the class and its school see this.' using errcode = '42501';
  end if;
  return query
    select p.id, p.title,
           case when pl.id is null then 'none' when pl.state = 'asked' and pl.expires_at <= now() then 'expired' else pl.state end,
           coalesce(pl.signer_name, ''), case when pl.state = 'signed' then pl.answered_at end,
           coalesce(r.signed, 0)::int, coalesce(r.waiting, 0)::int, coalesce(r.signer, ''), r.signed_at
      from public.projects p
      left join lateral (select * from public.class_plans x where x.project_id = p.id and x.class_id = p_cid
                          order by (x.state = 'signed') desc, x.id desc limit 1) pl on true
      left join lateral (select count(*) filter (where v.state = 'vouched') as signed,
                                count(*) filter (where v.state = 'asked' and v.expires_at > now() and m.status in ('draft', 'pending')) as waiting,
                                (array_agg(v.voucher_name order by v.answered_at desc) filter (where v.state = 'vouched'))[1] as signer,
                                max(v.answered_at) filter (where v.state = 'vouched') as signed_at
                           from public.milestone_vouches v join public.milestones m on m.id = v.milestone_id
                          where v.class_id = p_cid and m.project_id = p.id) r on true
     where p.community_id = p_cid and public.can_read_project(p.id)
     order by p.title;
end $$;

-- The school's numbers (school-portal.sql), plus how many class projects have a signed plan and how many
-- were signed at the end (results_signed: projects with at least one result signed by the professor).
create or replace function public.school_overview(p_domain text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d text := lower(p_domain); r jsonb;
begin
  if not public.runs_school(d) then raise exception 'Only your school''s admins see this.' using errcode = '42501'; end if;
  with clubs as (select community_id id from public.club_school_links where school_domain = d and status = 'verified'),
       classes as (select id, term from public.communities where type = 'class' and school_domain = d),
       plans as (select distinct cp.project_id, cp.class_id from public.class_plans cp join public.projects p on p.id = cp.project_id and p.community_id = cp.class_id
                  where cp.state = 'signed' and cp.class_id in (select id from classes)),
       ends as (select distinct m.project_id, v.class_id from public.milestone_vouches v join public.milestones m on m.id = v.milestone_id
                 where v.state = 'vouched' and v.class_id in (select id from classes))
  select jsonb_build_object(
    'students', (select count(*) from auth.users u where u.email_confirmed_at is not null
                  and (split_part(lower(u.email), '@', 2) = d or right(split_part(lower(u.email), '@', 2), char_length(d) + 1) = '.' || d)),
    'faculty', (select count(*) from public.school_faculty where domain = d),
    'classes', (select count(*) from classes),
    'class_projects', (select count(*) from public.projects p where p.community_id in (select id from classes)),
    'verified_in_classes', (select count(*) from public.milestones m where m.status = 'verified' and m.community_id in (select id from classes)),
    'verified_in_clubs', (select count(*) from public.milestones m where m.status = 'verified' and m.community_id in (select id from clubs)),
    'clubs', (select count(*) from clubs),
    'active_clubs', (select count(distinct m.community_id) from public.milestones m where m.community_id in (select id from clubs) and m.created_at > now() - interval '30 days'),
    'plans_signed', (select count(*) from plans),
    'results_signed', (select count(*) from ends),
    'by_class', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'term', c.term, 'members', c.member_count,
                   'projects', (select count(*) from public.projects p where p.community_id = c.id),
                   'verified', (select count(*) from public.milestones m where m.community_id = c.id and m.status = 'verified'),
                   'plans_signed', (select count(*) from plans where plans.class_id = c.id),
                   'results_signed', (select count(*) from ends where ends.class_id = c.id))
                   order by c.term desc, c.name)
                 from public.communities c where c.type = 'class' and c.school_domain = d), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- The evidence export (school-showcase.sql), with a last column, signoff: 'plan' for a professor's
-- signed plan (one row each, "Project plan", the plan as signed in the detail), 'result' for a result
-- the professor signed at the end, '' for everything else. A milestone its student keeps private is
-- still "Private milestone". The return type changes, so it's dropped and made again in this step; the
-- live app reads the columns it knows by name and is unaffected by the new one.
drop function if exists public.school_evidence(text);
create function public.school_evidence(p_domain text) returns table (
  student text, project text, milestone text, detail text, setting text, term text, verified_by text, verifier_role text,
  verified_on date, evidence text, milestone_id text, signoff text)
language plpgsql stable security definer set search_path = public as $$
declare d text := lower(p_domain);
begin
  if not public.runs_school(d) then raise exception 'Only your school''s admins see this.' using errcode = '42501'; end if;
  return query
    select * from (
      select btrim(pr.first_name || ' ' || pr.last_name),
             case when m.private then '' else p.title end,
             case when m.private then 'Private milestone' else m.title end,
             case when m.private then '' else m.detail end,
             c.name, c.term, m.reviewer_name, m.reviewer_role, m.reviewed_at::date,
             case when m.private then ''
                  else coalesce(nullif(m.evidence, ''), case when jsonb_array_length(m.evidence_items) > 0 then jsonb_array_length(m.evidence_items) || ' attached' else '' end) end,
             case when m.private then null else m.id end,
             case when c.type = 'class' and exists (select 1 from public.milestone_vouches v where v.milestone_id = m.id and v.state = 'vouched' and v.class_id = c.id)
                  then 'result' else '' end
        from public.milestones m join public.communities c on c.id = m.community_id
        join public.projects p on p.id = m.project_id join public.profiles pr on pr.id = m.owner_id
       where m.status = 'verified'
         and ((c.type = 'class' and c.school_domain = d)
              or c.id in (select community_id from public.club_school_links where school_domain = d and status = 'verified'))
      union all
      select btrim(pr.first_name || ' ' || pr.last_name), p.title, 'Project plan', cp.plan,
             c.name, c.term, cp.signer_name, 'professor', cp.answered_at::date, '', null::text, 'plan'
        from public.class_plans cp
        join public.communities c on c.id = cp.class_id and c.type = 'class' and c.school_domain = d
        join public.projects p on p.id = cp.project_id and p.community_id = cp.class_id
        join public.profiles pr on pr.id = p.owner_id
       where cp.state = 'signed'
    ) x
    order by 9 desc nulls last
    limit 5000;
end $$;

-- The public showcase (school-showcase.sql), plus: each item says 'signoff': 'result' when the class's
-- professor signed it at the end, and 'plans' lists public class projects whose plan the professor signed
-- (the project, its owner, the class, who signed and when; never the plan itself).
create or replace function public.public_school_showcase(p_domain text) returns jsonb
language sql stable security definer set search_path = public as $$
  with d as (select lower(btrim(p_domain)) as d),
  school as (
    select o.domain, o.name
      from public.organizations o, d
     where o.domain = d.d and o.type = 'school' and o.official and o.verification_status = 'verified'
       and exists (select 1 from public.school_admins a where a.domain = o.domain and a.unit_id is null and a.role = 'admin')
     limit 1),
  settings as (
    select c.id, c.name, c.term, 'class'::text as kind from public.communities c, school s
     where c.type = 'class' and c.school_domain = s.domain
    union
    select c.id, c.name, c.term, 'club' from public.communities c
      join public.club_school_links l on l.community_id = c.id
      join school s on s.domain = l.school_domain
     where l.status = 'verified'),
  shown as (
    select m.id, m.title, m.reviewed_at, m.reviewer_name, m.reviewer_role, m.owner_id,
           p.title as project, st.id as setting_id, st.name as setting, st.term, st.kind,
           btrim(pr.first_name || ' ' || pr.last_name) as student,
           case when st.kind = 'class' and exists (select 1 from public.milestone_vouches v where v.milestone_id = m.id and v.state = 'vouched' and v.class_id = st.id)
                then 'result' else '' end as signoff
      from public.milestones m
      join public.projects p on p.id = m.project_id
      join settings st on st.id = m.community_id
      join public.profiles pr on pr.id = m.owner_id
     where m.status = 'verified' and not m.private and not p.private),
  plans as (
    select p.id as project_id, p.title as project, btrim(pr.first_name || ' ' || pr.last_name) as student,
           st.name as setting, st.term, cp.signer_name as signer, cp.answered_at as signed_at
      from public.class_plans cp
      join settings st on st.id = cp.class_id and st.kind = 'class'
      join public.projects p on p.id = cp.project_id and p.community_id = cp.class_id
      join public.profiles pr on pr.id = p.owner_id
     where cp.state = 'signed' and not p.private)
  select case when not exists (select 1 from school) then null else jsonb_build_object(
    'school', (select name from school),
    'domain', (select domain from school),
    'signed', (select count(*) from shown),
    'students', (select count(distinct owner_id) from shown),
    'projects', (select count(distinct project) from shown),
    'settings', coalesce((select jsonb_agg(jsonb_build_object('name', x.setting, 'term', x.term, 'kind', x.kind, 'signed', x.n) order by x.n desc, x.setting)
                            from (select setting, term, kind, count(*) as n from shown group by setting_id, setting, term, kind) x), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
                         'id', s.id, 'title', s.title, 'project', s.project, 'student', s.student,
                         'setting', s.setting, 'term', s.term, 'kind', s.kind,
                         'signer', s.reviewer_name, 'signer_role', s.reviewer_role, 'signed_at', s.reviewed_at, 'signoff', s.signoff)
                         order by s.reviewed_at desc nulls last)
                       from (select * from shown order by reviewed_at desc nulls last limit 120) s), '[]'::jsonb),
    'plans_signed', (select count(*) from plans),
    'plans', coalesce((select jsonb_agg(jsonb_build_object('project', x.project, 'student', x.student, 'setting', x.setting, 'term', x.term,
                         'signer', x.signer, 'signed_at', x.signed_at) order by x.signed_at desc nulls last)
                       from (select * from plans order by signed_at desc nulls last limit 60) x), '[]'::jsonb)
  ) end
$$;

-- ---------- Notifications: the plan was signed, or declined ----------
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'like', 'comment', 'follow', 'connect_request', 'connect_accepted', 'community_request', 'community_approved',
  'milestone_request', 'milestone_verified', 'milestone_declined', 'mention', 'company_view', 'proof_shared',
  'school_club_waiting', 'school_club_decided', 'sponsor_message', 'plan_signed', 'plan_declined'));

-- ---------- So the app (and the health check) can tell this step has run ----------
create or replace function public.class_signoffs_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

-- Supabase grants new functions to anon and authenticated by name, so each is revoked by name.
revoke execute on function public.class_professor_email(text), public.class_ask_recipient(text) from public, anon, authenticated;
grant execute on function public.class_ask_recipient(text) to service_role;
revoke execute on function public.request_class_plan(text, text, text), public.request_class_result(text, text),
  public.class_signoffs(text), public.class_signoff_board(text), public.school_overview(text), public.school_evidence(text) from public, anon;
grant execute on function public.request_class_plan(text, text, text), public.request_class_result(text, text),
  public.class_signoffs(text), public.class_signoff_board(text), public.school_overview(text), public.school_evidence(text),
  public.class_signoffs_ready() to authenticated;
-- The plan's page is opened signed out: the link (its hash) is the only way in, as for a vouch link.
revoke execute on function public.class_plan_preview(text), public.answer_class_plan(text, boolean, text, text, text) from public;
grant execute on function public.class_plan_preview(text), public.answer_class_plan(text, boolean, text, text, text) to anon, authenticated;
revoke execute on function public.answer_vouch_row(bigint, boolean, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.public_school_showcase(text) from public;
grant execute on function public.public_school_showcase(text) to anon, authenticated;
revoke execute on function public.class_signoffs_ready() from public, anon;
