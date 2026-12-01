-- Brazework Demo University (e2e/demo-university.sh): the school, its people and a capstone class
-- mid-semester: two project groups, work the faculty signed, and work waiting for a signature. No
-- grades, quizzes or attendance: Brazework sits beside the school's LMS (BRA-12). Run with psql -v domain=<the demo domain>. Made-up people and work. Safe to run again:
-- the demo class and club are rebuilt each time.
select set_config('demo.domain', :'domain', false);

do $$
declare
  d text := current_setting('demo.domain');
  dean uuid; prof uuid; ta uuid; ava uuid; ben uuid; cleo uuid; dev uuid; eli uuid; fay uuid;
  org text; c text; club text; p1 text; p2 text;
begin
  select id into dean from auth.users where email = 'dean@' || d;
  select id into prof from auth.users where email = 'prof@' || d;
  select id into ta from auth.users where email = 'ta@' || d;
  select id into ava from auth.users where email = 'ava@' || d;
  select id into ben from auth.users where email = 'ben@' || d;
  select id into cleo from auth.users where email = 'cleo@' || d;
  select id into dev from auth.users where email = 'dev@' || d;
  select id into eli from auth.users where email = 'eli@' || d;
  select id into fay from auth.users where email = 'fay@' || d;
  if prof is null or fay is null then raise exception 'The demo people haven''t signed up. Run e2e/demo-university.sh.'; end if;
  update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where email like '%@' || d;

  -- Profiles, finished.
  update public.profiles set onboarded = true, field = 'Mechanical Engineering', headline = 'Capstone · ' || case id
    when ava then 'Senior, controls lead' when ben then 'Senior, mechanical design' when cleo then 'Senior, test and data'
    when dev then 'Senior, electronics' when eli then 'Senior, manufacturing' when fay then 'Senior, systems' else 'Faculty' end
   where id in (ava, ben, cleo, dev, eli, fay, prof, ta);
  update public.profiles set onboarded = true, headline = 'Associate Dean, Engineering' where id = dean;

  -- The school, official, with the dean as its admin; the professor and TA on its faculty list.
  insert into public.organizations (type, name, domain, official, verification_status, created_by)
  values ('school', 'Brazework Demo University', d, true, 'verified', dean)
  on conflict (domain) do update set name = excluded.name, official = true, verification_status = 'verified'
  returning id into org;
  insert into public.organization_admins (org_id, uid) values (org, dean) on conflict do nothing;
  insert into public.school_faculty (domain, email, name, title) values
    (d, 'prof@' || d, 'Elena Ruiz', 'Associate Professor'), (d, 'ta@' || d, 'Sam Okafor', 'Teaching Assistant')
  on conflict do nothing;

  -- Rebuild the demo class and club.
  -- The class's projects go first: deleting a class leaves its projects behind with no class.
  delete from public.projects where community_id in (select id from public.communities where school_domain = d and type = 'class' and course = 'ME 410');
  -- And any an older run of this script left without a class.
  delete from public.projects where community_id is null and owner_id in (ava, dev) and title in ('Autonomous greenhouse vent', 'Wheelchair stair-climber');
  delete from public.communities where school_domain = d and type = 'class' and course = 'ME 410';
  delete from public.communities where name = 'Demo University Robotics';

  insert into public.communities (name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain, course, term)
  values ('ME 410 · Capstone Design', 'Senior capstone: one sponsored project per team, start to finish.', '', 'class', 'approval', '{}', '', prof, 'Elena Ruiz', d, 'ME 410', 'Fall 2026')
  returning id into c;
  insert into public.community_members (community_id, uid, role) values (c, prof, 'owner'), (c, ta, 'moderator'),
    (c, ava, 'member'), (c, ben, 'member'), (c, cleo, 'member'), (c, dev, 'member'), (c, eli, 'member'), (c, fay, 'member')
  on conflict do nothing;
  insert into public.class_roster (community_id, email) select c, email from auth.users where id in (ava, ben, cleo, dev, eli, fay) on conflict do nothing;

  -- Two teams, each a class project with verified work.
  insert into public.projects (owner_id, title, summary, status, community_id, private) values
    (ava, 'Autonomous greenhouse vent', 'A solar-powered vent that holds a greenhouse within 2 °C, sponsored by a local grower.', 'in_progress', c, false) returning id into p1;
  insert into public.projects (owner_id, title, summary, status, community_id, private) values
    (dev, 'Wheelchair stair-climber', 'A tri-star wheel attachment that climbs a standard stair at 0.2 m/s.', 'in_progress', c, false) returning id into p2;
  insert into public.project_members (project_id, uid) values (p1, ben), (p1, cleo), (p2, eli), (p2, fay) on conflict do nothing;
  alter table public.milestones disable trigger user;
  insert into public.milestones (project_id, owner_id, community_id, community_name, title, detail, evidence, achieved_on, status, reviewer_name, reviewer_role, reviewed_at, private, shared_at) values
    (p1, ava, c, 'ME 410 · Capstone Design', 'Held 24 ± 2 °C for 72 hours in the sponsor''s greenhouse', 'Logged every minute; worst excursion 1.6 °C.', 'https://example.com/greenhouse-log', current_date - 9, 'verified', 'Elena Ruiz', 'faculty', now() - interval '8 days', false, now() - interval '8 days'),
    (p1, ben, c, 'ME 410 · Capstone Design', 'Vent linkage passed 10,000 open-close cycles', 'No wear past 0.1 mm on the pivot bushings.', 'https://example.com/cycle-test', current_date - 4, 'verified', 'Sam Okafor', 'faculty', now() - interval '3 days', false, now() - interval '3 days'),
    (p2, eli, c, 'ME 410 · Capstone Design', 'Machined and fitted the tri-star wheel hubs', 'Bore within 0.02 mm on all six; fit checked at the design review.', 'https://example.com/hub-inspection', current_date - 12, 'verified', 'Elena Ruiz', 'faculty', now() - interval '11 days', false, now() - interval '11 days'),
    (p2, dev, c, 'ME 410 · Capstone Design', 'Climbed 12 stairs with an 80 kg load', 'Video and motor current traces attached.', 'https://example.com/stair-video', current_date - 2, 'pending', '', '', null, false, now() - interval '2 days'),
    (p1, cleo, c, 'ME 410 · Capstone Design', 'Calibrated the vent''s temperature sensors to ±0.3 °C', 'Against a reference thermometer at 10, 20 and 30 °C.', 'https://example.com/sensor-calibration', current_date - 1, 'pending', '', '', null, false, now() - interval '1 day');
  alter table public.milestones enable trigger user;

  -- A club on campus, with an officer.
  insert into public.communities (name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain)
  values ('Demo University Robotics', 'We build a competition robot every year.', 'Robotics & Autonomy', 'field', 'public', '{Robotics & Autonomy}', '', fay, 'Fay Nguyen', d)
  returning id into club;
  insert into public.community_members (community_id, uid, role) values (club, fay, 'owner'), (club, dev, 'member'), (club, ava, 'member') on conflict do nothing;
end $$;
