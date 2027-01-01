-- Tests for supabase/vouch-links.sql (Linear BRA-58): no member can make a link that signs their own
-- milestone. The attack it closes: call request_vouch() directly with the sha256 of a token you made
-- up, then open /vouch/<token> signed out and sign as the person you named. Here the member's own hash
-- opens nothing (preview, answer, several at once), only the server arms an ask, once, with a hash the
-- member never sees; asks the server inserts itself are armed; an unarmed ask lets go of its slot after
-- 10 minutes, gets no reminder and never rides along on a real signer's page. Runs in one transaction;
-- rolls back.
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select set_config('t.ben', :'ben', false);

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

-- Ben's milestone, waiting for proof, with evidence.
select t.as_('ben');
insert into public.milestones (id, project_id, community_id, owner_id, title, detail, evidence)
values ('ms-vl-1', 'p1', null, :'ben', 'Thrust stand reads within 2%', 'Calibrated against reference weights', 'https://github.com/acme/rig/pull/9'),
       ('ms-vl-2', 'p1', null, :'ben', 'Second test burn', '', 'https://github.com/acme/rig/pull/10');

-- 1. The attack: Ben calls the database himself with a link of his own, addressed to a professor.
select t.as_('ben'); set local role authenticated;
select public.request_vouch('ms-vl-1', 'prof.lee@utexas.edu', 'professor', encode(sha256('bens-own-token'::bytea), 'hex')) as forged \gset
select t.refused($$insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash) values ('ms-vl-1', current_setting('t.ben')::uuid, 'dr.kim@utexas.edu', 'mentor', repeat('2', 64))$$,
  '42501', 'a member can''t write an ask straight into the table');
select t.refused(format('select public.arm_class_ask(%L, %s, %L)', 'vouch', :forged, encode(sha256('bens-own-token'::bytea), 'hex')), '42501', 'a member can''t arm their own ask');
reset role;
select t.ok((select armed_at is null and state = 'asked' from public.milestone_vouches where id = :forged), 'the ask is made, unarmed');

-- Signed out, holding the link he made: it opens nothing.
select t.as_(''); set local role anon;
select t.refused(format('select public.arm_class_ask(%L, %s, %L)', 'vouch', :forged, repeat('3', 64)), '42501', 'nobody signed out can arm an ask');
select t.ok(public.vouch_preview(encode(sha256('bens-own-token'::bytea), 'hex')) is null, 'the member''s own link shows nothing');
select t.ok(public.vouch_inbox(encode(sha256('bens-own-token'::bytea), 'hex')) = '[]'::jsonb, 'nor lists anything');
select t.refused($$select public.answer_vouch(encode(sha256('bens-own-token'::bytea), 'hex'), true, 'Dr. Priya Lee', 'Assistant Professor', 'I watched the calibration run in the propulsion lab on Nov 3; the readings matched.', 'I''m his research advisor')$$,
  'P0001', 'the member''s own link can''t sign');
select t.refused(format($$select public.answer_vouches(%L, 'Dr. Priya Lee', 'Assistant Professor', '[{"id": %s, "saw": "I watched the calibration run in the propulsion lab on Nov 3.", "knows_from": "Advisor"}]')$$,
  encode(sha256('bens-own-token'::bytea), 'hex'), :forged), 'P0001', 'nor sign it as one of several');
reset role;
select t.ok((select status = 'pending' and vouched_by = '' from public.milestones where id = 'ms-vl-1'), 'the milestone is still waiting: nobody signed it');
select t.ok(not exists (select 1 from public.vouch_reminders_due(500) where id = :forged), 'an unarmed ask gets no reminder (its link couldn''t sign)');

-- 2. The server arms it, with a link Ben never sees, once.
set local role service_role;
select t.ok(public.arm_class_ask('vouch', :forged, repeat('5', 64)), 'the server arms the ask with the link it emails');
select t.ok(not public.arm_class_ask('vouch', :forged, repeat('6', 64)), 'an ask is armed once');
reset role;
select t.ok((select token_hash = repeat('5', 64) and armed_at is not null from public.milestone_vouches where id = :forged), 'arming replaces the member''s hash');
select t.as_(''); set local role anon;
select t.ok(public.vouch_preview(encode(sha256('bens-own-token'::bytea), 'hex')) is null, 'the member''s hash still opens nothing once the ask is armed');
select t.ok(public.vouch_preview(repeat('5', 64))->>'title' = 'Thrust stand reads within 2%', 'the server''s link opens the ask');
select t.ok(public.answer_vouch(repeat('5', 64), true, 'Dr. Priya Lee', 'Assistant Professor', 'I watched the calibration run in the propulsion lab on Nov 3; the readings matched.', 'I''m his research advisor') = 'vouched',
  'and the person it went to signs from it');
reset role;
select t.ok((select status = 'verified' from public.milestones where id = 'ms-vl-1'), 'the milestone is signed by the person the server emailed');

-- 3. What arming won't touch: an answered ask, a sponsor's ask, a class's ask (those have their own kind).
set local role service_role;
select t.ok(not public.arm_class_ask('vouch', :forged, repeat('7', 64)), 'an answered ask can''t be armed again');
reset role;
insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash)
values ('ms-vl-2', :'ben', 'pat@acme-robotics.com', 'sponsor', repeat('8', 64)) returning id as sponsor_ask \gset
select t.ok((select armed_at is not null from public.milestone_vouches where id = :sponsor_ask), 'an ask the server inserts itself (a sponsor''s) is armed');
set local role service_role;
select t.ok(not public.arm_class_ask('vouch', :sponsor_ask, repeat('9', 64)), 'a sponsor''s ask isn''t re-armed as a plain one');
select t.refused(format('select public.arm_class_ask(%L, %s, %L)', 'vouch', :sponsor_ask, 'short'), 'P0001', 'arming needs a sha256');
reset role;
update public.milestone_vouches set state = 'withdrawn' where id = :sponsor_ask;

-- 4. An unarmed ask doesn't ride along on a real signer's page. Ben forges an ask to Dr. Kim on his
-- second milestone; Dr. Kim gets a real link for someone else's ask (here, armed as the server would).
select t.as_('ben'); set local role authenticated;
select public.request_vouch('ms-vl-2', 'dr.kim@utexas.edu', 'mentor', repeat('a', 64)) as forged2 \gset
reset role;
select t.as_('ben');
insert into public.milestones (id, project_id, community_id, owner_id, title, evidence)
values ('ms-vl-3', 'p1', null, :'ben', 'Third burn, real ask', 'https://github.com/acme/rig/pull/11');
insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash)
values ('ms-vl-3', :'ben', 'dr.kim@utexas.edu', 'mentor', repeat('c', 64)) returning id as real_ask \gset
select t.as_(''); set local role anon;
select t.ok(not (public.vouch_inbox(repeat('c', 64)) @> jsonb_build_array(jsonb_build_object('id', :forged2))), 'a real signer''s page doesn''t list the unarmed ask');
select t.ok((public.answer_vouches(repeat('c', 64), 'Dr. Ana Kim', 'Lab Manager', jsonb_build_array(
  jsonb_build_object('id', :forged2, 'saw', 'I watched the second burn from the control room.', 'knows_from', 'His lab manager')))->0->>'ok')::boolean = false,
  'nor answers it from that page');
reset role;
select t.ok((select state = 'asked' and armed_at is null from public.milestone_vouches where id = :forged2), 'the unarmed ask is untouched');

-- 5. An ask the server never armed (its email didn't go out) lets go of its slot after 10 minutes.
update public.milestone_vouches set created_at = now() - interval '11 minutes' where id = :forged2;
select t.as_('ben'); set local role authenticated;
select public.request_vouch('ms-vl-2', 'dr.kim@utexas.edu', 'mentor', repeat('d', 64)) is not null as asked_again \gset
reset role;
select t.ok((select state = 'withdrawn' from public.milestone_vouches where id = :forged2), 'the old unarmed ask is withdrawn, so the same person can be asked again');

select 'vouch-links tests: all passed';
rollback;
