-- Tests for supabase/torch-brief.sql: only the company's admins read a brief, set the time and mark its two
-- questions; the candidate's link, the receipt and other companies never carry them; stats count one
-- company's own marks. Runs in one transaction; rolls back.
\set QUIET on
begin;

select id as maya from auth.users where email = 'maya@forge.test' \gset
select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select id as cara from auth.users where email = 'cara@forge.test' \gset
select set_config('t.maya', :'maya', false), set_config('t.ben', :'ben', false), set_config('t.josh', :'josh', false), set_config('t.cara', :'cara', false);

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

insert into public.organizations (id, type, name, domain, verification_status) values
  ('tf-acme', 'company', 'Acme Robotics', 'acme-tf.test', 'verified'),
  ('tf-globex', 'company', 'Globex', 'globex-tf.test', 'verified');
insert into public.organization_admins (org_id, uid) values ('tf-acme', :'maya'), ('tf-globex', :'ben');
insert into public.forge_admins (uid) values (:'cara') on conflict do nothing;


select t.as_('maya'); set local role authenticated;
select public.create_role('tf-acme', 'Test Engineer', 'electrical', '["Test fixtures"]') as r1 \gset
select public.send_role_invite(:'r1'::uuid, 'cand@example.com') as i1 \gset
select set_config('t.i1', :'i1', false);
select public.set_interview_time(:'i1'::uuid, now() + interval '2 days');
select t.refused($$select public.mark_brief_question(current_setting('t.i1')::uuid, 1, 'held_up', '')$$, 'P0001', 'nothing to mark before the brief');
select t.ok((select answers = '[]' and title = '' and not has_brief and meets_at is not null from public.org_desk('tf-acme')), 'the desk shows only where it stands before that');
reset role;
set local role service_role;
select public.arm_interview(:'i1'::uuid, repeat('e', 64));
reset role;
update public.interviews set state = 'submitted', title = 'Fixture board', submitted_at = now() where id = :'i1'::uuid;
set local role service_role;
select public.record_interview_result(:'i1'::uuid, 'partly_confirmed',
  '{"summary": "ok", "brief": {"by": "torch", "answers": [{"topic": "a", "clear": true}, {"topic": "b", "clear": false}], "questions": [{"ask": "SECRET one?", "kind": "problem"}, {"ask": "SECRET two?", "kind": "measure"}]}}',
  '{"headline": "Fixture board"}');
select t.ok(public.open_interview(repeat('e', 64))::text not like '%SECRET%', 'the candidate''s link never carries the two questions');
reset role;

select t.as_('maya'); set local role authenticated;
select t.ok((public.org_interview(:'i1'::uuid) -> 'report' -> 'brief' -> 'questions' -> 0 ->> 'ask') = 'SECRET one?', 'the company reads its brief');
select public.mark_brief_question(:'i1'::uuid, 1, 'did_not', '  Could not say how.  ');
select public.mark_brief_question(:'i1'::uuid, 1, 'partly', 'Got there with help.');
select public.mark_brief_question(:'i1'::uuid, 2, 'not_asked');
select t.ok((public.brief_marks(:'i1'::uuid) -> 'marks') = '[{"question": 1, "mark": "partly", "note": "Got there with help."}, {"question": 2, "mark": "not_asked", "note": ""}]', 'a mark can change, one per question');
select t.ok((select answers = '[true, false]' and marked = 2 and has_brief from public.org_desk('tf-acme')), 'the desk shows the answers and the marks');
select t.ok((select count(*) = 1 and bool_and(kind = 'problem' and asked = 1 and partly = 1) from public.org_question_stats('tf-acme')), 'only questions they asked count');
select t.refused($$select public.mark_brief_question(current_setting('t.i1')::uuid, 3, 'held_up', '')$$, 'P0001', 'there are two questions');
select t.refused($$select public.mark_brief_question(current_setting('t.i1')::uuid, 1, 'liar', '')$$, 'P0001', 'only the four marks');
select t.refused($$select * from public.interview_marks$$, '42501', 'nobody reads the table itself');
select public.mark_brief_question(:'i1'::uuid, 2, '');
select t.ok(jsonb_array_length(public.brief_marks(:'i1'::uuid) -> 'marks') = 1, 'a mark can be taken back');
reset role;

select t.as_('ben'); set local role authenticated;
select t.refused($$select public.brief_marks(current_setting('t.i1')::uuid)$$, '42501', 'another company can''t read the marks');
select t.refused($$select public.mark_brief_question(current_setting('t.i1')::uuid, 1, 'held_up', '')$$, '42501', 'or write them');
select t.refused($$select public.set_interview_time(current_setting('t.i1')::uuid, now())$$, '42501', 'or move the interview');
select t.refused($$select * from public.org_desk('tf-acme')$$, '42501', 'or see the desk');
select t.refused($$select * from public.org_question_stats('tf-acme')$$, '42501', 'or its counts');
select t.ok((select count(*) = 0 from public.org_question_stats('tf-globex')), 'and nothing of Acme''s is in their own');
reset role;
select t.as_(''); set local role anon;
select t.refused($$select public.brief_marks(current_setting('t.i1')::uuid)$$, '42501', 'signed out, nothing');
select t.ok(public.torch_brief_ready(), 'the flag answers signed out');
reset role;

rollback;
\echo 'torch-brief tests: all passed'
