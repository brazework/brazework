-- Tests for supabase/signing-rate.sql (step 124): the signing rate on the admin page (BRA-114).
-- Runs in one transaction and rolls back. Needs the e2e seed (Maya is a Brazework admin; Ben is a
-- member with project p1 and the Rocketry Club). Known asks are added, and each count is checked by
-- how much it moved, so whatever the seed already holds doesn't matter.
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.maya', :'maya', false);

create schema t;
grant usage on schema t to authenticated;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create table t.snap (k text primary key, v jsonb);
grant all on t.snap to authenticated;
grant execute on all functions in schema t to authenticated;
-- How much one count moved: after minus before, in a window ('current' or 'prior') and group.
create function t.moved(win text, who text, field text) returns int language sql as $$
  select coalesce((select (v->win->who->>field)::int from t.snap where k = 'after'), 0) - coalesce((select (v->win->who->>field)::int from t.snap where k = 'before'), 0) $$;
create function t.hex(s text) returns text language sql as $$ select md5(s) || md5(s || '!') $$;

-- ---------- Only Brazework admins ----------
select t.as_('ben'); set local role authenticated;
do $$ begin
  perform public.admin_signing_rate();
  raise exception 'FAILED: a member read the signing rate';
exception when insufficient_privilege then raise notice 'ok: a member can''t read the signing rate';
end $$;
select t.as_('maya');
insert into t.snap values ('before', public.admin_signing_rate());
reset role;
select t.ok((select (v->>'days')::int = 30 and v ? 'current' and v ? 'prior' and (v->>'enough')::int > 0 from t.snap where k = 'before'), 'both windows are there, 30 days each, with a too-little-data bar');

-- ---------- Known asks ----------
set local session_replication_role = replica;
insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, status, created_at)
select 'sr-m' || n, 'p1', :'ben', 'rkt', 'Rocketry Club', 'Signing rate ' || n, 'pending', now() - interval '45 days' from generate_series(1, 10) n;
insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash, state, created_at, expires_at, answered_at) values
  -- Last 30 days: signed the next day by a mentor (a person), within 7 days.
  ('sr-m1', :'ben', 'sr1@example.com', 'mentor', t.hex('sr1'), 'vouched', now() - interval '10 days', now() + interval '4 days', now() - interval '9 days'),
  -- Signed by a professor after 10 days: signed, but not within 7.
  ('sr-m2', :'ben', 'sr2@example.com', 'professor', t.hex('sr2'), 'vouched', now() - interval '12 days', now() + interval '2 days', now() - interval '2 days'),
  -- Declined; and one that ran out (still "asked", past its date).
  ('sr-m3', :'ben', 'sr3@example.com', 'manager', t.hex('sr3'), 'declined', now() - interval '20 days', now() - interval '6 days', now() - interval '19 days'),
  ('sr-m4', :'ben', 'sr4@example.com', 'other', t.hex('sr4'), 'asked', now() - interval '20 days', now() - interval '6 days', null),
  -- Asked two days ago, still open: it counts as asked but not yet as settled.
  ('sr-m5', :'ben', 'sr5@example.com', 'mentor', t.hex('sr5'), 'asked', now() - interval '2 days', now() + interval '12 days', null),
  -- Withdrawn: closed because another ask was answered, so it isn't counted at all.
  ('sr-m1', :'ben', 'sr6@example.com', 'mentor', t.hex('sr6'), 'withdrawn', now() - interval '10 days', now() + interval '4 days', null),
  -- The 30 days before: one person signed within a day.
  ('sr-m6', :'ben', 'sr7@example.com', 'mentor', t.hex('sr7'), 'vouched', now() - interval '40 days', now() - interval '26 days', now() - interval '39 days');
-- A club ask: sent to the Rocketry Club five days ago and signed the next day; and one sent and refused.
insert into public.verification_events (milestone_id, community_id, actor_id, action, created_at) values
  ('sr-m7', 'rkt', :'ben', 'submitted', now() - interval '5 days'),
  ('sr-m7', 'rkt', :'maya', 'verified', now() - interval '4 days'),
  ('sr-m8', 'rkt', :'ben', 'submitted', now() - interval '8 days'),
  ('sr-m8', 'rkt', :'maya', 'refused', now() - interval '7 days'),
  -- A club that needs two officers: one approved, the second hasn't yet. Not signed, still open.
  ('sr-m9', 'rkt', :'ben', 'submitted', now() - interval '3 days'),
  ('sr-m9', 'rkt', :'maya', 'approved', now() - interval '2 days'),
  -- Refused, then sent again and signed: the first ask is refused, only the second is signed.
  ('sr-m10', 'rkt', :'ben', 'submitted', now() - interval '20 days'),
  ('sr-m10', 'rkt', :'maya', 'refused', now() - interval '19 days'),
  ('sr-m10', 'rkt', :'ben', 'submitted', now() - interval '15 days'),
  ('sr-m10', 'rkt', :'maya', 'verified', now() - interval '14 days');
set local session_replication_role = origin;

select t.as_('maya'); set local role authenticated;
insert into t.snap values ('after', public.admin_signing_rate());
reset role;

-- ---------- Last 30 days ----------
select t.ok(t.moved('current', 'person', 'asked') = 4, 'four asks to people by email (the withdrawn one left out)');
select t.ok(t.moved('current', 'person', 'signed') = 1 and t.moved('current', 'person', 'signed_7d') = 1, 'one person signed, within 7 days');
select t.ok(t.moved('current', 'person', 'declined') = 1 and t.moved('current', 'person', 'expired') = 1 and t.moved('current', 'person', 'open') = 1, 'one declined, one ran out, one still open');
select t.ok(t.moved('current', 'person', 'settled') = 3, 'the ask from two days ago isn''t settled yet');
select t.ok(t.moved('current', 'professor', 'asked') = 1 and t.moved('current', 'professor', 'signed') = 1 and t.moved('current', 'professor', 'signed_7d') = 0, 'the professor signed, but after 7 days');
select t.ok(t.moved('current', 'club', 'asked') = 5, 'five club asks (a result sent twice is two asks)');
select t.ok(t.moved('current', 'club', 'signed') = 2 and t.moved('current', 'club', 'signed_7d') = 2, 'two club asks signed, each within a day');
select t.ok(t.moved('current', 'club', 'declined') = 2, 'two refused: one result, and the first ask of the result sent again (the later signature isn''t carried back to it)');
select t.ok(t.moved('current', 'club', 'open') = 1, 'one officer''s approval of two needed isn''t a signature: that ask is still open');
select t.ok(t.moved('current', 'all', 'asked') = 10 and t.moved('current', 'all', 'signed') = 4, 'all together: ten asks, four signed');
-- ---------- The 30 days before ----------
select t.ok(t.moved('prior', 'person', 'asked') = 1 and t.moved('prior', 'person', 'signed_7d') = 1, 'the earlier window has its own ask, signed within 7 days');
-- ---------- Counts only ----------
select t.ok((select v::text !~* 'example\.com|Signing rate|sr-m' from t.snap where k = 'after'), 'no emails, titles or ids in what it returns');
select t.ok(public.signing_rate_ready(), 'the ready check');

\echo 'signing-rate tests: all passed'
rollback;
