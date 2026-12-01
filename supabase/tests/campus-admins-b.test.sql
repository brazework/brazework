-- Tests for supabase/campus-admins-b.sql (step 113, Linear BRA-7 part 2), acting as real members. Runs in
-- one transaction and rolls back. Needs the e2e seed (Maya is a Brazework admin).
-- At ucampus.edu: Josh is the campus admin, Ben the dean of Engineering, Dana chairs Mechanical
-- Engineering, Cara the dean of Business and Vic is view-only for Engineering. Sam, a student there,
-- runs the Robotics Club and asks for it to be verified.
\set QUIET on
begin;

insert into public.school_domains (domain, school) values ('ucampus.edu', 'University of Campus') on conflict do nothing;
update auth.users set email = 'josh@ucampus.edu', email_confirmed_at = coalesce(email_confirmed_at, now()) where email = 'josh@forge.test';
update auth.users set email = 'ben@ucampus.edu', email_confirmed_at = coalesce(email_confirmed_at, now()) where email = 'ben@forge.test';
update auth.users set email = 'cara@ucampus.edu', email_confirmed_at = coalesce(email_confirmed_at, now()) where email = 'cara@forge.test';
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data) values
  (gen_random_uuid(), 'authenticated', 'authenticated', 'dana@ucampus.edu', now(), '{"accountType": "professional", "firstName": "Dana", "lastName": "Chair", "birthday": "1980-01-01"}'),
  (gen_random_uuid(), 'authenticated', 'authenticated', 'vic@ucampus.edu', now(), '{"accountType": "professional", "firstName": "Vic", "lastName": "Viewer", "birthday": "1981-01-01"}'),
  (gen_random_uuid(), 'authenticated', 'authenticated', 'sam@ucampus.edu', now(), '{"accountType": "student", "firstName": "Sam", "lastName": "Student", "birthday": "2005-01-01"}');

select id as josh from auth.users where email = 'josh@ucampus.edu' \gset
select id as ben from auth.users where email = 'ben@ucampus.edu' \gset
select id as cara from auth.users where email = 'cara@ucampus.edu' \gset
select id as dana from auth.users where email = 'dana@ucampus.edu' \gset
select id as vic from auth.users where email = 'vic@ucampus.edu' \gset
select id as sam from auth.users where email = 'sam@ucampus.edu' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select set_config('t.josh', :'josh', false), set_config('t.ben', :'ben', false), set_config('t.cara', :'cara', false),
       set_config('t.dana', :'dana', false), set_config('t.vic', :'vic', false), set_config('t.sam', :'sam', false), set_config('t.maya', :'maya', false);
insert into public.forge_admins (uid) values (:'maya') on conflict do nothing;

create schema t;
grant usage on schema t to authenticated, service_role;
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
-- The latest "waiting" notification someone has for the Robotics Club.
create function t.waiting(who text) returns text language sql as $$
  select snippet from public.notifications where user_id = current_setting('t.' || who)::uuid and kind = 'school_club_waiting' and community_id = 'ca-robo'
   order by created_at desc limit 1 $$;
grant execute on all functions in schema t to authenticated, service_role;

-- The school, its colleges and its people (step 112).
select t.as_('maya'); set local role authenticated;
select public.set_up_school('University of Campus', 'ucampus.edu', 'josh@ucampus.edu');
reset role;
select t.as_('josh'); set local role authenticated;
select set_config('t.eng', public.add_school_unit('ucampus.edu', null, 'College of Engineering'), false);
select set_config('t.bus', public.add_school_unit('ucampus.edu', null, 'School of Business'), false);
select set_config('t.me', public.add_school_unit('ucampus.edu', current_setting('t.eng'), 'Mechanical Engineering'), false);
select public.add_school_admin('ucampus.edu', current_setting('t.eng'), 'ben@ucampus.edu', 'admin');
select public.add_school_admin('ucampus.edu', current_setting('t.bus'), 'cara@ucampus.edu', 'admin');
select public.add_school_admin('ucampus.edu', current_setting('t.me'), 'dana@ucampus.edu', 'admin');
select public.add_school_admin('ucampus.edu', current_setting('t.eng'), 'vic@ucampus.edu', 'viewer');
reset role;

-- Sam's club (made as Sam, so joining it doesn't notify anyone).
select t.as_('sam');
insert into public.communities (id, name, type, privacy, owner_id) values ('ca-robo', 'Robotics Club', 'project', 'approval', :'sam');
insert into public.community_members (community_id, uid, role) values ('ca-robo', :'sam', 'owner') on conflict do nothing;

-- ---------- A new request goes to the campus admins, to place it ----------
select t.as_('sam'); set local role authenticated;
select public.request_school_link('ca-robo', 'University of Campus', 'https://ucampus.edu', 'https://ucampus.edu/clubs/robotics');
reset role;
select t.ok(t.waiting('josh') like 'Robotics Club asked to be verified as a club of University of Campus%', 'the campus admin hears about a new request');
select t.ok(t.waiting('ben') is null, 'the dean doesn''t until it''s placed in their college');

select t.as_('ben'); set local role authenticated;
select t.ok(not exists (select 1 from public.club_school_links where community_id = 'ca-robo'), 'a request nobody has placed is the campus''s alone');
select t.ok(not exists (select 1 from public.school_link_queue('ucampus.edu')), 'so it isn''t in the dean''s queue');
select t.must_fail($$select public.decide_school_link('ca-robo', true)$$, 'Only the school');
reset role;

select t.as_('josh'); set local role authenticated;
select t.ok((select can_place and can_decide and backers = 1 and requester_email = 'sam@ucampus.edu' from public.school_link_queue('ucampus.edu') where community_id = 'ca-robo'),
  'the campus admin can place it or decide it, and sees who asked');
-- ---------- Placing it sends it to the dean's office ----------
select public.place_club('ca-robo', current_setting('t.me'));
reset role;
select t.ok(t.waiting('ben') = 'Robotics Club is waiting for verification in College of Engineering › Mechanical Engineering.', 'placing it tells the dean''s office');
select t.ok(t.waiting('dana') is null, 'not the department chair, while the school hasn''t allowed chairs to decide');

select t.as_('ben'); set local role authenticated;
select t.ok(exists (select 1 from public.club_school_links where community_id = 'ca-robo'), 'the dean sees the request');
select t.ok((select can_decide and unit_name = 'College of Engineering › Mechanical Engineering' from public.school_link_queue('ucampus.edu')), 'and can decide it');
select t.ok((select count(*) = 1 from public.school_link_backers('ca-robo')), 'and sees the officers behind it');
reset role;

select t.as_('dana'); set local role authenticated;
select t.ok((select not can_decide from public.school_link_queue('ucampus.edu')), 'the chair sees it but can''t decide it yet');
select t.must_fail($$select public.decide_school_link('ca-robo', true)$$, 'Only the school');
select t.must_fail($$select public.set_chairs_verify('ucampus.edu', true)$$, 'Only a campus admin');
reset role;
select t.as_('vic'); set local role authenticated;
select t.ok((select not can_decide and not can_place from public.school_link_queue('ucampus.edu')), 'view-only sees it and can do nothing with it');
select t.must_fail($$select public.decide_school_link('ca-robo', true)$$, 'Only the school');
reset role;
select t.as_('cara'); set local role authenticated;
select t.ok(not exists (select 1 from public.club_school_links where community_id = 'ca-robo'), 'another college''s dean can''t see it');
select t.must_fail($$select public.decide_school_link('ca-robo', true)$$, 'Only the school');
select t.must_fail($$select public.school_link_backers('ca-robo')$$, 'Only the school');
reset role;

-- ---------- The department-chair path ----------
select t.as_('josh'); set local role authenticated;
select public.set_chairs_verify('ucampus.edu', true);
reset role;
select t.as_('dana'); set local role authenticated;
select t.ok((select can_decide from public.school_link_queue('ucampus.edu')), 'once the school allows it, the chair can decide');
reset role;
select t.as_('josh'); set local role authenticated;
select public.set_chairs_verify('ucampus.edu', false);
reset role;

-- ---------- Reminders ----------
select t.as_('sam'); set local role authenticated;
select t.must_fail($$select * from public.school_link_reminders_due()$$, 'permission denied');
select t.must_fail($$select * from public.claim_school_link_reminder('ca-robo', 'week')$$, 'permission denied');
reset role;

set local role service_role;
select t.ok(not exists (select 1 from public.school_link_reminders_due() where community_id = 'ca-robo'), 'nothing is due on day one');
reset role;
update public.club_school_links set requested_at = now() - interval '8 days' where community_id = 'ca-robo';
set local role service_role;
select t.ok((select array_agg(stage) = array['week'] from public.school_link_reminders_due() where community_id = 'ca-robo'), 'after a week, the week reminder is due');
select t.ok((select array_agg(email) = array['ben@ucampus.edu'] and min(days) = 8 and min(club) = 'Robotics Club' and min(requester) = 'Sam Student'
               from public.claim_school_link_reminder('ca-robo', 'week')), 'it goes to the dean''s office, by email');
select t.ok(not exists (select 1 from public.claim_school_link_reminder('ca-robo', 'week')), 'and only once');
select t.ok(not exists (select 1 from public.school_link_reminders_due() where community_id = 'ca-robo'), 'nothing else is due until two weeks');
reset role;
select t.ok(t.waiting('ben') = 'Robotics Club has waited a week for verification in College of Engineering › Mechanical Engineering.', 'and in the app');

update public.club_school_links set requested_at = now() - interval '15 days' where community_id = 'ca-robo';  -- an earlier ask date reads as a new request,
update public.club_school_links set reminded_week_at = now() where community_id = 'ca-robo';                  -- so mark the week reminder sent after it
set local role service_role;
select t.ok((select array_agg(stage) = array['fortnight'] from public.school_link_reminders_due() where community_id = 'ca-robo'), 'after two weeks, the fortnight reminder is due');
select t.ok((select array_agg(email) = array['josh@ucampus.edu'] from public.claim_school_link_reminder('ca-robo', 'fortnight')), 'it goes to the campus admins');
reset role;
select t.ok(t.waiting('josh') like 'Robotics Club has waited two weeks%', 'and in the app');

-- A request still not placed after a week goes to the campus admins.
update public.club_school_links set unit_id = null, requested_at = now() - interval '8 days' where community_id = 'ca-robo';
set local role service_role;
select t.ok((select array_agg(email) = array['josh@ucampus.edu'] from public.claim_school_link_reminder('ca-robo', 'week')), 'an unplaced request''s week reminder goes to the campus admins');
reset role;

-- ---------- Deciding ----------
select t.as_('josh'); set local role authenticated;
select public.place_club('ca-robo', current_setting('t.eng'));
reset role;
select t.as_('ben'); set local role authenticated;
select public.decide_school_link('ca-robo', true);
reset role;
select t.ok((select status = 'verified' and decided_by = :'ben' from public.club_school_links where community_id = 'ca-robo'), 'the dean verified the club');
select t.ok((select snippet = 'Robotics Club is now a verified University of Campus club.' from public.notifications
              where user_id = :'sam' and kind = 'school_club_decided' and community_id = 'ca-robo'), 'the owner hears it, in plain words');
select t.ok(not exists (select 1 from public.notifications where user_id = :'sam' and kind = 'community_approved' and community_id = 'ca-robo'),
  'not as "your request to join was approved"');
set local role service_role;
select t.ok(not exists (select 1 from public.school_link_reminders_due() where community_id = 'ca-robo'), 'a decided request gets no reminders');
reset role;
select t.as_('cara'); set local role authenticated;
select t.ok(exists (select 1 from public.club_school_links where community_id = 'ca-robo'), 'a verified club is public, as before');
reset role;

-- ---------- Asking again ----------
-- Asking again starts the reminders over and keeps the placement at the same school...
select t.as_('sam'); set local role authenticated;
select public.request_school_link('ca-robo', 'University of Campus', 'https://ucampus.edu', 'https://ucampus.edu/clubs/robotics');
reset role;
select t.ok((select status = 'pending' and unit_id = current_setting('t.eng') and reminded_week_at is null and reminded_fortnight_at is null
               from public.club_school_links where community_id = 'ca-robo'), 'asking again keeps the college and starts the reminders over');
select t.ok(t.waiting('ben') = 'Robotics Club is waiting for verification in College of Engineering.', 'and goes straight to the dean''s office');
-- ...and a different school starts from its campus.
update auth.users set email = 'sam@other.edu' where id = :'sam';
select t.as_('sam'); set local role authenticated;
select public.request_school_link('ca-robo', 'Other University', 'https://other.edu', 'https://other.edu/clubs/robotics');
reset role;
select t.ok((select unit_id is null from public.club_school_links where community_id = 'ca-robo'), 'asking a different school clears the placement');

rollback;
\echo 'campus-admins-b tests: all passed'
