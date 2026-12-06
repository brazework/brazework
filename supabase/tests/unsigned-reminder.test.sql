-- Tests for supabase/unsigned-reminder.sql (step 122): the weekly "not signed yet" email (BRA-115).
-- Runs in one transaction and rolls back. Needs the e2e seed (Ben owns p1; Cara owns nothing). Who's on
-- the list, what's in it, the member's own switch, and the once-a-week claim.
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as cara from auth.users where email = 'cara@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.cara', :'cara', false);

create schema t;
grant usage on schema t to authenticated;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
grant execute on all functions in schema t to authenticated;
create function t.row_(who uuid) returns jsonb language sql as $$
  select to_jsonb(r) from public.unsigned_reminder_recipients(null, 500) r where r.user_id = who $$;

-- Start clean: none of Ben's results are drafts, nothing sent this week, and both have the email on.
update public.milestones set status = 'verified' where owner_id = :'ben' and status = 'draft';
delete from public.unsigned_reminder_sends;
delete from public.email_prefs where user_id in (:'ben', :'cara');

-- ---------- Only the server reads the list ----------
select t.as_('ben'); set local role authenticated;
do $$ begin
  perform * from public.unsigned_reminder_recipients(null, 10);
  raise exception 'FAILED: a member read the recipients';
exception when insufficient_privilege then raise notice 'ok: a member can''t read who gets the email';
end $$;
reset role;

-- ---------- Who's due ----------
set local session_replication_role = replica;
insert into public.milestones (id, project_id, owner_id, title, status, created_at) values
  ('ur-old1', 'p1', :'ben', 'Static fire logged', 'draft', now() - interval '10 days'),
  ('ur-old2', 'p1', :'ben', 'Thrust curve logged', 'draft', now() - interval '9 days'),
  ('ur-old3', 'p1', :'ben', 'Igniter logged', 'draft', now() - interval '8 days'),
  ('ur-old4', 'p1', :'ben', 'Valve logged', 'draft', now() - interval '7 days'),
  -- Too new: logged yesterday, so it gets a few days first.
  ('ur-new', 'p1', :'ben', 'Logged yesterday', 'draft', now() - interval '1 day'),
  -- Someone was already asked to sign this one.
  ('ur-asked', 'p1', :'ben', 'Already asked', 'draft', now() - interval '12 days');
insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash, state, created_at, expires_at)
  values ('ur-asked', :'ben', 'mentor@forge.test', 'mentor', md5('ur1') || md5('ur2'), 'asked', now() - interval '2 days', now() + interval '12 days');
set local session_replication_role = origin;

select t.ok(t.row_(:'ben') is not null, 'Ben, with results waiting, gets the email');
select t.ok((t.row_(:'ben')->>'total')::int = 4, 'four are due: not the one logged yesterday, not the one already asked about');
select t.ok(jsonb_array_length(t.row_(:'ben')->'items') = 3, 'it lists three at most');
select t.ok(t.row_(:'ben')->'items'->0->>'id' = 'ur-old1' and t.row_(:'ben')->'items'->0->>'project_id' = 'p1', 'oldest first, with the project to link to');
select t.ok(t.row_(:'cara') is null, 'Cara, with nothing waiting, gets nothing');

-- ---------- The member's own switch ----------
select t.as_('ben'); set local role authenticated;
select public.save_unsigned_reminder(false);
reset role;
select t.ok(t.row_(:'ben') is null, 'turned off, Ben isn''t on the list');
select t.ok((select weekly_digest from public.email_prefs where user_id = :'ben'), 'turning it off leaves the weekly digest on');
select t.as_('ben'); set local role authenticated;
select public.save_unsigned_reminder(true);
reset role;
select t.ok(t.row_(:'ben') is not null, 'turned back on, he is again');

-- ---------- Once a week ----------
select t.ok(public.claim_unsigned_reminder(:'ben'), 'the first claim this week wins');
select t.ok(not public.claim_unsigned_reminder(:'ben'), 'a second claim the same week doesn''t');
select t.ok(t.row_(:'ben') is null, 'once sent, he''s off the list until next week');
select public.release_unsigned_reminder(:'ben');
select t.ok(t.row_(:'ben') is not null, 'a failed send hands the claim back');
select t.ok(public.unsigned_reminder_ready(), 'the ready check');

\echo 'unsigned-reminder tests: all passed'
rollback;
