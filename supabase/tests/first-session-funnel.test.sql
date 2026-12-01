-- Tests for supabase/first-session-funnel.sql (step 116): how far new members get, on the admin page.
-- Runs in one transaction and rolls back. Needs the e2e seed (Maya is a Brazework admin; Ben is a
-- member). Four new members, each stopping at a different step, and each count is checked by what
-- they add to it.
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.maya', :'maya', false);

create schema t;
grant usage on schema t to authenticated;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create table t.snap (k text primary key, v jsonb);
grant all on t.snap to authenticated;
grant execute on all functions in schema t to authenticated;
-- How much one count moved: after minus before, in a cohort ('all' or 'recent').
create function t.moved(cohort text, field text) returns int language sql as $$
  select (select (v->cohort->>field)::int from t.snap where k = 'after') - (select (v->cohort->>field)::int from t.snap where k = 'before') $$;

-- ---------- Only Brazework admins ----------
select t.as_('ben'); set local role authenticated;
do $$ begin
  perform public.admin_first_session();
  raise exception 'FAILED: a member read the first-session numbers';
exception when insufficient_privilege then raise notice 'ok: a member can''t read the first-session numbers';
end $$;
select t.as_('maya');
insert into t.snap values ('before', public.admin_first_session());
reset role;

select t.ok((select v ? 'all' and v ? 'recent' and (v->>'recent_days')::int = 30 from t.snap where k = 'before'), 'both cohorts are there, the recent one 30 days');

-- ---------- Four new members ----------
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data) values
  (gen_random_uuid(), 'authenticated', 'authenticated', 'fs-only@forge.test', now(), '{"accountType": "student", "firstName": "Only", "lastName": "Signed", "birthday": "2005-01-01"}'),
  (gen_random_uuid(), 'authenticated', 'authenticated', 'fs-draft@forge.test', now(), '{"accountType": "student", "firstName": "Dee", "lastName": "Draft", "birthday": "2005-01-01"}'),
  (gen_random_uuid(), 'authenticated', 'authenticated', 'fs-asked@forge.test', now(), '{"accountType": "student", "firstName": "Ash", "lastName": "Asked", "birthday": "2005-01-01"}'),
  (gen_random_uuid(), 'authenticated', 'authenticated', 'fs-old@forge.test', now(), '{"accountType": "student", "firstName": "Olive", "lastName": "Old", "birthday": "2005-01-01"}');
select id as only_ from auth.users where email = 'fs-only@forge.test' \gset
select id as drafter from auth.users where email = 'fs-draft@forge.test' \gset
select id as asker from auth.users where email = 'fs-asked@forge.test' \gset
select id as old from auth.users where email = 'fs-old@forge.test' \gset
select t.ok((select count(*) = 4 from public.profiles where id in (:'only_', :'drafter', :'asker', :'old')), 'each new sign-up has a profile');

-- Inserted directly, so no trigger rewrites their dates or asks for evidence.
set local session_replication_role = replica;
-- Dee: a project and a draft milestone, both an hour after signing up. Nothing asked.
insert into public.projects (id, owner_id, title, summary, created_at) values ('fs-p-draft', :'drafter', 'A robot arm', 'A robot arm', now() + interval '1 hour');
insert into public.milestones (id, project_id, owner_id, title, status, created_at) values ('fs-m-draft', 'fs-p-draft', :'drafter', 'Arm moves', 'draft', now() + interval '1 hour');
-- Ash: a project, a milestone asked about by email on day one, and another signed by the club, made three days in.
insert into public.projects (id, owner_id, title, summary, created_at) values ('fs-p-ask', :'asker', 'A wind tunnel', 'A wind tunnel', now() + interval '2 hours');
insert into public.milestones (id, project_id, owner_id, title, status, created_at) values
  ('fs-m-ask', 'fs-p-ask', :'asker', 'Tunnel runs', 'pending', now() + interval '2 hours'),
  ('fs-m-signed', 'fs-p-ask', :'asker', 'Smoke test', 'verified', now() + interval '3 days');
insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash, created_at)
values ('fs-m-ask', :'asker', 'prof.lee@utexas.edu', 'professor', repeat('b', 64), now() + interval '3 hours');
-- A GitHub-backed result alone is never an ask.
insert into public.milestones (id, project_id, owner_id, title, status, created_at) values ('fs-m-logged', 'fs-p-draft', :'drafter', 'Backed by GitHub', 'logged', now() + interval '2 hours');
-- Olive: signed up 40 days ago and started a project two days later. Only in the 'all' cohort.
update public.profiles set created_at = now() - interval '40 days' where id = :'old';
insert into public.projects (id, owner_id, title, summary, created_at) values ('fs-p-old', :'old', 'A podcast', 'A podcast', now() - interval '38 days');
set local session_replication_role = origin;

select t.as_('maya'); set local role authenticated;
insert into t.snap values ('after', public.admin_first_session());
reset role;

select t.ok(t.moved('all', 'signed_up') = 4 and t.moved('recent', 'signed_up') = 3, 'four sign-ups in all, three of them in the last 30 days');
select t.ok(t.moved('all', 'project') = 3 and t.moved('recent', 'project') = 2, 'three started a project; the old member only counts in all');
select t.ok(t.moved('all', 'project_1d') = 2, 'a project two days after signing up isn''t day one');
select t.ok(t.moved('all', 'milestone') = 2 and t.moved('all', 'milestone_1d') = 2, 'a draft counts as a milestone');
select t.ok(t.moved('all', 'asked') = 1 and t.moved('all', 'asked_1d') = 1, 'only the email ask counts as asked (not a draft, not a GitHub-backed result)');
select t.ok(t.moved('all', 'signed') = 1 and t.moved('recent', 'signed') = 1, 'a member with a verified milestone counts as signed');
select t.ok((select (v->'all'->>'asked')::int <= (v->'all'->>'milestone')::int and (v->'all'->>'milestone')::int <= (v->'all'->>'signed_up')::int from t.snap where k = 'after'),
  'each step counts no more members than signed up');

\echo 'first-session-funnel: all passed'
rollback;
