-- Tests for supabase/lineup.sql: a lineup is the member's alone, holds 12 at most, and only takes a real board's reference.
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
delete from public.opening_lineup;

select t.as_('ben'); set local role authenticated;
select public.line_up('gh:rocketlab:1000', '{"title":"Intern"}');
select public.line_up('gh:rocketlab:1000', '{"title":"Again"}');
select t.ok((select count(*) = 1 and max(item ->> 'title') = 'Intern' from public.opening_lineup), 'adding the same one twice keeps the first');
select t.refused($$ select public.line_up('https://evil.example', '{}') $$, '23514', 'only a real board reference is taken');
select t.refused($$ insert into public.opening_lineup (uid, ref, item) values (auth.uid(), 'gh:rocketlab:2000', '{}') $$, '42501', 'nothing is written around the function');
select public.mark_applied('gh:rocketlab:1000', true);
select t.ok((select state = 'applied' from public.opening_lineup), 'you can say you applied');
select count(public.line_up('gh:rocketlab:' || n, '{}')) from generate_series(2001, 2011) n;
select t.refused($$ select public.line_up('gh:rocketlab:3000', '{}') $$, 'P0001', 'twelve at most');
select t.as_('josh');
select t.ok((select count(*) = 0 from public.opening_lineup), 'nobody else sees it');
select public.leave_lineup('gh:rocketlab:1000');
select t.as_('ben');
select t.ok((select count(*) = 12 from public.opening_lineup), 'or takes anything off it');
select public.leave_lineup('gh:rocketlab:1000');
select t.ok((select count(*) = 11 from public.opening_lineup), 'you can');
reset role; set local role anon;
select t.refused($$ select public.line_up('gh:rocketlab:1000', '{}') $$, '42501', 'not without an account');
rollback;
\echo 'lineup tests: all passed'
