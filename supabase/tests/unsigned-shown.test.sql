-- Tests for supabase/unsigned-shown.sql (Linear BRA-112): a shown, unsigned milestone is readable by
-- anyone who can read its project, while it's a draft or waiting; a hidden or private one, one on a
-- private project, or one that was declined isn't. Only the owner can show or hide it. Runs in one
-- transaction; rolls back.
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.maya', :'maya', false);

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
create function t.sees(title text) returns boolean language sql as $$ select exists (select 1 from public.milestones where milestones.title = $1) $$;
grant usage on schema t to authenticated, anon;
grant execute on all functions in schema t to authenticated, anon;

-- A private project of Ben's, beside his public p1.
insert into public.projects (id, owner_id, title, summary, private) values ('us-priv', :'ben', 'Stealth rig', 'Not ready.', true);

-- Ben logs four drafts: shown on p1, hidden on p1, shown but private on p1, shown on the private project.
select t.as_('ben'); set local role authenticated;
insert into public.milestones (project_id, title, status, private, show_unsigned) values
  ('p1', 'US shown', 'draft', false, true),
  ('p1', 'US hidden', 'draft', false, false),
  ('p1', 'US private', 'draft', true, true),
  ('us-priv', 'US on a private project', 'draft', false, true);
select t.ok(t.sees('US shown') and t.sees('US hidden') and t.sees('US private') and t.sees('US on a private project'), 'Ben sees all his own drafts');
reset role;

select t.as_('maya'); set local role authenticated;
select t.ok(t.sees('US shown'), 'another member sees a shown, unsigned milestone on a public project');
select t.ok(not t.sees('US hidden'), 'one he didn''t show stays his alone');
select t.ok(not t.sees('US private'), 'a private one stays his alone, even if shown');
select t.ok(not t.sees('US on a private project'), 'a private project hides it');
reset role;

-- Defaults: a draft that never chose stays hidden (no existing draft starts showing).
select t.as_('ben'); set local role authenticated;
insert into public.milestones (project_id, title, status, private) values ('p1', 'US default', 'draft', false);
reset role;
select t.ok((select not show_unsigned from public.milestones where title = 'US default'), 'show_unsigned is off by default');
select t.as_('maya'); set local role authenticated;
select t.ok(not t.sees('US default'), 'so a draft from before this step isn''t shown');
-- Only the owner can show or hide it.
update public.milestones set show_unsigned = false where title = 'US shown';
reset role;
select t.ok((select show_unsigned from public.milestones where title = 'US shown'), 'someone else can''t hide it');
select t.as_('ben'); set local role authenticated;
update public.milestones set show_unsigned = true where title = 'US hidden';
update public.milestones set show_unsigned = false where title = 'US shown';
reset role;
select t.as_('maya'); set local role authenticated;
select t.ok(t.sees('US hidden') and not t.sees('US shown'), 'Ben shows one and hides the other');
reset role;

-- Waiting for a signature: still shown. Declined: hidden again. Signed: shown as signed, as before.
update public.milestones set status = 'pending' where title = 'US hidden';
select t.as_('maya'); set local role authenticated;
select t.ok(t.sees('US hidden'), 'once someone is asked, a shown one still shows (as waiting)');
reset role;
update public.milestones set status = 'declined' where title = 'US hidden';
select t.as_('maya'); set local role authenticated;
select t.ok(not t.sees('US hidden'), 'a declined one isn''t shown');
reset role;

-- Nothing that counts as signed picks it up: the signed reads filter on status.
select t.as_('maya'); set local role authenticated;
select t.ok((select count(*) = 0 from public.milestones where status = 'verified' and title like 'US %'), 'none of them reads as signed');
reset role;

select t.ok(public.unsigned_shown_ready(), 'the ready check');

\echo 'unsigned-shown tests: all passed'
rollback;
