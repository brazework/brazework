-- Tests for supabase/work-cards.sql: a card shows only what's already public, only its owner makes, lists or turns it off, and
-- a link that's off shows nothing. Also brief_work (torch-introductions.sql): only the company whose interview it is reads it.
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
begin perform set_config('request.jwt.claim.sub', case when who = '' then '' else current_setting('t.' || who) end, true); end $$;
create function t.refused(call text, state text, what text) returns void language plpgsql as $$
begin
  execute call;
  raise exception using errcode = 'ZZ001', message = 'allowed'; -- its own code, so it can't pass for the refusal
exception when others then
  if sqlstate = state then raise notice 'ok: %', what; else raise exception 'FAILED: % (got %: %)', what, sqlstate, sqlerrm; end if;
end $$;
grant usage on schema t to authenticated, anon;
grant execute on all functions in schema t to authenticated, anon;
insert into public.projects (id, owner_id, title, summary, status, private) values ('wc-a', :'ben', 'Open one', 'x', 'in_progress', false), ('wc-b', :'ben', 'Hidden one', 'x', 'in_progress', true), ('wc-c', :'josh', 'Not his', 'x', 'in_progress', false);
alter table public.milestones disable trigger user;
insert into public.milestones (id, project_id, owner_id, title, achieved_on, status, vouched_by, private) values
  ('wc-ok', 'wc-a', :'ben', 'Signed', current_date, 'verified', 'Dana Ruiz', false), ('wc-priv', 'wc-a', :'ben', 'Private one', current_date, 'verified', 'Dana Ruiz', true), ('wc-wait', 'wc-a', :'ben', 'Waiting one', current_date, 'pending', '', false);
alter table public.milestones enable trigger user;
alter table public.project_files disable trigger user;
insert into public.project_files (project_id, added_by, kind, name, path, size) values ('wc-a', :'ben', 'file', 'rig.jpg', 'wc-a/aaaaaaaa1.jpg', 10), ('wc-a', :'ben', 'file', 'plan.pdf', 'wc-a/bbbbbbbb2.pdf', 10), ('wc-c', :'josh', 'file', 'his.jpg', 'wc-c/cccccccc3.jpg', 10);
alter table public.project_files enable trigger user;
create table t.v (k text primary key, v text); grant all on t.v to authenticated, anon;
insert into t.v select path, 'file:' || id from public.project_files where project_id in ('wc-a', 'wc-c');
create function t.g(x text) returns text language sql as $$ select v from t.v where k = x $$;

select t.as_('ben'); set local role authenticated;
insert into t.v select 'card', public.make_card('wc-a', t.g('wc-a/aaaaaaaa1.jpg'), 'Priya', 'Have a look', 'dark', false);
select t.refused($$ select public.make_card('wc-b', '', '', '', 'light', false) $$, 'P0001', 'a private project never goes on a card');
select t.refused($$ select public.make_card('wc-c', '', '', '', 'light', false) $$, '42501', 'nor does somebody else''s work');
do $$ begin
  begin perform public.make_card('wc-a', t.g('wc-a/bbbbbbbb2.pdf'), '', '', 'light', false); raise exception using errcode = 'ZZ001'; exception when others then if sqlstate = 'ZZ001' then raise exception 'FAILED: a file that is no photo'; end if; raise notice 'ok: only a photo goes on it'; end;
  begin perform public.make_card('wc-a', t.g('wc-c/cccccccc3.jpg'), '', '', 'light', false); raise exception using errcode = 'ZZ001'; exception when others then if sqlstate = 'ZZ001' then raise exception 'FAILED: another person''s photo'; end if; raise notice 'ok: and only your own'; end;
end $$;
select t.refused($$ insert into public.work_cards (owner_id, project_id) values (auth.uid(), 'wc-a') $$, '42501', 'nobody writes a card around the rules');

reset role; select t.as_(''); set local role anon;
select t.ok((select c ->> 'for' = 'Priya' and jsonb_array_length(c -> 'signed') = 1 and c -> 'signed' -> 0 ->> 'title' = 'Signed' and c -> 'mine' is distinct from 'true' and c -> 'explained' = '[]' from (select public.work_card(t.g('card')) c) x), 'anyone with the link sees what is signed and public, and nothing waiting or private');
select t.ok(public.card_file(t.g('card')) ->> 'path' = 'wc-a/aaaaaaaa1.jpg', 'and its one photo');
select t.refused($$ select * from public.work_cards $$, '42501', 'nobody can list cards');
select public.saw_card(t.g('card'));

reset role; select t.as_('josh'); set local role authenticated;
select t.ok((select count(*) = 0 from public.work_cards), 'other members can''t either');
select t.refused($$ select public.turn_card(t.g('card'), false) $$, '42501', 'or turn one off');
reset role; select t.as_('ben'); set local role authenticated;
select public.saw_card(t.g('card'));
select t.ok((select views = 1 from public.work_cards where id = t.g('card')), 'opens are counted, never your own');
select public.turn_card(t.g('card'), false);
select t.ok(public.work_card(t.g('card')) is null and public.card_file(t.g('card')) is null, 'off means off, photo too');
select public.turn_card(t.g('card'), true);
reset role; update public.projects set private = true where id = 'wc-a'; select t.as_(''); set local role anon;
select t.ok(public.work_card(t.g('card')) is null and public.card_file(t.g('card')) is null, 'and so does making the project private');

-- The brief's own work: whoever isn't on that company's side is refused.
reset role; insert into t.v select 'brief', id::text from public.interviews where org_id is not null limit 1; select t.as_('ben'); set local role authenticated;
select t.refused($$ select public.brief_work(coalesce(t.g('brief')::uuid, gen_random_uuid())) $$, '42501', 'a brief''s work is only for the company that asked');
rollback;
\echo 'work-cards tests: all passed'
