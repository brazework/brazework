-- Tests for supabase/opportunities.sql: only a verified company's admin lists a role; a member answers it with
-- their own signed, public work, once; the company sees only what's still signed and public; a question to a
-- record never says who asked. Runs in one transaction; rolls back.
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

insert into public.organizations (id, type, name, domain, verification_status) values ('op-acme', 'company', 'Opening Test Company', 'acme-op.test', 'verified');
insert into public.organization_admins (org_id, uid) values ('op-acme', :'maya');
alter table public.milestones disable trigger user;
insert into public.projects (id, owner_id, title, summary, status) values ('op-p', :'ben', 'Opening test project', 'x', 'in_progress');
insert into public.milestones (id, project_id, owner_id, title, achieved_on, status, reviewer_name, vouched_by, private) values
  ('op-ok', 'op-p', :'ben', 'Signed and public', current_date, 'verified', '', 'Dana Ruiz', false),
  ('op-priv', 'op-p', :'ben', 'Signed but private', current_date, 'verified', '', 'Dana Ruiz', true),
  ('op-wait', 'op-p', :'ben', 'Not signed', current_date, 'pending', '', '', false);
alter table public.milestones enable trigger user;
delete from public.notifications where user_id in (:'ben', :'maya');
delete from public.record_questions where member_id = :'ben' or asker_id = :'josh';
delete from public.role_matches;

select t.as_('maya'); set local role authenticated;
select public.create_role('op-acme', 'Opening Engineer', 'electrical', '["Test fixtures"]') as r1 \gset
reset role; select t.as_('ben'); set local role authenticated;
select t.ok(not exists (select 1 from public.open_roles() where id = :'r1'), 'a role nobody listed stays the company''s own');
select t.refused(format('select public.set_role_listing(%L, true, '''', '''', ''job'')', :'r1'), '42501', 'a member can''t list a company''s role');
select t.refused(format('select public.send_role_proof(%L, '''', array[''op-ok''])', :'r1'), 'P0001', 'nothing can be sent to a role that isn''t listed');
reset role; select t.as_('maya'); set local role authenticated;
select public.set_role_listing(:'r1', true, 'Build rigs', 'Austin', 'job');
reset role; select t.as_('ben'); set local role authenticated;
select t.ok(exists (select 1 from public.open_roles() where id = :'r1' and about = 'Build rigs' and my_state is null), 'listed, every member sees it');
select t.refused(format('select public.send_role_proof(%L, '''', array[''op-priv'', ''op-wait''])', :'r1'), 'P0001', 'private or unsigned work can''t be sent');
select public.send_role_proof(:'r1', 'Hello', array['op-ok', 'op-priv', 'op-wait']);
select t.refused(format('select public.send_role_proof(%L, '''', array[''op-ok''])', :'r1'), 'P0001', 'one answer for each opening');
select t.refused(format('select * from public.role_proofs_for(%L)', :'r1'), '42501', 'a member can''t read who answered');
select t.refused('select * from public.role_proofs', '42501', 'nobody reads the table itself');
reset role; select t.as_('josh'); set local role authenticated;
select t.refused(format('select public.send_role_proof(%L, '''', array[''op-ok''])', :'r1'), 'P0001', 'someone else''s signed work can''t be sent as yours');
reset role;
select t.ok((select count(*) from public.notifications where user_id = :'maya' and kind = 'proof_sent' and role_id = :'r1') = 1, 'the company hears once');

select t.as_('maya'); set local role authenticated;
select id as rp from public.role_proofs_for(:'r1') \gset
select t.ok((select jsonb_array_length(results) = 1 and results -> 0 ->> 'id' = 'op-ok' and note = 'Hello' from public.role_proofs_for(:'r1')), 'the company sees the signed, public result and nothing else');
select public.move_role_proof(:'rp', 'seen'), public.move_role_proof(:'rp', 'talking'), public.move_role_proof(:'rp', 'seen');
select t.ok((select state from public.role_proofs_for(:'r1')) = 'talking', 'opening the page again never undoes an answer');
reset role;
select t.ok((select count(*) from public.notifications where user_id = :'ben' and kind = 'proof_answered') = 1, 'the member hears they want to talk');
update public.milestones set private = true where id = 'op-ok';
select t.as_('maya'); set local role authenticated;
select t.ok((select results from public.role_proofs_for(:'r1')) = '[]', 'made private since, the company stops seeing it');
reset role; select t.as_('ben'); set local role authenticated;
select t.refused(format('select public.move_role_proof(%L, ''closed'')', :'rp'), '42501', 'only the company answers');
select public.take_back_role_proof(:'r1');
reset role;
select t.ok(not exists (select 1 from public.role_proofs where id = :'rp'), 'the member can take it back');

-- Asking a record.
select t.as_('josh'); set local role authenticated;
select public.ask_record(:'ben', 'Have they done  stress analysis?') as q1 \gset
select public.settle_record_question(:'q1', 'no', 'a stress analysis'), public.settle_record_question(:'q1', 'yes', '');
select t.ok((select count(*) from public.my_open_questions()) = 0, 'the asker''s own list doesn''t get it');
select t.refused('select * from public.record_questions', '42501', 'who asked isn''t readable');
reset role; select t.as_('ben'); set local role authenticated;
select t.ok((select question = 'Have they done stress analysis?' and missing = 'a stress analysis' and found = 'no' from public.my_open_questions()), 'the member sees what wasn''t answered, settled once');
select id as oq from public.my_open_questions() \gset
reset role;
insert into public.message_blocks (blocker, blocked) values (:'ben', :'josh');
select t.as_('josh'); set local role authenticated;
select t.refused(format('select public.ask_record(%L, ''Are you there?'')', :'ben'), 'P0001', 'someone they blocked can''t ask, or tell that they''re blocked');
reset role; delete from public.message_blocks where blocker = :'ben' and blocked = :'josh';
select t.ok((select actor_id is null and actor_first = '' from public.notifications where user_id = :'ben' and kind = 'record_asked'), 'the notification doesn''t say who asked');
update public.app_config set value = '1' where key = 'limit_record_questions_per_day';
select t.as_('josh'); set local role authenticated;
select t.refused(format('select public.ask_record(%L, ''Another one?'')', :'ben'), 'P0001', 'a day''s questions run out');
select public.close_record_question(:'oq');
reset role; select t.as_('ben'); set local role authenticated;
select t.ok((select count(*) from public.my_open_questions()) = 1, 'nobody else can close it');
select public.close_record_question(:'oq');
select t.ok((select count(*) from public.my_open_questions()) = 0, 'done, it leaves the list');

-- Torch's reading.
select t.ok(public.take_role_match(), 'the first run of the day is allowed');
select public.save_role_matches('fp', '[{"role": "x"}]');
select t.ok((select fingerprint from public.role_matches) = 'fp', 'the member reads their own');
select t.refused(format('insert into public.role_matches (uid) values (%L)', :'ben'), '42501', 'the count can''t be reset by hand');
reset role; select t.as_('josh'); set local role authenticated;
select t.ok((select count(*) from public.role_matches where uid = :'ben') = 0, 'nobody else''s');
reset role; select t.as_(''); set local role anon;
select t.refused('select * from public.open_roles()', '42501', 'nothing for someone signed out');
select t.refused(format('select public.ask_record(%L, ''Hi there?'')', :'ben'), '42501', 'signed out, no questions through the database');
reset role;
rollback;
\echo 'opportunities tests: all passed'
