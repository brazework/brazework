-- Tests for supabase/class-signoffs.sql (Linear BRA-9): a class project's professor signs the team's plan
-- at the start and the result at the end. Only the team asks; only the professor (the class's owner, on
-- the school's faculty list) can sign; nobody on the team can make a link that signs (the asks are made
-- unarmed and only the server arms them) or read the professor's address; a used or closed link can't
-- sign twice; and both signatures show on the project, the class, the school's numbers, the evidence
-- export and the public showcase, while a milestone its student keeps private stays private. Runs in one
-- transaction; rolls back.
--   maya  the class's professor (owner, on the faculty list)   ben   a student, the project's owner
--   josh  a classmate, then Ben's teammate                     cara  outside the class; the school's campus admin
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select id as cara from auth.users where email = 'cara@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.maya', :'maya', false), set_config('t.josh', :'josh', false), set_config('t.cara', :'cara', false);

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
create function t.refused_with(call text, words text, what text) returns void language plpgsql as $$
begin
  execute call;
  raise exception using errcode = 'ZZ001', message = 'allowed'; -- its own code, so it can't pass for the refusal
exception when others then
  if sqlerrm like '%' || words || '%' then raise notice 'ok: %', what; else raise exception 'FAILED: % (got %: %)', what, sqlstate, sqlerrm; end if;
end $$;
grant usage on schema t to authenticated, anon, service_role;
grant execute on all functions in schema t to authenticated, anon, service_role;

-- signoff.edu runs Brazework (official and verified, Cara its campus admin). Maya teaches ME 410 there and
-- is on its faculty list; Ben and Josh are in it. Ben's group project is public (he opted in); a second
-- one stays private.
set local session_replication_role = replica;
insert into public.organizations (id, type, name, domain, official, verification_status, created_by) values
  ('o-signoff', 'school', 'Signoff State', 'signoff.edu', true, 'verified', :'cara');
insert into public.school_domains (domain, school) values ('signoff.edu', 'Signoff State') on conflict (domain) do nothing;
insert into public.school_admins (domain, uid, role) values ('signoff.edu', :'cara', 'admin');
set local session_replication_role = origin;
insert into public.school_faculty (domain, email, name, title) values ('signoff.edu', 'maya@forge.test', 'Maya Patel', 'Professor');
insert into public.communities (id, name, type, privacy, owner_id, school_domain, course, term)
values ('cls-so', 'ME 410 · Capstone Design', 'class', 'approval', :'maya', 'signoff.edu', 'ME 410', 'Spring 2027');
insert into public.community_members (community_id, uid, role) values
  ('cls-so', :'maya', 'owner'), ('cls-so', :'ben', 'member'), ('cls-so', :'josh', 'member');
insert into public.projects (id, owner_id, title, summary, community_id, private) values
  ('pj-so', :'ben', 'Wind tunnel balance', 'A six-axis balance for the school''s tunnel.', 'cls-so', false),
  ('pj-so-closed', :'ben', 'Private capstone', 'Kept to the class.', 'cls-so', true),
  ('pj-so-own', :'ben', 'My own rover', 'Not a class project.', null, false),
  ('pj-so-josh', :'josh', 'Josh''s own bike', 'Not a class project.', null, false);

-- ---------- Asking for the plan: the team only, never an address or a link they pick ----------
\set plan '''We will build a six-axis force balance for the tunnel, calibrate it against dead weights, and report drag within 0.5%.'''
select t.as_('cara'); set local role authenticated;
select t.refused($$select public.request_class_plan('pj-so', 'We will build a six-axis force balance for the tunnel and calibrate it.')$$, '42501', 'someone outside the class can''t ask');
select t.as_('josh');
select t.refused($$select public.request_class_plan('pj-so', 'We will build a six-axis force balance for the tunnel and calibrate it.')$$, '42501', 'nor a classmate who isn''t on the team');
select t.as_('maya');
select t.refused($$select public.request_class_plan('pj-so', 'We will build a six-axis force balance for the tunnel and calibrate it.')$$, '42501', 'the professor can''t ask themselves (they aren''t on the team)');
select t.as_('ben');
select t.refused($$select public.request_class_plan('pj-so-own', 'We will build a six-axis force balance for the tunnel and calibrate it.')$$, 'P0001', 'a project outside a class has no class plan');
select t.refused($$select public.request_class_plan('pj-so', 'Too short.')$$, 'P0001', 'the plan says what they''ll build, in a few sentences');
select t.refused($$select public.request_class_plan('pj-so', 'We will build a six-axis force balance for the tunnel and calibrate it.', repeat('1', 64))$$, '42883', 'the team can''t hand in a link''s hash: there''s no such function');
select public.request_class_plan('pj-so', :plan) as plan1 \gset
select t.ok(:plan1 > 0, 'the project''s owner asks the professor to sign the plan');
select t.refused_with($$select public.request_class_plan('pj-so', 'We will build a six-axis force balance for the tunnel and calibrate it.')$$, 'asked already', 'one open ask at a time');
select t.refused($$select * from public.class_plans$$, '42501', 'nobody on the team reads the asks (or the professor''s address) directly');
select t.refused($$select * from public.class_ask_recipient('pj-so')$$, '42501', 'only the server learns who to email');
select t.refused($$select public.class_professor_email('cls-so')$$, '42501', 'nor the professor''s address');
select t.refused(format('select public.arm_class_ask(%L, %s, %L)', 'plan', :plan1, repeat('1', 64)), '42501', 'a student can''t arm their own ask');
reset role;
select t.ok((select email = 'maya@forge.test' and signer_id = :'maya' and state = 'asked' and title = 'Wind tunnel balance' and armed_at is null from public.class_plans where id = :plan1),
  'the ask goes to the class owner''s confirmed address, with the plan as written, unarmed');
select t.ok(not has_function_privilege('authenticated', 'public.arm_class_ask(text, bigint, text)', 'execute')
  and not has_function_privilege('anon', 'public.arm_class_ask(text, bigint, text)', 'execute'), 'arm_class_ask isn''t callable by members or signed out');

-- Forging: whatever hash anyone tries, an unarmed ask can't be signed, not even with the hash it was made with.
select token_hash as unarmed1 from public.class_plans where id = :plan1 \gset
select t.as_(''); set local role anon;
select t.ok(public.class_plan_preview(:'unarmed1') is null, 'an unarmed ask isn''t a link, even by its own hash');
select t.refused_with(format('select public.answer_class_plan(%L, true, %L, %L, %L)', :'unarmed1', 'Maya Patel', 'Professor', ''), 'isn''t valid', 'and can''t be signed by it');
select t.refused_with($$select public.answer_class_plan(repeat('1', 64), true, 'Maya Patel', 'Professor', '')$$, 'isn''t valid', 'nor by a link a student made up');
reset role;
select t.ok((select state = 'asked' from public.class_plans where id = :plan1), 'nothing was signed');
set local role service_role;
select t.ok((select email = 'maya@forge.test' and professor = 'Maya Patel' and class_name = 'ME 410 · Capstone Design' from public.class_ask_recipient('pj-so')), 'the server learns who to email');
select t.ok(public.arm_class_ask('plan', :plan1, repeat('1', 64)), 'the server arms the ask with the link it emails');
select t.ok(not public.arm_class_ask('plan', :plan1, repeat('2', 64)), 'once: an armed ask can''t be armed again');
select t.refused($$select public.arm_class_ask('nothing', 1, repeat('2', 64))$$, 'P0001', 'only the kinds it knows');
reset role;

-- ---------- The professor signs it, by link, signed out ----------
select t.as_(''); set local role anon;
select t.ok(public.class_plan_preview(repeat('9', 64)) is null, 'an unknown link shows nothing');
select t.ok((select x->>'state' = 'asked' and x->>'plan' = :plan and x->>'member' = 'Ben Cho' and x->>'class' = 'ME 410 · Capstone Design' and x->>'project' = 'Wind tunnel balance'
             from (select public.class_plan_preview(repeat('1', 64)) as x) s), 'the armed link shows the plan exactly as asked, whose it is and for which class');
select t.refused($$select public.answer_class_plan(repeat('9', 64), true, 'Maya Patel', 'Professor', '')$$, 'P0001', 'a made-up link can''t sign');
select t.refused($$select public.answer_class_plan(repeat('1', 64), true, 'M', 'Professor', '')$$, 'P0001', 'signing needs a name');
reset role;
-- The team edits the project afterwards: what was signed stays as it was signed.
update public.projects set title = 'Renamed after the ask' where id = 'pj-so';
select t.as_(''); set local role anon;
select t.ok(public.answer_class_plan(repeat('1', 64), true, 'Maya Patel', 'Professor', 'Good scope. Calibrate before the tunnel run.') = 'signed', 'the professor signs the plan with no account');
select t.refused_with($$select public.answer_class_plan(repeat('1', 64), true, 'Maya Patel', 'Professor', '')$$, 'already been used', 'a used link can''t sign twice');
select t.refused_with($$select public.answer_class_plan(repeat('1', 64), false, '', '', '')$$, 'already been used', 'nor decline what it signed');
select t.ok((public.class_plan_preview(repeat('1', 64))->>'state') = 'signed', 'the link now says it was signed');
reset role;
update public.projects set title = 'Wind tunnel balance' where id = 'pj-so';
select t.ok((select state = 'signed' and signer_name = 'Maya Patel' and signer_title = 'Professor' and answered_at is not null and title = 'Wind tunnel balance' and plan = :plan
             from public.class_plans where project_id = 'pj-so'), 'the plan is signed with the name, the role and the date, as it was shown');
select t.ok(exists (select 1 from public.notifications where user_id = :'ben' and kind = 'plan_signed' and project_id = 'pj-so' and actor_first = 'Maya Patel'), 'the team is told');
select t.as_('ben'); set local role authenticated;
select t.refused_with($$select public.request_class_plan('pj-so', 'We will build a six-axis force balance for the tunnel and calibrate it.')$$, 'signed already', 'a signed plan isn''t asked for again');
reset role;

-- ---------- A declined plan, a closed ask, a new professor ----------
-- Josh joins Ben's private capstone; he asks; Maya declines with a note; he asks again; the class gets a new owner.
insert into public.project_members (project_id, uid, role) values ('pj-so-closed', :'josh', 'member');
select t.as_('josh'); set local role authenticated;
select public.request_class_plan('pj-so-closed', 'We will build a quiet fan array for the tunnel, characterise it, and log every run.') as plan4 \gset
select t.ok(:plan4 > 0, 'a teammate can ask too');
reset role;
set local role service_role; select public.arm_class_ask('plan', :plan4, repeat('4', 64)); reset role;
select t.as_(''); set local role anon;
select t.ok(public.answer_class_plan(repeat('4', 64), false, '', '', 'Narrow the scope first.') = 'declined', 'the professor can decline, with a note');
select t.refused_with($$select public.answer_class_plan(repeat('4', 64), true, 'Maya Patel', 'Professor', '')$$, 'already been used', 'a declined link can''t sign afterwards');
reset role;
select t.ok(exists (select 1 from public.notifications where user_id = :'josh' and kind = 'plan_declined' and project_id = 'pj-so-closed'), 'whoever asked hears it was declined');
-- A decline's note is for the team and the class's faculty, not for anyone else who can read the project.
update public.projects set private = false where id = 'pj-so-closed';
select t.as_('josh'); set local role authenticated;
select t.ok((public.class_signoffs('pj-so-closed')->'plan'->>'note') = 'Narrow the scope first.', 'the team reads the professor''s note on a decline');
select t.as_('maya');
select t.ok((public.class_signoffs('pj-so-closed')->'plan'->>'note') = 'Narrow the scope first.', 'so does the class''s faculty');
select t.as_('cara');
select t.ok((public.class_signoffs('pj-so-closed')->'plan'->>'state') = 'declined' and (public.class_signoffs('pj-so-closed')->'plan'->>'note') = '',
  'anyone else reading the project sees it was declined, not the note');
reset role;
update public.projects set private = true where id = 'pj-so-closed';
select t.as_('josh'); set local role authenticated;
select public.request_class_plan('pj-so-closed', 'We will build a quieter fan array for the tunnel, characterise it, and log every run.') as plan5 \gset
select t.ok(:plan5 > 0, 'after a decline they can ask again');
reset role;
set local role service_role; select public.arm_class_ask('plan', :plan5, repeat('5', 64)); reset role;
update public.communities set owner_id = :'cara' where id = 'cls-so';
select t.as_(''); set local role anon;
select t.ok((public.class_plan_preview(repeat('5', 64))->>'state') = 'withdrawn', 'once the class has a new professor, the old link reads as closed');
select t.refused_with($$select public.answer_class_plan(repeat('5', 64), true, 'Maya Patel', 'Professor', '')$$, 'Only the class''s professor', 'and only the class''s professor can sign');
reset role;
update public.communities set owner_id = :'maya' where id = 'cls-so';
update public.class_plans set expires_at = now() - interval '1 minute' where id = :plan5;
select t.as_(''); set local role anon;
select t.refused_with($$select public.answer_class_plan(repeat('5', 64), true, 'Maya Patel', 'Professor', '')$$, 'expired', 'an expired link can''t sign');
reset role;
-- An ask whose email never went out (never armed) stops holding the slot after 10 minutes.
update public.class_plans set state = 'withdrawn' where id = :plan5;
select t.as_('josh'); set local role authenticated;
select public.request_class_plan('pj-so-closed', 'We will build a quieter fan array for the tunnel and log every single run.') as plan6 \gset
select t.refused_with($$select public.request_class_plan('pj-so-closed', 'We will build a quieter fan array for the tunnel and log every single run.')$$, 'asked already', 'a fresh unarmed ask holds the slot');
reset role;
update public.class_plans set created_at = now() - interval '11 minutes' where id = :plan6;
select t.as_('josh'); set local role authenticated;
select t.ok(public.request_class_plan('pj-so-closed', 'We will build a quieter fan array for the tunnel and log every single run.') > 0, 'an unarmed one ten minutes old doesn''t');
reset role;
select t.ok((select state = 'withdrawn' from public.class_plans where id = :plan6), 'and is closed');

-- ---------- The result, at the end ----------
select t.as_('ben');
insert into public.milestones (id, project_id, community_id, title, detail, evidence, private) values
  ('ms-so-1', 'pj-so', 'cls-so', 'Balance reads drag within 0.5%', 'Calibrated against dead weights.', 'https://example.com/cal', false),
  ('ms-so-2', 'pj-so', 'cls-so', 'Supplier load test under NDA', 'Kept private.', 'https://example.com/nda', true),
  ('ms-so-3', 'pj-so', 'cls-so', 'Tunnel run at 30 m/s', '', 'https://example.com/run', false);
insert into public.milestones (id, project_id, community_id, title, evidence) values ('ms-so-own', 'pj-so-own', null, 'A rover result', 'https://example.com/rover');
set local role authenticated;
select t.refused($$select public.request_class_result('ms-so-own')$$, 'P0001', 'a project outside a class has no class sign-off');
select t.refused($$select public.request_class_result('ms-so-1', repeat('a', 64))$$, '42883', 'the student can''t hand in a link''s hash');
select t.as_('josh');
select t.refused($$select public.request_class_result('ms-so-1')$$, '42501', 'only a result''s own student asks about it');
reset role;
-- A class handed to a student (hand_off_role can make one the owner) has no professor: a student owner,
-- not on the faculty list, can't be asked for the result or the plan.
update public.communities set owner_id = :'josh' where id = 'cls-so';
update public.class_plans set state = 'withdrawn' where project_id = 'pj-so-closed' and state = 'asked';
select t.as_('ben'); set local role authenticated;
select t.refused_with($$select public.request_class_result('ms-so-1')$$, 'faculty list', 'a class owner who isn''t faculty can''t be asked for the result');
select t.refused_with($$select public.request_class_plan('pj-so-closed', 'We will build a quiet fan array for the tunnel, characterise it, and log every run.')$$, 'faculty list', 'nor for the plan');
reset role;
update public.communities set owner_id = :'maya' where id = 'cls-so';

select t.as_('ben'); set local role authenticated;
select public.request_class_result('ms-so-1') as ask1 \gset
select public.request_class_result('ms-so-2') as ask2 \gset
select public.request_class_result('ms-so-3') as ask3 \gset
select t.refused_with($$select public.request_class_result('ms-so-1')$$, 'already asked them', 'the same result isn''t asked twice');
-- The student never reads a class ask (it carries the professor's address); their plain asks they still do.
select public.request_vouch('ms-so-own', 'maya@forge.test', 'professor', repeat('e', 64)) as plain \gset
select t.ok((select count(*) = 0 from public.milestone_vouches where class_id = 'cls-so'), 'the student can''t read their class asks');
select t.ok((select count(*) = 1 and bool_and(email = 'maya@forge.test') from public.milestone_vouches where milestone_id = 'ms-so-own'), 'but reads their own plain ask');
select t.ok(not exists (select 1 from public.milestone_vouches where milestone_id in ('ms-so-1', 'ms-so-2', 'ms-so-3')), 'no row, and no address, for a class ask');
select t.ok((public.class_signoffs('pj-so')->'result'->'asked') @> '["ms-so-1","ms-so-2","ms-so-3"]'::jsonb and (public.class_signoffs('pj-so')->'result'->>'waiting')::int = 3,
  'the project says which results are waiting on the professor');
select t.refused(format('select public.arm_class_ask(%L, %s, %L)', 'result', :ask1, repeat('a', 64)), '42501', 'a student can''t arm a class result ask');
reset role;
update public.milestone_vouches set armed_at = now() where armed_at is null and class_id is null; -- the server arms each ask with the link it emails (vouch-links.sql)
select t.ok(public.asks_this_week(:'ben') = (select count(*) from public.milestone_vouches where requested_by = :'ben' and created_at > now() - interval '7 days')
  + (select count(*) from public.class_plans where requested_by = :'ben' and created_at > now() - interval '7 days'), 'plan asks and milestone asks count together');
select t.ok((select bool_and(email = 'maya@forge.test' and relationship = 'professor' and armed_at is null) from public.milestone_vouches where class_id = 'cls-so'),
  'each ask goes to the professor, as a professor, unarmed');

-- Forging a result: an unarmed class ask can't be signed, not by its own hash, nor through a link the
-- student made to the professor's address (their plain ask) on the several-at-once page.
select token_hash as unarmed_r from public.milestone_vouches where id = :ask1 \gset
select t.as_(''); set local role anon;
select t.ok(public.vouch_preview(:'unarmed_r') is null, 'an unarmed class ask isn''t a link, even by its own hash');
select t.refused_with(format('select public.answer_vouch(%L, true, %L, %L, %L, %L)', :'unarmed_r', 'Maya Patel', 'Professor', 'I watched the calibration and checked it against the reference loads.', 'I teach ME 410'),
  'isn''t valid', 'and can''t be signed by it');
select t.ok(jsonb_array_length(public.vouch_inbox(repeat('e', 64))) = 0, 'a link the student made to the professor''s address doesn''t list the class asks');
select t.ok((public.answer_vouches(repeat('e', 64), 'Maya Patel', 'Professor', jsonb_build_array(
  jsonb_build_object('id', :ask1, 'saw', 'I watched the calibration and checked it against the reference loads.', 'knows_from', 'I teach ME 410')))->0->>'message') = 'That ask wasn''t sent to you.',
  'nor answers them');
reset role;
set local role service_role;
select t.ok(public.arm_class_ask('result', :ask1, repeat('a', 64)) and public.arm_class_ask('result', :ask2, repeat('b', 64)) and public.arm_class_ask('result', :ask3, repeat('c', 64)),
  'the server arms each result ask before it emails the first link');
select t.ok(not public.arm_class_ask('result', :plain, repeat('f', 64)), 'arm_class_ask never arms a plain ask');
reset role;
select t.as_(''); set local role anon;
select t.ok((select count(*) = 0 from jsonb_array_elements(public.vouch_inbox(repeat('e', 64))) e where (e->>'id')::bigint in (:ask1, :ask2, :ask3)),
  'even armed, class asks never open from a link the student made');
select t.ok((public.answer_vouches(repeat('e', 64), 'Maya Patel', 'Professor', jsonb_build_array(
  jsonb_build_object('id', :ask1, 'saw', 'I watched the calibration and checked it against the reference loads.', 'knows_from', 'I teach ME 410')))->0->>'message') = 'That ask wasn''t sent to you.',
  'nor can be answered from it');
reset role;
select t.ok((select bool_and(status = 'pending') from public.milestones where id in ('ms-so-1', 'ms-so-2', 'ms-so-3')), 'nothing was signed by a forged link');

select t.as_(''); set local role anon;
select t.ok((public.vouch_preview(repeat('a', 64))->>'class') = 'ME 410 · Capstone Design', 'the sign page says which class it''s for');
select t.ok((select count(*) = 2 from jsonb_array_elements(public.vouch_inbox(repeat('a', 64))) e where (e->>'id')::bigint in (:ask2, :ask3)),
  'one email: the armed class link lists the other results asked of the same address');
select t.ok(public.answer_vouch(repeat('a', 64), true, 'Maya Patel', 'Professor', 'I watched the calibration and checked it against the reference loads.', 'I teach ME 410') = 'vouched', 'the professor signs the result by link, with no account');
select t.refused_with($$select public.answer_vouch(repeat('a', 64), true, 'Maya Patel', 'Professor', 'Signing the same result a second time must not work.', 'I teach ME 410')$$, 'already been used', 'a used link can''t sign twice');
select t.ok((public.answer_vouches(repeat('a', 64), 'Maya Patel', 'Professor', jsonb_build_array(
  jsonb_build_object('id', :ask2, 'saw', 'I saw the supplier load test report and the rig.', 'knows_from', 'I teach ME 410')))->0->>'ok')::boolean,
  'and signs the private one from the same page (it''s her class)');
reset role;
-- A new professor, or one taken off the faculty list: the old address can't sign the last one.
update public.communities set owner_id = :'cara' where id = 'cls-so';
select t.as_(''); set local role anon;
select t.ok((public.vouch_preview(repeat('c', 64))->>'state') = 'withdrawn', 'a class ask reads as closed once the class has a new professor');
select t.refused_with($$select public.answer_vouch(repeat('c', 64), true, 'Maya Patel', 'Professor', 'I watched the tunnel run at 30 metres a second.', 'I teach ME 410')$$, 'Only the class''s professor', 'a class ask is signed only by the class''s professor');
reset role;
update public.communities set owner_id = :'josh' where id = 'cls-so';
select t.as_(''); set local role anon;
select t.refused_with($$select public.answer_vouch(repeat('c', 64), true, 'Maya Patel', 'Professor', 'I watched the tunnel run at 30 metres a second.', 'I teach ME 410')$$, 'Only the class''s professor', 'nor once a student owns the class');
reset role;
update public.communities set owner_id = :'maya' where id = 'cls-so';
delete from public.school_faculty where domain = 'signoff.edu' and email = 'maya@forge.test';
select t.as_(''); set local role anon;
select t.refused_with($$select public.answer_vouch(repeat('c', 64), true, 'Maya Patel', 'Professor', 'I watched the tunnel run at 30 metres a second.', 'I teach ME 410')$$, 'Only the class''s professor', 'nor once the owner is off the faculty list');
reset role;
insert into public.school_faculty (domain, email, name, title) values ('signoff.edu', 'maya@forge.test', 'Maya Patel', 'Professor');
select t.ok((select status = 'verified' and reviewer_name = 'Maya Patel' and reviewer_role = 'professor' from public.milestones where id = 'ms-so-1'), 'the result is signed, by name');
select t.ok((select status = 'pending' from public.milestones where id = 'ms-so-3'), 'the link signed only what it was for');

-- The cap: the 8 a month for unknown addresses doesn't stop a professor's class sign-offs; 60 a month does.
insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash, state, answered_at)
select 'ms-so-3', :'ben', 'maya@forge.test', 'professor', md5(i::text) || md5((i + 100)::text), 'vouched', now() - interval '1 day'
  from generate_series(1, 8) i;
insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash, state, answered_at, class_id)
select 'ms-so-3', :'ben', 'maya@forge.test', 'professor', md5((i + 1000)::text) || md5((i + 2000)::text), 'vouched', now() - interval '1 day', 'cls-so'
  from generate_series(1, 58) i;
select t.as_(''); set local role anon;
select t.refused_with($$select public.answer_vouch(repeat('c', 64), true, 'Maya Patel', 'Professor', 'I watched the tunnel run at 30 metres a second.', 'I teach ME 410')$$, '60 class results', 'a professor stops at 60 class sign-offs a month');
reset role;
-- One fewer this month (59 with the two she signed today): she can sign again.
delete from public.milestone_vouches where id = (select id from public.milestone_vouches where milestone_id = 'ms-so-3' and class_id = 'cls-so'
                                                  and state = 'vouched' and answered_at < now() - interval '12 hours' limit 1);
select t.as_(''); set local role anon;
select t.ok(public.answer_vouch(repeat('c', 64), true, 'Maya Patel', 'Professor', 'I watched the tunnel run at 30 metres a second.', 'I teach ME 410') = 'vouched',
  'under 60, they sign at the end even after 8 other signatures this month');
reset role;
delete from public.milestone_vouches where milestone_id = 'ms-so-3' and state = 'vouched' and id <> :ask3;

-- Plan asks count toward the 10 asks a week in request_vouch too.
select t.as_('josh');
insert into public.milestones (id, project_id, community_id, title, evidence) values ('ms-so-josh', 'pj-so-josh', null, 'A bike result', 'https://example.com/bike');
reset role;
insert into public.class_plans (project_id, class_id, requested_by, signer_id, email, title, plan, token_hash, state)
select 'pj-so-closed', 'cls-so', :'josh', :'maya', 'maya@forge.test', 'Private capstone', repeat('A plan for counting. ', 3), md5((i + 5000)::text) || md5((i + 6000)::text), 'withdrawn'
  from generate_series(1, 10) i;
select t.as_('josh'); set local role authenticated;
select t.refused_with($$select public.request_vouch('ms-so-josh', 'mentor@example.edu', 'mentor', repeat('d', 64))$$, '10 asks this week', 'plan asks count toward request_vouch''s 10 a week');
reset role;

-- ---------- Where both show ----------
-- The project: anyone who can read it sees both, with who and when; a private result only by its student and faculty.
select t.as_('ben'); set local role authenticated;
select public.class_signoffs('pj-so') as mine \gset
select t.ok((:'mine'::jsonb->'plan'->>'state') = 'signed' and (:'mine'::jsonb->'plan'->>'signer') = 'Maya Patel' and (:'mine'::jsonb->'plan'->>'signed_at') is not null,
  'the project shows the plan, signed, by whom and when');
select t.ok((:'mine'::jsonb->'result'->>'signed')::int = 3 and (:'mine'::jsonb->'result'->>'signer') = 'Maya Patel' and (:'mine'::jsonb->'result'->>'signed_at') is not null,
  'and the result, signed at the end');
select t.ok((:'mine'::jsonb->'result'->'items') @> '[{"title": "Supplier load test under NDA"}]'::jsonb, 'its student sees their private result''s title');
select t.as_('josh');
select public.class_signoffs('pj-so') as other \gset
select t.ok((:'other'::jsonb->'result'->'items') @> '[{"title": "Private milestone", "private": true}]'::jsonb
  and position('Supplier load test' in :'other') = 0, 'a classmate reading the public project sees "Private milestone", never its title');
select t.ok(public.class_signoffs('pj-so-own') is null, 'a project outside a class has none');
select t.ok((select count(*) = 1 from public.class_signoff_board('cls-so') where project_id = 'pj-so-closed'),
  'the class lists projects its member can read (Josh is on the private one)');
select t.as_('maya');
select t.ok((public.class_signoffs('pj-so')->'result'->'items') @> '[{"title": "Supplier load test under NDA"}]'::jsonb, 'the class''s professor sees it too');
select t.ok((select plan_state = 'signed' and plan_signer = 'Maya Patel' and plan_signed_at is not null and results_signed = 3 and result_signer = 'Maya Patel'
             from public.class_signoff_board('cls-so') where project_id = 'pj-so'), 'the class page lists both signatures for the project');
select t.as_('cara');
select t.ok((select count(*) = 1 from public.class_signoff_board('cls-so')), 'the school''s admin is shown only what they may read (the public project)');
reset role;
delete from public.school_admins where domain = 'signoff.edu' and uid = :'cara';
select t.as_('cara'); set local role authenticated;
select t.refused($$select * from public.class_signoff_board('cls-so')$$, '42501', 'someone outside the class and its school sees nothing');
reset role;
insert into public.school_admins (domain, uid, role) values ('signoff.edu', :'cara', 'admin');

-- The school's numbers and the dean's evidence export.
select t.as_('cara'); set local role authenticated;
select t.ok((public.school_overview('signoff.edu')->>'plans_signed')::int = 1 and (public.school_overview('signoff.edu')->>'results_signed')::int = 1
  and (select (c->>'plans_signed')::int = 1 and (c->>'results_signed')::int = 1 from jsonb_array_elements(public.school_overview('signoff.edu')->'by_class') c where c->>'id' = 'cls-so'),
  'the school counts signed plans and projects signed at the end, by class');
select t.ok((select count(*) = 1 from public.school_evidence('signoff.edu') where signoff = 'plan' and milestone = 'Project plan' and project = 'Wind tunnel balance'
             and detail = :plan and verified_by = 'Maya Patel' and verifier_role = 'professor' and verified_on is not null and milestone_id is null),
  'the export has a row for the signed plan: whose, which class, who signed and when');
select t.ok((select count(*) = 3 from public.school_evidence('signoff.edu') where signoff = 'result'), 'and marks each result signed at the end');
select t.ok((select count(*) = 1 from public.school_evidence('signoff.edu') where signoff = 'result' and milestone = 'Private milestone' and project = '' and detail = '' and evidence = '' and milestone_id is null)
  and not exists (select 1 from public.school_evidence('signoff.edu') where milestone like 'Supplier%' or detail = 'Kept private.'),
  'a private result stays "Private milestone" in the export');
reset role;
-- A project that left the class no longer counts as signed at the end, as for its plan.
update public.projects set community_id = null where id = 'pj-so';
select t.as_('cara'); set local role authenticated;
select t.ok((public.school_overview('signoff.edu')->>'results_signed')::int = 0 and (public.school_overview('signoff.edu')->>'plans_signed')::int = 0,
  'a project that left the class isn''t counted at the start or the end');
reset role;
update public.projects set community_id = 'cls-so' where id = 'pj-so';

-- The public showcase: a public project's signed plan and its results signed at the end; never the plan,
-- never a private result, never a private project's plan.
update public.class_plans set state = 'signed', signer_name = 'Maya Patel', answered_at = now() where id = :plan4;
select t.as_(''); set local role anon;
select public.public_school_showcase('signoff.edu') as s \gset
select t.ok((:'s'::jsonb->>'plans_signed')::int = 1 and (select p->>'project' = 'Wind tunnel balance' and p->>'signer' = 'Maya Patel' and p->>'student' = 'Ben Cho' and p->>'signed_at' is not null
             from jsonb_array_elements(:'s'::jsonb->'plans') p), 'the showcase lists the public project''s signed plan, who signed and when');
select t.ok((select count(*) = 2 from jsonb_array_elements(:'s'::jsonb->'items') e where e->>'signoff' = 'result'), 'its public results say they were signed at the end');
select t.ok(position('Supplier load test' in :'s') = 0 and position('six-axis force balance' in :'s') = 0 and position('Private capstone' in :'s') = 0,
  'never a private result, the plan''s text, or a private project''s plan');
reset role;

select 'class-signoffs tests: all passed';
rollback;
