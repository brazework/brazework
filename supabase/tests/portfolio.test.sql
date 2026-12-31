-- Tests for supabase/portfolio.sql: nothing is public until it's turned on; then only public, signed work and the owner's own
-- files on the projects they lead with; an address belongs to one person.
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
delete from public.portfolios;
alter table public.milestones disable trigger user; alter table public.project_files disable trigger user;
insert into public.projects (id, owner_id, title, summary, status, private) values ('pt-a', :'ben', 'Lead', 'x', 'in_progress', false), ('pt-b', :'ben', 'Other', 'x', 'in_progress', false), ('pt-p', :'ben', 'Hidden', 'x', 'in_progress', true), ('pt-j', :'josh', 'Josh', 'x', 'in_progress', false);
insert into public.milestones (id, project_id, owner_id, title, achieved_on, status, vouched_by, private) values
  ('pt-ok', 'pt-a', :'ben', 'Signed', current_date, 'verified', 'Dana Ruiz', false), ('pt-priv', 'pt-a', :'ben', 'Private result', current_date, 'verified', 'Dana Ruiz', true), ('pt-wait', 'pt-a', :'ben', 'Waiting result', current_date, 'pending', '', false), ('pt-hid', 'pt-p', :'ben', 'On a hidden project', current_date, 'verified', 'Dana Ruiz', false);
insert into public.project_files (project_id, added_by, kind, name, path) values
  ('pt-a', :'ben', 'file', 'part.stl', 'pt-a/aaaaaaaa1.stl'), ('pt-a', :'josh', 'file', 'theirs.stl', 'pt-a/aaaaaaaa2.stl'), ('pt-a', :'ben', 'file', 'report.pdf', 'pt-a/aaaaaaaa3.pdf'), ('pt-b', :'ben', 'file', 'other.stl', 'pt-b/aaaaaaaa4.stl');
alter table public.milestones enable trigger user; alter table public.project_files enable trigger user;
create function t.file(n text) returns bigint language sql security definer as $$ select id from public.project_files where name = n and project_id like 'pt-%' $$;

select t.as_('ben'); set local role authenticated;
select public.save_portfolio('blue', '["pt-j","pt-p","pt-a"]', '[]', '[]');
select t.ok((select lead = '["pt-p", "pt-a"]' from public.portfolios where uid = auth.uid()), 'only your own projects lead');
select t.ok(public.public_portfolio('ben-cho') is null, 'nothing is public yet');
select t.refused($$ select public.publish_portfolio(true, 'Not ok!') $$, 'P0001', 'an address is letters, numbers and dashes');
select t.refused($$ select public.publish_portfolio(true, 'admin') $$, 'P0001', 'some addresses are kept');
select public.publish_portfolio(true, 'Ben-Cho');
select t.refused($$ update public.portfolios set public = true $$, '42501', 'nothing is written around the functions');
select t.as_('josh');
select t.refused($$ select public.publish_portfolio(true, 'ben-cho') $$, 'P0001', 'one person to an address');

reset role; select t.as_(''); set local role anon;
select t.ok((select jsonb_array_length(public.public_portfolio('ben-cho') -> 'results') >= 1 and public.public_portfolio('ben-cho') -> 'results' @> '[{"id":"pt-ok"}]'), 'signed public work shows without an account');
select t.ok(not public.public_portfolio('ben-cho')::text ~ 'pt-priv|pt-wait|pt-hid|Hidden|birthday|forge.test', 'never private or waiting work, a hidden project, an email or a birthday');
select t.ok(public.portfolio_file('ben-cho', t.file('part.stl')) ->> 'name' = 'part.stl', 'their own 3D part on a project they lead with');
select t.ok(public.portfolio_file('ben-cho', t.file('theirs.stl')) is null, 'not a teammate''s file');
select t.ok(public.portfolio_file('ben-cho', t.file('report.pdf')) is null, 'not a document');
select t.ok(public.portfolio_file('ben-cho', t.file('other.stl')) is null, 'not a file on a project they didn''t choose');
select t.refused($$ select * from public.portfolios $$, '42501', 'the table is closed without an account');

reset role; select t.as_('ben'); set local role authenticated;
select public.publish_portfolio(false, null);
reset role; select t.as_(''); set local role anon;
select t.ok(public.public_portfolio('ben-cho') is null and public.portfolio_file('ben-cho', t.file('part.stl')) is null, 'off means off, files too');
rollback;
\echo 'portfolio tests: all passed'
