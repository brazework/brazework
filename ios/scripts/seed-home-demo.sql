-- Screenshot data for the redesigned Home, Projects and Record (BRA-86), on a local test stack only,
-- after web/e2e/seed.sql: Maya's own projects with results signed across the last twelve weeks (so the
-- record line has a shape and a streak), two still waiting, and club events this week. Made-up work by
-- the test members. Safe to run more than once.
do $$
declare maya uuid := (select id from auth.users where email = 'maya@forge.test');
        ben uuid := (select id from auth.users where email = 'ben@forge.test');
begin
  insert into public.projects (id, owner_id, title, summary, status, tags, private) values
    ('home-p1', maya, 'Flight computer v2', 'Dual-deploy avionics with a Kalman-filtered IMU.', 'in_progress', '{Rocketry}', false),
    ('home-p2', maya, 'Line-following robot', 'A competition robot that reads a line at 2 m/s.', 'in_progress', '{Robotics}', false),
    ('home-p3', maya, 'Telemetry ground station', 'A laptop app that plots live flight data over LoRa.', 'completed', '{Rocketry}', false)
  on conflict (id) do nothing;

  alter table public.milestones disable trigger user;
  insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status, reviewer_name, reviewer_role, reviewed_at, created_at, private)
  select 'home-m' || n, p, maya, c, cn, t, '', current_date - d, 'verified', r, 'officer', now() - (d || ' days')::interval, now() - ((d + 2) || ' days')::interval, false
  from (values
    (1, 'home-p3', 'rkt', 'Rocketry Club', 'Ground station decoded a full flight at 1 km', 150, 'Ben Cho'),
    (2, 'home-p3', 'rkt', 'Rocketry Club', 'Live altitude plot within 0.5 s of the rocket', 120, 'Ben Cho'),
    (3, 'home-p1', 'rkt', 'Rocketry Club', 'IMU filter held attitude to 1° on the shaker table', 78, 'Ben Cho'),
    (4, 'home-p2', 'rob', 'Robotics Society', 'Robot finished the qualifying course in 41 s', 64, 'Josh Menzies'),
    (5, 'home-p1', 'rkt', 'Rocketry Club', 'Both parachutes fired on the first test flight', 43, 'Ben Cho'),
    (6, 'home-p1', 'rkt', 'Rocketry Club', 'Both parachutes fired on all four test flights', 40, 'Ben Cho'),
    (7, 'home-p2', 'rob', 'Robotics Society', 'Line reading held at 2 m/s on the club track', 22, 'Josh Menzies'),
    (8, 'home-p1', 'rkt', 'Rocketry Club', 'Flight computer passed the vibration test', 15, 'Ben Cho'),
    (9, 'home-p2', 'rob', 'Robotics Society', 'Third place at the regional qualifier', 8, 'Josh Menzies')
  ) v(n, p, c, cn, t, d, r)
  on conflict (id) do nothing;
  insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status, created_at, private) values
    ('home-w1', 'home-p1', maya, 'rkt', 'Rocketry Club', 'Telemetry downlink at 10 Hz during ascent', '', current_date - 2, 'pending', now() - interval '2 days', false),
    ('home-w2', 'home-p2', maya, 'rob', 'Robotics Society', 'Obstacle stop in under 20 cm at full speed', '', current_date - 1, 'pending', now() - interval '1 day', false)
  on conflict (id) do nothing;
  alter table public.milestones enable trigger user;

  if not exists (select 1 from public.events where title = 'Demo night' and ends_at > now()) then
    insert into public.events (community_id, title, description, type, format, location, topic, starts_at, ends_at, created_by)
    values ('rob', 'Demo night', 'Show what you built this term. Five minutes each.', 'Workshop', 'In person', 'Engineering Hall, room 101',
            'Robotics', date_trunc('hour', now()) + interval '2 days', date_trunc('hour', now()) + interval '2 days 2 hours', ben);
  end if;
end $$;
