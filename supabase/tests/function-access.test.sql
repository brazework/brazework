-- Tests for supabase/function-access.sql: the five functions that only make sense signed in refuse
-- signed-out callers but still work signed in, and the SECURITY DEFINER functions a signed-out
-- visitor can call are exactly the ones meant to be, so a new one fails here instead of shipping.
-- Runs in one transaction; rolls back.
\set QUIET on
begin;

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;

select t.ok(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('can_read_message', 'can_read_chat_message', 'vouch_email_ok', 'list_networks', 'mcp_user')
    and has_function_privilege('anon', p.oid, 'execute')
), 'signed-out visitors can''t call the five signed-in-only functions');

select t.ok((
  select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('can_read_message', 'can_read_chat_message', 'vouch_email_ok', 'list_networks', 'mcp_user')
    and has_function_privilege('authenticated', p.oid, 'execute')
) >= 5, 'signed-in members still can');

-- Every SECURITY DEFINER function a signed-out visitor can call is on this list. Adding one on purpose?
-- Grant it to anon in its own step and add it here, with a word in function-access.sql on why.
create temp table allowed(name text) on commit drop;
insert into allowed values
  ('invite_preview'), ('is_school_email'), ('request_school'),
  ('vouch_preview'), ('answer_vouch'),
  ('public_club_report'), ('public_proof'), ('network_page'), ('public_stats'),
  ('mcp_token'), ('mcp_me'), ('mcp_my_clubs'), ('mcp_events'), ('mcp_my_projects'), ('mcp_search'),
  ('mcp_notifications'), ('mcp_post_update'), ('mcp_log_milestone'), ('mcp_review_requests'),
  ('answer_vouches'), ('vouch_inbox'), ('public_verify'), ('founding_places_left'), ('public_proof_graph'),
  ('mcp_act'), ('mcp_club_brief'), ('mcp_draft_milestone'), ('mcp_draft_post'), ('mcp_drop_goal'), ('mcp_goal'),
  ('mcp_inbox'), ('mcp_reach_goal'), ('mcp_request_vouch'), ('mcp_resume'), ('mcp_set_goal'), ('mcp_talent_rows'),
  ('sponsor_follow'), ('set_sponsor_emails'), ('sponsor_write'),
  -- A school's public showcase (school-showcase.sql, step 116): public, signed work only, for an official school.
  ('public_school_showcase'),
  -- A class project's plan, signed by its professor by link (class-signoffs.sql, step 119): the link is the proof.
  ('class_plan_preview'), ('answer_class_plan'),
  -- An introduction a member sent to a company (career.sql, step 133): read and answered with no account. The
  -- link's own secret is the only key, and it gives back a company name, a first name and whether it was answered.
  ('career_intro_for'), ('open_career_intro'), ('answer_career_intro'),
  -- A portfolio its owner made public, and the files they chose to lead with (portfolio.sql, step 135).
  ('public_portfolio'), ('portfolio_file'),
  -- A card's link (work-cards.sql): only a card that's on, by its unguessable id, and only what's public already.
  ('work_card'), ('card_file'), ('saw_card'),
  -- Signing by emailed link, with no account (torch-via.sql, torch-checks.sql): keyed on the link's token hash only;
  -- they give back the tool a draft was made with, and what Torch saw. mcp_take (mcp-allowance.sql): /api/mcp
  -- calls it with the anon key, keyed on a token hash, and it only counts a run against that token's day.
  ('vouch_via'), ('vouch_torch_check'), ('mcp_take'),
  -- The build a tool opens and the draft it leaves (build-workspace.sql, step 147): like every mcp_ function, the token's
  -- hash is the key, checked first, and it reaches only builds its member works on. What it saves is always a draft.
  ('mcp_my_build'), ('mcp_save_progress');

select coalesce(string_agg(p.oid::regprocedure::text, ', '), '') as extra from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef and p.prorettype <> 'trigger'::regtype
  and has_function_privilege('anon', p.oid, 'execute')
  and p.proname not in (select name from allowed) \gset
select t.ok(:'extra' = '', 'no unexpected SECURITY DEFINER function is open signed out: ' || :'extra');

select t.ok(has_function_privilege('anon', 'public.public_club_report(text)', 'execute'), 'public club report links still open signed out');
select t.ok(has_function_privilege('anon', 'public.mcp_token(text)', 'execute'), 'the MCP server can still check a token');

-- Still works signed in: the "start a chapter" page lists networks.
select id as josh from auth.users where email = 'josh@forge.test' \gset
select set_config('request.jwt.claim.sub', :'josh', true);
set local role authenticated;
select jsonb_typeof(public.list_networks()) as kind \gset
reset role;
select t.ok(:'kind' = 'array', 'list_networks still runs signed in');

rollback;
\echo 'function-access tests: all passed'
