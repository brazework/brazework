-- Seed data for the end-to-end tests (after the test members sign up): two clubs, follows,
-- Ben's projects with club-verified milestones (one on a private project), and a few posts.
create temp table u as select (select id from auth.users where email='josh@forge.test') josh, (select id from auth.users where email='maya@forge.test') maya, (select id from auth.users where email='ben@forge.test') ben, (select id from auth.users where email='cara@forge.test') cara;
-- A field and interests from the app's current lists (lib/forge.ts), like a real member's.
update public.profiles set onboarded = true, field = 'Engineering', interests = '{Aerospace,Embedded Systems,Robotics & Autonomy}';
update public.profiles set headline = 'Propulsion lead, Rocketry Club', bio = 'I build liquid engines and the test stands that keep them honest.', open_to = '{internships,research}', location = 'Pittsburgh, PA', links = '[{"label":"GitHub","url":"https://github.com/bencho"},{"url":"https://bencho.dev"}]' where id = (select ben from u);
update public.profiles set headline = 'Avionics, flight software' where id = (select maya from u);
insert into public.communities (id, name, type, privacy, owner_id, about, topics) select 'rkt', 'Rocketry Club', 'project', 'public', ben, 'We design, build and fly high-power rockets.', '{Rocketry}' from u;
insert into public.communities (id, name, type, privacy, owner_id, about) select 'rob', 'Robotics Society', 'project', 'public', maya, 'Autonomous robots and competitions.' from u;
insert into public.community_members (community_id, uid, role) select 'rkt', ben, 'owner' from u union all select 'rkt', josh, 'member' from u union all select 'rkt', maya, 'admin' from u union all select 'rob', maya, 'owner' from u union all select 'rob', ben, 'member' from u;
insert into public.follows (follower, target) select josh, maya from u union all select maya, ben from u union all select cara, ben from u union all select josh, cara from u;
insert into public.projects (id, owner_id, title, summary, status, year, tags, tools) select 'p1', ben, 'Liquid engine test stand', 'A load-cell instrumented stand for static fires up to 2 kN.', 'in_progress', null, '{Rocketry}', '{SolidWorks,Load cell,LabVIEW,Python,Welding}' from u;
insert into public.projects (id, owner_id, title, summary, status, year, tags, tools) select 'p2', ben, 'Recovery avionics', 'Dual-deploy flight computer on an STM32.', 'completed', 2026, '{Rocketry}', '{STM32,C,KiCad,IMU}' from u;
insert into public.projects (id, owner_id, title, summary, private, tags) select 'p3', ben, 'Stealth side project', 'Not public yet.', true, '{}' from u;
alter table public.milestones disable trigger user;
insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status, reviewer_name, reviewed_at) select 'm1', 'p1', ben, 'rkt', 'Rocketry Club', 'Static fire at 1.2 kN', 'Thrust curve within 3% of simulation.', current_date - 10, 'verified', 'Maya Patel', now() - interval '9 days' from u
 union all select 'm2', 'p2', ben, 'rob', 'Robotics Society', 'Flight computer passed vibration test', '', current_date - 40, 'verified', 'Maya Patel', now() - interval '39 days' from u
 union all select 'm3', 'p3', ben, 'rkt', 'Rocketry Club', 'Private milestone', '', current_date - 2, 'verified', 'Maya Patel', now() - interval '1 days' from u;
alter table public.milestones enable trigger user;
insert into public.posts (author_id, body, kind, tags, created_at) select ben, 'Static fire #3 done. 1.2 kN peak, clean shutdown.', 'result', '{Rocketry}'::text[], now() - interval '9 days' from u
 union all select maya, 'Anyone tried Kalman filtering on a cheap IMU? Looking for tips.', 'question', '{Robotics}'::text[], now() - interval '3 hours' from u
 union all select cara, 'Hello Brazework!', 'update', '{}'::text[], now() - interval '1 day' from u;
-- Ben's club post counts as this week even in the first hours of a Monday (weeks start Monday 00:00 UTC).
insert into public.posts (author_id, body, kind, community_id, created_at) select ben, 'Launch day is Saturday. Who is driving?', 'update', 'rkt', greatest(now() - interval '5 hours', date_trunc('week', now())) from u;
-- A verified company (Cara is its admin) for Find builders; Ben made two verified milestones public.
insert into public.organizations (type, name, domain) values ('company', 'Acme Aerospace', 'forge.test');
insert into public.organization_admins (org_id, uid) select id, (select cara from u) from public.organizations where domain = 'forge.test';
update public.milestones set private = false where id in ('m1', 'm2');
-- A video with captions and a transcript (video-captions.sql). The local stack has no file storage,
-- so the clip itself doesn't load; the captions control and the transcript still render.
insert into public.posts (id, author_id, body, kind, media, created_at) select 'vidcap1', ben, 'Static fire #4, with captions.', 'result',
  jsonb_build_array(jsonb_build_object('type', 'video', 'path', ben::text || '/static-fire-4.mp4', 'cc', E'WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nIgnition.', 'tx', 'Countdown from three, ignition, a clean two-second burn.')),
  now() - interval '3 days' from u;
-- Clubs made in the app record their owner's name; the seed's direct inserts didn't.
update public.communities c set owner_name = btrim(p.first_name || ' ' || p.last_name) from public.profiles p where p.id = c.owner_id and c.owner_name = '';
-- Ben graduates in 2026 (Find builders' class-year filter, grad-year.sql).
update public.profiles set grad_year = 2026 where id = (select ben from u);
-- The captioned video is about Ben's test stand, with its specs: the post card's build strip under
-- the video (project, club-verified proof, specs, tools).
update public.posts set project_id = 'p1' where id = 'vidcap1';
insert into public.project_details (project_id, specs) values ('p1', '[{"label":"Peak thrust","value":"2 kN"},{"label":"Load cell","value":"±0.5%"}]'::jsonb)
  on conflict (project_id) do update set specs = excluded.specs;
-- Maya is a Brazework admin (approves sponsorship pilots on /admin).
insert into public.forge_admins (uid) select maya from u;
-- The test members are returning members: they've seen the welcome tour (new sign-ups still get it).
insert into public.seen_tours (user_id, key) select id, 'welcome' from public.profiles on conflict do nothing;
