-- Tests for supabase/capstone-sponsors.sql (Linear BRA-32): who can name a class project's sponsor,
-- who sees it, and that a sponsor's sign link signs only its own milestone, with the usual trust
-- label. Runs in one transaction; rolls back. Uses the seeded test members:
--   maya  the class's professor (owner)        ben   a student, the project's owner
--   josh  a classmate, then a TA (moderator)   cara  outside the class, then a Brazework admin
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select id as cara from auth.users where email = 'cara@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.maya', :'maya', false), set_config('t.josh', :'josh', false), set_config('t.cara', :'cara', false);

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
create function t.refused(call text, state text, what text) returns void language plpgsql as $$
begin
  execute call;
  raise exception using errcode = 'ZZ001', message = 'allowed'; -- its own code, so it can't pass for the refusal
exception when others then
  if sqlstate = state then raise notice 'ok: %', what; else raise exception 'FAILED: % (got %: %)', what, sqlstate, sqlerrm; end if;
end $$;
grant usage on schema t to authenticated, anon, service_role;
grant execute on all functions in schema t to authenticated, anon, service_role;

-- A class at sponsors-test.edu: Maya teaches it, Ben and Josh are in it. Ben's group project is private,
-- as class projects start; Ben also has a personal project.
insert into public.school_domains (domain, school) values ('sponsors-test.edu', 'Sponsors Test University') on conflict do nothing;
insert into public.communities (id, name, type, privacy, owner_id, school_domain, course, term)
values ('cls-sponsor-t', 'ME 410 · Capstone Design', 'class', 'approval', :'maya', 'sponsors-test.edu', 'ME 410', 'Spring 2027');
insert into public.community_members (community_id, uid, role) values
  ('cls-sponsor-t', :'maya', 'owner'), ('cls-sponsor-t', :'ben', 'member'), ('cls-sponsor-t', :'josh', 'member');
insert into public.projects (id, owner_id, title, summary, community_id, private) values
  ('pj-sponsor-t', :'ben', 'Wind tunnel balance', 'A six-axis balance for the school''s tunnel.', 'cls-sponsor-t', true),
  ('pj-own-t', :'ben', 'My own rover', 'Not a class project.', null, false);

-- ---------- Who can name the sponsor ----------
select t.as_('cara'); set local role authenticated;
select t.refused($$select public.set_project_sponsor('pj-sponsor-t', 'Acme Robotics', array['sam@acme-robotics.com'])$$, '42501', 'someone outside the class can''t name a sponsor');
select t.as_('josh');
select t.refused($$select public.set_project_sponsor('pj-sponsor-t', 'Acme Robotics', array['sam@acme-robotics.com'])$$, '42501', 'nor a classmate who isn''t on the project''s leads');
select t.as_('ben');
select t.refused($$select public.set_project_sponsor('pj-own-t', 'Acme Robotics', array['sam@acme-robotics.com'])$$, '42501', 'a project outside a class has no sponsor');
select t.refused($$select public.set_project_sponsor('pj-sponsor-t', 'Acme Robotics', array['x@mailinator.com'])$$, 'P0001', 'a throwaway inbox can''t be a sponsor');
select t.refused($$select public.set_project_sponsor('pj-sponsor-t', 'Acme Robotics', array['ben@forge.test'])$$, 'P0001', 'nor anyone on the project''s team');
select t.refused($$select public.set_project_sponsor('pj-sponsor-t', 'Acme Robotics', array['a@acme.co','b@acme.co','c@acme.co','d@acme.co','e@acme.co','f@acme.co'])$$, 'P0001', 'at most 5 addresses');
select t.refused($$select public.set_project_sponsor('pj-sponsor-t', '<b>Acme</b>', array['sam@acme-robotics.com'])$$, 'P0001', 'no markup in the company name');
select t.ok((public.set_project_sponsor('pj-sponsor-t', '  Acme   Robotics ', array['Sam@Acme-Robotics.com', 'lee.chen@gmail.com', 'sam@acme-robotics.com'])->'added')::jsonb @> '[{"email":"sam@acme-robotics.com"},{"email":"lee.chen@gmail.com"}]',
  'the project''s owner names the sponsor and two addresses');
select t.ok(jsonb_array_length(public.project_sponsor('pj-sponsor-t')->'contacts') = 2, 'lower-cased, once each');
select t.ok(public.project_sponsor('pj-sponsor-t')->>'company' = 'Acme Robotics', 'the company''s name is tidied');
select t.refused($$select * from public.project_sponsor_contacts$$, '42501', 'nobody reads the addresses directly');
select t.as_('maya');
select t.ok(public.can_set_sponsor('pj-sponsor-t') and (public.project_sponsor('pj-sponsor-t')->'contacts') is not null, 'the class''s professor can change it and sees the addresses');
reset role;
update public.community_members set role = 'moderator' where community_id = 'cls-sponsor-t' and uid = :'josh';
select t.as_('josh'); set local role authenticated;
select t.ok(public.can_set_sponsor('pj-sponsor-t'), 'a TA (the class''s staff) can too');
reset role;
update public.community_members set role = 'member' where community_id = 'cls-sponsor-t' and uid = :'josh';

-- ---------- Who sees it ----------
select t.as_('josh'); set local role authenticated;
select t.ok(public.project_sponsor('pj-sponsor-t') is null, 'a classmate who can''t read the private project doesn''t see its sponsor');
select t.ok((select count(*) = 1 from public.class_sponsors('cls-sponsor-t') where company = 'Acme Robotics' and project is null and project_id is null),
  'the class sees which company sponsors a project, but not a project it can''t read');
select t.as_('maya');
select t.ok((select count(*) = 1 from public.class_sponsors('cls-sponsor-t') where company = 'Acme Robotics' and project = 'Wind tunnel balance'), 'faculty see which project it sponsors');
select t.as_('cara');
select t.refused($$select * from public.class_sponsors('cls-sponsor-t')$$, '42501', 'someone outside the class and the school sees nothing');
select t.refused($$select * from public.school_sponsors('sponsors-test.edu')$$, '42501', 'only the school''s admins see the school''s sponsors');
reset role;
insert into public.forge_admins (uid) values (:'cara') on conflict do nothing;
select t.as_('cara'); set local role authenticated;
select t.ok((select count(*) = 1 from public.school_sponsors('sponsors-test.edu') where company = 'Acme Robotics' and classes = 1 and projects = 1 and signed = 0),
  'the school''s admins see the company with its counts');
select t.ok((select count(*) = 1 from public.class_sponsors('cls-sponsor-t') where project is null), 'and the class''s sponsors, without the private project');
reset role;
delete from public.forge_admins where uid = :'cara';

-- ---------- What sponsors hear about, and the sign link ----------
select t.as_('ben'); set local role authenticated;
-- Shown on Ben's profile (private = false), as the app's "Show it on my profile" leaves them; a
-- milestone the student keeps private never reaches a sponsor (tested below).
insert into public.milestones (project_id, community_id, title, detail, evidence, private) values
  ('pj-sponsor-t', 'cls-sponsor-t', 'Balance reads within 0.5% of the reference loads', 'Calibrated with dead weights', 'https://example.com/cal', false),
  ('pj-sponsor-t', 'cls-sponsor-t', 'Tunnel run at 30 m/s, drag matches the model', '', 'https://example.com/run', false);
insert into public.milestones (project_id, community_id, title, evidence, status) values ('pj-sponsor-t', 'cls-sponsor-t', 'A draft', 'https://example.com/d', 'draft');
reset role;
select id as m1 from public.milestones where title = 'Balance reads within 0.5% of the reference loads' \gset
select id as m2 from public.milestones where title = 'Tunnel run at 30 m/s, drag matches the model' \gset
select set_config('t.m1', :'m1', false), set_config('t.m2', :'m2', false);
select t.ok((select count(*) = 2 from public.sponsor_updates u join public.milestones m on m.id = u.milestone_id where m.project_id = 'pj-sponsor-t' and u.kind = 'logged'),
  'logging two milestones queues two updates (a draft queues none)');

select t.ok(not has_function_privilege('authenticated', 'public.sponsor_sends_due(integer)', 'execute')
  and not has_function_privilege('anon', 'public.claim_sponsor_send(bigint, bigint, text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.add_sponsor_link(bigint, text)', 'execute'), 'only the server sends sponsor emails');

set local role service_role;
select t.ok((select count(*) = 4 and bool_and(can_sign) and bool_and(team = 'Ben ' || (select last_name from public.profiles where id = current_setting('t.ben')::uuid))
  from public.sponsor_sends_due(100) where project_id = 'pj-sponsor-t'), 'two updates to two addresses are due, each may carry a sign link, and the team excludes faculty');
select u.id as u1 from public.sponsor_updates u where u.milestone_id = :'m1' and u.kind = 'logged' \gset
select id as sam from public.project_sponsor_contacts where email = 'sam@acme-robotics.com' \gset
select id as lee from public.project_sponsor_contacts where email = 'lee.chen@gmail.com' \gset
select t.ok(public.claim_sponsor_send(:u1, :sam, repeat('a', 64), repeat('1', 64)) > 0, 'claiming a send makes the ask behind its sign link');
select t.ok(public.claim_sponsor_send(:u1, :sam, repeat('b', 64), repeat('2', 64)) is null, 'a send is claimed only once');
select t.ok(public.claim_sponsor_send(:u1, :lee, repeat('c', 64), repeat('3', 64)) > 0, 'the other sponsor address gets its own ask');
-- A failed email hands the claim back and closes its ask.
select u.id as u2 from public.sponsor_updates u where u.milestone_id = :'m2' and u.kind = 'logged' \gset
select t.ok(public.claim_sponsor_send(:u2, :lee, repeat('d', 64), repeat('4', 64)) > 0, 'claimed for the second milestone');
select public.release_sponsor_send(:u2, :lee, repeat('4', 64));
select t.ok((select state from public.milestone_vouches where token_hash = repeat('d', 64)) = 'withdrawn'
  and not exists (select 1 from public.sponsor_links where hash = repeat('4', 64))
  and exists (select 1 from public.sponsor_sends_due(100) d where d.update_id = :u2 and d.contact_id = :lee), 'a failed send is released and due again');
select t.ok(public.claim_sponsor_send(:u2, :lee, repeat('b', 64), repeat('5', 64)) > 0, 'and the next run sends it');
reset role;
select t.ok((select relationship || '|' || requested_by::text from public.milestone_vouches where token_hash = repeat('a', 64)) = 'sponsor|' || :'ben', 'the ask is a sponsor''s, on the student''s milestone');

-- The sponsor signs by link, signed out. Their signature carries the trust label of their address.
set local role anon;
select t.ok((public.vouch_preview(repeat('a', 64))->>'title') = 'Balance reads within 0.5% of the reference loads', 'the link opens its own milestone');
select t.ok(public.answer_vouch(repeat('a', 64), true, 'Sam Rivera', 'Engineering Manager', 'I was at the calibration and checked the readings against our reference loads.', 'Acme sponsors their capstone') = 'vouched', 'the sponsor signs it off');
reset role;
select t.ok((select status || '|' || reviewer_role || '|' || vouched_by from public.milestones where id = :'m1')
  = 'verified|sponsor|Sam Rivera, Engineering Manager · acme-robotics.com (company not verified)', 'the signature says sponsor and carries the trust label');
select t.ok((select status from public.milestones where id = :'m2') = 'pending', 'the sign link signed only its own milestone');
select t.ok((select state from public.milestone_vouches where token_hash = repeat('c', 64)) = 'withdrawn', 'the other sponsor''s ask on it closes');
select id as lee_ask2 from public.milestone_vouches where token_hash = repeat('b', 64) \gset
set local role anon;
select t.refused($$select public.answer_vouch(repeat('a', 64), true, 'Sam Rivera', '', 'Signing the same thing a second time, which must not work.', 'sponsor')$$, 'P0001', 'the link works once');
select t.ok((public.answer_vouches(repeat('a', 64), 'Sam Rivera', '', jsonb_build_array(jsonb_build_object('id', :lee_ask2, 'saw', 'I saw the tunnel run and the drag numbers myself.', 'knows_from', 'sponsor')))->0->>'message') = 'That ask wasn''t sent to you.',
  'nor can it sign an ask sent to another address');
reset role;
select t.ok((select status from public.milestones where id = :'m2') = 'pending', 'the second milestone still waits');

-- Signed: the other sponsor hears about it; the one who signed doesn't.
set local role service_role;
select t.ok(exists (select 1 from public.sponsor_sends_due(100) d join public.sponsor_updates u on u.id = d.update_id where u.milestone_id = current_setting('t.m1') and d.kind = 'signed' and d.contact_id = :lee and d.signed_by like 'Sam Rivera%')
  and not exists (select 1 from public.sponsor_sends_due(100) d join public.sponsor_updates u on u.id = d.update_id where u.milestone_id = current_setting('t.m1') and d.kind = 'signed' and d.contact_id = :sam),
  'the signature goes to the other sponsor, not back to the one who gave it');
reset role;

-- ---------- Private stays private: a milestone the student keeps private never reaches a sponsor ----------
select t.as_('ben'); set local role authenticated;
insert into public.milestones (project_id, community_id, title, evidence, private)
values ('pj-sponsor-t', 'cls-sponsor-t', 'Secret supplier test under NDA', 'https://example.com/nda', true);
reset role;
select id as m3 from public.milestones where title = 'Secret supplier test under NDA' \gset
select t.ok(not exists (select 1 from public.sponsor_updates where milestone_id = :'m3'), 'logging a private milestone queues nothing for sponsors');
-- Even if one was queued before the student made it private, it's never due and can't be claimed.
insert into public.sponsor_updates (milestone_id, kind) values (:'m3', 'logged');
select id as u3 from public.sponsor_updates where milestone_id = :'m3' \gset
set local role service_role;
select t.ok(not exists (select 1 from public.sponsor_sends_due(100) d where d.update_id = :u3), 'a private milestone is never in a sponsor''s email');
select t.ok(public.claim_sponsor_send(:u3, :lee, repeat('7', 64), repeat('8', 64)) is null
  , 'and can''t be claimed');
reset role;
select t.ok(not exists (select 1 from public.milestone_vouches where milestone_id = :'m3'), 'so it gets no sponsor sign link');
set local role anon;
select t.ok(position('Secret supplier' in public.sponsor_follow(repeat('1', 64))::text) = 0
  and jsonb_array_length(public.sponsor_follow(repeat('1', 64))->'milestones') = 2, 'the follow page leaves it out, title and all');
reset role;
-- Marking a milestone private closes the sponsor's open ask: the link shows nothing and can't sign.
select t.ok((select state from public.milestone_vouches where token_hash = repeat('b', 64)) = 'asked', 'Lee''s ask on the second milestone is open');
update public.milestones set private = true where id = :'m2';
select t.ok((select state from public.milestone_vouches where token_hash = repeat('b', 64)) = 'withdrawn', 'marking it private closes the sponsor''s ask');
set local role anon;
select t.ok(public.vouch_preview(repeat('b', 64))->>'state' = 'withdrawn' and public.vouch_preview(repeat('b', 64))->>'title' = ''
  and position('Tunnel run' in public.vouch_preview(repeat('b', 64))::text) = 0, 'the sponsor''s link shows nothing of it');
select t.refused($$select public.answer_vouch(repeat('b', 64), true, 'Lee Chen', '', 'I watched the tunnel run and the drag numbers myself.', 'sponsor')$$, 'P0001', 'and can''t sign it');
select set_config('t.lee_ask2', :'lee_ask2', false);
select t.refused($$select public.answer_vouches(repeat('b', 64), 'Lee Chen', '', jsonb_build_array(jsonb_build_object('id', current_setting('t.lee_ask2')::bigint, 'saw', 'I watched the tunnel run and the drag numbers myself.', 'knows_from', 'sponsor')))$$, 'P0001', 'nor sign it from the several-at-once page');
reset role;
select t.ok((select status from public.milestones where id = :'m2') = 'pending', 'the private milestone still waits for its class');
update public.milestones set private = false where id = :'m2';

-- Members can't ask as a sponsor, and the sponsor's asks don't use up their 3.
select t.as_('ben'); set local role authenticated;
select t.refused($$select public.request_vouch(current_setting('t.m2'), 'pat@acme-robotics.com', 'sponsor', repeat('e', 64))$$, 'P0001', 'a member can''t make a sponsor''s ask');
reset role;
insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash)
values (:'m2', :'ben', 'sam@acme-robotics.com', 'sponsor', repeat('f', 64)), (:'m2', :'ben', 'kim@acme-robotics.com', 'sponsor', repeat('9', 64));
select t.as_('ben'); set local role authenticated;
select public.request_vouch(:'m2', 'dr.ruiz@sponsors-test.edu', 'professor', repeat('5', 64));
select public.request_vouch(:'m2', 'tam@lab.example', 'mentor', repeat('6', 64));
select public.request_vouch(:'m2', 'kai@lab.example', 'manager', repeat('7', 64));
select t.refused($$select public.request_vouch(current_setting('t.m2'), 'one.more@lab.example', 'manager', repeat('8', 64))$$, 'P0001', 'members still have 3 open asks, and sponsor asks don''t count toward them');
reset role;

-- ---------- Talk to this team ----------
-- The sponsor writes from their follow link, with no account.
set local role anon;
select public.sponsor_write(repeat('1', 64), 'Sam Rivera', 'We would love to see the balance in our lab next week.') as msg1 \gset
select t.ok(:msg1 > 0, 'the sponsor writes to the team from their follow link');
select t.refused($$select public.sponsor_write(repeat('0', 64), 'Sam Rivera', 'A message from a link that was never sent.')$$, 'P0001', 'an unknown link can''t write');
select t.refused($$select public.sponsor_write(repeat('1', 64), 'S', 'Too short a name to say who wrote.')$$, 'P0001', 'the sponsor says who they are');
select t.ok(not has_function_privilege('anon', 'public.sponsor_message_recipients(bigint)', 'execute')
  and not has_function_privilege('authenticated', 'public.sponsor_message_recipients(bigint)', 'execute')
  and not has_function_privilege('anon', 'public.sponsor_thread(text)', 'execute')
  and not has_function_privilege('anon', 'public.reply_to_sponsor(text, text)', 'execute'), 'only the server reads who to email; signed out, only writing');
reset role;

-- The team and the class's faculty hear about it; a classmate and an outsider don't.
select t.ok((select count(*) from public.notifications where kind = 'sponsor_message' and project_id = 'pj-sponsor-t' and user_id = :'ben') = 1
  and (select count(*) from public.notifications where kind = 'sponsor_message' and project_id = 'pj-sponsor-t' and user_id = :'maya') = 1,
  'the student on the team and the professor are notified');
select t.ok(not exists (select 1 from public.notifications where kind = 'sponsor_message' and user_id in (:'josh', :'cara')), 'a classmate off the team and an outsider aren''t');
select t.ok((select actor_first || '|' || community_name || '|' || snippet from public.notifications where kind = 'sponsor_message' and user_id = :'ben')
  = 'Sam Rivera|Acme Robotics|We would love to see the balance in our lab next week.', 'the notification says who wrote, from which company, and what');

select t.as_('ben'); set local role authenticated;
select t.ok((public.sponsor_thread('pj-sponsor-t')->0->>'body') = 'We would love to see the balance in our lab next week.'
  and (public.sponsor_thread('pj-sponsor-t')->0->>'company') = 'Acme Robotics', 'the team reads the message on the project');
select t.ok(position('@' in public.sponsor_thread('pj-sponsor-t')::text) = 0, 'and never the sponsor''s address');
select public.reply_to_sponsor('pj-sponsor-t', 'Tuesday at 3 works. My email is ben.cho@example.org if that''s easier.') as reply1 \gset
select t.ok(:reply1 > 0, 'a student replies in Brazework, choosing to share their own address');
select t.as_('maya');
select t.ok(jsonb_array_length(public.sponsor_thread('pj-sponsor-t')) = 2, 'the class''s professor sees the sponsor wrote, and the reply');
select t.as_('josh');
select t.ok(public.sponsor_thread('pj-sponsor-t') is null, 'a classmate off the team doesn''t');
select t.refused($$select public.reply_to_sponsor('pj-sponsor-t', 'Not my project but hi.')$$, '42501', 'and can''t reply');
select t.as_('cara');
select t.ok(public.sponsor_thread('pj-sponsor-t') is null, 'nor can an outsider read it');
reset role;

-- Who the server emails: the sponsor's message goes to the students on the team (never the faculty);
-- the reply goes to each sponsor address that still gets the emails.
set local role service_role;
select t.ok((select string_agg(email, ',' order by email) from public.sponsor_message_recipients(:msg1)) = 'ben@forge.test', 'the sponsor''s message is emailed to the students on the team');
select t.ok((select string_agg(email, ',' order by email) from public.sponsor_message_recipients(:reply1)) = 'lee.chen@gmail.com,sam@acme-robotics.com', 'a reply is emailed to the sponsor''s people');
reset role;

-- What the sponsor can read never carries a student's address: not the team, not a reply's author.
select first_name || ' ' || last_name as ben_name from public.profiles where id = :'ben' \gset
set local role anon;
select t.ok(position('@forge.test' in public.sponsor_follow(repeat('1', 64))::text) = 0
  and jsonb_array_length(public.sponsor_follow(repeat('1', 64))->'messages') = 2
  and (public.sponsor_follow(repeat('1', 64))->'messages'->1->>'name') = :'ben_name',
  'the follow page shows the thread, the reply by the student''s name, and no student''s address');
select t.ok(public.sponsor_write(repeat('1', 64), 'Sam Rivera', 'Great, see you Tuesday at 3 in building 4.') > 0, 'the sponsor writes back');
-- A stopped link can't write until the emails are on again.
select public.set_sponsor_emails(repeat('1', 64), false);
select t.refused($$select public.sponsor_write(repeat('1', 64), 'Sam Rivera', 'Writing after I stopped the emails.')$$, 'P0001', 'a sponsor who stopped the emails can''t write');
select public.set_sponsor_emails(repeat('1', 64), true);
-- 3 a day per link.
select t.ok(public.sponsor_write(repeat('1', 64), 'Sam Rivera', 'One more thing: bring the calibration weights.') > 0, 'a third message from the link today');
select t.refused($$select public.sponsor_write(repeat('1', 64), 'Sam Rivera', 'And a fourth message from the same link.')$$, 'P0001', 'a link sends at most 3 messages a day');
reset role;
-- 8 a month per sponsor address, whichever link they use.
insert into public.sponsor_messages (project_id, from_sponsor, sponsor_email, author_name, body)
select 'pj-sponsor-t', true, 'lee.chen@gmail.com', 'Lee Chen', 'An earlier message this month, number ' || g from generate_series(1, 7) g;
set local role anon;
select t.ok(public.sponsor_write(repeat('5', 64), 'Lee Chen', 'My eighth message to teams this month.') > 0, 'the eighth message this month goes');
select t.refused($$select public.sponsor_write(repeat('3', 64), 'Lee Chen', 'A ninth, from a different link.')$$, 'P0001', 'an address sends at most 8 a month, from any link');
reset role;

-- ---------- Following the team, signed out ----------
set local role anon;
select t.ok((public.sponsor_follow(repeat('1', 64))->>'company') = 'Acme Robotics'
  and (public.sponsor_follow(repeat('1', 64))->>'project') = 'Wind tunnel balance'
  and jsonb_array_length(public.sponsor_follow(repeat('1', 64))->'milestones') = 2
  and (select bool_or((x->>'you_signed')::boolean) from jsonb_array_elements(public.sponsor_follow(repeat('1', 64))->'milestones') x)
  and jsonb_array_length(public.sponsor_follow(repeat('1', 64))->'team') = 1, 'a follow link shows the project, its team and its two asked milestones (never the draft)');
select t.ok(not (public.sponsor_follow(repeat('1', 64))::text ~ '(example\.com|evidence|Calibrated with dead weights)'), 'never the evidence or details');
select t.ok(public.sponsor_follow(repeat('0', 64)) is null and public.sponsor_follow('nope') is null, 'an unknown link shows nothing');
select t.ok(public.set_sponsor_emails(repeat('1', 64), false) = false, 'the sponsor stops the emails');
reset role;
set local role service_role;
select t.ok(not exists (select 1 from public.sponsor_sends_due(100) where contact_id = :sam), 'nothing more is due to them');
reset role;
update public.sponsor_links set expires_at = now() - interval '1 second' where hash = repeat('1', 64);
set local role anon;
select t.ok(public.sponsor_follow(repeat('1', 64)) is null, 'an expired follow link shows nothing');
select t.refused($$select public.set_sponsor_emails(repeat('1', 64), true)$$, 'P0001', 'nor changes anything');
select t.refused($$select public.sponsor_write(repeat('1', 64), 'Sam Rivera', 'Writing from a link that has expired.')$$, 'P0001', 'nor writes to the team');
reset role;

-- Someone no longer named can't sign by an old link.
select t.as_('ben'); set local role authenticated;
select public.set_project_sponsor('pj-sponsor-t', 'Acme Robotics', array['sam@acme-robotics.com']);
select t.ok(jsonb_array_length(public.project_sponsor('pj-sponsor-t')->'contacts') = 1 and (public.project_sponsor('pj-sponsor-t')->'contacts'->0->>'stopped')::boolean,
  'the list replaces the last one, and a sponsor who stopped the emails stays stopped');
reset role;
select t.ok((select state from public.milestone_vouches where token_hash = repeat('9', 64)) = 'withdrawn' and (select state from public.milestone_vouches where token_hash = repeat('f', 64)) = 'asked',
  'a removed sponsor''s open ask closes; a kept one''s stays');
select t.as_('maya'); set local role authenticated;
select public.set_project_sponsor('pj-sponsor-t', '', '{}');
select t.ok(public.project_sponsor('pj-sponsor-t') is null and not exists (select 1 from public.class_sponsors('cls-sponsor-t')), 'faculty can remove the sponsor');
reset role;
select t.ok((select state from public.milestone_vouches where token_hash = repeat('f', 64)) = 'withdrawn', 'and its open asks close');

select 'capstone-sponsors tests: all passed';
rollback;
