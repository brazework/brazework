-- Tests for supabase/campus-admins.sql (step 112, Linear BRA-7 part 1), acting as real members. Runs in
-- one transaction and rolls back. Needs the e2e seed: Maya is a Brazework admin, Ben owns Rocketry Club (rkt).
-- At ucampus.edu: Josh is the campus admin, Ben the dean of Engineering, Cara the dean of Business,
-- Dana chairs Mechanical Engineering, Vic is view-only for Engineering, and Olga works elsewhere.
\set QUIET on
begin;

insert into public.school_domains (domain, school) values ('ucampus.edu', 'University of Campus') on conflict do nothing;
update auth.users set email = 'josh@ucampus.edu', email_confirmed_at = coalesce(email_confirmed_at, now()) where email = 'josh@forge.test';
update auth.users set email = 'ben@ucampus.edu', email_confirmed_at = coalesce(email_confirmed_at, now()) where email = 'ben@forge.test';
update auth.users set email = 'cara@ucampus.edu', email_confirmed_at = coalesce(email_confirmed_at, now()) where email = 'cara@forge.test';
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data) values
  (gen_random_uuid(), 'authenticated', 'authenticated', 'dana@ucampus.edu', now(), '{"accountType": "professional", "firstName": "Dana", "lastName": "Chair", "birthday": "1980-01-01"}'),
  (gen_random_uuid(), 'authenticated', 'authenticated', 'vic@ucampus.edu', now(), '{"accountType": "professional", "firstName": "Vic", "lastName": "Viewer", "birthday": "1981-01-01"}'),
  (gen_random_uuid(), 'authenticated', 'authenticated', 'olga@elsewhere.org', now(), '{"accountType": "professional", "firstName": "Olga", "lastName": "Out", "birthday": "1982-01-01"}');

select id as josh from auth.users where email = 'josh@ucampus.edu' \gset
select id as ben from auth.users where email = 'ben@ucampus.edu' \gset
select id as cara from auth.users where email = 'cara@ucampus.edu' \gset
select id as dana from auth.users where email = 'dana@ucampus.edu' \gset
select id as vic from auth.users where email = 'vic@ucampus.edu' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select set_config('t.josh', :'josh', false), set_config('t.ben', :'ben', false), set_config('t.cara', :'cara', false),
       set_config('t.dana', :'dana', false), set_config('t.vic', :'vic', false), set_config('t.maya', :'maya', false);
insert into public.forge_admins (uid) values (:'maya') on conflict do nothing;

create schema t;
grant usage on schema t to authenticated;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
create function t.must_fail(q text, needle text) returns void language plpgsql as $$
begin
  begin execute q;
  exception when others then
    if position(lower(needle) in lower(sqlerrm)) = 0 then raise exception 'FAILED: expected "%" but got "%" for: %', needle, sqlerrm, q; end if;
    return;
  end;
  raise exception 'FAILED: expected an error ("%") for: %', needle, q;
end $$;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
grant execute on all functions in schema t to authenticated;

-- ---------- The first campus admin comes from Brazework ----------
select t.as_('maya'); set local role authenticated;
select public.set_up_school('University of Campus', 'ucampus.edu', 'josh@ucampus.edu');
reset role;
select t.ok((select count(*) = 1 from public.school_admins where domain = 'ucampus.edu' and unit_id is null and uid = :'josh' and role = 'admin'),
  'set_up_school makes its admin the campus admin');

select t.as_('josh'); set local role authenticated;
select t.ok(public.speaks_for_school('ucampus.edu'), 'the campus admin speaks for the school');
select t.must_fail($$select public.add_school_admin('ucampus.edu', null, 'cara@ucampus.edu', 'admin')$$, 'Brazework sets up campus admins');

-- ---------- Colleges and departments ----------
select set_config('t.eng', public.add_school_unit('ucampus.edu', null, 'College of Engineering'), true);
select set_config('t.bus', public.add_school_unit('ucampus.edu', null, 'School of Business'), true);
select t.must_fail($$select public.add_school_unit('ucampus.edu', null, 'college of engineering ')$$, 'already one called');
select public.add_school_admin('ucampus.edu', current_setting('t.eng'), 'ben@ucampus.edu', 'admin');
select public.add_school_admin('ucampus.edu', current_setting('t.bus'), 'cara@ucampus.edu', 'admin');
select t.must_fail($$select public.add_school_admin('ucampus.edu', current_setting('t.eng'), 'olga@elsewhere.org', 'admin')$$, 'Use their ucampus.edu address');
select t.must_fail($$select public.add_school_admin('ucampus.edu', current_setting('t.eng'), 'nobody@ucampus.edu', 'admin')$$, 'No Brazework account');
reset role;

select t.as_('ben'); set local role authenticated;
select t.ok(not public.speaks_for_school('ucampus.edu'), 'a dean doesn''t speak for the whole school');
select t.must_fail($$select public.add_school_unit('ucampus.edu', null, 'College of Arts')$$, 'Only a campus admin can add a college');
select set_config('t.me', public.add_school_unit('ucampus.edu', current_setting('t.eng'), 'Mechanical Engineering'), true);
select t.must_fail($$select public.add_school_unit('ucampus.edu', current_setting('t.bus'), 'Finance')$$, 'Only that college''s admins');
select t.must_fail($$select public.add_school_unit('ucampus.edu', current_setting('t.me'), 'Robotics Lab')$$, 'Departments go under a college');

-- ---------- Delegation only goes down ----------
select public.add_school_admin('ucampus.edu', current_setting('t.me'), 'dana@ucampus.edu', 'admin');
select t.must_fail($$select public.add_school_admin('ucampus.edu', current_setting('t.eng'), 'vic@ucampus.edu', 'admin')$$, 'below your own level');
select public.add_school_admin('ucampus.edu', current_setting('t.eng'), 'vic@ucampus.edu', 'viewer');
select t.must_fail($$select public.add_school_admin('ucampus.edu', current_setting('t.bus'), 'vic@ucampus.edu', 'viewer')$$, 'at your level or below');
reset role;

select t.as_('dana'); set local role authenticated;
select t.must_fail($$select public.add_school_admin('ucampus.edu', current_setting('t.me'), 'vic@ucampus.edu', 'admin')$$, 'below your own level');
select t.must_fail($$select public.add_school_admin('ucampus.edu', current_setting('t.eng'), 'josh@ucampus.edu', 'viewer')$$, 'at your level or below');
select t.must_fail($$select public.add_school_unit('ucampus.edu', current_setting('t.eng'), 'Civil Engineering')$$, 'Only that college''s admins');
reset role;

-- ---------- Each level sees only its own scope ----------
select t.as_('ben'); set local role authenticated;
select t.ok((select count(*) = 2 from public.school_units where domain = 'ucampus.edu'), 'the dean of Engineering sees Engineering and its department');
select t.ok(not exists (select 1 from public.school_units where id = current_setting('t.bus')), 'the dean of Engineering can''t see the School of Business');
select t.ok(not exists (select 1 from public.school_admin_list('ucampus.edu') where uid = current_setting('t.cara')::uuid), 'nor its admins');
select t.ok(not exists (select 1 from public.school_admin_list('ucampus.edu') where unit_id is null), 'nor the campus admins');
select t.ok(not exists (select 1 from public.school_scope('ucampus.edu') where id is null), 'nor what''s left at the campus');
reset role;

select t.as_('cara'); set local role authenticated;
select t.ok((select array_agg(id) = array[current_setting('t.bus')] from public.school_units where domain = 'ucampus.edu'), 'the dean of Business sees only Business');
reset role;

select t.as_('vic'); set local role authenticated;
select t.ok((select count(*) = 2 from public.school_units where domain = 'ucampus.edu'), 'view-only at a college sees the college and its departments');
select t.ok((select bool_and(my_role = 'viewer') from public.school_scope('ucampus.edu')), 'and is view-only in all of it');
select t.must_fail($$select public.add_school_unit('ucampus.edu', current_setting('t.eng'), 'Civil Engineering')$$, 'Only that college''s admins');
select t.must_fail($$select public.add_school_admin('ucampus.edu', current_setting('t.me'), 'dana@ucampus.edu', 'viewer')$$, 'at your level or below');
reset role;

select t.as_('josh'); set local role authenticated;
select t.ok((select count(*) = 3 from public.school_units where domain = 'ucampus.edu'), 'the campus admin sees every college and department');
select t.ok((select count(*) = 5 from public.school_admin_list('ucampus.edu')), 'and everyone who runs them');
reset role;

-- Someone with no role at the school sees none of it.
select id as olga from auth.users where email = 'olga@elsewhere.org' \gset
select set_config('t.olga', :'olga', false);
select t.as_('olga'); set local role authenticated;
select t.ok(not exists (select 1 from public.school_units where domain = 'ucampus.edu'), 'an outsider sees no colleges');
select t.ok(not exists (select 1 from public.school_admins where domain = 'ucampus.edu'), 'and no admins');
select t.ok(not exists (select 1 from public.school_scope('ucampus.edu')), 'and no scope');
reset role;

-- ---------- Placing classes and clubs ----------
insert into public.communities (id, name, type, privacy, owner_id, school_domain, course, term)
values ('ca-me410', 'Capstone Design', 'class', 'approval', :'dana', 'ucampus.edu', 'ME 410', 'Fall 2026');
insert into public.community_members (community_id, uid, role) values ('ca-me410', :'dana', 'owner'), ('ca-me410', (select id from auth.users where email = 'maya@forge.test'), 'member');
insert into public.club_school_links (community_id, school_name, school_domain, evidence_url, status)
values ('rkt', 'University of Campus', 'ucampus.edu', 'https://ucampus.edu/clubs/rocketry', 'verified')
on conflict (community_id) do update set school_domain = excluded.school_domain, status = 'verified', unit_id = null;

-- A new class always starts at the campus, whatever it asks for.
insert into public.communities (id, name, type, privacy, owner_id, school_domain, unit_id)
values ('ca-sneak', 'Sneaky class', 'class', 'approval', :'dana', 'ucampus.edu', current_setting('t.me'));
select t.ok((select unit_id is null from public.communities where id = 'ca-sneak'), 'a new class can''t place itself');

select t.as_('ben'); set local role authenticated;
select t.must_fail($$select public.place_class('ca-me410', current_setting('t.me'))$$, 'within your own college');
reset role;
select t.as_('josh'); set local role authenticated;
select public.place_class('ca-me410', current_setting('t.me'));
select public.place_club('rkt', current_setting('t.eng'));
reset role;
select t.ok((select unit_id = current_setting('t.me') from public.communities where id = 'ca-me410'), 'the campus admin placed the class in Mechanical Engineering');

select t.as_('dana'); set local role authenticated;
select t.must_fail($$update public.communities set unit_id = null where id = 'ca-me410'$$, 'permission denied');  -- not a column members can update (and the guard stops it anyway)
select t.must_fail($$select public.place_class('ca-me410', current_setting('t.eng'))$$, 'within your own college');
reset role;

select t.as_('ben'); set local role authenticated;
select t.ok((select classes = 1 and clubs = 1 and students >= 2 and verified >= 1 from public.school_scope('ucampus.edu') where id = current_setting('t.eng')),
  'the dean sees the department''s class and the college''s club, with their students and verified work');
select t.ok((select classes = 1 and clubs = 0 from public.school_scope('ucampus.edu') where id = current_setting('t.me')), 'the department row counts only its own');
select t.ok((select count(*) = 2 from public.school_placeable('ucampus.edu')), 'the dean can place what''s in Engineering');
select t.must_fail($$select public.place_class('ca-me410', current_setting('t.bus'))$$, 'within your own college');
select public.place_class('ca-me410', current_setting('t.eng'));
reset role;

select t.as_('cara'); set local role authenticated;
select t.ok((select classes = 0 and clubs = 0 and students = 0 from public.school_scope('ucampus.edu') where id = current_setting('t.bus')), 'Business sees none of Engineering''s work');
select t.ok(not exists (select 1 from public.school_placeable('ucampus.edu')), 'and can place none of it');
select t.must_fail($$select public.place_club('rkt', current_setting('t.bus'))$$, 'within your own college');
reset role;

select t.as_('vic'); set local role authenticated;
select t.must_fail($$select public.place_class('ca-me410', current_setting('t.me'))$$, 'within your own college');
reset role;

-- ---------- Removing people and units ----------
select t.as_('cara'); set local role authenticated;
select t.must_fail($$select public.remove_school_admin('ucampus.edu', current_setting('t.me'), current_setting('t.dana')::uuid)$$, 'Only someone above them');
reset role;
select t.as_('ben'); set local role authenticated;
select public.remove_school_admin('ucampus.edu', current_setting('t.me'), current_setting('t.dana')::uuid);
select t.must_fail($$select public.remove_school_admin('ucampus.edu', null, current_setting('t.josh')::uuid)$$, 'Only someone above them');
select t.must_fail($$select public.remove_school_unit(current_setting('t.eng'))$$, 'Only the admins above it');
reset role;
select t.ok(not exists (select 1 from public.school_admins where uid = :'dana'), 'the dean removed the department chair');

select t.as_('vic'); set local role authenticated;
select public.remove_school_admin('ucampus.edu', current_setting('t.eng'), current_setting('t.vic')::uuid);
reset role;
select t.ok(not exists (select 1 from public.school_admins where uid = :'vic'), 'anyone can step down');

select t.as_('josh'); set local role authenticated;
select public.add_school_admin('ucampus.edu', null, 'vic@ucampus.edu', 'viewer');
reset role;
select t.as_('vic'); set local role authenticated;
select t.ok((select count(*) = 3 from public.school_units where domain = 'ucampus.edu'), 'view-only at the campus sees every college');
select t.ok(not public.speaks_for_school('ucampus.edu'), 'but doesn''t speak for the school');
reset role;

select t.as_('josh'); set local role authenticated;
select public.remove_school_unit(current_setting('t.bus'));
reset role;
select t.ok(not exists (select 1 from public.school_admins where uid = :'cara'), 'removing a college removes its admins');

-- Removing a department with a class in it sends the class back to the campus (BRA-37, step 114).
select t.as_('ben'); set local role authenticated;
select public.place_class('ca-me410', current_setting('t.me'));
select public.remove_school_unit(current_setting('t.me'));
reset role;
select t.ok((select unit_id is null from public.communities where id = 'ca-me410'), 'removing a department with a class in it sends the class back to the campus');
select t.as_('dana'); set local role authenticated;
select t.must_fail($$update public.communities set unit_id = null where id = 'ca-me410'$$, 'permission denied');
reset role;
-- And the guard still stops anyone moving a class straight into a unit, even past the column grants.
select t.must_fail(format($$update public.communities set unit_id = %L where id = 'ca-me410'$$, current_setting('t.eng')), 'A school admin places classes');

-- A campus admin removed by Brazework leaves the school's organization account too.
select t.as_('maya'); set local role authenticated;
select public.remove_school_admin('ucampus.edu', null, current_setting('t.josh')::uuid);
reset role;
select t.ok(not exists (select 1 from public.organization_admins a join public.organizations o on o.id = a.org_id where o.domain = 'ucampus.edu' and a.uid = :'josh'),
  'a removed campus admin leaves the organization account');
select t.as_('josh'); set local role authenticated;
select t.ok(not public.speaks_for_school('ucampus.edu'), 'and no longer speaks for the school');
reset role;

rollback;
\echo 'campus-admins tests: all passed'
