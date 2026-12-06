-- Tests for supabase/sponsor-listings.sql (Linear BRA-108): a project's sponsor links to the company's
-- account, a club sponsorship is set up by Brazework and accepted by the club, the badge shows only where
-- the caller can already see the club or project, the sponsor sees what it sponsors (private projects
-- too, never a private milestone), and a private sponsored project goes public only when both agree.
-- Runs in one transaction; rolls back. Uses the seeded test members:
--   ben   owns the class project and the club      maya  the class's professor
--   cara  an admin of the sponsor company          josh  a Brazework admin
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select id as cara from auth.users where email = 'cara@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.maya', :'maya', false), set_config('t.josh', :'josh', false), set_config('t.cara', :'cara', false), set_config('t.nobody', '', false);

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
create function t.refused(call text, state text, what text) returns void language plpgsql as $$
begin
  execute call;
  raise exception 'FAILED: % (it was allowed)', what;
exception when others then
  if sqlstate = state then raise notice 'ok: %', what; else raise exception 'FAILED: % (got %: %)', what, sqlstate, sqlerrm; end if;
end $$;
grant usage on schema t to authenticated, anon, service_role;
grant execute on all functions in schema t to authenticated, anon, service_role;

-- The sponsor company (Cara runs it), another company (Josh's), and Josh as a Brazework admin.
insert into public.organizations (id, type, name, domain, verification_status) values
  ('sl-acme', 'company', 'Acme Robotics Inc.', 'acme-robotics.com', 'suspended'),
  ('sl-other', 'company', 'Other Co', 'other-co.com', 'verified');
insert into public.organization_admins (org_id, uid) values ('sl-acme', :'cara'), ('sl-other', :'josh');
insert into public.forge_admins (uid) values (:'josh') on conflict do nothing;

-- A class with Ben's private group project, and Ben's club with a private project of its own.
insert into public.school_domains (domain, school) values ('listings-test.edu', 'Listings Test University') on conflict do nothing;
insert into public.communities (id, name, type, privacy, owner_id, school_domain, course, term) values
  ('cls-sl-t', 'ME 410 · Capstone Design', 'class', 'approval', :'maya', 'listings-test.edu', 'ME 410', 'Spring 2027');
insert into public.communities (id, name, type, privacy, owner_id) values ('club-sl-t', 'Robotics Club', 'field', 'public', :'ben');
insert into public.community_members (community_id, uid, role) values
  ('cls-sl-t', :'maya', 'owner'), ('cls-sl-t', :'ben', 'member'), ('club-sl-t', :'ben', 'owner');
insert into public.projects (id, owner_id, title, summary, community_id, private) values
  ('pj-sl-t', :'ben', 'Wind tunnel balance', 'A six-axis balance.', 'cls-sl-t', true),
  ('pj-club-sl-t', :'ben', 'Club rover', 'The club''s rover.', 'club-sl-t', true);
select t.as_('ben');
insert into public.milestones (id, project_id, owner_id, title, status, private, evidence) values
  ('ms-sl-open', 'pj-sl-t', :'ben', 'Balance calibrated', 'pending', false, 'https://example.com/run-1'),
  ('ms-sl-hidden', 'pj-sl-t', :'ben', 'Private note', 'pending', true, 'https://example.com/run-2');

-- ---------- Linking a project's sponsor to the company ----------
select t.as_('ben');
select public.set_project_sponsor('pj-sl-t', 'Acme Robotics', array['sam@acme-robotics.com', 'lee.chen@gmail.com']);
select t.ok((select org_id is null from public.project_sponsors where project_id = 'pj-sl-t'), 'a company that isn''t verified isn''t linked');
update public.organizations set verification_status = 'verified' where id = 'sl-acme';
select t.ok((select org_id = 'sl-acme' and not public_ok from public.project_sponsors where project_id = 'pj-sl-t'), 'once verified, the sponsor links to it, and hasn''t agreed to go public');
select public.set_project_sponsor('pj-sl-t', 'Acme Robotics', array['lee.chen@gmail.com']);
select t.ok((select org_id is null from public.project_sponsors where project_id = 'pj-sl-t'), 'with no address on its domain, the link goes');
select public.set_project_sponsor('pj-sl-t', 'Acme Robotics', array['sam@acme-robotics.com']);
select t.ok((select org_id = 'sl-acme' from public.project_sponsors where project_id = 'pj-sl-t'), 'and comes back with one');
select t.ok((public.project_sponsor('pj-sl-t')->>'org') = 'Acme Robotics Inc.' and (public.project_sponsor('pj-sl-t')->>'linked')::boolean, 'the team sees which company account it''s linked to');

-- ---------- The badge ----------
select t.as_('nobody'); set local role anon;
select t.ok(not exists (select 1 from public.sponsor_badges(array['pj-sl-t'], '{}')), 'signed out, a private project shows no badge');
reset role;
select t.as_('ben');
select t.ok((select company = 'Acme Robotics Inc.' from public.sponsor_badges(array['pj-sl-t'], '{}')), 'the team sees "Sponsored by" with the company account''s name');
select t.as_('josh');
select t.ok(not exists (select 1 from public.sponsor_badges(array['pj-sl-t'], '{}')), 'another company sees nothing of a private project');

-- ---------- What the sponsor sees ----------
select t.as_('cara');
select t.ok(public.sponsor_sees_project('pj-sl-t'), 'the sponsor''s admin sees the private project');
select t.ok((select company = 'Acme Robotics Inc.' from public.sponsor_badges(array['pj-sl-t'], '{}')), 'and its badge');
select t.ok(jsonb_array_length(public.org_sponsorships('sl-acme')->'projects') = 1
  and (public.org_sponsorships('sl-acme')->'projects'->0->>'private')::boolean
  and (public.org_sponsorships('sl-acme')->'projects'->0->>'waiting')::int = 1, 'it''s on the company''s Sponsored list, private, with one milestone waiting (the private one not counted)');
select t.ok(jsonb_array_length(public.sponsored_project('pj-sl-t')->'milestones') = 1
  and public.sponsored_project('pj-sl-t')->'milestones'->0->>'title' = 'Balance calibrated', 'the sponsor never sees a milestone its student keeps private');
select t.as_('josh');
select t.refused($$select public.org_sponsorships('sl-acme')$$, '42501', 'only the company''s admins see its list');
select t.ok(jsonb_array_length(public.org_sponsorships('sl-other')->'projects') = 0, 'another company''s list is empty');
select t.as_('maya');
select t.refused($$select public.sponsored_project('pj-sl-t')$$, '42501', 'the sponsor view is the sponsor''s (the professor uses the project page)');

-- ---------- Going public takes both ----------
select t.as_('ben');
select t.refused($$update public.projects set private = false where id = 'pj-sl-t'$$, '42501', 'the team can''t make it public before the sponsor agrees');
select t.refused($$select public.set_sponsor_public_ok('pj-sl-t', true)$$, '42501', 'and can''t agree for the sponsor');
select t.as_('cara');
select t.ok(public.set_sponsor_public_ok('pj-sl-t', true), 'the sponsor agrees');
select t.ok((select private from public.projects where id = 'pj-sl-t'), 'which on its own publishes nothing');
select t.as_('ben');
update public.projects set private = false where id = 'pj-sl-t';
select t.ok((select not private from public.projects where id = 'pj-sl-t'), 'with both, it goes public');
select t.as_('nobody'); set local role anon;
select t.ok((select company = 'Acme Robotics Inc.' from public.sponsor_badges(array['pj-sl-t'], '{}')), 'and signed-out visitors see the badge');
reset role;
select t.as_('ben');
update public.projects set private = true where id = 'pj-sl-t';
select t.ok((select private from public.projects where id = 'pj-sl-t'), 'the team can always make it private again');
select t.as_('cara');
select public.set_sponsor_public_ok('pj-sl-t', false);
select t.as_('ben');
select t.refused($$update public.projects set private = false where id = 'pj-sl-t'$$, '42501', 'and once the sponsor withdraws, it waits again');

-- ---------- Club sponsorships ----------
select t.as_('cara');
select t.refused($$select public.offer_club_sponsor('club-sl-t', 'sl-acme', 'Spring 2027')$$, '42501', 'a company can''t make itself a club''s sponsor');
select t.as_('josh');
select t.refused($$select public.offer_club_sponsor('cls-sl-t', 'sl-acme', 'Spring 2027')$$, 'P0001', 'a class isn''t a club');
select t.refused($$select public.offer_club_sponsor('club-sl-t', 'sl-nope', 'Spring 2027')$$, 'P0001', 'the sponsor must be a verified company');
select public.offer_club_sponsor('club-sl-t', 'sl-acme', 'Spring 2027') as offer \gset
select t.refused($$select public.offer_club_sponsor('club-sl-t', 'sl-acme', 'Spring 2027')$$, 'P0001', 'one open offer per club and company');
select t.ok(not exists (select 1 from public.sponsor_badges('{}', array['club-sl-t'])), 'no badge until the club accepts');
select t.as_('cara');
select t.refused(format('select public.answer_club_sponsor(%s, true)', :'offer'), '42501', 'the company can''t accept for the club');
select t.refused($$select public.sponsored_club('club-sl-t')$$, '42501', 'nor see the club as its sponsor yet');
select t.as_('ben');
select t.ok(jsonb_array_length(public.club_sponsor_rows('club-sl-t')) = 1, 'the club''s owner sees the offer');
select t.ok(public.answer_club_sponsor(:offer, true) = 'active', 'and accepts it');
select t.as_('nobody'); set local role anon;
select t.ok((select company = 'Acme Robotics Inc.' from public.sponsor_badges('{}', array['club-sl-t'])), 'signed-out visitors see the club''s badge');
reset role;
select t.as_('cara');
select t.ok(jsonb_array_length(public.org_sponsorships('sl-acme')->'clubs') = 1, 'the club is on the company''s Sponsored list');
select t.ok((public.sponsored_club('club-sl-t')->'projects'->0->>'private')::boolean and not (public.sponsored_club('club-sl-t') ? 'member_list'), 'the sponsor sees the club''s private project, not its members');
select t.ok(public.sponsor_sees_project('pj-club-sl-t'), 'and can open that project');
select public.end_club_sponsor(:offer);
select t.ok(not exists (select 1 from public.sponsor_badges('{}', array['club-sl-t'])), 'once ended, the badge goes');
select t.ok(not public.sponsor_sees_project('pj-club-sl-t'), 'and so does the sponsor''s view of the club''s projects');

-- ---------- Who can call what ----------
select t.ok(not has_function_privilege('anon', 'public.org_sponsorships(text)', 'execute')
  and not has_function_privilege('anon', 'public.offer_club_sponsor(text, text, text, date, date)', 'execute')
  and not has_function_privilege('authenticated', 'public.relink_project_sponsor(text)', 'execute'), 'only the badge is open signed out; the link is the server''s');

select 'sponsor-listings: all passed' as passed;
rollback;
