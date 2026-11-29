-- Tests for supabase/project-roles.sql (Linear FIX-319): each person's part on a project, typed by
-- hand. The people who manage the team set it (the owner anyone's; an admin teammates' and viewers',
-- including a club's owners and admins on a club project); a teammate can't set their own or anyone
-- else's. Runs in one transaction and rolls back. Needs the e2e seed (Rocketry Club "rkt": Ben owns
-- it, Maya is an admin, Josh is a member; Cara isn't in it).
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select id as cara from auth.users where email = 'cara@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.josh', :'josh', false), set_config('t.maya', :'maya', false), set_config('t.cara', :'cara', false);

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
-- Whether a statement is refused with an error (runs as the caller).
create function t.refused(q text) returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return true; end $$;
-- Someone's part on a project, read past row-level security.
create function t.part(p text, who text) returns text language sql security definer as $$
  select title from public.project_members where project_id = p and uid = current_setting('t.' || who)::uuid $$;
create function t.owner_part(p text) returns text language sql security definer as $$
  select owner_title from public.projects where id = p $$;
grant usage on schema t to authenticated;
grant execute on all functions in schema t to authenticated;

-- Ben's own project. Josh is a teammate, Maya a viewer, Cara an admin.
insert into public.projects (id, owner_id, title, summary) values ('pr1', :'ben', 'Rover chassis', 'A six-wheel rover.');
insert into public.project_members (project_id, uid, role) values ('pr1', :'josh', 'member'), ('pr1', :'maya', 'viewer'), ('pr1', :'cara', 'admin');
select t.ok(t.part('pr1', 'josh') = '' and t.owner_part('pr1') = '', 'nobody has a part until one is set');

-- ---------- The owner ----------
select t.as_('ben'); set local role authenticated;
update public.project_members set title = 'Suspension lead' where project_id = 'pr1' and uid = :'josh';
select t.ok(t.part('pr1', 'josh') = 'Suspension lead', 'the owner types a teammate''s part');
update public.project_members set title = 'Lead CAD' where project_id = 'pr1' and uid = :'cara';
select t.ok(t.part('pr1', 'cara') = 'Lead CAD', 'the owner sets an admin''s part');
update public.projects set owner_title = 'Project lead' where id = 'pr1';
select t.ok(t.owner_part('pr1') = 'Project lead', 'the owner sets their own part');
select t.ok(t.refused(format($q$update public.project_members set title = %L where project_id = 'pr1' and uid = %L$q$, repeat('x', 61), :'josh')), 'a part is at most 60 characters');
select t.ok(t.refused(format($q$update public.project_members set title = ' Wiring' where project_id = 'pr1' and uid = %L$q$, :'josh')), 'no spaces at the ends (the app trims)');
select t.ok(t.refused(format($q$update public.project_members set title = E'Wiring\nand power' where project_id = 'pr1' and uid = %L$q$, :'josh')), 'no line breaks');
select t.ok(t.part('pr1', 'josh') = 'Suspension lead', 'so a refused part changes nothing');
update public.project_members set title = '' where project_id = 'pr1' and uid = :'josh';
select t.ok(t.part('pr1', 'josh') = '', 'the owner clears a part');
update public.project_members set title = 'Suspension lead' where project_id = 'pr1' and uid = :'josh';

-- ---------- An admin ----------
reset role; select t.as_('cara'); set local role authenticated;
update public.project_members set title = 'Reviews the drawings' where project_id = 'pr1' and uid = :'maya';
select t.ok(t.part('pr1', 'maya') = 'Reviews the drawings', 'an admin sets a viewer''s part');
update public.project_members set title = 'Suspension and steering' where project_id = 'pr1' and uid = :'josh';
select t.ok(t.part('pr1', 'josh') = 'Suspension and steering', 'an admin sets a teammate''s part');
update public.project_members set title = 'Everything' where project_id = 'pr1' and uid = :'cara';
select t.ok(t.part('pr1', 'cara') = 'Lead CAD', 'an admin can''t change an admin''s part, their own included');
update public.projects set owner_title = 'Sidekick' where id = 'pr1';
select t.ok(t.owner_part('pr1') = 'Project lead', 'an admin of a personal project can''t change the owner''s part');

-- ---------- A teammate, a viewer and an outsider ----------
reset role; select t.as_('josh'); set local role authenticated;
update public.project_members set title = 'Chief engineer' where project_id = 'pr1' and uid = :'josh';
select t.ok(t.part('pr1', 'josh') = 'Suspension and steering', 'a teammate can''t set their own part');
update public.project_members set title = 'Coffee' where project_id = 'pr1' and uid = :'maya';
select t.ok(t.part('pr1', 'maya') = 'Reviews the drawings', 'or anyone else''s');
update public.projects set owner_title = 'Intern' where id = 'pr1';
select t.ok(t.owner_part('pr1') = 'Project lead', 'or the owner''s');
select t.ok((select title from public.project_members where project_id = 'pr1' and uid = :'josh') = 'Suspension and steering', 'a teammate sees the team''s parts');
reset role; select t.as_('maya'); set local role authenticated;
update public.project_members set title = 'Lead' where project_id = 'pr1' and uid = :'maya';
select t.ok(t.part('pr1', 'maya') = 'Reviews the drawings', 'a viewer can''t set their own part');
reset role;
delete from public.project_members where project_id = 'pr1' and uid = :'cara';
select t.as_('cara'); set local role authenticated;
update public.project_members set title = 'Gone' where project_id = 'pr1' and uid = :'josh';
select t.ok(t.part('pr1', 'josh') = 'Suspension and steering', 'someone off the project can''t set parts');

-- ---------- A club project ----------
reset role; select t.as_('maya'); set local role authenticated;
insert into public.projects (title, summary, community_id, owner_title) values ('Club rocket L3', 'The club''s Level 3 build.', 'rkt', 'Flight lead') returning id as cp \gset
select t.ok(t.owner_part(:'cp') = 'Flight lead', 'a club admin starts a club project with their own part');
reset role; select t.as_('ben'); set local role authenticated;
insert into public.project_members (project_id, uid, role, title) values (:'cp', :'josh', 'member', 'Avionics');
select t.ok(t.part(:'cp', 'josh') = 'Avionics', 'the club owner adds a teammate with their part');
update public.project_members set title = 'Avionics and recovery' where project_id = :'cp' and uid = :'josh';
select t.ok(t.part(:'cp', 'josh') = 'Avionics and recovery', 'and changes it, without being on the project');
update public.projects set owner_title = 'Flight lead and RSO liaison' where id = :'cp';
select t.ok(t.owner_part(:'cp') = 'Flight lead and RSO liaison', 'the club owner sets the starter''s part');
reset role; select t.as_('josh'); set local role authenticated;
update public.project_members set title = 'Club president' where project_id = :'cp' and uid = :'josh';
select t.ok(t.part(:'cp', 'josh') = 'Avionics and recovery', 'a teammate on a club project can''t set their own part');
update public.projects set owner_title = 'Nobody' where id = :'cp';
select t.ok(t.owner_part(:'cp') = 'Flight lead and RSO liaison', 'or the starter''s');

reset role;
select t.ok(public.project_roles_ready(), 'the app can tell the step has run');

rollback;
\echo 'project-roles tests: all passed'
