-- Tests for supabase/career.sql: a plan and its introductions are the member's alone; an introduction carries only
-- their own signed, public work; opening its link is counted for others and never for them; one answer, no account;
-- totals for admins only, without test accounts. Runs in one transaction; rolls back.
\set QUIET on
begin;

select id as maya from auth.users where email = 'maya@forge.test' \gset
select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select set_config('t.maya', :'maya', false), set_config('t.ben', :'ben', false), set_config('t.josh', :'josh', false);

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
grant usage on schema t to authenticated, anon, service_role;
grant execute on all functions in schema t to authenticated, anon, service_role;

alter table public.milestones disable trigger user;
insert into public.projects (id, owner_id, title, summary, status) values ('ce-p', :'ben', 'Career test project', 'x', 'in_progress'), ('ce-j', :'josh', 'Josh project', 'x', 'in_progress');
insert into public.milestones (id, project_id, owner_id, title, achieved_on, status, reviewer_name, vouched_by, private) values
  ('ce-ok', 'ce-p', :'ben', 'Signed and public', current_date, 'verified', '', 'Dana Ruiz', false),
  ('ce-priv', 'ce-p', :'ben', 'Signed but private', current_date, 'verified', '', 'Dana Ruiz', true),
  ('ce-wait', 'ce-p', :'ben', 'Not signed', current_date, 'pending', '', '', false),
  ('ce-josh', 'ce-j', :'josh', 'Somebody else''s', current_date, 'verified', '', 'Dana Ruiz', false);
alter table public.milestones enable trigger user;
delete from public.career_intros; delete from public.career_plans; delete from public.notifications where user_id = :'ben';

select t.as_('ben'); set local role authenticated;
select t.refused($$ select public.save_career_plan('b', '{}', '[]') $$, 'P0001', 'no plan is kept before one was asked for');
select t.ok(public.take_career_plan(), 'the first plan today is allowed');
select t.ok(public.save_career_plan('b1', '{"asks":[]}', '[{"company":"Volt Systems","url":"https://volt.example/jobs","why":"w","note":"n","result":"ce-ok"},{"company":"Priv Co","result":"ce-priv"},{"company":"Wait Co","result":"ce-wait"},{"company":"Josh Co","result":"ce-josh"}]') = 1, 'only your own signed, public work goes in an introduction');
select t.refused($$ insert into public.career_intros (uid, milestone_id, company) values (auth.uid(), 'ce-ok', 'Direct') $$, '42501', 'introductions are written only through the functions');
reset role;
select id as iid, token as tok from public.career_intros where company = 'Volt Systems' \gset
select set_config('t.iid', :'iid', false), set_config('t.tok', :'tok', false);

select t.as_('josh'); set local role authenticated;
select t.ok((select count(*) from public.career_intros) = 0 and (select count(*) from public.career_plans) = 0, 'nobody else reads your plan or introductions');
select t.refused($$ select public.send_career_intro(current_setting('t.iid')::uuid, 'x') $$, 'P0001', 'nobody else sends yours');
select t.refused($$ select public.admin_demand() $$, '42501', 'totals are for admins');

select t.as_('ben');
select t.ok((public.career_intro_for(current_setting('t.tok')::uuid, 'ce-ok') ->> 'mine')::boolean, 'your own link knows it is yours');
select public.open_career_intro(current_setting('t.tok')::uuid);
select t.ok((select opens = 0 and state = 'draft' from public.career_intros), 'your own look is never counted');
select t.refused($$ select public.answer_career_intro(current_setting('t.tok')::uuid, true, 'Me', 'me@volt.example', '') $$, 'P0001', 'you cannot answer yourself');
select public.send_career_intro(current_setting('t.iid')::uuid, 'My own words');
select t.ok((select state = 'sent' and note = 'My own words' from public.career_intros), 'marked as sent, in your words');
select t.ok(public.save_career_plan('b2', '{"asks":[]}', '[{"company":"volt systems","result":"ce-ok"},{"company":"Arc Labs","result":"ce-ok"}]') = 1, 'a new plan keeps what was sent and does not repeat it');

reset role; select t.as_(''); set local role anon;
select t.ok(public.career_intro_for(current_setting('t.tok')::uuid, 'ce-priv') is null, 'a token goes with its own result only');
select t.ok(public.career_intro_for(gen_random_uuid(), 'ce-ok') is null, 'a made-up token says nothing');
select public.open_career_intro(current_setting('t.tok')::uuid); select public.open_career_intro(current_setting('t.tok')::uuid);
select t.refused($$ select public.answer_career_intro(current_setting('t.tok')::uuid, true, '', 'nope', '') $$, 'P0001', 'wanting to talk needs a name and an email');
select public.answer_career_intro(current_setting('t.tok')::uuid, true, 'Robin Vale', 'Robin@Volt.example', 'Can you come in?');
select t.refused($$ select public.answer_career_intro(current_setting('t.tok')::uuid, false, '', '', '') $$, 'P0001', 'one answer for each link');
select t.refused($$ select count(*) from public.career_intros $$, '42501', 'signed-out visitors read no introductions');
reset role;
select t.ok((select opens = 1 and state = 'yes' and answer_email = 'robin@volt.example' from public.career_intros where company = 'Volt Systems'), 'two looks in a row count once, and the answer is kept');
select t.ok((select count(*) from public.notifications where user_id = :'ben' and kind = 'intro_answered' and community_name = 'Volt Systems') = 1, 'the member hears about it');

select t.as_('ben'); set local role authenticated;
select public.drop_career_intro(current_setting('t.iid')::uuid);
select t.ok((select count(*) from public.career_intros where state = 'yes') = 1, 'an answer is never thrown away');
select t.ok(public.take_career_plan() and public.take_career_plan() and not public.take_career_plan(), 'three plans a day');
reset role;
insert into public.forge_admins (uid) select :'maya' where not exists (select 1 from public.forge_admins where uid = :'maya');
select t.as_('maya'); set local role authenticated;
select t.ok((public.admin_demand() ->> 'sent')::int = 0, 'test accounts never count as demand');
reset role;
rollback;
\echo 'career tests: all passed'
