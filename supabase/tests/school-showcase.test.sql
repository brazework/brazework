-- Tests for supabase/school-showcase.sql. The public showcase lists, signed out, a school's signed and
-- public work from its classes and verified clubs, and nothing else: not a private milestone, not one on
-- a private project, not one waiting, not a club the school didn't verify, not another school's, never
-- details or evidence; and only for a school that runs Brazework. The evidence export lists a private
-- milestone without its project, title, details, proof or id. Runs in one transaction; rolls back.
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select id as cara from auth.users where email = 'cara@forge.test' \gset

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
grant usage on schema t to authenticated, anon;
grant execute on all functions in schema t to authenticated, anon;

-- showcase.edu runs Brazework (official, Cara its campus admin); other.edu doesn't. Maya teaches a class
-- at showcase.edu; Ben is in it and in two clubs, one the school verified and one it didn't.
set local session_replication_role = replica;
insert into public.organizations (id, type, name, domain, official, verification_status, created_by) values
  ('o-show', 'school', 'Showcase State', 'showcase.edu', true, 'verified', :'cara'),
  ('o-other', 'school', 'Other College', 'other.edu', true, 'verified', :'cara');
insert into public.school_domains (domain, school) values ('showcase.edu', 'Showcase State'), ('other.edu', 'Other College') on conflict (domain) do nothing;
insert into public.school_admins (domain, uid, role) values ('showcase.edu', :'cara', 'admin');
insert into public.communities (id, name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain, course, term) values
  ('sc-class', 'EE 300 · Circuits', '', '', 'class', 'approval', '{}', '', :'maya', 'Maya Patel', 'showcase.edu', 'EE 300', 'Fall 2026'),
  ('sc-other', 'CS 100 · Intro', '', '', 'class', 'approval', '{}', '', :'maya', 'Maya Patel', 'other.edu', 'CS 100', 'Fall 2026');
insert into public.communities (id, name, about, field, type, privacy, topics, rules, owner_id, owner_name) values
  ('sc-club', 'Showcase Solar Car', '', 'Automotive', 'field', 'public', '{}', '', :'ben', 'Ben Cho'),
  ('sc-club2', 'Unverified Club', '', 'Robotics', 'field', 'public', '{}', '', :'ben', 'Ben Cho');
insert into public.club_school_links (community_id, school_name, school_domain, evidence_url, status) values
  ('sc-club', 'Showcase State', 'showcase.edu', 'https://example.com/charter', 'verified'),
  ('sc-club2', 'Showcase State', 'showcase.edu', 'https://example.com/charter2', 'pending');
insert into public.projects (id, owner_id, title, summary, status, community_id, private) values
  ('sp-open', :'ben', 'Bench power supply', 'A bench supply.', 'in_progress', 'sc-class', false),
  ('sp-closed', :'ben', 'Private class project', 'Kept to the class.', 'in_progress', 'sc-class', true),
  ('sp-club', :'ben', 'Solar car battery pack', 'The car''s pack.', 'in_progress', 'sc-club', false),
  ('sp-club2', :'ben', 'Unverified club robot', 'A robot.', 'in_progress', 'sc-club2', false),
  ('sp-elsewhere', :'ben', 'Other school project', 'Elsewhere.', 'in_progress', 'sc-other', false);
insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, evidence, status, reviewer_name, reviewer_role, reviewed_at, private) values
  ('sm-public', 'sp-open', :'ben', 'sc-class', 'EE 300 · Circuits', 'Holds 5 V under a 2 A load', 'secret-detail', 'https://example.com/secret-evidence', 'verified', 'Maya Patel', 'faculty', now() - interval '2 days', false),
  ('sm-private', 'sp-open', :'ben', 'sc-class', 'EE 300 · Circuits', 'Kept private by Ben', 'private-detail', 'https://example.com/private-evidence', 'verified', 'Maya Patel', 'faculty', now() - interval '1 day', true),
  ('sm-closedproj', 'sp-closed', :'ben', 'sc-class', 'EE 300 · Circuits', 'On a private project', '', '', 'verified', 'Maya Patel', 'faculty', now(), false),
  ('sm-pending', 'sp-open', :'ben', 'sc-class', 'EE 300 · Circuits', 'Waiting for Maya', '', '', 'pending', '', '', null, false),
  ('sm-club', 'sp-club', :'ben', 'sc-club', 'Showcase Solar Car', 'Pack passed the thermal test', '', '', 'verified', 'Ben Cho', 'officer', now() - interval '3 days', false),
  ('sm-club2', 'sp-club2', :'ben', 'sc-club2', 'Unverified Club', 'Unverified club work', '', '', 'verified', 'Ben Cho', 'officer', now(), false),
  ('sm-elsewhere', 'sp-elsewhere', :'ben', 'sc-other', 'CS 100 · Intro', 'Another school''s work', '', '', 'verified', 'Maya Patel', 'faculty', now(), false);
set local session_replication_role = origin;

-- ---------- Signed out: the showcase ----------
select set_config('request.jwt.claim.sub', '', true); set local role anon;
select public.public_school_showcase('Showcase.EDU') as s \gset
select t.ok((:'s'::jsonb->>'school') = 'Showcase State', 'signed out, a school that runs Brazework has a showcase, whatever the case of its domain');
select t.ok((select array_agg(e->>'id' order by e->>'id') from jsonb_array_elements(:'s'::jsonb->'items') e) = array['sm-club', 'sm-public'],
  'it lists signed, public work from its classes and verified clubs, and only that');
select t.ok((:'s'::jsonb->>'signed')::int = 2 and (:'s'::jsonb->>'students')::int = 1 and jsonb_array_length(:'s'::jsonb->'settings') = 2, 'with totals that count only what it lists');
select t.ok((select e->>'setting' = 'Showcase Solar Car' and e->>'kind' = 'club' and e->>'signer' = 'Ben Cho' from jsonb_array_elements(:'s'::jsonb->'items') e where e->>'id' = 'sm-club'),
  'each item says where it was done and who signed it');
select t.ok(position('secret-detail' in :'s') = 0 and position('secret-evidence' in :'s') = 0 and position('Kept private' in :'s') = 0
  and position('On a private project' in :'s') = 0 and position('Waiting for Maya' in :'s') = 0 and position('Another school' in :'s') = 0,
  'never details, evidence, private, waiting or another school''s work');
select t.ok(public.public_school_showcase('other.edu') is null, 'a school with no campus admin has no showcase');
select t.ok(public.public_school_showcase('nowhere.edu') is null, 'an unknown domain has none');
reset role;

-- ---------- The evidence export ----------
select set_config('request.jwt.claim.sub', :'cara', true); set local role authenticated;
select t.ok((select count(*) from public.school_evidence('showcase.edu')) = 4, 'the export still counts every signed milestone in classes and verified clubs');
select t.ok((select project = '' and detail = '' and evidence = '' and milestone_id is null and student = 'Ben Cho' and verified_by = 'Maya Patel'
               from public.school_evidence('showcase.edu') where milestone = 'Private milestone'),
  'a private milestone is listed as "Private milestone": who, where and who signed, no project, details, proof or id');
select t.ok(not exists (select 1 from public.school_evidence('showcase.edu') where milestone = 'Kept private by Ben' or detail = 'private-detail' or evidence like '%private-evidence%'),
  'its title, details and proof never reach the export');
select t.ok((select detail from public.school_evidence('showcase.edu') where milestone_id = 'sm-public') = 'secret-detail', 'public work keeps its details for the school');
reset role;
select set_config('request.jwt.claim.sub', :'ben', true); set local role authenticated;
do $$ begin
  perform public.school_evidence('showcase.edu');
  raise exception 'FAILED: a student read the school''s evidence export';
exception when insufficient_privilege then raise notice 'ok: a student can''t read the export';
end $$;
reset role;

select 'school-showcase: all passed' as passed;
rollback;
