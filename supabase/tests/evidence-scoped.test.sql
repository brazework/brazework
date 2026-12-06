-- Tests for supabase/evidence-scoped.sql (Linear BRA-102): the accreditation evidence export, scoped by
-- role. At evx.edu Josh is the campus admin, Ben the dean (admin) of Engineering, Cara the admin of its
-- Mechanical department, and Maya teaches (and, later, is view-only). Classes sit in the department, the
-- college directly, another college and nowhere yet; verified clubs and signed class plans sit in
-- Mechanical and in Business. Runs in one transaction; rolls back.
\set QUIET on
begin;

select id as josh from auth.users where email = 'josh@forge.test' \gset
select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as cara from auth.users where email = 'cara@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.must_fail(q text, needle text) returns void language plpgsql as $$
begin
  begin execute q;
  exception when others then
    if position(lower(needle) in lower(sqlerrm)) = 0 then raise exception 'FAILED: expected "%" but got "%" for: %', needle, sqlerrm, q; end if;
    return;
  end;
  raise exception 'FAILED: expected an error ("%") for: %', needle, q;
end $$;
grant usage on schema t to authenticated;
grant execute on all functions in schema t to authenticated;

set local session_replication_role = replica;
delete from public.forge_admins where uid in (:'josh', :'ben', :'cara', :'maya');
insert into public.organizations (id, type, name, domain, official, verification_status, created_by) values
  ('o-evx', 'school', 'Evidence State', 'evx.edu', true, 'verified', :'josh');
insert into public.school_domains (domain, school) values ('evx.edu', 'Evidence State') on conflict (domain) do nothing;
insert into public.school_units (id, domain, parent_id, kind, name) values
  ('u-eng', 'evx.edu', null, 'college', 'College of Engineering'),
  ('u-me', 'evx.edu', 'u-eng', 'department', 'Mechanical Engineering'),
  ('u-bus', 'evx.edu', null, 'college', 'School of Business');
insert into public.school_admins (domain, unit_id, uid, role) values
  ('evx.edu', null, :'josh', 'admin'), ('evx.edu', 'u-eng', :'ben', 'admin'), ('evx.edu', 'u-me', :'cara', 'admin');
insert into public.communities (id, name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain, course, term, unit_id) values
  ('ev-me', 'ME 410 · Capstone', '', '', 'class', 'approval', '{}', '', :'maya', 'Maya Patel', 'evx.edu', 'ME 410', 'Fall 2026', 'u-me'),
  ('ev-eng', 'ENGR 100 · Design', '', '', 'class', 'approval', '{}', '', :'maya', 'Maya Patel', 'evx.edu', 'ENGR 100', 'Fall 2026', 'u-eng'),
  ('ev-bus', 'BUS 200 · Ventures', '', '', 'class', 'approval', '{}', '', :'maya', 'Maya Patel', 'evx.edu', 'BUS 200', 'Fall 2026', 'u-bus'),
  ('ev-loose', 'GEN 101 · Unplaced', '', '', 'class', 'approval', '{}', '', :'maya', 'Maya Patel', 'evx.edu', 'GEN 101', 'Fall 2026', null),
  ('evc-me', 'Rocket Lab', '', '', 'project', 'public', '{}', '', :'maya', 'Maya Patel', null, '', '', null),
  ('evc-bus', 'Startup Club', '', '', 'project', 'public', '{}', '', :'maya', 'Maya Patel', null, '', '', null);
insert into public.club_school_links (community_id, school_name, school_domain, evidence_url, status, unit_id) values
  ('evc-me', 'Evidence State', 'evx.edu', 'https://example.com/rocket', 'verified', 'u-me'),
  ('evc-bus', 'Evidence State', 'evx.edu', 'https://example.com/startup', 'verified', 'u-bus');
insert into public.projects (id, owner_id, title, summary, status, community_id, private) values
  ('evp-me', :'maya', 'Stair climber', 'A class project.', 'in_progress', 'ev-me', false),
  ('evp-eng', :'maya', 'Bridge model', 'A class project.', 'in_progress', 'ev-eng', false),
  ('evp-bus', :'maya', 'Pitch deck', 'A class project.', 'in_progress', 'ev-bus', false),
  ('evp-loose', :'maya', 'Loose project', 'A class project.', 'in_progress', 'ev-loose', false),
  ('evpc-me', :'maya', 'Hybrid motor', 'A club project.', 'in_progress', 'evc-me', false),
  ('evpc-bus', :'maya', 'Campus app', 'A club project.', 'in_progress', 'evc-bus', false);
insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, evidence, status, reviewer_name, reviewer_role, reviewed_at, private) values
  ('evm-me', 'evp-me', :'maya', 'ev-me', 'ME 410 · Capstone', 'Drive train passed', '', 'https://example.com/a', 'verified', 'Maya Patel', 'faculty', now(), false),
  ('evm-eng', 'evp-eng', :'maya', 'ev-eng', 'ENGR 100 · Design', 'Bridge held 40 kg', '', 'https://example.com/b', 'verified', 'Maya Patel', 'faculty', now(), false),
  ('evm-bus', 'evp-bus', :'maya', 'ev-bus', 'BUS 200 · Ventures', 'Pitched to judges', '', 'https://example.com/c', 'verified', 'Maya Patel', 'faculty', now(), false),
  ('evm-loose', 'evp-loose', :'maya', 'ev-loose', 'GEN 101 · Unplaced', 'Unplaced result', '', 'https://example.com/d', 'verified', 'Maya Patel', 'faculty', now(), false),
  ('evm-wait', 'evp-me', :'maya', 'ev-me', 'ME 410 · Capstone', 'Still waiting', '', 'https://example.com/e', 'pending', '', '', null, false),
  ('evmc-me', 'evpc-me', :'maya', 'evc-me', 'Rocket Lab', 'Static fire', '', 'https://example.com/f', 'verified', 'Maya Patel', 'officer', now(), false),
  ('evmc-bus', 'evpc-bus', :'maya', 'evc-bus', 'Startup Club', 'First users', '', 'https://example.com/g', 'verified', 'Maya Patel', 'officer', now(), false);
insert into public.class_plans (project_id, class_id, email, title, plan, token_hash, state, signer_name, answered_at) values
  ('evp-me', 'ev-me', 'prof@evx.edu', 'Stair climber', 'Build a stair-climbing robot and test it on three campus stairwells.', repeat('a', 64), 'signed', 'Maya Patel', now()),
  ('evp-bus', 'ev-bus', 'prof@evx.edu', 'Pitch deck', 'Write a pitch for a campus venture and present it to three judges.', repeat('b', 64), 'signed', 'Maya Patel', now());
set local session_replication_role = origin;

create function t.ids(who uuid) returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', who::text, true);
  return (select string_agg(milestone_id, ',' order by milestone_id) from public.school_evidence('evx.edu'));
end $$;
grant execute on function t.ids(uuid) to authenticated;
create function t.plans(who uuid) returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', who::text, true);
  return (select string_agg(setting, ',' order by setting) from public.school_evidence('evx.edu') where signoff = 'plan');
end $$;
grant execute on function t.plans(uuid) to authenticated;

set local role authenticated;
select t.ok(t.ids(:'josh') = 'evm-bus,evm-eng,evm-loose,evm-me,evmc-bus,evmc-me', 'the campus admin exports everything signed, classes and clubs, placed or not, and nothing waiting');
select t.ok(t.ids(:'ben') = 'evm-eng,evm-me,evmc-me', 'the dean of Engineering exports the college and its departments, its clubs too, not Business or unplaced work');
select t.ok(t.ids(:'cara') = 'evm-me,evmc-me', 'a department admin exports only their department, its classes and clubs');
select t.ok(t.plans(:'josh') = 'BUS 200 · Ventures,ME 410 · Capstone', 'the campus admin exports every signed class plan');
select t.ok(t.plans(:'ben') = 'ME 410 · Capstone', 'the dean gets the plans in their college, not another college''s');
select t.ok(t.plans(:'cara') = 'ME 410 · Capstone', 'a department admin gets only their department''s plans');
select set_config('request.jwt.claim.sub', :'maya', true);
select t.must_fail($$select * from public.school_evidence('evx.edu')$$, 'Only your school''s admins see this');
reset role;

-- View-only staff don't export named records, at the campus or in a college.
insert into public.school_admins (domain, unit_id, uid, role) values ('evx.edu', null, :'maya', 'viewer');
set local role authenticated;
select set_config('request.jwt.claim.sub', :'maya', true);
select t.must_fail($$select * from public.school_evidence('evx.edu')$$, 'Only your school''s admins see this');
reset role;
update public.school_admins set unit_id = 'u-eng' where domain = 'evx.edu' and uid = :'maya';
set local role authenticated;
select set_config('request.jwt.claim.sub', :'maya', true);
select t.must_fail($$select * from public.school_evidence('evx.edu')$$, 'Only your school''s admins see this');
select t.ok(t.ids(:'ben') = 'evm-eng,evm-me,evmc-me', 'a viewer beside the dean changes nothing for the dean');
reset role;

select 'evidence-scoped: all passed' as passed;
rollback;
