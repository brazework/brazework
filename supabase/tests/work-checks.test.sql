-- Tests for supabase/work-checks.sql (Linear BRA-131): a company admin sends a work check and reads only
-- their own company's; an applicant's link works only once the server arms it, and every step a link
-- takes is the server's alone; the company sees nothing the applicant shared until they submit; a result
-- is recorded once, by the server; withdrawn and expired links open nothing. Runs in one transaction; rolls back.
\set QUIET on
begin;

select id as maya from auth.users where email = 'maya@forge.test' \gset
select id as ben from auth.users where email = 'ben@forge.test' \gset
select set_config('t.maya', :'maya', false), set_config('t.ben', :'ben', false);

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

-- Two companies: Maya runs Acme (verified), Ben runs Globex (verified), and Maya also runs a suspended one.
insert into public.organizations (id, type, name, domain, verification_status) values
  ('wc-acme', 'company', 'Acme Robotics', 'acme-wc.test', 'verified'),
  ('wc-globex', 'company', 'Globex', 'globex-wc.test', 'verified'),
  ('wc-paused', 'company', 'Paused Co', 'paused-wc.test', 'suspended');
insert into public.organization_admins (org_id, uid) values ('wc-acme', :'maya'), ('wc-globex', :'ben'), ('wc-paused', :'maya');

-- ---------- Sending ----------
select t.as_('maya'); set local role authenticated;
select public.send_work_check('wc-acme', ' Applicant.One@Example.com ', 'Embedded Software Engineer') as c1 \gset
select set_config('t.c1', :'c1', false);
select t.refused($$select public.send_work_check('wc-acme', 'applicant.one@example.com', 'Embedded Software Engineer')$$, 'P0001', 'one open check per applicant per company');
select t.refused($$select public.send_work_check('wc-acme', 'not an email', 'Engineer')$$, 'P0001', 'it has to be an email address');
select t.refused($$select public.send_work_check('wc-acme', 'two@example.com', 'x')$$, 'P0001', 'the role needs a few words');
select t.refused($$select public.send_work_check('wc-paused', 'two@example.com', 'Engineer')$$, 'P0001', 'a company that isn''t verified can''t send checks');
select t.refused($$select public.send_work_check('wc-globex', 'two@example.com', 'Engineer')$$, '42501', 'only the company''s own admins send its checks');
select t.refused($$select id from public.work_checks$$, '42501', 'nobody signed in reads the table directly');
select t.refused($$insert into public.work_checks (org_id, email, role_title) values ('wc-acme', 'x@example.com', 'Engineer')$$, '42501', 'nobody signed in writes the table directly');
select t.ok((select count(*) = 1 and bool_and(email = 'applicant.one@example.com' and status = 'sent' and result is null) from public.org_work_checks('wc-acme')),
  'the admin sees the check, address lower-cased, waiting');
-- Only the server touches links and results.
select t.refused($$select public.arm_work_check(current_setting('t.c1')::uuid, repeat('a', 64))$$, '42501', 'a member can''t arm a link');
select t.refused($$select public.open_work_check(repeat('a', 64))$$, '42501', 'a member can''t open a link through the database');
select t.refused($$select public.start_work_check(repeat('a', 64), '', '', '{}', '["q"]')$$, '42501', 'a member can''t start a check');
select t.refused($$select public.submit_work_check(repeat('a', 64), '[]', '')$$, '42501', 'a member can''t submit a check');
select t.refused($$select public.record_work_check_report(current_setting('t.c1')::uuid, 'green', '["x"]', '[]', '{}')$$, '42501', 'a member can''t write a result');
reset role;

select t.as_('ben'); set local role authenticated;
select t.refused($$select * from public.org_work_checks('wc-acme')$$, '42501', 'another company can''t list them');
select t.refused($$select public.org_work_check(current_setting('t.c1')::uuid)$$, '42501', 'another company can''t read one');
select t.refused($$select public.withdraw_work_check(current_setting('t.c1')::uuid)$$, '42501', 'another company can''t withdraw one');
reset role;

select t.as_(''); set local role anon;
select t.refused($$select * from public.org_work_checks('wc-acme')$$, '42501', 'signed out, nothing to list');
select t.refused($$select public.open_work_check(repeat('a', 64))$$, '42501', 'signed out, no database way into a link');
reset role;

-- ---------- The applicant's link, through the server ----------
set local role service_role;
select t.ok(public.open_work_check(repeat('a', 64)) is null, 'before it''s armed, no link opens it');
select public.arm_work_check(:'c1'::uuid, repeat('a', 64));
select t.refused($$select public.arm_work_check(current_setting('t.c1')::uuid, repeat('b', 64))$$, 'P0001', 'a check is armed once');
select t.ok(public.open_work_check(repeat('f', 64)) is null, 'a made-up link opens nothing');
select t.ok((public.open_work_check(repeat('a', 64)) ->> 'company') = 'Acme Robotics', 'the link opens the check, with the company''s name');
select t.refused($$select public.start_work_check(repeat('a', 64), 'https://github.com/demo/rover', 'ava-demo', '{}', '[]')$$, 'P0001', 'a check asks at least one question');
select t.refused($$select public.start_work_check(repeat('a', 64), 'https://evil.example/x', 'ava-demo', '{}', '["q"]')$$, '23514', 'only a public GitHub project link is kept');
select public.start_work_check(repeat('a', 64), 'https://github.com/demo/rover', 'ava-demo', '{"theirs": 9, "total": 10}',
  '["Why two steps?", "Why interrupts?", "What would you change?"]');
reset role;

select t.as_('maya'); set local role authenticated;
select t.ok((select status = 'started' from public.org_work_checks('wc-acme')), 'the admin sees it started');
select t.ok((select public.org_work_check(current_setting('t.c1')::uuid) ->> 'repo_url') is null
         and (select public.org_work_check(current_setting('t.c1')::uuid) ->> 'questions') is null,
  'until the applicant submits, the company sees nothing they shared');
reset role;

set local role service_role;
select t.refused($$select public.submit_work_check(repeat('a', 64), '["Two steps hold position on slopes.", "Polling missed ticks."]', '')$$, 'P0001', 'every question needs an answer');
select t.refused($$select public.submit_work_check(repeat('a', 64), '["ok", "Polling missed ticks at speed.", "Raise the PWM frequency."]', '')$$, 'P0001', 'an answer needs a sentence');
select t.refused($$select public.submit_work_check(repeat('a', 64), '["Two steps hold position on slopes.", "Polling missed ticks at speed.", "Raise the PWM frequency."]', 'applicant.one@example.com')$$, 'P0001', 'the applicant can''t vouch for themselves');
select public.submit_work_check(repeat('a', 64), '["Two steps hold position on slopes.", "Polling missed ticks at speed.", "Raise the PWM frequency."]', 'Lena.Ortiz@demo.edu');
select t.refused($$select public.submit_work_check(repeat('a', 64), '["Two steps hold position on slopes.", "Polling missed ticks at speed.", "Raise the PWM frequency."]', '')$$, 'P0001', 'a check is submitted once');
select t.refused($$select public.start_work_check(repeat('a', 64), 'https://github.com/demo/other', 'ava-demo', '{}', '["q"]')$$, 'P0001', 'after submitting, the project can''t be swapped');
reset role;

select t.as_('maya'); set local role authenticated;
select t.ok((select public.org_work_check(current_setting('t.c1')::uuid) ->> 'repo_url') = 'https://github.com/demo/rover'
         and jsonb_array_length(public.org_work_check(current_setting('t.c1')::uuid) -> 'answers') = 3,
  'once submitted, the company reads the project and the answers');
select t.ok(not (public.org_work_check(current_setting('t.c1')::uuid) ? 'token_hash'), 'the company never sees the link');
reset role;

set local role service_role;
select t.refused($$select public.record_work_check_report(current_setting('t.c1')::uuid, 'pass', '["x"]', '[]', '{}')$$, 'P0001', 'a result is green, yellow or red, never pass or fail');
select t.refused($$select public.record_work_check_report(current_setting('t.c1')::uuid, 'green', '[]', '[]', '{}')$$, 'P0001', 'a result comes with reasons');
select t.refused($$select public.record_work_check_report(current_setting('t.c1')::uuid, null, '["x"]', '[]', '{}')$$, 'P0001', 'a result can''t be left empty');
select public.record_work_check_report(:'c1'::uuid, 'green', '["Wrote 90% of the commits.", "Answers match the code.", "A professor vouched."]', '[]', '{}');
select t.refused($$select public.record_work_check_report(current_setting('t.c1')::uuid, 'red', '["x"]', '[]', '{}')$$, 'P0001', 'a result is recorded once');
reset role;

select t.as_('maya'); set local role authenticated;
select t.ok((select status = 'reported' and result = 'green' from public.org_work_checks('wc-acme')), 'the admin sees the result');
select t.refused($$select public.withdraw_work_check(current_setting('t.c1')::uuid)$$, 'P0001', 'a reported check can''t be withdrawn');

-- ---------- Withdrawn and expired links open nothing ----------
select public.send_work_check('wc-acme', 'two@example.com', 'Firmware Intern') as c2 \gset
select public.send_work_check('wc-acme', 'three@example.com', 'Firmware Intern') as c3 \gset
reset role;
set local role service_role;
select public.arm_work_check(:'c2'::uuid, repeat('c', 64));
select public.arm_work_check(:'c3'::uuid, repeat('d', 64));
reset role;
select t.as_('maya'); set local role authenticated;
select public.withdraw_work_check(:'c2'::uuid);
reset role;
update public.work_checks set expires_at = now() - interval '1 minute' where id = :'c3';
set local role service_role;
select t.ok(public.open_work_check(repeat('c', 64)) is null, 'a withdrawn link opens nothing');
select t.ok(public.open_work_check(repeat('d', 64)) is null, 'an expired link opens nothing');
select t.ok(public.open_work_check(repeat('a', 64)) ->> 'state' = 'reported', 'a reported check still opens, to show it''s done');
reset role;
select t.as_('maya'); set local role authenticated;
select t.ok((select status from public.org_work_checks('wc-acme') where email = 'three@example.com') = 'expired', 'the admin sees it expired');
select public.send_work_check('wc-acme', 'three@example.com', 'Firmware Intern') is not null as resent \gset
select t.ok(:'resent'::boolean, 'after it expires, the company can send the applicant a new one');
reset role;

\echo 'work-checks tests: all passed'
rollback;
