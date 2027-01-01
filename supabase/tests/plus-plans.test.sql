-- Tests for supabase/plus-plans.sql: who has Plus as a plan renews, fails, is canceled and ends; and nobody gives it to themselves.
\set QUIET on
begin;
select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
grant usage on schema t to authenticated; grant execute on all functions in schema t to authenticated;
delete from public.member_plans where user_id in (:'ben', :'josh');
select set_config('request.jwt.claim.sub', :'ben', true);
select t.ok(not public.has_plus(), 'no plan, no Plus');
insert into public.member_plans (user_id, status, provider_ref, customer_ref, current_period_end, price_cents, every) values (:'ben', 'active', 'sub_1', 'cus_1', now() + interval '20 days', 1200, 'month');
select t.ok(public.has_plus(), 'paid: Plus');
update public.member_plans set ends_at = now() + interval '20 days' where user_id = :'ben';
select t.ok(public.has_plus(), 'canceled but paid up: Plus until it ends');
update public.member_plans set ends_at = now() - interval '1 minute' where user_id = :'ben';
select t.ok(not public.has_plus(), 'then it ends');
update public.member_plans set ends_at = null, current_period_end = now() - interval '1 day' where user_id = :'ben';
select t.ok(public.has_plus(), 'a renewal being taken doesn''t cut anyone off');
update public.member_plans set current_period_end = now() - interval '3 days' where user_id = :'ben';
select t.ok(not public.has_plus(), 'but a plan nobody renewed stops by itself');
update public.member_plans set status = 'past_due', grace_until = now() + interval '7 days' where user_id = :'ben';
select t.ok(public.has_plus(), 'a failed payment keeps Plus for the week');
update public.member_plans set grace_until = now() - interval '1 minute' where user_id = :'ben';
select t.ok(not public.has_plus(), 'and not after');
select set_config('request.jwt.claim.sub', :'josh', true);
set local role authenticated;
select t.ok((select count(*) from public.member_plans) = 0, 'nobody sees somebody else''s plan');
do $$ begin insert into public.member_plans (user_id) values (auth.uid()); raise exception using errcode = 'ZZ001'; exception when insufficient_privilege then raise notice 'ok: nobody gives themselves Plus'; end $$;
do $$ begin update public.member_plans set status = 'active'; raise exception using errcode = 'ZZ001'; exception when insufficient_privilege then raise notice 'ok: or changes a plan'; end $$;
rollback;
\echo 'plus-plans tests: all passed'
