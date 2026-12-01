-- Tests for supabase/talent-alerts.sql: only an admin of a verified company or school saves a search;
-- only /talent's own filters are kept; the same search twice is one; you see and change only your
-- own; the Friday queue and the rows behind it are for the service key only, and a search sent this
-- week isn't queued again. Runs in one transaction; rolls back.
\set QUIET on
begin;

select id as cara from auth.users where email = 'cara@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select set_config('t.cara', :'cara', false), set_config('t.josh', :'josh', false);

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
create function t.refused(call text, what text) returns void language plpgsql as $$
begin
  execute call;
  raise exception 'FAILED: % (it was allowed)', what;
exception when insufficient_privilege or raise_exception then
  if sqlerrm like 'FAILED:%' then raise; end if;
  raise notice 'ok: %', what;
end $$;
grant usage on schema t to authenticated, anon, service_role;
grant execute on all functions in schema t to authenticated, anon, service_role;

-- Josh administers no organization: refused.
select t.as_('josh'); set local role authenticated;
select t.refused($$select public.save_talent_search('LabVIEW', '{"q":"labview"}')$$, 'a member who runs no verified organization can''t save a search');
reset role;

-- Cara (Acme Aerospace, verified) saves one; junk and unknown filters are dropped.
select t.as_('cara'); set local role authenticated;
select public.save_talent_search('', '{"q":"  labview  ","min":"2","goal":"job","seats":"1","level":"backed","year":"2026"}') as s1 \gset
select t.ok((select filters = '{"q":"labview","level":"backed","year":2026}'::jsonb and name = 'labview' and alert from public.talent_searches where id = :'s1'),
  'only /talent''s filters are kept, checked; the name defaults to the words; the Friday email starts on');
select t.ok(public.save_talent_search('again', '{"q":"labview","level":"backed","year":"2026"}') = :'s1' and (select count(*) from public.talent_searches) = 1,
  'the same search saved twice is one search');
select t.refused($$select public.save_talent_search('', '{"seats":"1"}')$$, 'nothing to search for is refused');
select public.set_talent_alert(:'s1', false);
select t.ok(not (select alert from public.talent_searches where id = :'s1'), 'Cara turns its Friday email off');
reset role;

-- Josh can't see, change or remove Cara's.
select t.as_('josh'); set local role authenticated;
select t.ok((select count(*) from public.talent_searches) = 0, 'no one else sees your saved searches');
select t.refused(format('select public.set_talent_alert(%L, true)', :'s1'), 'no one else turns your email on or off');
select t.refused(format('select public.delete_talent_search(%L)', :'s1'), 'no one else removes your search');
select t.refused($$select count(*) from public.talent_alert_sends$$, 'members can''t read who was emailed');
select t.refused($$select count(*) from public.talent_alert_due()$$, 'members can''t read the Friday queue');
select t.refused(format('select public.talent_rows_for(%L)', current_setting('t.cara')), 'members can''t read another admin''s search rows');
reset role;

-- The service key: an alert that's off isn't queued; on, it is, until this week's is recorded.
set local role service_role;
select t.ok(not exists (select 1 from public.talent_alert_due() where search_id = :'s1'), 'a search with its email off isn''t queued');
reset role;
update public.talent_searches set alert = true where id = :'s1';
set local role service_role;
select t.ok(exists (select 1 from public.talent_alert_due() where search_id = :'s1' and email = 'cara@forge.test'), 'with its email on, it''s queued with Cara''s address');
select t.ok(jsonb_typeof(public.talent_rows_for(:'cara')->'rows') = 'array', 'the service key reads what Cara''s search would');
select t.ok(public.talent_rows_for(:'josh') is null, 'and nothing for someone who runs no verified organization');
reset role;
insert into public.talent_alert_sends (search_id, week) values (:'s1', date_trunc('week', now())::date);
set local role service_role;
select t.ok(not exists (select 1 from public.talent_alert_due() where search_id = :'s1'), 'a search emailed this week isn''t queued again');
reset role;

-- She removes it.
select t.as_('cara'); set local role authenticated;
select public.delete_talent_search(:'s1');
select t.ok((select count(*) from public.talent_searches) = 0, 'Cara removes her search');
reset role;

select t.ok(public.talent_alerts_ready(), 'the app can tell the step has run');

rollback;
\echo 'talent-alerts tests: all passed'
