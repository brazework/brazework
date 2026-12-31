-- Tests for supabase/torch-interviews-flow.sql (Linear BRA-161): a person starts, reads, shares, revokes,
-- appeals and deletes only their own interviews; a club interview needs their own verified milestone; a
-- company reads a report only once it's ready, and only its own; shared receipts reach the company by
-- domain; only Brazework admins work the review queue; link and result steps are the server's alone.
-- Runs in one transaction; rolls back.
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

-- ---------- A person's own interview ----------
select t.as_('josh'); set local role authenticated;
select public.start_my_interview('self_started', 'Platform migration', 'software', '["Migrations"]', true, null) as j1 \gset
select set_config('t.j1', :'j1', false);
select t.refused($$select public.start_my_interview('invited', 'X thing', 'software', '[]', false, null)$$, 'P0001', 'a person can''t make an invite');
select t.refused($$select public.start_my_interview('self_started', 'x', 'software', '[]', false, null)$$, 'P0001', 'it needs a name');
select t.refused($$select public.start_my_interview('club', '', 'mechanical', '[]', false, 'no-such-milestone')$$, '42501', 'a club interview needs your own milestone');
select t.ok((select count(*) = 1 and bool_and(described_only and state = 'sent') from public.my_interviews()), 'Josh sees his interview, described only');
select t.ok((public.my_interview(:'j1'::uuid) ->> 'title') = 'Platform migration', 'Josh reads it whole');
select public.start_my_interview('self_started', 'Transit survey', 'physics', '["Photometry"]', false, null) as jp \gset
select t.ok((public.my_interview(:'jp'::uuid) ->> 'field') = 'physics', 'every field of STEM can start');
select public.delete_my_interview(:'jp'::uuid);
select t.refused($$select public.start_my_interview('self_started', 'Something', 'astrology', '[]', false, null)$$, '23514', 'a field off the list is refused');
reset role;
insert into public.projects (id, owner_id, title, summary) values ('tf-line', :'josh', 'Test rig', 'Rig');
insert into public.milestones (id, project_id, owner_id, title, detail, evidence, status) values ('tf-line-1', 'tf-line', :'josh', 'Cut rig setup time from 40 to 12 minutes', 'Fixture redesign', 'https://example.com/rig', 'draft');
update public.milestones set owner_id = :'josh' where id = 'tf-line-1';
select t.as_('josh'); set local role authenticated;
select public.start_my_interview('self_started', '', 'mechanical', '["Fixtures"]', false, 'tf-line-1') as jl \gset
select t.ok((select milestone_id = 'tf-line-1' and title = 'Cut rig setup time from 40 to 12 minutes' from public.my_interviews() where id = :'jl'::uuid), 'a line on your record starts Torch, any status');
select t.ok((public.my_interview(:'jl'::uuid) -> 'artifacts' -> 0 ->> 'body') like 'Cut rig setup time%', 'Torch starts from the line''s words');
select public.delete_my_interview(:'jl'::uuid);
reset role;
select t.as_('ben'); set local role authenticated;
select t.refused($$select public.start_my_interview('self_started', '', 'mechanical', '[]', false, 'tf-line-1')$$, '42501', 'nobody starts Torch on someone else''s line');
reset role;
select t.as_('josh'); set local role authenticated;
select t.refused($$select public.share_my_receipt(current_setting('t.j1')::uuid, 'lead@acme-tf.test', repeat('a', 64))$$, 'P0001', 'no sharing before a result');
select t.refused($$select public.appeal_my_interview(current_setting('t.j1')::uuid, 'Torch missed the rollback plan.')$$, 'P0001', 'no appeal before a result');
select t.refused($$select public.record_interview_result(current_setting('t.j1')::uuid, 'holds_up', '{}', '{}')$$, '42501', 'a member can''t write a result');
select t.refused($$select public.open_interview(repeat('a', 64))$$, '42501', 'a member can''t open a link through the database');
select t.refused($$select public.receipt_by_share_hash(repeat('a', 64))$$, '42501', 'a member can''t open a shared receipt through the database');
select t.refused($$select * from public.open_interview_reviews()$$, '42501', 'only Brazework admins see the review queue');
reset role;

select t.as_('ben'); set local role authenticated;
select t.ok(public.my_interview(current_setting('t.j1')::uuid) is null, 'someone else reads nothing');
select t.ok((select count(*) = 0 from public.my_interviews()), 'someone else lists nothing');
select t.refused($$select public.delete_my_interview(current_setting('t.j1')::uuid)$$, '42501', 'someone else can''t delete it');
reset role;

-- ---------- The server records the result; Josh shares and revokes ----------
set local role service_role;
update public.interviews set state = 'submitted', submitted_at = now() where id = :'j1'::uuid;
select public.record_interview_result(:'j1'::uuid, 'partly_confirmed', '{"summary": "x"}', '{"headline": "Platform migration"}');
select t.refused($$select public.record_interview_result(current_setting('t.j1')::uuid, 'holds_up', '{}', '{}')$$, 'P0001', 'a result is recorded once');
reset role;

select t.as_('josh'); set local role authenticated;
select public.share_my_receipt(:'j1'::uuid, ' Lead@Acme-TF.test ', repeat('b', 64)) as s1 \gset
select set_config('t.s1', :'s1', false);
select public.share_my_receipt(:'j1'::uuid, 'friend@example.com', repeat('c', 64)) as s2 \gset
select t.refused($$select public.share_my_receipt(current_setting('t.j1')::uuid, 'not an email', repeat('d', 64))$$, 'P0001', 'it has to be an email address');
select t.ok((select shares = 2 from public.my_interviews() where id = :'j1'::uuid), 'two open links');
select public.appeal_my_interview(:'j1'::uuid, 'Torch missed the rollback plan I described.');
select t.refused($$select public.appeal_my_interview(current_setting('t.j1')::uuid, 'And another thing it missed.')$$, 'P0001', 'one open appeal at a time');
reset role;

set local role service_role;
select t.ok((public.receipt_by_share_hash(repeat('b', 64)) ->> 'described_only')::boolean, 'the link opens the receipt, marked described only');
select t.ok(public.receipt_by_share_hash(repeat('f', 64)) is null, 'a made-up link opens nothing');
reset role;
select t.ok((select view_count = 1 and first_viewed_at is not null from public.receipt_shares where id = :'s1'::uuid), 'the view is counted');

select t.as_('maya'); set local role authenticated;
select t.ok((select count(*) = 1 and bool_and(company_email = 'lead@acme-tf.test') from public.org_shared_receipts('tf-acme')), 'Acme sees the receipt shared to its domain only');
reset role;
select t.as_('ben'); set local role authenticated;
select t.ok((select count(*) = 0 from public.org_shared_receipts('tf-globex')), 'Globex sees nothing');
select t.refused($$select * from public.org_shared_receipts('tf-acme')$$, '42501', 'another company can''t read Acme''s');
select t.refused($$select public.revoke_receipt_share(current_setting('t.s1')::uuid)$$, '42501', 'someone else can''t turn off Josh''s link');
reset role;

select t.as_('josh'); set local role authenticated;
select public.revoke_receipt_share(:'s1'::uuid);
reset role;
set local role service_role;
select t.ok(public.receipt_by_share_hash(repeat('b', 64)) is null, 'a revoked link opens nothing');
reset role;
select t.as_('maya'); set local role authenticated;
select t.ok((select count(*) = 0 from public.org_shared_receipts('tf-acme')), 'and it leaves the company''s list');
reset role;

-- ---------- The review queue ----------
select t.as_('cara'); set local role authenticated;
select id as v1 from public.open_interview_reviews() where interview_id = :'j1'::uuid \gset
select set_config('t.v1', :'v1', false);
select t.refused($$select public.resolve_interview_review(current_setting('t.v1')::uuid, 'Looks right.', 'green')$$, 'P0001', 'only Torch''s results');
select public.resolve_interview_review(:'v1'::uuid, 'The rollback plan is in turn 4; it holds up.', 'holds_up');
select t.refused($$select public.resolve_interview_review(current_setting('t.v1')::uuid, 'Again.', null)$$, 'P0001', 'a review closes once');
reset role;
select t.ok((select result = 'holds_up' and report ? 'reviewed' from public.interviews where id = :'j1'::uuid), 'the person''s decision changes the result, on the record');

-- ---------- The day's limit ----------
-- Starting and deleting over and over still runs out: the log of what Torch did stays.
insert into public.torch_runs (owner_id, agent, prompt_version, model) select current_setting('t.ben')::uuid, 'reader', 'test', 'test' from generate_series(1, 100);
select t.as_('ben'); set local role authenticated;
select t.refused($$select public.start_my_interview('self_started', 'One more thing', 'software', '[]', false, null)$$, 'P0001', 'a day of Torch runs out, even with every interview deleted');
reset role;

-- ---------- Not judged yet ----------
select t.as_('josh'); set local role authenticated;
select public.start_my_interview('self_started', 'Night build', 'software', '["Testing"]', false, null) as jn \gset
select set_config('t.jn', :'jn', false);
reset role;
update public.interviews set state = 'submitted', submitted_at = now() where id = :'jn'::uuid;
insert into public.interview_turns (interview_id, seq, speaker, kind, body) values (:'jn'::uuid, 1, 'torch', 'question', 'Why?'), (:'jn'::uuid, 2, 'person', 'answer', 'Because it was slow.');
set local role service_role;
select public.record_interview_result(:'jn'::uuid, 'not_judged', '{"summary": "x"}', '{"headline": "Night build", "result": "not_judged"}');
insert into public.interview_reviews (interview_id, reason) values (:'jn'::uuid, 'not_judged');
reset role;
select t.as_('josh'); set local role authenticated;
select t.refused($$select public.share_my_receipt(current_setting('t.jn')::uuid, 'lead@acme-tf.test', repeat('9', 64))$$, 'P0001', 'an unjudged receipt can''t be shared');
reset role;
select t.as_('cara'); set local role authenticated;
select id as vn, jsonb_array_length(turns) as n from public.open_interview_reviews() where interview_id = :'jn'::uuid \gset
select set_config('t.vn', :'vn', false);
select t.ok(:n = 2, 'the reviewer can read the conversation');
select t.refused($$select public.resolve_interview_review(current_setting('t.vn')::uuid, 'Leave it as it is.', null)$$, 'P0001', 'there is no result to keep');
select public.resolve_interview_review(:'vn'::uuid, 'They explained the cause.', 'partly_confirmed');
reset role;
select t.as_('josh'); set local role authenticated;
select t.ok(public.share_my_receipt(:'jn'::uuid, 'lead@acme-tf.test', repeat('9', 64)) is not null, 'once a person judges it, it can be shared');
reset role;
delete from public.interviews where id = :'jn'::uuid;

-- ---------- A company's interview ----------
select t.as_('maya'); set local role authenticated;
select public.create_role('tf-acme', 'Test Engineer', 'electrical', '["Test fixtures"]') as r1 \gset
select public.send_role_invite(:'r1'::uuid, 'cand@example.com') as i1 \gset
select set_config('t.i1', :'i1', false);
select t.ok((public.org_interview(:'i1'::uuid) ->> 'report') = '{}' and (public.org_interview(:'i1'::uuid) ->> 'title') = '', 'before a report, nothing they shared');
reset role;
set local role service_role;
select public.arm_interview(:'i1'::uuid, repeat('e', 64));
select t.ok((public.open_interview(repeat('e', 64)) ->> 'company') = 'Acme Robotics', 'the link opens the invite with the company''s name');
reset role;
select t.ok((select opened_at is not null from public.interviews where id = :'i1'::uuid), 'and marks it opened');
update public.interviews set state = 'submitted', title = 'Fixture board', submitted_at = now() where id = :'i1'::uuid;
insert into public.interview_evidence (interview_id, label, kind, summary) values (:'i1'::uuid, 'E1', 'photo', 'The fixture board');
set local role service_role;
select public.record_interview_result(:'i1'::uuid, 'holds_up', '{"summary": "ok"}', '{"headline": "Fixture board"}');
reset role;
select t.as_('maya'); set local role authenticated;
select t.ok((public.org_interview(:'i1'::uuid) ->> 'title') = 'Fixture board' and jsonb_array_length(public.org_interview(:'i1'::uuid) -> 'evidence') = 1, 'once reported, the report and its evidence');
reset role;
select t.as_('ben'); set local role authenticated;
select t.refused($$select public.org_interview(current_setting('t.i1')::uuid)$$, '42501', 'another company can''t read it');
reset role;

-- ---------- Signed out; deleting ----------
select t.as_(''); set local role anon;
select t.refused($$select * from public.my_interviews()$$, '42501', 'signed out, nothing to list');
select t.refused($$select public.start_my_interview('self_started', 'Thing I built', 'data', '[]', false, null)$$, '42501', 'signed out, nothing to start');
select t.ok(public.torch_interviews_flow_ready(), 'the flag answers signed out');
reset role;

select t.as_('josh'); set local role authenticated;
select public.delete_my_interview(:'j1'::uuid);
select t.ok((select count(*) = 0 from public.my_interviews()), 'deleted, with everything in it');
reset role;
select t.ok((select count(*) = 0 from public.receipt_shares where token_hash in (repeat('b', 64), repeat('c', 64))), 'its links are gone too');

rollback;
\echo 'torch-interviews-flow tests: all passed'
