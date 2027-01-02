-- Tests for supabase/hiring-loop.sql: a hire needs both sides; a company signs only work sent to its own problem.
\set QUIET on
begin;
select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.josh', :'josh', false), set_config('t.maya', :'maya', false);
create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
create function t.refused(call text, state text, what text) returns void language plpgsql as $$
begin
  execute call;
  raise exception using errcode = 'ZZ001', message = 'allowed';
exception when others then
  if sqlstate = state then raise notice 'ok: %', what; else raise exception 'FAILED: % (got %: %)', what, sqlstate, sqlerrm; end if;
end $$;
create function t.h(need uuid) returns uuid language sql security definer as $$ select public.match_handle(need, current_setting('t.ben')::uuid) $$;
create function t.r(need uuid, id text) returns text language sql security definer as $$ select public.result_handle(need, current_setting('t.ben')::uuid, id) $$;
grant usage on schema t to authenticated; grant execute on all functions in schema t to authenticated;

alter table public.organizations disable trigger user; alter table public.organization_admins disable trigger user;
insert into public.organizations (id, name, type, domain, verification_status) values ('hl-co', 'Hartwell Labs', 'company', 'hartwell.test', 'verified');
delete from public.organization_admins where uid in (:'ben', :'maya', :'josh');
insert into public.organization_admins (org_id, uid) values ('hl-co', :'josh');
alter table public.organizations enable trigger user; alter table public.organization_admins enable trigger user;

-- ---------- The work first, the name after a yes ----------
insert into public.company_needs (id, org_id, created_by, title, working_on, field, needs) values ('00000000-0000-4000-8000-0000000000a0', 'hl-co', :'josh', 'Pipeline first', 'We are moving our services to one pipeline.', 'Software', '["pipelines"]');
insert into public.projects (id, owner_id, title, summary, status, private) values ('hl-w', :'ben', 'Ben''s deploys', 'Six minutes.', 'completed', false);
alter table public.milestones disable trigger user;
insert into public.milestones (id, project_id, owner_id, title, status, achieved_on, evidence, vouched_by, private) values ('hl-w1', 'hl-w', :'ben', 'Cut deploys to 6 minutes', 'verified', current_date, 'https://github.com/a/b/pull/6', 'Ray Okoro, platform lead · Hartwell Labs', false);
alter table public.milestones enable trigger user;
insert into public.match_settings (uid, findable) values (:'ben', true) on conflict (uid) do update set findable = true;
update public.profiles set location = '' where id = :'ben';
select t.as_('josh'); set local role authenticated;
select t.ok((select first_name = '' and last_name = '' and avatar_path = '' and headline = '' and results::text !~ 'Ray Okoro|Ben''s deploys|hl-w"' and results::text ~ 'Platform lead' from public.match_pool('00000000-0000-4000-8000-0000000000a0') where uid = t.h('00000000-0000-4000-8000-0000000000a0')), 'a company meets the work, not the name');
select t.ok((select string_agg(x::text, '') !~ current_setting('t.ben') and string_agg(x::text, '') !~ 'hl-w' from public.match_pool('00000000-0000-4000-8000-0000000000a0') x where uid = t.h('00000000-0000-4000-8000-0000000000a0')), 'nor an id that opens their profile or their work');
select t.refused($$ select public.ask_match('00000000-0000-4000-8000-0000000000a0', current_setting('t.ben')::uuid, 'Is this you?', array['hl-w1']) $$, 'P0001', 'and a real id can''t be tried out');
select t.refused($$ select salt from public.match_settings $$, '42501', 'nobody reads the key');
select t.refused($$ select public.match_handle('00000000-0000-4000-8000-0000000000a0', current_setting('t.ben')::uuid) $$, '42501', 'or asks for someone''s stand-in');
-- ---------- The fee is agreed before the first introduction ----------
select t.refused($$ select public.ask_match('00000000-0000-4000-8000-0000000000a0', t.h('00000000-0000-4000-8000-0000000000a0'), 'Would you talk?', array[t.r('00000000-0000-4000-8000-0000000000a0', 'hl-w1')]) $$, 'P0001', 'no introduction before the fee is agreed');
select t.ok((select agreed_at is null and fee_first = 3000 and fee_experienced = 5000 and lines::text ~ '3,000' and lines::text ~ '5,000' from public.org_hire_terms('hl-co')), 'they read both amounts first');
select t.refused($$ select public.agree_hire_terms('hl-co', 'Head of platform', 1, 5000) $$, 'P0001', 'a yes to another number isn''t a yes');
select t.refused($$ select public.agree_hire_terms('hl-co', '', 3000, 5000) $$, 'P0001', 'they say who they are');
select t.as_('ben'); select t.refused($$ select public.agree_hire_terms('hl-co', 'Passer-by', 3000, 5000) $$, '42501', 'nobody outside the company agrees for it');
select t.refused($$ select * from public.org_hire_terms('hl-co') $$, '42501', 'or reads what it agreed');
select t.refused($$ select public.set_hire_fees(1, 1) $$, '42501', 'only Brazework admins set the fee');
select t.as_('josh'); select public.agree_hire_terms('hl-co', 'Head of platform', 3000, 5000);
reset role; update public.app_config set value = '3500' where key = 'hire_fee_first'; set local role authenticated;
select t.ok((select agreed_at is not null and agreed_role = 'Head of platform' and fee_first = 3000 and lines::text ~ '3,000' from public.org_hire_terms('hl-co')), 'a later price change leaves their agreement alone');
select t.refused($$ select * from public.hire_terms $$, '42501', 'nobody reads the table itself');
select public.ask_match('00000000-0000-4000-8000-0000000000a0', t.h('00000000-0000-4000-8000-0000000000a0'), 'Would you talk?', array[t.r('00000000-0000-4000-8000-0000000000a0', 'hl-w1')]);
reset role; update public.match_asks set id = '00000000-0000-4000-8000-0000000000b0' where need_id = '00000000-0000-4000-8000-0000000000a0'; set local role authenticated;
select t.ok((select first_name = '' from public.match_pool('00000000-0000-4000-8000-0000000000a0') where uid = t.h('00000000-0000-4000-8000-0000000000a0')) and (select uid is null and person = 'Someone' from public.my_intros() where title = 'Pipeline first'), 'asking doesn''t tell them either');
select t.ok((select results::text !~ 'hl-w' from public.my_intros() where title = 'Pipeline first'), 'nor do the results they asked about');
reset role; update public.match_asks set state = 'yes' where need_id = '00000000-0000-4000-8000-0000000000a0'; set local role authenticated;
select t.ok((select first_name <> '' and results::text ~ 'Ray Okoro' and results @> '[{"ref":"hl-w1"}]' and ask ->> 'uid' = current_setting('t.ben') from public.match_pool('00000000-0000-4000-8000-0000000000a0') where uid = t.h('00000000-0000-4000-8000-0000000000a0')) and (select uid = :'ben' from public.my_intros() where title = 'Pipeline first'), 'a yes does');
reset role; update public.company_needs set reading = jsonb_build_array(jsonb_build_object('uid', public.match_handle(id, :'ben'), 'reasons', jsonb_build_array(jsonb_build_object('need', 'pipelines', 'result', public.result_handle(id, :'ben', 'hl-w1'), 'why', 'It was.')))) where id = '00000000-0000-4000-8000-0000000000a0';
select t.as_('ben'); set local role authenticated;
select t.ok((select reasons = '[{"need": "pipelines", "result": "hl-w1", "why": "It was."}]' from public.my_fit_reasons() where need_id = '00000000-0000-4000-8000-0000000000a0'), 'they read what Torch made of their own work, by its real id');
-- ---------- Places that wait ----------
reset role; update public.profiles set location = 'Boulder, CO' where id = :'ben';
select t.as_('josh'); set local role authenticated;
select t.ok((select count(*) = 0 from public.match_pool('00000000-0000-4000-8000-0000000000a0') where uid = t.h('00000000-0000-4000-8000-0000000000a0')), 'nobody in Colorado is suggested yet');
select t.as_('ben');
select t.refused($$ select public.set_findable(true) $$, 'P0001', 'nor can they turn it on');
select t.ok((select count(*) = 0 from public.open_needs()), 'nor are they shown companies');
reset role; update public.profiles set location = 'Cologne, Germany' where id = :'ben'; set local role authenticated;
select public.set_findable(true); select t.ok((select count(*) >= 1 from public.open_needs()), 'a place that only looks alike is fine');
reset role; update public.match_asks set state = 'asked' where need_id = '00000000-0000-4000-8000-0000000000a0'; update public.profiles set location = 'Boulder, CO' where id = :'ben'; set local role authenticated;
select t.refused($$ select public.answer_match('00000000-0000-4000-8000-0000000000b0', true) $$, 'P0001', 'moving there after being asked doesn''t open one');
reset role; update public.profiles set location = 'Cologne, Germany' where id = :'ben'; update public.company_needs set place = 'Denver, CO' where id = '00000000-0000-4000-8000-0000000000a0'; set local role authenticated;
select t.refused($$ select public.answer_match('00000000-0000-4000-8000-0000000000b0', true) $$, 'P0001', 'nor does a job there');
select t.refused($$ select public.put_me_forward('00000000-0000-4000-8000-0000000000a0', '', array['hl-w1']) $$, 'P0001', 'nor putting themselves forward for one');
reset role; update public.company_needs set place = '' where id = '00000000-0000-4000-8000-0000000000a0'; update public.match_asks set state = 'yes' where need_id = '00000000-0000-4000-8000-0000000000a0'; set local role authenticated;
reset role; update public.company_needs set place = 'Denver, Colorado' where id = '00000000-0000-4000-8000-0000000000a0';
select t.as_('josh'); set local role authenticated;
select t.ok((select count(*) = 0 from public.match_pool('00000000-0000-4000-8000-0000000000a0')), 'a job in Colorado finds nobody yet');
reset role; update public.company_needs set place = '' where id = '00000000-0000-4000-8000-0000000000a0';
-- ---------- Plus or introductions, not both ----------
select t.as_('josh'); set local role authenticated;
select t.ok((select count(*) = 1 from public.match_pool('00000000-0000-4000-8000-0000000000a0') where uid = t.h('00000000-0000-4000-8000-0000000000a0')), 'without Plus, he can be found');
reset role; update public.match_asks set state = 'asked' where need_id = '00000000-0000-4000-8000-0000000000a0';
insert into public.member_plans (user_id, plan, status, provider_ref) values (:'ben', 'plus', 'active', 'sub_hl') on conflict (user_id) do update set status = 'active', ends_at = null, current_period_end = null;
set local role authenticated;
select t.ok((select count(*) = 0 from public.match_pool('00000000-0000-4000-8000-0000000000a0') where uid = t.h('00000000-0000-4000-8000-0000000000a0')), 'with Plus, he isn''t suggested');
select t.as_('ben');
select t.refused($$ select public.set_findable(true) $$, 'P0001', 'nor can he turn it on');
select t.ok((select count(*) = 0 from public.open_needs()), 'nor is he shown companies');
select t.refused($$ select public.answer_match('00000000-0000-4000-8000-0000000000b0', true) $$, 'P0001', 'nor can an earlier ask become an introduction');
reset role; delete from public.member_plans where user_id = :'ben'; set local role authenticated;
select t.ok((select count(*) >= 1 from public.open_needs()), 'when it ends, his switch is as he left it');
reset role;

-- ---------- A hire takes both ----------
insert into public.company_needs (id, org_id, created_by, title, working_on, field, needs) values ('00000000-0000-4000-8000-0000000000a1', 'hl-co', :'josh', 'Deploy pipeline', 'We are moving our services to one pipeline.', 'Software', '["pipelines"]');
insert into public.match_asks (id, need_id, uid, asked_by, results, state) values ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', :'ben', :'josh', '["x"]', 'yes');
select t.as_('ben'); set local role authenticated;
select public.say_what_happened('00000000-0000-4000-8000-0000000000b1', 'hired');
reset role; select t.ok((select count(*) = 0 from public.hires), 'one side saying hired records nothing');
select t.as_('josh'); set local role authenticated;
select public.say_what_happened('00000000-0000-4000-8000-0000000000b1', 'hired');
select public.say_what_happened('00000000-0000-4000-8000-0000000000b1', 'hired');
select t.ok((select count(*) = 1 and min(title) = 'Deploy pipeline' and min(state) = 'new' from public.org_hires('hl-co')), 'both saying it records one hire, once');
select t.refused($$ select * from public.hires $$, '42501', 'nobody reads the table itself');
select t.refused($$ select * from public.admin_hires() $$, '42501', 'the list of every hire is for Brazework admins');
select t.refused($$ select public.set_hire_state(gen_random_uuid(), 'paid') $$, '42501', 'and so is settling one');
select t.as_('ben'); select t.ok((select count(*) = 0 from public.org_hires('hl-co')), 'someone outside the company sees none');
reset role; select id as hire from public.hires where org_id = 'hl-co' \gset
select set_config('t.hire', :'hire', false); set local role authenticated;
select t.refused($$ select public.set_hire_level(current_setting('t.hire')::uuid, 'first') $$, '42501', 'nor says which fee it is');
select t.as_('josh'); select public.set_hire_level(:'hire', 'first');
select t.ok((select level = 'first' and fee = 3000 from public.org_hires('hl-co')), 'the fee is the one they agreed, not today''s');
select public.set_hire_level(:'hire', 'experienced'); select t.ok((select fee = 5000 from public.org_hires('hl-co')), 'they can correct it');
reset role; update public.hires set state = 'invoiced' where id = :'hire'; set local role authenticated;
select t.refused($$ select public.set_hire_level(current_setting('t.hire')::uuid, 'first') $$, 'P0001', 'until the invoice is out');

-- ---------- The founders set the fee ----------
reset role; insert into public.forge_admins (uid) values (:'maya') on conflict do nothing; select t.as_('maya'); set local role authenticated;
select public.set_hire_fees(3200, 4800); select t.ok((select fee_first = 3200 and fee_experienced = 4800 and agreed = 1 from public.hire_fees()), 'a Brazework admin changes both, and they''re read back');
select t.refused($$ select public.set_hire_fees(5000, 3000) $$, 'P0001', 'the second is never the smaller one');
-- ---------- A practice problem ----------
select t.as_('josh');
insert into public.challenges (org_id, title, brief, deadline) values ('hl-co', 'Cut our cold start', 'Our service takes nine seconds to start. Get it under two.', now() + interval '20 days') returning id as c1 \gset
insert into public.challenges (org_id, title, brief, prize, deadline) values ('hl-co', 'With a prize', 'Our service takes nine seconds to start. Get it under two.', '$500', now() + interval '20 days') returning id as c2 \gset
insert into public.challenges (org_id, title, brief, deadline) values ('hl-co', 'A second one', 'Our service takes nine seconds to start. Get it under two.', now() + interval '20 days') returning id as c3 \gset
select set_config('t.c1', :'c1', false), set_config('t.c2', :'c2', false), set_config('t.c3', :'c3', false);
select t.refused($$ select public.publish_challenge(current_setting('t.c2')) $$, 'P0001', 'a prize still needs a sponsorship');
select t.refused($$ select public.publish_challenge(current_setting('t.c1')) $$, 'P0001', 'free work on something they need isn''t posted');
update public.challenges set practice_ok = true where id in (:'c1', :'c3');
select t.ok(public.publish_challenge(:'c1') = 'open', 'the first open practice problem is free');
select t.refused($$ select public.publish_challenge(current_setting('t.c3')) $$, 'P0001', 'the second is not');
select t.refused($$ update public.challenges set prize = '$5,000' where id = current_setting('t.c1') $$, 'P0001', 'no prize is added once it''s live');
select t.refused($$ update public.challenges set practice_ok = false where id = current_setting('t.c1') $$, 'P0001', 'and practice stays practice');
select public.request_sponsorship(:'c1');
select t.refused($$ select public.publish_challenge(current_setting('t.c3')) $$, 'P0001', 'asking to sponsor the first doesn''t free up another');
reset role; update public.challenges set sponsorship = 'unpaid' where id = :'c1'; update public.challenges set status = 'open', sponsorship = 'pilot' where id = :'c2'; set local role authenticated;
select t.refused($$ update public.challenges set prize = '' where id = current_setting('t.c2') $$, 'P0001', 'a promised prize isn''t taken back');
reset role; update public.challenges set status = 'draft', sponsorship = 'unpaid' where id = :'c2'; set local role authenticated;
select t.as_('ben'); reset role;
insert into public.projects (id, owner_id, title, summary, status, private) values ('hl-p', :'ben', 'Cold start', 'Getting it under two seconds.', 'in_progress', false);
insert into public.milestones (id, project_id, title, status, achieved_on) values ('hl-bare', 'hl-p', 'Starts in 1.6 seconds', 'draft', current_date);
insert into public.milestones (id, project_id, title, status, achieved_on, evidence) values ('hl-m', 'hl-p', 'Starts in 1.6 seconds', 'draft', current_date, 'https://github.com/a/b/pull/7');
set local role authenticated;
insert into public.challenge_entries (challenge_id, project_id, note) values (:'c1', 'hl-p', '') returning id as e1 \gset
select set_config('t.e1', :'e1', false);
select t.refused($$ select public.ship_entry(current_setting('t.e1')::bigint, 'hl-bare') $$, 'P0001', 'a result with nothing to show can''t be sent');
select t.as_('josh');
select t.refused($$ select public.ship_entry(current_setting('t.e1')::bigint, 'hl-m') $$, '42501', 'only the builder sends it');
select t.refused($$ select public.sign_entry(current_setting('t.e1')::bigint, 'Staff engineer', 'I ran it against our staging service and it held.') $$, 'P0001', 'nothing to sign before it''s sent');
select t.as_('ben'); select public.ship_entry(:'e1', 'hl-m');
select t.refused($$ select public.sign_entry(current_setting('t.e1')::bigint, 'Me', 'I ran it against our staging service and it held.') $$, '42501', 'a builder can''t sign their own');
select t.as_('maya'); select t.ok((select count(*) = 0 from public.challenge_ships(:'c1')), 'nobody else sees what was sent');
select t.as_('josh');
select t.ok((select count(*) = 1 and not bool_or(signed) from public.challenge_ships(:'c1')), 'the company sees it');
select t.ok((select count(*) = 1 from public.notifications where user_id = :'josh' and kind = 'challenge_shipped' and community_name = :'c1'), 'and hears about it once');
select t.refused($$ select public.sign_entry(current_setting('t.e1')::bigint, 'Staff engineer', 'Nice') $$, 'P0001', 'a signature says what they saw');
select public.sign_entry(:'e1', 'Staff engineer', 'I ran it against our staging service and it started in 1.6 seconds.');
select t.refused($$ select public.sign_entry(current_setting('t.e1')::bigint, 'Staff engineer', 'I ran it against our staging service and it held.') $$, 'P0001', 'and only once');
reset role;
select t.ok((select status = 'verified' and vouched_by like '%, Staff engineer · Hartwell Labs' and reviewer_id = :'josh' from public.milestones where id = 'hl-m'), 'it''s signed, by name and company');
select t.ok((select count(*) = 1 from public.notifications where user_id = :'ben' and kind = 'milestone_verified' and snippet = 'Starts in 1.6 seconds'), 'and the builder hears');
-- On the team, so not a witness.
update public.milestones set status = 'draft', reviewer_id = null where id = 'hl-m';
insert into public.project_members (project_id, uid, role) values ('hl-p', :'josh', 'viewer');
select t.as_('josh'); set local role authenticated;
select t.refused($$ select public.sign_entry(current_setting('t.e1')::bigint, 'Staff engineer', 'I ran it against our staging service and it held.') $$, 'P0001', 'someone on the project can''t sign it');
select public.close_challenge(:'c1');
reset role;
select t.ok((select status = 'closed' from public.challenges where id = :'c1'), 'a problem with no prize closes in one step');
rollback;
\echo hiring loop tests passed
