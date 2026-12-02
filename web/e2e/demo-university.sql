-- Brazework Demo University (e2e/demo-university.sh): a school set up the way Brazework works today, to
-- show on a sales call. Run with psql -v domain=<the demo domain>. Made-up people and work. Safe to run
-- again: the colleges, admins, class, clubs and their requests are rebuilt each time.
--   Campus → College of Engineering (Mechanical Engineering, Electrical Engineering) and School of Business.
--   The provost's office is the campus admin; the associate dean runs the College of Engineering.
--   ME 410 · Capstone Design (placed in Mechanical Engineering): two class projects, work signed by the
--   professor and the TA, one result waiting for the professor.
--   Clubs: Robotics is verified (placed in Mechanical Engineering); Formula SAE waits on the dean;
--   the Entrepreneurship Society waits for the campus to place it in a college.
-- Brazework isn't a learning system (decided 2026-11-29): no courses, grades, quizzes or attendance here.
select set_config('demo.domain', :'domain', false);

do $$
declare
  d text := current_setting('demo.domain');
  campus uuid; dean uuid; prof uuid; ta uuid; ava uuid; ben uuid; cleo uuid; dev uuid; eli uuid; fay uuid;
  org text; eng text; bus text; mech text; elec text; c text; robo text; fsae text; ent text; p1 text; p2 text; p3 text; sm text;
begin
  select id into campus from auth.users where email = 'campus@' || d;
  select id into dean from auth.users where email = 'dean@' || d;
  select id into prof from auth.users where email = 'prof@' || d;
  select id into ta from auth.users where email = 'ta@' || d;
  select id into ava from auth.users where email = 'ava@' || d;
  select id into ben from auth.users where email = 'ben@' || d;
  select id into cleo from auth.users where email = 'cleo@' || d;
  select id into dev from auth.users where email = 'dev@' || d;
  select id into eli from auth.users where email = 'eli@' || d;
  select id into fay from auth.users where email = 'fay@' || d;
  if campus is null or prof is null or fay is null then raise exception 'The demo people haven''t signed up. Run e2e/demo-university.sh.'; end if;
  update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where email like '%@' || d;

  -- Profiles, finished.
  update public.profiles set onboarded = true, field = 'Mechanical Engineering', headline = 'Capstone · ' || case id
    when ava then 'Senior, controls lead' when ben then 'Senior, mechanical design' when cleo then 'Senior, test and data'
    when dev then 'Senior, electronics' when eli then 'Senior, manufacturing' when fay then 'Senior, systems' else 'Faculty' end
   where id in (ava, ben, cleo, dev, eli, fay, prof, ta);
  update public.profiles set onboarded = true, headline = 'Associate Dean, College of Engineering' where id = dean;
  update public.profiles set onboarded = true, headline = 'Office of the Provost' where id = campus;

  -- The school, official. Its organization account's admin is the provost's office, which makes them
  -- the campus admin (campus-admins.sql); the professor and TA are on its faculty list.
  insert into public.organizations (type, name, domain, official, verification_status, created_by)
  values ('school', 'Brazework Demo University', d, true, 'verified', campus)
  on conflict (domain) do update set name = excluded.name, official = true, verification_status = 'verified'
  returning id into org;
  -- Rebuild the demo class and clubs (and anything left from the older demo) before the colleges they sit in.
  -- Their projects go first: deleting a class or club leaves its projects behind with no community.
  delete from public.projects where community_id in (select id from public.communities where school_domain = d and type = 'class' and course = 'ME 410');
  delete from public.projects where community_id in (select id from public.communities where name in ('Demo University Robotics', 'Demo University Formula SAE', 'Demo University Entrepreneurship Society'));
  -- And any an older run of this script left without a class or club.
  delete from public.projects where community_id is null and owner_id in (ava, dev, fay) and title in ('Autonomous greenhouse vent', 'Wheelchair stair-climber', 'Competition robot 2026', 'Competition robot');
  delete from public.communities where school_domain = d and type = 'class' and course = 'ME 410';
  delete from public.communities where name in ('Demo University Robotics', 'Demo University Formula SAE', 'Demo University Entrepreneurship Society');
  delete from public.organization_admins where org_id = org;
  delete from public.school_admins where domain = d;
  delete from public.school_units where domain = d;
  delete from public.school_settings where domain = d;
  insert into public.organization_admins (org_id, uid) values (org, campus) on conflict do nothing;
  insert into public.school_faculty (domain, email, name, title) values
    (d, 'prof@' || d, 'Elena Ruiz', 'Associate Professor'), (d, 'ta@' || d, 'Sam Okafor', 'Teaching Assistant')
  on conflict do nothing;

  -- Colleges and departments, and who runs them: the associate dean runs Engineering; Business has no
  -- admin yet (the dean can't see it, which is the point to show).
  insert into public.school_units (domain, kind, name, created_by) values (d, 'college', 'College of Engineering', campus) returning id into eng;
  insert into public.school_units (domain, kind, name, created_by) values (d, 'college', 'School of Business', campus) returning id into bus;
  insert into public.school_units (domain, parent_id, kind, name, created_by) values (d, eng, 'department', 'Mechanical Engineering', dean) returning id into mech;
  insert into public.school_units (domain, parent_id, kind, name, created_by) values (d, eng, 'department', 'Electrical Engineering', dean) returning id into elec;
  insert into public.school_admins (domain, unit_id, uid, role, added_by) values
    (d, null, campus, 'admin', null), (d, eng, dean, 'admin', campus)
  on conflict do nothing;

  -- The class, placed in Mechanical Engineering (classes are placed only through the school).
  insert into public.communities (name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain, course, term)
  values ('ME 410 · Capstone Design', 'Senior capstone: one sponsored project per team, start to finish.', '', 'class', 'approval', '{}', '', prof, 'Elena Ruiz', d, 'ME 410', 'Fall 2026')
  returning id into c;
  perform set_config('brazework.placing', 'on', true);
  update public.communities set unit_id = mech where id = c;
  perform set_config('brazework.placing', '', true);
  insert into public.community_members (community_id, uid, role) values (c, prof, 'owner'), (c, ta, 'moderator'),
    (c, ava, 'member'), (c, ben, 'member'), (c, cleo, 'member'), (c, dev, 'member'), (c, eli, 'member'), (c, fay, 'member')
  on conflict do nothing;
  insert into public.class_roster (community_id, email) select c, email from auth.users where id in (ava, ben, cleo, dev, eli, fay) on conflict do nothing;

  -- Two teams, each a class project with work signed by the people who saw it.
  insert into public.projects (owner_id, title, summary, status, community_id, private) values
    (ava, 'Autonomous greenhouse vent', 'A solar-powered vent that holds a greenhouse within 2 °C, sponsored by a local grower.', 'in_progress', c, false) returning id into p1;
  insert into public.projects (owner_id, title, summary, status, community_id, private) values
    (dev, 'Wheelchair stair-climber', 'A tri-star wheel attachment that climbs a standard stair at 0.2 m/s.', 'in_progress', c, false) returning id into p2;
  insert into public.project_members (project_id, uid) values (p1, ben), (p1, cleo), (p2, eli), (p2, fay) on conflict do nothing;

  -- A club, verified as the school's and placed in Mechanical Engineering, with its own project.
  insert into public.communities (name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain)
  values ('Demo University Robotics', 'We build a competition robot every year.', 'Robotics & Autonomy', 'field', 'public', '{Robotics & Autonomy}', '', fay, 'Fay Nguyen', d)
  returning id into robo;
  insert into public.community_members (community_id, uid, role) values (robo, fay, 'owner'), (robo, dev, 'admin'), (robo, ava, 'member') on conflict do nothing;
  insert into public.projects (owner_id, title, summary, status, community_id, private) values
    (fay, 'Competition robot 2026', 'A 15 kg robot for the regional VEX U season: drivetrain, lift and autonomous routines.', 'in_progress', robo, false) returning id into p3;
  insert into public.project_members (project_id, uid) values (p3, dev), (p3, ava) on conflict do nothing;

  alter table public.milestones disable trigger user;
  -- A term of work, oldest first: proposals, reviews, tests, and two waiting for a signature now. Eli
  -- keeps his hub inspection private: the dean's export lists it without its details, the showcase leaves it out.
  insert into public.milestones (project_id, owner_id, community_id, community_name, title, detail, evidence, achieved_on, status, reviewer_name, reviewer_role, reviewed_at, private, shared_at, created_at) values
    (p1, ava, c, 'ME 410 · Capstone Design', 'Project proposal approved by the sponsor', 'Scope, budget and a 2 °C target, signed off by the grower.', 'https://example.com/vent-proposal', current_date - 68, 'verified', 'Elena Ruiz', 'faculty', now() - interval '66 days', false, now() - interval '68 days', now() - interval '68 days'),
    (p2, dev, c, 'ME 410 · Capstone Design', 'Project proposal and stair survey', 'Measured 40 campus stairs; the design covers 38 of them.', 'https://example.com/stair-proposal', current_date - 67, 'verified', 'Elena Ruiz', 'faculty', now() - interval '65 days', false, now() - interval '67 days', now() - interval '67 days'),
    (p1, ben, c, 'ME 410 · Capstone Design', 'Concept review: louvre vent chosen over a roof hatch', 'Trade study of three concepts, reviewed in class.', 'https://example.com/vent-concepts', current_date - 54, 'verified', 'Sam Okafor', 'faculty', now() - interval '53 days', false, now() - interval '54 days', now() - interval '54 days'),
    (p2, fay, c, 'ME 410 · Capstone Design', 'System requirements and test plan', 'Twelve requirements, each with how it''s tested.', 'https://example.com/stair-requirements', current_date - 52, 'verified', 'Elena Ruiz', 'faculty', now() - interval '49 days', false, now() - interval '52 days', now() - interval '52 days'),
    (p1, cleo, c, 'ME 410 · Capstone Design', 'Bench test: actuator holds the vent in 40 km/h wind', 'Wind tunnel run, three repeats.', 'https://example.com/vent-wind', current_date - 40, 'verified', 'Elena Ruiz', 'faculty', now() - interval '38 days', false, now() - interval '40 days', now() - interval '40 days'),
    (p2, eli, c, 'ME 410 · Capstone Design', 'Tri-star frame welded and load-tested to 150 kg', 'Static test with dial gauges; 0.8 mm deflection.', 'https://example.com/stair-frame', current_date - 33, 'verified', 'Sam Okafor', 'faculty', now() - interval '32 days', false, now() - interval '33 days', now() - interval '33 days'),
    (p2, fay, c, 'ME 410 · Capstone Design', 'Motor controller tuned for stair edges', 'Current limit and slip detection tuned on a test step.', 'https://example.com/stair-controller', current_date - 26, 'verified', 'Elena Ruiz', 'faculty', now() - interval '24 days', false, now() - interval '26 days', now() - interval '26 days'),
    (p1, ava, c, 'ME 410 · Capstone Design', 'Held 24 ± 2 °C for 72 hours in the sponsor''s greenhouse', 'Logged every minute; worst excursion 1.6 °C.', 'https://example.com/greenhouse-log', current_date - 10, 'verified', 'Elena Ruiz', 'faculty', now() - interval '8 days', false, now() - interval '10 days', now() - interval '10 days'),
    (p2, eli, c, 'ME 410 · Capstone Design', 'Machined and fitted the tri-star wheel hubs', 'Bore within 0.02 mm on all six; fit checked at the design review.', 'https://example.com/hub-inspection', current_date - 13, 'verified', 'Elena Ruiz', 'faculty', now() - interval '11 days', true, now() - interval '13 days', now() - interval '13 days'),
    (p1, ben, c, 'ME 410 · Capstone Design', 'Vent linkage passed 10,000 open-close cycles', 'No wear past 0.1 mm on the pivot bushings.', 'https://example.com/cycle-test', current_date - 4, 'verified', 'Sam Okafor', 'faculty', now() - interval '3 days', false, now() - interval '4 days', now() - interval '4 days'),
    (p2, dev, c, 'ME 410 · Capstone Design', 'Climbed 12 stairs with an 80 kg load', 'Video and motor current traces attached.', 'https://example.com/stair-video', current_date - 2, 'pending', '', '', null, false, now() - interval '2 days', now() - interval '2 days'),
    (p1, cleo, c, 'ME 410 · Capstone Design', 'Calibrated the vent''s temperature sensors to ±0.3 °C', 'Against a reference thermometer at 10, 20 and 30 °C.', 'https://example.com/sensor-calibration', current_date - 1, 'pending', '', '', null, false, now() - interval '1 days', now() - interval '1 days');
  -- The robotics club's own result, verified by the club.
  insert into public.milestones (project_id, owner_id, community_id, community_name, title, detail, evidence, achieved_on, status, reviewer_name, reviewer_role, reviewed_at, private, shared_at) values
    (p3, dev, robo, 'Demo University Robotics', 'Autonomous routine scored 40 points in 15 seconds at the scrimmage', 'Match video and the routine''s code attached.', 'https://example.com/scrimmage', current_date - 6, 'verified', 'Fay Nguyen', 'club president', now() - interval '5 days', false, now() - interval '5 days');
  alter table public.milestones enable trigger user;

  -- Capstone sponsors (supabase/capstone-sponsors.sql, BRA-32), where the database has them: the grower
  -- sponsors the greenhouse team and signed off one of its results by email (no account; the signature
  -- carries its trust label), and a mobility company follows the stair-climber team. Made-up companies
  -- on .example addresses, so nothing is ever emailed.
  if to_regprocedure('public.capstone_sponsors_ready()') is not null then
    insert into public.project_sponsors (project_id, company, set_by) values (p1, 'Hartwell Growers', ava), (p2, 'Kinetic Mobility', prof);
    insert into public.project_sponsor_contacts (project_id, email, added_by) values
      (p1, 'maria.hartwell@hartwellgrowers.example', ava), (p2, 'j.lin@kineticmobility.example', prof);
    alter table public.milestones disable trigger user;
    insert into public.milestones (project_id, owner_id, community_id, community_name, title, detail, evidence, achieved_on, status, reviewer_name, reviewer_role, vouched_by, review_note, reviewed_at, private, shared_at, created_at)
    values (p1, ava, c, 'ME 410 · Capstone Design', 'Sponsor walk-through: the vent ran a full day in the grower''s greenhouse', 'Maria Hartwell watched it open and close through a hot afternoon.', 'https://example.com/vent-walkthrough', current_date - 6,
            'verified', 'Maria Hartwell', 'sponsor', 'Maria Hartwell, Operations Manager · hartwellgrowers.example (company not verified)',
            'I watched the vent hold the house at 24 °C from noon to 6 pm, opening on its own as the sun came round.', now() - interval '5 days', false, now() - interval '6 days', now() - interval '6 days')
    returning id into sm;
    alter table public.milestones enable trigger user;
    insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash, state, voucher_name, voucher_title, saw, knows_from, answered_at)
    values (sm, ava, 'maria.hartwell@hartwellgrowers.example', 'sponsor', md5(random()::text) || md5(random()::text), 'vouched', 'Maria Hartwell', 'Operations Manager',
            'I watched the vent hold the house at 24 °C from noon to 6 pm, opening on its own as the sun came round.', 'Hartwell Growers sponsors their capstone', now() - interval '5 days');
  end if;

  -- Two more clubs asking to be verified as the school's: Formula SAE is placed in the College of
  -- Engineering and waits on the dean (asked eight days ago, so its one-week reminder is due); the
  -- Entrepreneurship Society hasn't been placed yet, so it waits for the campus.
  insert into public.communities (name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain)
  values ('Demo University Formula SAE', 'We design, build and race a formula-style car every year.', 'Automotive', 'field', 'public', '{}', '', ben, 'Ben Osei', d)
  returning id into fsae;
  insert into public.community_members (community_id, uid, role) values (fsae, ben, 'owner'), (fsae, eli, 'admin'), (fsae, cleo, 'member') on conflict do nothing;
  insert into public.communities (name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain)
  values ('Demo University Entrepreneurship Society', 'Pitch nights, a startup weekend and founders'' office hours.', 'Business', 'field', 'public', '{}', '', cleo, 'Cleo Park', d)
  returning id into ent;
  insert into public.community_members (community_id, uid, role) values (ent, cleo, 'owner'), (ent, ava, 'member') on conflict do nothing;

  insert into public.club_school_links (community_id, school_name, school_domain, evidence_url, status, requester_at_school, requester_email, requested_by, requested_at, decided_by, decided_at, unit_id) values
    (robo, 'Brazework Demo University', d, 'https://example.com/clubs/robotics', 'verified', true, 'fay@' || d, fay, now() - interval '40 days', campus, now() - interval '38 days', mech),
    (fsae, 'Brazework Demo University', d, 'https://example.com/clubs/formula-sae', 'pending', true, 'ben@' || d, ben, now() - interval '8 days', null, null, eng),
    (ent, 'Brazework Demo University', d, 'https://example.com/clubs/entrepreneurship', 'pending', true, 'cleo@' || d, cleo, now() - interval '2 days', null, null, null)
  on conflict (community_id) do update set status = excluded.status, unit_id = excluded.unit_id, requested_at = excluded.requested_at,
    decided_by = excluded.decided_by, decided_at = excluded.decided_at;
  -- The dean's office hears about Formula SAE (new requests already told the campus admin).
  perform public.notify_school_link(fsae, 'placed');
end $$;
