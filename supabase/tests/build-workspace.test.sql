-- Tests for supabase/build-workspace.sql: what a build remembers is for the people building it alone; commits and files
-- gather into one private draft; nothing reaches the log until its owner says so; AI tools read and leave drafts, never post.
\set QUIET on
begin;
select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.josh', :'josh', false), set_config('t.maya', :'maya', false);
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
delete from public.tool_drafts; delete from public.build_notes; delete from public.api_tokens; delete from public.posts where author_id in (:'ben', :'josh');
select t.as_('');
insert into public.projects (id, owner_id, title, summary, status, private) values ('wsbuild', :'ben', 'Rover arm', 'An arm for the rover.', 'in_progress', false);
-- A day old: the database stamps created_at itself, so it's moved back with its triggers off.
alter table public.projects disable trigger user; update public.projects set created_at = now() - interval '1 day' where id = 'wsbuild'; alter table public.projects enable trigger user;
insert into public.project_members (project_id, uid, role) values ('wsbuild', :'maya', 'viewer');

-- ---------- Notes ----------
select t.as_('ben'); set local role authenticated;
select public.add_build_note('wsbuild', 'next', 'Swap the motor') as n1 \gset
select public.add_build_note('wsbuild', 'next', 'Order the gearbox') as n2 \gset
select public.add_build_note('wsbuild', 'broke', 'It stalls at 40 degrees') as b1 \gset
select t.ok((select count(*) = 1 and min(body) = 'Order the gearbox' from public.build_notes where kind = 'next' and state = 'open'), 'one next step at a time: a new one takes the old one''s place');
select public.set_build_note(:'n2', true); select public.set_build_note(:'n1', false); select public.set_build_note(:'n2', false);
select t.ok((select count(*) = 1 and min(body) = 'Order the gearbox' from public.build_notes where kind = 'next' and state = 'open'), 'opening one again puts the other away');
select t.refused($$ select public.add_build_note('wsbuild', 'plan', '   ') $$, 'P0001', 'an empty note is refused');
select t.refused($$ select public.add_build_note('wsbuild', 'secret', 'x') $$, '22023', 'only the kinds there are');
select t.refused($$ insert into public.build_notes (project_id, uid, kind, body) values ('wsbuild', auth.uid(), 'plan', 'x') $$, '42501', 'nothing is written around the functions');
select t.as_('maya');
select t.ok((select count(*) = 0 from public.build_notes), 'a viewer on the team doesn''t see the notes');
select t.as_('josh');
select t.ok((select count(*) = 0 from public.build_notes), 'and nobody else does, on a public project');
select t.refused($$ select public.add_build_note('wsbuild', 'plan', 'mine now') $$, '42501', 'or writes them');
select set_config('t.n2', :'n2', false);
select t.refused($$ select public.set_build_note(current_setting('t.n2')::uuid, true) $$, '42501', 'or ticks them off');
select t.ok(not public.remove_build_note(:'n2'), 'or removes them');
reset role; select t.as_('');
update public.project_members set role = 'member' where project_id = 'wsbuild' and uid = :'maya';
select t.as_('maya'); set local role authenticated;
select t.ok((select count(*) = 3 from public.build_notes), 'a teammate who builds it sees them');
select t.ok(not public.remove_build_note(:'n2'), 'but can''t remove someone else''s');
reset role; select t.as_('');

-- ---------- The log that writes itself ----------
insert into public.build_events (project_id, repo_id, kind, title, url, actor, ref, occurred_at, source_id) values
  ('wsbuild', 7, 'push', '2 commits to main: Slow the last 10 degrees', 'https://github.com/a/b/compare/1', 'ben', 'a1', now() - interval '2 hours', 'push:a1'),
  ('wsbuild', 7, 'ci', 'CI passed on main', 'https://github.com/a/b/commit/1', '', 'a1', now() - interval '1 hour', 'ci:a1'),
  ('wsbuild', 7, 'push', 'Old work', 'https://github.com/a/b/compare/0', 'ben', 'a0', now() - interval '40 days', 'push:a0');
select t.ok((select count(*) = 1 from public.tool_drafts where kind = 'progress'), 'work that lands leaves one draft');
select t.ok((select jsonb_array_length(payload->'items') = 1 and via = 'GitHub' and user_id = :'ben' from public.tool_drafts where kind = 'progress'), 'for the owner, without test runs or work from long ago');
insert into public.build_events (project_id, repo_id, kind, title, url, actor, ref, occurred_at, source_id) values ('wsbuild', 7, 'pr_merged', 'Merged #4: Arm limits', 'https://github.com/a/b/pull/4', 'ben', '4', now(), 'pr:4');
select t.as_('ben'); set local role authenticated;
insert into public.project_files (project_id, kind, name, path, size) values ('wsbuild', 'file', 'arm.jpg', 'wsbuild/abcdefgh12.jpg', 10) returning id as file1 \gset
select t.ok((select count(*) = 1 and min(jsonb_array_length(payload->'items')) = 3 from public.tool_drafts where kind = 'progress'), 'more work and a photo join the same draft');
select t.ok((select count(*) = 0 from public.posts where project_id = 'wsbuild'), 'nothing is on the log yet');
select id as d1 from public.tool_drafts where kind = 'progress' \gset
select set_config('t.d1', :'d1', false);
select t.as_('josh');
select t.ok((select count(*) = 0 from public.tool_drafts), 'nobody else sees the draft');
select t.refused($$ select public.approve_progress(current_setting('t.d1')::uuid, 'Mine', '{}', true) $$, '42501', 'or decides it');
select t.refused($$ select public.gather_progress('wsbuild') $$, '42501', 'gathering is the database''s own');
select t.as_('ben');
select t.refused($$ select public.approve_progress(current_setting('t.d1')::uuid, ' ', '{}', true) $$, 'P0001', 'an empty update isn''t posted');
select public.approve_progress(:'d1', 'Slowed the last 10 degrees.', '{"next":"Test it with a load","broke":["The limit switch sticks"]}', true)->>'post' as post1 \gset
select t.ok((select count(*) = 1 and min(via) = 'GitHub' and min(kind) = 'project' from public.posts where project_id = 'wsbuild' and author_id = auth.uid()), 'adding it makes one update, in their words');
select t.ok((select post_id = :'post1' from public.project_files where id = :file1), 'with its photo under it');
select t.ok((select body = 'Test it with a load' and via = 'GitHub' from public.build_notes where kind = 'next' and state = 'open'), 'and the next step is kept');
select t.ok((select count(*) = 2 from public.build_notes where kind = 'broke' and state = 'open'), 'and what broke');
select t.ok((select count(*) = 0 from public.tool_drafts where status = 'waiting'), 'the same work isn''t offered again');
select t.refused($$ select public.approve_progress(current_setting('t.d1')::uuid, 'Again', '{}', true) $$, 'P0001', 'and it can''t be added twice');
insert into public.project_files (project_id, kind, name, path, size) values ('wsbuild', 'file', 'late.jpg', 'wsbuild/abcdefgh13.jpg', 10) returning id as file2 \gset
-- Everything in this test shares one moment (now()), so the last decision is moved back to let new work count as new.
reset role; update public.tool_drafts set decided_at = now() - interval '1 minute' where id = :'d1'; update public.build_events set occurred_at = occurred_at - interval '1 hour' where project_id = 'wsbuild'; select public.gather_progress('wsbuild');
select t.ok((select count(*) = 1 and min(via) = 'Your files' from public.tool_drafts where status = 'waiting'), 'a photo nobody wrote about starts a new draft');
select t.as_('ben'); set local role authenticated;
delete from public.project_files where id = :file2;
select t.ok((select count(*) = 0 from public.tool_drafts where status = 'waiting'), 'and taking it away clears it');

-- The photo a project starts with isn't offered back as something new.
reset role; insert into public.projects (id, owner_id, title, summary, status, private) values ('wsnew', :'ben', 'New rig', 'Just made.', 'in_progress', false);
select t.as_('ben'); set local role authenticated;
insert into public.project_files (project_id, kind, name, path, size) values ('wsnew', 'file', 'first.jpg', 'wsnew/abcdefgh14.jpg', 10);
select t.ok((select count(*) = 0 from public.tool_drafts where status = 'waiting'), 'a new project''s first photo isn''t news');

-- ---------- AI tools ----------
select public.create_api_token('Cursor', repeat('a', 64), 'forge_aaaaaa') is not null as r1 \gset
select public.create_api_token('Claude Code', repeat('e', 64), 'forge_eeeeee', array['post']) is not null as r2 \gset
reset role; select t.as_('josh'); set local role authenticated;
select public.create_api_token('Claude Code', repeat('1', 64), 'forge_111111', array['draft']) is not null as r3 \gset
reset role; select t.as_(''); set local role anon;
select t.ok((select r->>'next_step' = 'Test it with a load' and r->>'project_id' = 'wsbuild' and jsonb_array_length(r->'still_broken') = 2 and (r->>'can_save')::boolean from public.mcp_my_build(repeat('a', 64), 'wsbuild') r), 'a tool that only reads can open your build and read the next step');
select t.refused($$ select public.mcp_my_build(repeat('0', 64), 'wsbuild') $$, '42501', 'a token nobody made opens nothing');
select t.refused($$ select public.mcp_save_progress(repeat('0', 64), '{"project_id":"wsbuild","did":"x"}') $$, '42501', 'and saves nothing');
select t.refused($$ select public.mcp_my_build(repeat('1', 64), 'wsbuild') $$, 'P0001', 'never someone else''s');
select t.refused($$ select public.mcp_save_progress(repeat('a', 64), '{"project_id":"wsbuild","did":"x"}') $$, 'P0001', 'and it can''t leave a draft');
select t.refused($$ select public.mcp_save_progress(repeat('1', 64), '{"project_id":"wsbuild","did":"x"}') $$, 'P0001', 'nobody leaves a draft on your build');
select t.refused($$ select public.mcp_save_progress(repeat('e', 64), '{"project_id":"wsbuild"}') $$, 'P0001', 'an empty one is refused');
select t.ok((select r->>'status' = 'waiting' and r->>'via' = 'Claude Code' from public.mcp_save_progress(repeat('e', 64), '{"project_id":"wsbuild","did":"Ran it with 200 g.","broke":["Sags 4 mm", 5],"decided":["Keep the 30:1 gearbox"],"next":"Stiffen the elbow","links":["https://example.com/log","http://plain.example.com"]}', 'Claude Code', 'run-1') r), 'a tool that may post still only leaves a draft');
select t.ok((select (r->>'duplicate')::boolean from public.mcp_save_progress(repeat('e', 64), '{"project_id":"wsbuild","did":"Again"}', '', 'run-1') r), 'the same one twice is left once');
select t.refused($$ select public.mcp_act(repeat('e', 64), 'progress', '{"project_id":"wsbuild","did":"Straight out"}', false) $$, 'P0001', 'no way round the draft');
reset role; select t.as_('ben'); set local role authenticated;
select id as d2 from public.tool_drafts where status = 'waiting' \gset
select t.ok((select (payload->>'assisted')::boolean and payload->'broke' = '["Sags 4 mm"]' and jsonb_array_length(payload->'items') = 1 from public.tool_drafts where id = :'d2'), 'it says an AI tool helped, and only takes text and https links');
select t.ok((select count(*) = 1 from public.build_notes where kind = 'next' and state = 'open' and body = 'Test it with a load'), 'the next step doesn''t change until they say so');
select t.ok((public.approve_progress(:'d2', 'Ran it with 200 g.', '{"decided":["Keep the 30:1 gearbox"],"next":"Stiffen the elbow"}', false)->>'post') is null, 'kept private, nothing is posted');
select t.ok((select count(*) = 1 from public.posts where project_id = 'wsbuild'), 'the log is as it was');
select t.ok((select count(*) = 1 from public.build_notes where kind = 'did') and (select body = 'Stiffen the elbow' and via = 'Claude Code' from public.build_notes where kind = 'next' and state = 'open'), 'and the workspace remembers it');
select t.ok(public.draft_build_progress('{"project_id":"wsbuild","decided":["Carbon tube"]}') is not null, 'Torch can leave one too');
select t.ok((select via = 'Torch' from public.tool_drafts where status = 'waiting'), 'and it says so');
select t.as_('josh');
select t.refused($$ select public.draft_build_progress('{"project_id":"wsbuild","did":"x"}') $$, 'P0001', 'on your own builds only');
select t.refused($$ select public.admin_two_weeks() $$, '42501', 'the number to watch is for admins');

reset role; rollback;
\echo build workspace tests passed
