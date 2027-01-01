-- Forge database health check. READ-ONLY: every statement is a SELECT; nothing is changed.
-- Paste into Supabase → SQL Editor and run. Each block's result shows in turn (or run one block at a
-- time). Also open Supabase → Advisors (Security and Performance) for Supabase's own checks.

-- 1. Which migration steps (supabase/order.txt) this database has. "missing" = run that file next,
--    in order. Each row checks for one object the step creates.
select step, file, case when present then 'applied' else 'missing' end as status
from (values
  (5,  'club-events',     to_regclass('public.events') is not null and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'events' and column_name = 'community_id')),
  (6,  'media',           exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'posts' and column_name = 'media')),
  (7,  'invites',         to_regclass('public.community_invites') is not null),
  (9,  'copilot',         to_regprocedure('public.copilot_ready()') is not null),
  (10, 'milestones',      to_regclass('public.milestones') is not null),
  (12, 'integrations',    to_regclass('public.club_integrations') is not null),
  (13, 'group-chats',     to_regclass('public.chats') is not null),
  (16, 'project-posts',   to_regprocedure('public.project_posts_ready()') is not null),
  (17, 'verification',    to_regclass('public.verification_events') is not null),
  (18, 'club-handoff',    to_regclass('public.club_handoffs') is not null),
  (19, 'public-stats',    to_regprocedure('public.public_stats()') is not null),
  (20, 'account',         to_regprocedure('public.delete_my_account(text)') is not null),
  (21, 'challenges',      to_regclass('public.challenges') is not null),
  (22, 'admin-metrics',   to_regprocedure('public.admin_metrics()') is not null),
  (23, 'rate-limits',     to_regprocedure('public.posts_pace()') is not null),
  (24, 'reports-more',    to_regprocedure('public.resolve_report(bigint,text)') is not null),
  (25, 'signup-rules',    to_regclass('public.school_domains') is not null),
  (26, 'school-requests', to_regclass('public.school_requests') is not null),
  (27, 'club-duplicates', to_regprocedure('public.flag_duplicate_club()') is not null),
  (28, 'club-reports',    to_regclass('public.club_report_links') is not null),
  (29, 'project-specs',   exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'project_details' and column_name = 'specs')),
  (30, 'email-digest',    to_regclass('public.email_prefs') is not null),
  (31, 'indexes',         to_regclass('public.comments_author_id_fk_idx') is not null),
  (32, 'blocking-content', to_regprocedure('public.blocked_between(uuid,uuid)') is not null),
  (33, 'admin-retention', to_regprocedure('public.admin_retention()') is not null),
  (34, 'grad-year',       exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'grad_year')),
  (35, 'club-claims',     to_regclass('public.club_claims') is not null),
  (36, 'video-captions',  to_regprocedure('public.video_captions_ready()') is not null),
  (37, 'weekly-loop',     to_regprocedure('public.weekly_loop_ready()') is not null),
  (38, 'project-files',   to_regprocedure('public.project_files_ready()') is not null),
  (39, 'project-update-files', to_regprocedure('public.project_update_files_ready()') is not null),
  (40, 'project-files-access', to_regprocedure('public.project_files_access_ready()') is not null),
  (41, 'chapters',        to_regprocedure('public.chapters_ready()') is not null),
  (42, 'pro-verification', to_regprocedure('public.pro_verification_ready()') is not null),
  (43, 'media-keys',      to_regprocedure('public.media_keys_ready()') is not null),
  (44, 'pro-storage',     to_regprocedure('public.pro_storage_ready()') is not null),
  (45, 'feed-pages',      to_regprocedure('public.feed_pages_ready()') is not null),
  (46, 'mcp-writes',      to_regprocedure('public.mcp_writes_ready()') is not null),
  (47, 'mcp-milestones',  to_regprocedure('public.mcp_milestones_ready()') is not null),
  (48, 'email-alerts',    to_regclass('public.alert_sends') is not null),
  (49, 'who-looked',      to_regprocedure('public.who_looked_ready()') is not null),
  (50, 'github',          to_regprocedure('public.github_ready()') is not null),
  (51, 'vouches',         to_regprocedure('public.vouches_ready()') is not null),
  (52, 'goals',           to_regprocedure('public.goals_ready()') is not null),
  (53, 'comment-threads', to_regprocedure('public.comment_threads_ready()') is not null),
  (54, 'feed-comment-threads', to_regprocedure('public.feed_comment_threads_ready()') is not null),
  (55, 'project-access',  to_regprocedure('public.project_access_ready()') is not null),
  (56, 'school-links',    to_regprocedure('public.school_links_ready()') is not null),
  (57, 'hardening',       to_regprocedure('public.hardening_ready()') is not null),
  (58, 'study-groups',    to_regprocedure('public.study_groups_ready()') is not null),
  (59, 'backed',          to_regprocedure('public.backed_ready()') is not null),
  (60, 'proof-cards',     to_regprocedure('public.proof_cards_ready()') is not null),
  (61, 'witness-invites', to_regprocedure('public.witness_invites_ready()') is not null),
  (62, 'oauth-signup',    to_regprocedure('public.oauth_signup_ready()') is not null),
  (63, 'members-only',    exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'verification_events' and policyname = 'members only')),
  (64, 'mcp-workflows',   to_regprocedure('public.mcp_workflows_ready()') is not null),
  (65, 'mcp-oauth',       to_regprocedure('public.mcp_oauth_ready()') is not null),
  (66, 'waiting-cards',   to_regprocedure('public.waiting_cards_ready()') is not null),
  (67, 'money',           to_regprocedure('public.money_ready()') is not null),
  (68, 'tool-actions',    to_regprocedure('public.tool_actions_ready()') is not null),
  (69, 'tool-rsvp',       to_regprocedure('public.tool_rsvp_ready()') is not null),
  (70, 'tool-clubs-messages', to_regprocedure('public.tool_clubs_messages_ready()') is not null),
  (71, 'plus-teaser',     to_regprocedure('public.plus_teaser_ready()') is not null),
  (72, 'daily-triage',    to_regprocedure('public.daily_triage_ready()') is not null),
  (73, 'verify-links',    to_regprocedure('public.verify_links_ready()') is not null),
  (74, 'signer-tools',    to_regprocedure('public.signer_tools_ready()') is not null),
  (75, 'redacted-proof',  to_regprocedure('public.redacted_proof_ready()') is not null),
  (76, 'tool-officers',   to_regprocedure('public.tool_officers_ready()') is not null),
  (77, 'tool-talent',     to_regprocedure('public.tool_talent_ready()') is not null),
  (78, 'tool-goals',      to_regprocedure('public.tool_goals_ready()') is not null),
  (79, 'tool-signer',     to_regprocedure('public.tool_signer_ready()') is not null),
  (80, 'brazework-messages', to_regprocedure('public.brazework_messages_ready()') is not null),
  (81, 'mcp-oauth-post',  to_regprocedure('public.mcp_oauth_post_ready()') is not null),
  (82, 'account-type',    to_regprocedure('public.account_type_ready()') is not null),
  (83, 'work-email-signers', to_regprocedure('public.work_email_signers_ready()') is not null),
  (84, 'approved-by',     to_regprocedure('public.approved_by_ready()') is not null),
  (85, 'linkedin-required', to_regprocedure('public.linkedin_required_ready()') is not null),
  (86, 'personal-email-signers', to_regprocedure('public.personal_email_signers_ready()') is not null),
  (87, 'linkedin-optional', to_regprocedure('public.linkedin_optional_ready()') is not null),
  (88, 'ember-memory', to_regprocedure('public.ember_memory_ready()') is not null),
  (89, 'school-link-email', to_regprocedure('public.school_link_email_ready()') is not null),
  (90, 'milestone-late-evidence', to_regprocedure('public.milestone_late_evidence_ready()') is not null),
  (91, 'founding-members', to_regprocedure('public.founding_members_ready()') is not null),
  (92, 'launch-metrics', to_regprocedure('public.launch_metrics_ready()') is not null),
  (93, 'ember-allowances', to_regprocedure('public.ember_allowances_ready()') is not null),
  (94, 'ember-credits', to_regprocedure('public.ember_take(text)') is not null),
  (95, 'club-deletion', to_regprocedure('public.club_deletion_ready()') is not null),
  (96, 'linkedin-public', to_regprocedure('public.linkedin_public_ready()') is not null),
  (97, 'student-plus-email', to_regprocedure('public.student_plus_eligible()') is not null),
  (98, 'post-files-only', to_regprocedure('public.post_files_only_ready()') is not null),
  (99, 'owner-club-deletion', to_regprocedure('public.owner_club_deletion_ready()') is not null),
  (100, 'chat-delete', to_regprocedure('public.chat_delete_ready()') is not null),
  (101, 'project-files-view-only', to_regprocedure('public.project_files_view_only_ready()') is not null),
  (102, 'post-files', to_regprocedure('public.post_files_ready()') is not null),
  (103, 'group-chat-controls', to_regprocedure('public.group_chat_controls_ready()') is not null),
  (104, 'club-projects', to_regprocedure('public.club_projects_ready()') is not null),
  (105, 'school-portal', to_regprocedure('public.school_portal_ready()') is not null),
  (106, 'courses', to_regprocedure('public.courses_ready()') is not null or to_regprocedure('public.courses_drop_ready()') is not null),  -- removed by step 115
  (107, 'ember-follow', to_regprocedure('public.ember_follow_ready()') is not null),
  (108, 'courses-b', to_regprocedure('public.courses_b_ready()') is not null or to_regprocedure('public.courses_drop_ready()') is not null),  -- removed by step 115
  (109, 'ember-card-counts', to_regprocedure('public.ember_card_counts_ready()') is not null),
  (110, 'function-access', to_regprocedure('public.function_access_ready()') is not null),
  (111, 'proof-graph', to_regprocedure('public.proof_graph_ready()') is not null),
  (112, 'campus-admins', to_regprocedure('public.campus_admins_ready()') is not null),
  (113, 'campus-admins-b', to_regprocedure('public.campus_admins_b_ready()') is not null),
  (114, 'talent-alerts', to_regprocedure('public.talent_alerts_ready()') is not null),
  (115, 'courses-drop', to_regprocedure('public.courses_drop_ready()') is not null),
  (116, 'school-showcase', to_regprocedure('public.school_showcase_ready()') is not null),
  (117, 'capstone-sponsors', to_regprocedure('public.capstone_sponsors_ready()') is not null),
  (118, 'first-session-funnel', to_regprocedure('public.first_session_funnel_ready()') is not null),
  (119, 'class-signoffs', to_regprocedure('public.class_signoffs_ready()') is not null),
  (120, 'vouch-links', to_regprocedure('public.vouch_links_ready()') is not null),
  (121, 'profile-view-sharing',
    to_regclass('public.profile_view_sharing') is not null
    and to_regprocedure('public.my_named_profile_viewers(timestamptz)') is not null
    and to_regprocedure('public.share_profile_visit(uuid)') is not null
    and to_regprocedure('public.set_profile_view_sharing(boolean)') is not null
    and to_regprocedure('public.my_profile_view_sharing()') is not null),
  (122, 'evidence-scoped', to_regprocedure('public.evidence_scoped_ready()') is not null),
  (123, 'unsigned-shown', to_regprocedure('public.unsigned_shown_ready()') is not null),
  (124, 'signing-rate', to_regprocedure('public.admin_signing_rate()') is not null and to_regprocedure('public.signing_rate_ready()') is not null),
  (125, 'unsigned-reminder', to_regprocedure('public.unsigned_reminder_recipients(uuid,integer)') is not null and to_regprocedure('public.unsigned_reminder_ready()') is not null),
  (126, 'work-checks', to_regprocedure('public.work_checks_ready()') is not null),
  (127, 'torch-interviews', to_regprocedure('public.torch_interviews_ready()') is not null and to_regprocedure('public.send_role_invite(uuid,text)') is not null),
  (128, 'torch-interviews-flow', to_regprocedure('public.torch_interviews_flow_ready()') is not null and to_regprocedure('public.share_my_receipt(uuid,text,text)') is not null),
  (129, 'torch-brief', to_regprocedure('public.torch_brief_ready()') is not null and to_regprocedure('public.mark_brief_question(uuid,integer,text,text)') is not null),
  (130, 'torch-keep', to_regprocedure('public.torch_keep_ready()') is not null and to_regprocedure('public.claim_my_cards()') is not null),
  (131, 'proof-page', to_regprocedure('public.proof_page_ready()') is not null and to_regprocedure('public.show_on_proof(uuid,integer[])') is not null),
  (132, 'opportunities', to_regprocedure('public.opportunities_ready()') is not null and to_regprocedure('public.send_role_proof(uuid,text,text[])') is not null),
  (133, 'career', to_regprocedure('public.career_ready()') is not null and to_regprocedure('public.answer_career_intro(uuid,boolean,text,text,text)') is not null),
  (134, 'lineup', to_regprocedure('public.lineup_ready()') is not null and to_regprocedure('public.line_up(text,jsonb)') is not null),
  (135, 'portfolio', to_regprocedure('public.portfolio_ready()') is not null and to_regprocedure('public.public_portfolio(text)') is not null),
  (136, 'matches', to_regprocedure('public.matches_ready()') is not null and to_regprocedure('public.match_pool(uuid)') is not null),
  (137, 'torch-work', to_regprocedure('public.torch_work_ready()') is not null),
  (138, 'torch-introductions', to_regprocedure('public.intros_ready()') is not null),
  (139, 'project-files-more', public.project_file_ext_ok('html')),
  (140, 'work-cards', to_regprocedure('public.work_cards_ready()') is not null and to_regprocedure('public.work_card(text)') is not null),
  (141, 'proof-seals', to_regprocedure('public.proof_seals_ready()') is not null and to_regprocedure('public.seal_check(text)') is not null),
  (142, 'plus-plans', to_regprocedure('public.plus_plans_ready()') is not null),
  (143, 'torch-via', to_regprocedure('public.vouch_via(text)') is not null and to_regprocedure('public.mark_drafted_with_torch(text, text)') is not null),
  (144, 'mcp-allowance', to_regprocedure('public.mcp_take(text)') is not null and to_regprocedure('public.torch_allowance()') is not null),
  (145, 'edit-milestone', to_regprocedure('public.edit_milestone(text, text, text, date)') is not null),
  (146, 'torch-checks', to_regprocedure('public.take_torch_check(text)') is not null and to_regprocedure('public.vouch_torch_check(text)') is not null),
  (147, 'build-workspace', to_regprocedure('public.build_workspace_ready()') is not null),
  (148, 'hiring-loop', to_regprocedure('public.hiring_loop_ready()') is not null)
) as s(step, file, present)
order by step;

-- 2. Tables anyone could read or write: public tables with row-level security OFF (should be none).
select c.relname as table_without_rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
order by 1;

-- 3. Foreign keys with no index on their column (slow joins and deletes as data grows).
select tc.relname as "table", a.attname as "column", con.conname as foreign_key
from pg_constraint con
join pg_class tc on tc.oid = con.conrelid
join pg_namespace n on n.oid = tc.relnamespace and n.nspname = 'public'
join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1]
where con.contype = 'f'
  and not exists (select 1 from pg_index i where i.indrelid = con.conrelid and i.indkey[0] = con.conkey[1])
order by 1, 2;

-- 4. The biggest tables (rows are estimates).
select c.relname as "table", c.reltuples::bigint as rows_estimate,
       pg_size_pretty(pg_total_relation_size(c.oid)) as total_size
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by pg_total_relation_size(c.oid) desc
limit 15;

-- 5. Storage: total size per bucket, and the largest files (the usual source of egress).
select bucket_id, count(*) as files, pg_size_pretty(sum(coalesce((metadata->>'size')::bigint, 0))) as total
from storage.objects group by bucket_id order by sum(coalesce((metadata->>'size')::bigint, 0)) desc;

select bucket_id, name, pg_size_pretty(coalesce((metadata->>'size')::bigint, 0)) as size, metadata->>'mimetype' as type, created_at
from storage.objects order by coalesce((metadata->>'size')::bigint, 0) desc limit 10;

-- 6. Test data still in production (see remove-test-data.sql): accounts on test domains.
select count(*) as test_accounts from auth.users where email ilike '%@forge.test' or email ilike '%@example.com';
