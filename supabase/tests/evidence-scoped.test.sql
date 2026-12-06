-- Tests for supabase/evidence-scoped.sql (Linear BRA-102): the accreditation evidence export, scoped by
-- role. At evx.edu Josh is the campus admin, Ben the dean (admin) of Engineering, Cara the admin of its
-- Mechanical department, and Maya teaches. Classes sit in the department, the college directly, another
-- college and nowhere yet. Runs in one transaction; rolls back.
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
  ('ev-loose', 'GEN 101 · Unplaced', '', '', 'class', 'approval', '{}', '', :'maya', 'Maya Patel', 'evx.edu', 'GEN 101', 'Fall 2026', null);
insert into public.projects (id, owner_id, title, summary, status, community_id, private) values
  ('evp-me', :'maya', 'Stair climber', 'A class project.', 'in_progress', 'ev-me', false),
  ('evp-eng', :'maya', 'Bridge model', 'A class project.', 'in_progress', 'ev-eng', false),
  ('evp-bus', :'maya', 'Pitch deck', 'A class project.', 'in_progress', 'ev-bus', false),
  ('evp-loose', :'maya', 'Loose project', 'A class project.', 'in_progress', 'ev-loose', false);
insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, evidence, status, reviewer_name, reviewer_role, reviewed_at, private) values
  ('evm-me', 'evp-me', :'maya', 'ev-me', 'ME 410 · Capstone', 'Drive train passed', '', 'https://example.com/a', 'verified', 'Maya Patel', 'faculty', now(), false),
  ('evm-eng', 'evp-eng', :'maya', 'ev-eng', 'ENGR 100 · Design', 'Bridge held 40 kg', '', 'https://example.com/b', 'verified', 'Maya Patel', 'faculty', now(), false),
  ('evm-bus', 'evp-bus', :'maya', 'ev-bus', 'BUS 200 · Ventures', 'Pitched to judges', '', 'https://example.com/c', 'verified', 'Maya Patel', 'faculty', now(), false),
  ('evm-loose', 'evp-loose', :'maya', 'ev-loose', 'GEN 101 · Unplaced', 'Unplaced result', '', 'https://example.com/d', 'verified', 'Maya Patel', 'faculty', now(), false),
  ('evm-wait', 'evp-me', :'maya', 'ev-me', 'ME 410 · Capstone', 'Still waiting', '', 'https://example.com/e', 'pending', '', '', null, false);
set local session_replication_role = origin;

create function t.ids(who uuid) returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', who::text, true);
  return (select string_agg(milestone_id, ',' order by milestone_id) from public.school_evidence('evx.edu'));
end $$;
grant execute on function t.ids(uuid) to authenticated;

set local role authenticated;
select t.ok(t.ids(:'josh') = 'evm-bus,evm-eng,evm-loose,evm-me', 'the campus admin exports everything signed, placed or not, and nothing waiting');
select t.ok(t.ids(:'ben') = 'evm-eng,evm-me', 'the dean of Engineering exports the college and its departments, not Business or unplaced work');
select t.ok(t.ids(:'cara') = 'evm-me', 'a department admin exports only their department');
select set_config('request.jwt.claim.sub', :'maya', true);
select t.must_fail($$select * from public.school_evidence('evx.edu')$$, 'Only your school''s admins see this');
reset role;

select 'evidence-scoped: all passed' as passed;
rollback;
