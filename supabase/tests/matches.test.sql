-- Tests for supabase/matches.sql: nobody is found until they ask to be, a company sees only signed public work, and a chat and
-- an email address come only after a yes.
\set QUIET on
begin;
select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select id as cara from auth.users where email = 'cara@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.josh', :'josh', false), set_config('t.cara', :'cara', false);
create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', case when who = '' then '' else current_setting('t.' || who) end, true); end $$;
create function t.refused(call text, state text, what text) returns void language plpgsql as $$
begin
  execute call;
  raise exception using errcode = 'ZZ001', message = 'allowed'; -- its own code, so it can't pass for the refusal
exception when others then
  if sqlstate = state then raise notice 'ok: %', what; else raise exception 'FAILED: % (got %: %)', what, sqlstate, sqlerrm; end if;
end $$;
create function t.h(need uuid) returns uuid language sql security definer as $$ select public.match_handle(need, current_setting('t.ben')::uuid) $$;
create function t.r(need uuid, id text) returns text language sql security definer as $$ select public.result_handle(need, current_setting('t.ben')::uuid, id) $$;
grant usage on schema t to authenticated, anon;
grant execute on all functions in schema t to authenticated, anon;
delete from public.company_needs; delete from public.match_settings; delete from public.conversations where user_a = :'ben' or user_b = :'ben';
alter table public.milestones disable trigger user;
insert into public.projects (id, owner_id, title, summary, status, private) values ('mt-a', :'ben', 'Lead', 'x', 'in_progress', false);
insert into public.milestones (id, project_id, owner_id, title, achieved_on, status, vouched_by, private) values
  ('mt-ok', 'mt-a', :'ben', 'Signed', current_date, 'verified', 'Dana Ruiz', false), ('mt-priv', 'mt-a', :'ben', 'Private one', current_date, 'verified', 'Dana Ruiz', true), ('mt-wait', 'mt-a', :'ben', 'Waiting one', current_date, 'pending', '', false);
alter table public.milestones enable trigger user;
create table t.v (k text primary key, v text); grant all on t.v to authenticated;
insert into t.v select 'org', a.org_id from public.organization_admins a join public.organizations o on o.id = a.org_id where a.uid = :'cara' and o.type = 'company' and o.verification_status = 'verified' limit 1;
-- Their hiring fee is agreed already (hiring-loop.sql), where that step exists.
do $$ begin if to_regclass('public.hire_terms') is not null then insert into public.hire_terms (org_id, agreed_name, agreed_role, fee_first, fee_experienced, lines) select v, 'Cara', 'Lead', 3000, 5000, '[]' from t.v where k = 'org' on conflict do nothing; end if; end $$;
create function t.g(x text) returns text language sql as $$ select v from t.v where k = x $$;

select t.as_('cara'); set local role authenticated;
insert into t.v select 'need', public.create_need(t.g('org'), 'Test stand', 'We are building a test stand for a small engine.', 'mechanical', array['load cells', ' ', 'machining'], 'Boston')::text;
select t.ok((select needs = '["load cells", "machining"]' from public.org_needs(t.g('org'))), 'a company says what it needs');
select t.ok(not exists (select 1 from public.match_pool(t.g('need')::uuid) where uid = t.h(t.g('need')::uuid) or results::text ~ 'Signed'), 'nobody is found until they ask to be');
select t.refused($$ select public.ask_match(t.g('need')::uuid, t.h(t.g('need')::uuid), 'Hi', array[t.r(t.g('need')::uuid, 'mt-ok')]) $$, 'P0001', 'and nobody is asked either');
select t.as_('ben');
select t.refused($$ select public.create_need(t.g('org'), 'Mine now', 'Something long enough to be allowed.', 'mechanical', array['x'], '') $$, '42501', 'only the company speaks for itself');
select t.refused($$ select * from public.match_pool(t.g('need')::uuid) $$, '42501', 'members can''t read a company''s matches');
select t.ok((select count(*) = 0 from public.open_needs()), 'needs show only to people who asked to be found');
select public.set_findable(true);
select t.ok((select count(*) >= 1 from public.open_needs()), 'and then they do');
select t.as_('cara');
select t.ok((select results @> jsonb_build_array(jsonb_build_object('id', t.r(t.g('need')::uuid, 'mt-ok'), 'title', 'Signed')) and not results::text ~ 'mt-priv|mt-wait|Private one|Waiting one' from public.match_pool(t.g('need')::uuid) where uid = t.h(t.g('need')::uuid)), 'a company sees signed, public work only');
select t.ok(public.match_email(t.g('need')::uuid, current_setting('t.ben')::uuid) is null, 'no email address before a yes');
select t.refused($$ select public.ask_match(t.g('need')::uuid, t.h(t.g('need')::uuid), 'Hi', array[t.r(t.g('need')::uuid, 'mt-priv')]) $$, 'P0001', 'the reason has to be work they can see');
select public.ask_match(t.g('need')::uuid, t.h(t.g('need')::uuid), 'Can we talk?', array[t.r(t.g('need')::uuid, 'mt-ok')]);
select t.refused($$ select public.ask_match(t.g('need')::uuid, t.h(t.g('need')::uuid), 'Again', array[t.r(t.g('need')::uuid, 'mt-ok')]) $$, 'P0001', 'asked once');
select t.refused($$ select public.answer_match((select id from public.my_match_asks() limit 1), true) $$, '42501', 'a company can''t answer for them');
select t.refused($$ select * from public.match_asks $$, '42501', 'the tables are closed');
select t.as_('ben');
insert into t.v select 'ask', id::text from public.my_match_asks() where state = 'asked' limit 1;
select t.ok(public.answer_match(t.g('ask')::uuid, true) is not null, 'a yes opens a chat');
select t.ok((select count(*) = 1 from public.messages where body like 'Yes, let''s talk about%'), 'with their yes as its first message');
select t.refused($$ select public.answer_match(t.g('ask')::uuid, false) $$, 'P0001', 'answered once');
select t.as_('cara');
select t.ok(public.match_email(t.g('need')::uuid, current_setting('t.ben')::uuid) = 'ben@forge.test', 'and gives an address to write to');
select t.as_('josh');
select t.ok(public.match_email(t.g('need')::uuid, current_setting('t.ben')::uuid) is null, 'to that company only');
select t.as_('ben'); select public.set_findable(false); select t.as_('cara');
select t.ok(not exists (select 1 from public.match_pool(t.g('need')::uuid) where uid = t.h(t.g('need')::uuid) or results::text ~ 'Signed'), 'turning it off takes them out at once');
rollback;
\echo 'matches tests: all passed'
