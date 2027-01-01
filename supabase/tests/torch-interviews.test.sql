-- Tests for supabase/torch-interviews.sql (Linear BRA-160): nobody signed in or out touches the tables;
-- only an admin of a verified company creates roles and sends invites, for its own company; one open invite
-- per address per role and 50 invites a day; links are the server's alone; an outcome needs a report; the
-- shape of each way in holds. Runs in one transaction; rolls back.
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

insert into public.organizations (id, type, name, domain, verification_status) values
  ('ti-acme', 'company', 'Acme Robotics', 'acme-ti.test', 'verified'),
  ('ti-globex', 'company', 'Globex', 'globex-ti.test', 'verified'),
  ('ti-paused', 'company', 'Paused Co', 'paused-ti.test', 'suspended');
insert into public.organization_admins (org_id, uid) values ('ti-acme', :'maya'), ('ti-globex', :'ben'), ('ti-paused', :'maya');

-- ---------- Roles ----------
select t.as_('maya'); set local role authenticated;
select public.create_role('ti-acme', ' Mechanical Design Engineer ', 'mechanical', '["FEA", "Design for manufacture"]') as r1 \gset
select set_config('t.r1', :'r1', false);
select t.refused($$select public.create_role('ti-acme', 'x', 'mechanical', '["FEA"]')$$, 'P0001', 'a role needs a few words');
select t.refused($$select public.create_role('ti-acme', 'Engineer', 'mechanical', '[]')$$, 'P0001', 'a role needs at least one skill');
select t.refused($$select public.create_role('ti-acme', 'Engineer', 'mechanical', '["a","b","c","d","e"]')$$, 'P0001', 'at most four skills');
select t.refused($$select public.create_role('ti-acme', 'Engineer', 'alchemy', '["FEA"]')$$, '23514', 'the field is one of the STEM fields');
select t.refused($$select public.create_role('ti-paused', 'Engineer', 'mechanical', '["FEA"]')$$, 'P0001', 'a company that isn''t verified can''t create roles');
select t.refused($$select public.create_role('ti-globex', 'Engineer', 'mechanical', '["FEA"]')$$, '42501', 'only the company''s own admins create its roles');
select t.ok((select count(*) = 1 and bool_and(title = 'Mechanical Design Engineer' and invited = 0) from public.org_roles('ti-acme')),
  'the admin sees the role, title trimmed, nobody invited yet');

-- ---------- Invites ----------
select public.send_role_invite(:'r1'::uuid, ' Candidate.One@Example.com ') as i1 \gset
select set_config('t.i1', :'i1', false);
select t.refused($$select public.send_role_invite(current_setting('t.r1')::uuid, 'candidate.one@example.com')$$, 'P0001', 'one open invite per address per role');
select t.refused($$select public.send_role_invite(current_setting('t.r1')::uuid, 'not an email')$$, 'P0001', 'it has to be an email address');
select t.ok((select count(*) = 1 and bool_and(email = 'candidate.one@example.com' and status = 'sent') from public.role_interviews(:'r1'::uuid)),
  'the admin sees the invite, address lower-cased, waiting');
select t.ok((select invited = 1 from public.org_roles('ti-acme')), 'the role counts one invited');
select t.refused($$select public.record_interview_outcome(current_setting('t.i1')::uuid, 'hired')$$, 'P0001', 'no outcome before a report');
-- Nobody signed in touches a table directly.
select t.refused($$select id from public.roles$$, '42501', 'roles: no direct reads');
select t.refused($$select id from public.interviews$$, '42501', 'interviews: no direct reads');
select t.refused($$select id from public.interview_turns$$, '42501', 'turns: no direct reads');
select t.refused($$select id from public.interview_receipts$$, '42501', 'receipts: no direct reads');
select t.refused($$select id from public.receipt_shares$$, '42501', 'shares: no direct reads');
select t.refused($$select id from public.torch_runs$$, '42501', 'runs: no direct reads');
select t.refused($$insert into public.interviews (origin, owner_id) values ('self_started', current_setting('t.maya')::uuid)$$, '42501', 'interviews: no direct writes');
-- Links are the server's alone.
select t.refused($$select public.arm_interview(current_setting('t.i1')::uuid, repeat('a', 64))$$, '42501', 'a member can''t arm a link');
select t.refused($$select public.interview_by_hash(repeat('a', 64))$$, '42501', 'a member can''t open a link through the database');
reset role;

select t.as_('ben'); set local role authenticated;
select t.refused($$select * from public.org_roles('ti-acme')$$, '42501', 'another company can''t list the roles');
select t.refused($$select * from public.role_interviews(current_setting('t.r1')::uuid)$$, '42501', 'another company can''t list the candidates');
select t.refused($$select public.send_role_invite(current_setting('t.r1')::uuid, 'x@example.com')$$, '42501', 'another company can''t invite to the role');
select t.refused($$select public.withdraw_role_invite(current_setting('t.i1')::uuid)$$, '42501', 'another company can''t withdraw the invite');
select t.refused($$select public.close_role(current_setting('t.r1')::uuid)$$, '42501', 'another company can''t close the role');
reset role;

select t.as_(''); set local role anon;
select t.refused($$select * from public.org_roles('ti-acme')$$, '42501', 'signed out, nothing to list');
select t.refused($$select public.create_role('ti-acme', 'Engineer', 'mechanical', '["FEA"]')$$, '42501', 'signed out, no roles');
select t.refused($$select id from public.interviews$$, '42501', 'signed out, no direct reads');
select t.ok(public.torch_interviews_ready(), 'the feature flag answers signed out');
reset role;

-- ---------- The link, through the server ----------
set local role service_role;
select t.ok((public.interview_by_hash(repeat('a', 64))).id is null, 'before it''s armed, no link opens it');
select public.arm_interview(:'i1'::uuid, repeat('a', 64));
select t.refused($$select public.arm_interview(current_setting('t.i1')::uuid, repeat('b', 64))$$, 'P0001', 'an invite is armed once');
select t.ok((public.interview_by_hash(repeat('a', 64))).id = :'i1'::uuid, 'the link opens the interview');
select t.ok((public.interview_by_hash(repeat('f', 64))).id is null, 'a made-up link opens nothing');
reset role;

-- ---------- Withdraw, close, limits ----------
select t.as_('maya'); set local role authenticated;
select public.withdraw_role_invite(:'i1'::uuid);
select t.refused($$select public.withdraw_role_invite(current_setting('t.i1')::uuid)$$, 'P0001', 'a withdrawn invite is closed');
select t.ok(public.send_role_invite(:'r1'::uuid, 'candidate.one@example.com') is not null, 'after withdrawing, the same address can be invited again');
reset role;
set local role service_role;
select t.ok((public.interview_by_hash(repeat('a', 64))).id is null, 'a withdrawn link opens nothing');
reset role;

-- The 50-a-day cap counts every invite the company sent today.
insert into public.interviews (origin, org_id, role_id, email, field, skills)
  select 'invited', 'ti-acme', :'r1'::uuid, 'bulk' || g || '@example.com', 'mechanical', '["FEA"]' from generate_series(1, 48) g;
select t.as_('maya'); set local role authenticated;
select t.refused($$select public.send_role_invite(current_setting('t.r1')::uuid, 'fifty-one@example.com')$$, 'P0001', '50 invites a day per company');
select public.close_role(:'r1'::uuid);
reset role;
update public.interviews set created_at = now() - interval '2 days' where org_id = 'ti-acme';
select t.as_('maya'); set local role authenticated;
select t.refused($$select public.send_role_invite(current_setting('t.r1')::uuid, 'late@example.com')$$, 'P0001', 'a closed role takes no invites');
reset role;

-- ---------- Outcome needs a report ----------
update public.interviews set state = 'reported', result = 'holds_up', reported_at = now() where id = :'i1'::uuid;
select t.as_('maya'); set local role authenticated;
select t.refused($$select public.record_interview_outcome(current_setting('t.i1')::uuid, 'promoted')$$, 'P0001', 'an outcome is interviewed, hired or not a fit');
select public.record_interview_outcome(:'i1'::uuid, 'interviewed');
reset role;
select t.ok((select outcome = 'interviewed' and outcome_at is not null from public.interviews where id = :'i1'::uuid), 'the outcome is recorded');

-- ---------- Shape of each way in ----------
select t.refused($$insert into public.interviews (origin, owner_id) values ('invited', current_setting('t.maya')::uuid)$$, '23514', 'an invite needs a company, a role and an address');
select t.refused($$insert into public.interviews (origin) values ('self_started')$$, '23514', 'a self-started interview needs an owner');
select t.refused($$insert into public.interviews (origin, owner_id, token_hash) values ('club', current_setting('t.maya')::uuid, repeat('c', 64))$$, '23514', 'only invites have links');
select t.refused($$update public.interviews set result = 'green' where id = current_setting('t.i1')::uuid$$, '23514', 'results are holds_up, partly_confirmed or not_confirmed');
insert into public.interviews (origin, owner_id, title, field, described_only) values ('self_started', :'maya', 'Platform migration', 'software', true);
select t.ok((select count(*) = 1 from public.interviews where owner_id = :'maya'::uuid), 'a self-started interview with an owner is fine');

rollback;
\echo 'torch-interviews tests: all passed'
