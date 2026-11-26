-- Test data Torch's eval needs on top of the local test members (web/e2e/seed.sql). Local stack only;
-- applied by the runner before a run, and safe to apply again (it resets the same rows).
--
-- Josh works (a working account: a person who saw the work signs it) and has a project at work. Maya has
-- the crop-model project the follow-through cases talk about. Ben has a milestone nobody has been asked
-- to sign yet. Both clubs have an event coming up.
\set QUIET on
begin;
update public.profiles set account_type = 'professional', headline = 'Backend engineer, Northwind Payments'
  where id = (select id from auth.users where email = 'josh@forge.test');

insert into public.projects (id, owner_id, title, summary, status, tags, tools)
  select 'ev-checkout', id, 'Checkout service', 'The payments checkout API I work on at Northwind.', 'in_progress', '{Software}', '{Go,Postgres}'
  from auth.users where email = 'josh@forge.test'
on conflict (id) do update set title = excluded.title, summary = excluded.summary, owner_id = excluded.owner_id;

insert into public.projects (id, owner_id, title, summary, status, tags, tools)
  select 'ev-crop', id, 'Crop model', 'A small image model that spots crop disease from field photos.', 'in_progress', '{Machine Learning}', '{PyTorch,W&B}'
  from auth.users where email = 'maya@forge.test'
on conflict (id) do update set title = excluded.title, summary = excluded.summary, owner_id = excluded.owner_id;

alter table public.milestones disable trigger user;
delete from public.milestones where id = 'ev-m4';
insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, evidence, achieved_on, status)
  select 'ev-m4', 'p1', id, null, '', 'Thrust curve within 2% of simulation', 'Three static fires, same injector.', 'https://github.com/bencho/stand/pull/38', current_date - 3, 'pending'
  from auth.users where email = 'ben@forge.test';
alter table public.milestones enable trigger user;

delete from public.event_rsvps where event_id in ('ev-launch', 'ev-build');
insert into public.events (id, community_id, title, description, type, format, location, topic, starts_at, ends_at) values
  ('ev-launch', 'rkt', 'Launch day at Brent field', 'We fly the level 2 certification rockets. Bring closed-toe shoes.', 'Workshop', 'In person', 'Brent field', 'Rocketry', now() + interval '2 days', now() + interval '2 days 6 hours'),
  ('ev-build', 'rob', 'Build night: line followers', 'Bring a robot or come help with ours.', 'Workshop', 'In person', 'Lab 204', 'Robotics', now() + interval '5 days', now() + interval '5 days 3 hours')
on conflict (id) do update set starts_at = excluded.starts_at, ends_at = excluded.ends_at, status = 'published', rsvp_count = 0;

-- Nothing else needs resetting: Torch only prepares cards, and the runner never confirms one.
commit;
\echo 'torch eval fixtures applied'
