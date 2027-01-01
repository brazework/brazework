-- Tests for supabase/torch-work.sql: only the owner has their work read, once per change and a few times a day, only they
-- see what Torch left, and the daily look is the server's alone.
\set QUIET on
begin;
select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.josh', :'josh', false);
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
delete from public.torch_work; delete from public.torch_work_runs;
select id as p from public.projects where owner_id = :'ben' order by id limit 1 \gset
select set_config('t.p', :'p', false);

select t.as_('ben'); set local role authenticated;
select t.ok(public.take_torch_work(:'p', 'a'), 'your own project can be read');
select t.ok(not public.take_torch_work(:'p', 'b'), 'one reading at a time');
select public.save_torch_work(:'p', '{"writeup":"I built it.","fits":[]}', 900, 200);
select t.ok((select state = 'ready' and tokens_in = 900 from public.torch_work), 'what came of it is kept, with what it cost');
select t.ok(not public.take_torch_work(:'p', 'a'), 'the same work is never read twice');
select public.save_torch_work(:'p', '{"writeup":"Changed"}', 1, 1);
select t.ok((select found ->> 'writeup' = 'I built it.' from public.torch_work), 'nothing is saved without a reading under way');
select public.use_torch_work(:'p', 'writeup', 'used');
select t.ok((select used ->> 'writeup' = 'used' from public.torch_work), 'what you did with it is kept');
select t.refused($$ select public.use_torch_work(current_setting('t.p'), 'title', 'used') $$, '22023', 'only its own parts');
select t.refused($$ update public.torch_work set found = '{}' $$, '42501', 'nothing is written around the functions');
select t.refused($$ select * from public.torch_work_due(5) $$, '42501', 'the daily look is not for members');
select t.as_('josh');
select t.ok((select count(*) = 0 from public.torch_work), 'nobody else sees it');
select t.refused($$ select public.take_torch_work(current_setting('t.p'), 'z') $$, '42501', 'or has your work read');
select t.as_('ben');
do $$ begin for i in 1..5 loop perform public.take_torch_work(current_setting('t.p'), 'n' || i); perform public.save_torch_work(current_setting('t.p'), null, 0, 0); end loop; end $$;
select t.ok((select state = 'failed' and found ->> 'writeup' = 'I built it.' from public.torch_work), 'a failed reading keeps the last drafts');
select t.ok((select fingerprint = 'n5' from public.torch_work), 'and what failed is remembered');
select t.ok(not public.take_torch_work(:'p', 'one more'), 'six a day');
reset role;
update public.torch_work set state = 'ready', looked_at = now() - interval '2 days';
select t.ok((select count(*) = 1 from public.torch_work_due(50) where project_id = :'p'), 'a day later it is due another look');
select public.torch_work_looked(:'p', '[{"ref":"way:x"}]', 1, 'A summer lab');
select t.ok((select count(*) = 1 from public.notifications where user_id = :'ben' and kind = 'torch_found') and (select found -> 'fits' -> 0 ->> 'ref' = 'way:x' from public.torch_work), 'something new is kept and said once');
select t.ok((select count(*) = 0 from public.torch_work_due(50) where project_id = :'p'), 'and not looked for again today');
set local role anon;
select t.refused($$ select * from public.torch_work $$, '42501', 'signed out, nothing');
rollback;
\echo 'torch-work tests: all passed'
