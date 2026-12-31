-- Tests for supabase/proof-seals.sql: nobody can write, read, change or remove a seal by hand; one is kept only for the
-- signature that stands; the check is only for public ones; deleting the work takes its seal with it.
\set QUIET on
begin;
select id as ben from auth.users where email = 'ben@forge.test' \gset
select set_config('t.ben', :'ben', false);
create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.refused(call text, state text, what text) returns void language plpgsql as $$
begin
  execute call;
  raise exception using errcode = 'ZZ001', message = 'allowed';
exception when others then
  if sqlstate = state then raise notice 'ok: %', what; else raise exception 'FAILED: % (got %: %)', what, sqlstate, sqlerrm; end if;
end $$;
grant usage on schema t to authenticated, anon, service_role;
grant execute on all functions in schema t to authenticated, anon, service_role;
insert into public.projects (id, owner_id, title, summary, status, private) values ('ps-a', :'ben', 'Open one', 'x', 'in_progress', false);
alter table public.milestones disable trigger user;
insert into public.milestones (id, project_id, owner_id, title, achieved_on, status, vouched_by, private, reviewed_at, evidence_items) values
  ('ps-ok', 'ps-a', :'ben', 'Signed', current_date, 'verified', 'Dana Ruiz', false, now() - interval '1 hour', jsonb_build_array(jsonb_build_object('type', 'link', 'url', 'https://example.com/a'), jsonb_build_object('type', 'link', 'url', 'https://example.com/later', 'after_signing', true))),
  ('ps-priv', 'ps-a', :'ben', 'Private', current_date, 'verified', 'Dana Ruiz', true, now() - interval '1 hour', '[]'),
  ('ps-wait', 'ps-a', :'ben', 'Waiting', current_date, 'pending', '', false, null, '[]');
alter table public.milestones enable trigger user;
create function t.sig() returns text language sql as $$ select repeat('A', 86) || '==' $$;
select t.ok((public.seal_facts('ps-ok') -> 'evidence') = '[{"url": "https://example.com/a", "type": "link"}]'::jsonb, 'a link added after signing isn''t part of what was signed');
create table t.f (k text primary key, v jsonb); grant all on t.f to service_role;
insert into t.f select x, public.seal_facts(x) from unnest(array['ps-ok', 'ps-priv']) x;

set local role service_role;
select t.ok((select count(*) from public.seals_due(200) d where d ->> 'milestone' in ('ps-ok', 'ps-priv')) = 2 and not exists (select 1 from public.seals_due(200) d where d ->> 'milestone' = 'ps-wait'), 'signed work is due, waiting work isn''t');
select t.ok(not public.save_seal('ps-ok', (select v || '{"title": "Other"}' from t.f where k = 'ps-ok'), '{"v":1}', t.sig(), repeat('a', 16)), 'facts that moved on aren''t sealed');
select t.ok(public.save_seal('ps-ok', (select v from t.f where k = 'ps-ok'), '{"v":1}', t.sig(), repeat('a', 16)), 'the standing signature is');
select t.ok(not public.save_seal('ps-ok', (select v from t.f where k = 'ps-ok'), '{"v":2}', t.sig(), repeat('a', 16)), 'and only once: a second never replaces the first');
select t.ok(public.save_seal('ps-priv', (select v from t.f where k = 'ps-priv'), '{"v":1}', t.sig(), repeat('a', 16)), 'private work is sealed too');
select t.ok(not public.save_seal('ps-wait', '{}', '{"v":1}', t.sig(), repeat('a', 16)), 'unsigned work is never sealed');
select t.ok(public.seal_check('ps-ok') ->> 'body' = '{"v":1}' and public.seal_check('ps-ok') -> 'now' ->> 'title' = 'Signed', 'a public signature can be checked');
select t.ok(public.seal_check('ps-priv') is null, 'a private one can''t be seen');
select t.refused($$ select * from public.proof_seals $$, '42501', 'not even the server reads the table straight');
reset role;
select t.refused($$ update public.proof_seals set body = '{"v":9}' where milestone_id = 'ps-ok' $$, '42501', 'nobody changes a seal, not even the database''s owner by accident');
select t.refused($$ delete from public.proof_seals where milestone_id = 'ps-ok' $$, '42501', 'or removes one');
set local role authenticated;
select t.refused($$ select * from public.proof_seals $$, '42501', 'members can''t read the table');
select t.refused($$ select public.seal_check('ps-ok') $$, '42501', 'or call the check around the page');
select t.refused($$ select public.save_seal('ps-ok', '{}', '{}', '', '') $$, '42501', 'or write a seal');
reset role; set local role anon;
select t.refused($$ select public.seals_due(5) $$, '42501', 'visitors can''t either');
reset role;
delete from public.projects where id = 'ps-a';
select t.ok(not exists (select 1 from public.proof_seals where milestone_id like 'ps-%'), 'deleting the work takes its seals with it');
rollback;
\echo 'proof-seals tests: all passed'
