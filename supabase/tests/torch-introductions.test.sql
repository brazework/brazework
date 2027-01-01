-- Tests for supabase/torch-introductions.sql: two yeses before a chat, times passed both ways, one reminder, private answers.
\set QUIET on
begin;
select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select id as cara from auth.users where email = 'cara@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.josh', :'josh', false), set_config('t.cara', :'cara', false);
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
create function t.h(need uuid) returns uuid language sql security definer as $$ select public.match_handle(need, current_setting('t.ben')::uuid) $$;
create function t.r(need uuid, id text) returns text language sql security definer as $$ select public.result_handle(need, current_setting('t.ben')::uuid, id) $$;
grant usage on schema t to authenticated; grant execute on all functions in schema t to authenticated;
delete from public.company_needs; delete from public.match_settings; delete from public.conversations where user_a in (:'ben', :'josh') or user_b in (:'ben', :'josh');
alter table public.milestones disable trigger user;
insert into public.projects (id, owner_id, title, summary, status, private) values ('ti-a', :'ben', 'Lead', 'x', 'in_progress', false);
insert into public.milestones (id, project_id, owner_id, title, achieved_on, status, vouched_by, private) values
  ('ti-ok', 'ti-a', :'ben', 'Signed', current_date, 'verified', 'Dana Ruiz', false), ('ti-priv', 'ti-a', :'ben', 'Private one', current_date, 'verified', 'Dana Ruiz', true);
alter table public.milestones enable trigger user;
create table t.v (k text primary key, v text); grant all on t.v to authenticated;
insert into t.v select 'org', a.org_id from public.organization_admins a join public.organizations o on o.id = a.org_id where a.uid = :'cara' and o.type = 'company' and o.verification_status = 'verified' limit 1;
-- Their hiring fee is agreed already (hiring-loop.sql), where that step exists.
do $$ begin if to_regclass('public.hire_terms') is not null then insert into public.hire_terms (org_id, agreed_name, agreed_role, fee_first, fee_experienced, lines) select v, 'Cara', 'Lead', 3000, 5000, '[]' from t.v where k = 'org' on conflict do nothing; end if; end $$;
create function t.g(x text) returns text language sql as $$ select v from t.v where k = x $$;

select t.as_('cara'); set local role authenticated;
insert into t.v select 'need', public.create_need(t.g('org'), 'Test stand', 'We are building a test stand for a small engine.', 'mechanical', array['load cells'], '')::text;
insert into t.v select 'need2', public.create_need(t.g('org'), 'Second one', 'We are building another thing that needs people.', 'mechanical', array['load cells'], '')::text;
select t.as_('ben');
select t.refused($$ select public.put_me_forward(t.g('need')::uuid, '', array['ti-ok']) $$, 'P0001', 'nobody is put forward before they let companies find them');
select public.set_findable(true);
select t.refused($$ select public.put_me_forward(t.g('need')::uuid, '', array['ti-priv']) $$, 'P0001', 'private work is never the reason');
insert into t.v select 'offer', public.put_me_forward(t.g('need')::uuid, 'I measured thrust on ours.', array['ti-ok'])::text;
select t.refused($$ select public.put_me_forward(t.g('need')::uuid, '', array['ti-ok']) $$, 'P0001', 'once for each need');
select t.refused($$ select public.answer_offer(t.g('offer')::uuid, true) $$, '42501', 'a person can''t say yes for the company');
select t.refused($$ select public.offer_times(t.g('offer')::uuid, array[now() + interval '1 day']) $$, 'P0001', 'no times before both say yes');
select t.as_('josh');
select t.ok((select count(*) = 0 from public.my_fit_reasons()), 'nobody reads what Torch made of someone else');
select t.ok((select count(*) = 0 from public.my_intros()), 'someone else sees none of it');
select t.refused($$ select public.answer_offer(t.g('offer')::uuid, true) $$, '42501', 'and can''t answer it');
select t.as_('cara');
select t.ok((select side = 'company' and state = 'offered' and results = '[{"by": "Dana Ruiz", "id": "ti-ok", "title": "Signed"}]' and conversation_id is null from public.my_intros() where id = t.g('offer')::uuid), 'the company sees who, and the signed work that fits');
select t.ok(public.match_email(t.g('need')::uuid, current_setting('t.ben')::uuid) is null, 'no email address yet');
select t.ok(public.answer_offer(t.g('offer')::uuid, true) is not null, 'the second yes opens the chat');
select t.ok(public.match_email(t.g('need')::uuid, current_setting('t.ben')::uuid) = 'ben@forge.test', 'and only then the address');
select public.offer_times(t.g('offer')::uuid, array[now() + interval '1 day', now() + interval '2 days', now() - interval '1 day']);
select t.ok((select jsonb_array_length(times) = 2 and my_times from public.my_intros() where id = t.g('offer')::uuid), 'past times are dropped');
select t.refused($$ select public.pick_time(t.g('offer')::uuid, (select (times->>0)::timestamptz from public.my_intros() where id = t.g('offer')::uuid)) $$, 'P0001', 'you don''t pick your own time');
select t.as_('ben');
select t.refused($$ select public.pick_time(t.g('offer')::uuid, now() + interval '9 days') $$, 'P0001', 'only a time they offered');
select public.pick_time(t.g('offer')::uuid, (select (times->>0)::timestamptz from public.my_intros() where id = t.g('offer')::uuid));
select t.ok((select meets_at is not null from public.my_intros() where id = t.g('offer')::uuid), 'the time is set');
select public.say_what_happened(t.g('offer')::uuid, 'met');
select t.as_('cara');
select t.ok((select they_say is null and i_say is null from public.my_intros() where id = t.g('offer')::uuid), 'one side''s answer stays its own');
select public.say_what_happened(t.g('offer')::uuid, 'next');
select t.ok((select they_say = 'met' from public.my_intros() where id = t.g('offer')::uuid), 'until both say they met');
select t.refused($$ select public.say_what_happened(t.g('offer')::uuid, 'great') $$, 'P0001', 'only the plain answers');
select t.refused($$ select public.intro_follow_ups() $$, '42501', 'reminders run on the server only');
select public.ask_match(t.g('need2')::uuid, t.h(t.g('need2')::uuid), 'Can we talk?', array[t.r(t.g('need2')::uuid, 'ti-ok')]);
reset role;
update public.match_asks set created_at = now() - interval '4 days' where state = 'asked';
delete from public.notifications where user_id = :'ben';
select t.ok(public.intro_follow_ups() = 1, 'a quiet side is reminded');
select t.ok(public.intro_follow_ups() = 0, 'once');
select t.ok((select count(*) = 1 from public.notifications where user_id = :'ben' and kind = 'intro_nudge' and snippet = 'answer'), 'in the app, and only them');
select t.as_('ben'); set local role authenticated;
insert into t.v select 'ask', id::text from public.my_intros() where state = 'asked';
select t.ok(public.answer_match(t.g('ask')::uuid, false) is null, 'a no opens nothing');
reset role; update public.match_asks set nudged = '{}' where state = 'no';
select t.ok(public.intro_follow_ups() = 0, 'and is never chased');
select t.as_('cara'); set local role authenticated;
select t.refused($$ select public.ask_match(t.g('need2')::uuid, t.h(t.g('need2')::uuid), 'Please?', array[t.r(t.g('need2')::uuid, 'ti-ok')]) $$, 'P0001', 'or asked again');
rollback;
\echo 'torch-introductions tests: all passed'
