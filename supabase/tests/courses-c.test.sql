-- Brazework Courses, phase C (courses-c.sql): discussions, roster sync from the student system, and
-- LTI tools. Run inside a transaction and rolled back. Uses the seeded test members.
begin;
create temp table t_ids as
  select (select id from auth.users where email = 'ben@forge.test') ben,
         (select id from auth.users where email = 'maya@forge.test') maya,
         (select id from auth.users where email = 'cara@forge.test') cara,
         (select id from auth.users where email = 'josh@forge.test') josh;
grant select on t_ids to authenticated;
create temp table t (k text primary key, v text);
grant all on t to authenticated;

update auth.users set email = 'maya@usea.edu', email_confirmed_at = now() where id = (select maya from t_ids);
update auth.users set email = 'ben@usea.edu', email_confirmed_at = now() where id = (select ben from t_ids);
update auth.users set email = 'cara@usea.edu', email_confirmed_at = now() where id = (select cara from t_ids);
-- Josh is the school's admin (a Brazework admin here) and not in the class.
delete from public.forge_admins where uid in (select maya from t_ids union select ben from t_ids union select cara from t_ids);
insert into public.forge_admins (uid) select josh from t_ids on conflict do nothing;

-- 2. Roster sync: Maya (confirmed account) gets her class now; a teacher with no account waits.
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', (select josh from t_ids), 'role', 'authenticated')::text, true);
do $$ declare r jsonb; begin
  r := public.sync_roster('usea.edu', '[
    {"sourced_id":"cls-1","course":"me 330","title":"Fluids","term":"Spring 2027","teacher_email":"MAYA@usea.edu","students":["ben@usea.edu","new@usea.edu"]},
    {"sourced_id":"cls-2","course":"ME 340","title":"Heat Transfer","term":"Spring 2027","teacher_email":"later@usea.edu","students":["cara@usea.edu"]},
    {"sourced_id":"","course":"X 1","title":"Bad","term":"Spring 2027","teacher_email":"a@usea.edu"}]');
  if (r->>'created')::int <> 1 or (r->>'waiting')::int <> 1 then raise exception 'FAILED: sync_roster %', r; end if;
  -- A second sync updates the class instead of making another.
  perform public.sync_roster('usea.edu', '[{"sourced_id":"cls-1","course":"ME 330","title":"Fluid Mechanics","term":"Spring 2027","teacher_email":"maya@usea.edu","students":["ben@usea.edu"]}]');
  if (select count(*) from public.communities where school_domain = 'usea.edu' and source_id = 'cls-1') <> 1 then raise exception 'FAILED: a re-sync made a second class'; end if;
  if (select name from public.communities where source_id = 'cls-1') <> 'ME 330 · Fluid Mechanics' then raise exception 'FAILED: a re-sync updates the name'; end if;
  if (select count(*) from public.roster_pending where domain = 'usea.edu') <> 1 then raise exception 'FAILED: the school admin reads pending classes'; end if;
  insert into t select 'class', id from public.communities where source_id = 'cls-1';
end $$;
-- Maya can't sync (not the school's admin); she owns her synced class, and Ben is in it.
select set_config('request.jwt.claims', json_build_object('sub', (select maya from t_ids), 'role', 'authenticated')::text, true);
do $$ begin
  begin perform public.sync_roster('usea.edu', '[]'); raise exception 'FAILED: faculty synced a roster';
  exception when insufficient_privilege then null; end;
  if public.my_rank((select v from t where k = 'class')) <> 5 then raise exception 'FAILED: the teacher owns the synced class'; end if;
  if not exists (select 1 from public.community_members where community_id = (select v from t where k = 'class') and uid = (select ben from t_ids)) then raise exception 'FAILED: Ben joined from the roster'; end if;
  if exists (select 1 from public.roster_pending) then raise exception 'FAILED: faculty read pending classes'; end if;
end $$;
-- The waiting teacher signs up later and claims their class.
reset role;
update auth.users set email = 'later@usea.edu', email_confirmed_at = now() where id = (select cara from t_ids);
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', (select cara from t_ids), 'role', 'authenticated')::text, true);
do $$ begin
  if public.claim_pending_classes() <> 1 then raise exception 'FAILED: claim_pending_classes'; end if;
  if not exists (select 1 from public.communities where source_id = 'cls-2' and owner_id = auth.uid()) then raise exception 'FAILED: the claimed class is theirs'; end if;
end $$;

-- 1. Discussions: Ben starts a thread, Maya replies, Ben is told; a stranger reads nothing.
select set_config('request.jwt.claims', json_build_object('sub', (select ben from t_ids), 'role', 'authenticated')::text, true);
do $$ declare th text; begin
  insert into public.course_threads (community_id, title, body) values ((select v from t where k = 'class'), 'Bernoulli on problem 3?', 'Do we assume steady flow?') returning id into th;
  insert into t values ('thread', th);
  begin insert into public.course_threads (community_id, title, body, pinned) values ((select v from t where k = 'class'), 'Me first', 'x', true); raise exception 'FAILED: a student pinned';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims', json_build_object('sub', (select maya from t_ids), 'role', 'authenticated')::text, true);
do $$ begin
  insert into public.course_replies (thread_id, community_id, body) values ((select v from t where k = 'thread'), (select v from t where k = 'class'), 'Yes, steady and incompressible.');
  update public.course_threads set pinned = true where id = (select v from t where k = 'thread');
  if (select reply_count::text || pinned::text from public.course_threads where id = (select v from t where k = 'thread')) <> '1true' then raise exception 'FAILED: reply count or pin'; end if;
end $$;
select set_config('request.jwt.claims', json_build_object('sub', (select ben from t_ids), 'role', 'authenticated')::text, true);
do $$ begin
  if not exists (select 1 from public.notifications where user_id = auth.uid() and kind = 'class_reply') then raise exception 'FAILED: the author hears about the reply'; end if;
end $$;
select set_config('request.jwt.claims', json_build_object('sub', (select josh from t_ids), 'role', 'authenticated')::text, true);
do $$ begin
  if exists (select 1 from public.course_threads) or exists (select 1 from public.course_replies) then raise exception 'FAILED: someone outside the class read its discussion'; end if;
end $$;

-- 3. LTI tools: staff add one and a module item launches it; students can't add tools.
select set_config('request.jwt.claims', json_build_object('sub', (select maya from t_ids), 'role', 'authenticated')::text, true);
do $$ declare tool text; m text; begin
  insert into public.lti_tools (community_id, name, client_id, login_url, launch_url) values ((select v from t where k = 'class'), 'Fluids lab', 'brazework-123', 'https://tool.example.com/login', 'https://tool.example.com/launch') returning id into tool;
  insert into public.course_modules (community_id, title, published) values ((select v from t where k = 'class'), 'Week 1', true) returning id into m;
  insert into public.course_items (module_id, community_id, kind, title, lti_tool_id) values (m, (select v from t where k = 'class'), 'lti', 'Pipe flow simulation', tool);
  begin insert into public.course_items (module_id, community_id, kind, title) values (m, (select v from t where k = 'class'), 'lti', 'No tool'); raise exception 'FAILED: an lti item with no tool';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claims', json_build_object('sub', (select ben from t_ids), 'role', 'authenticated')::text, true);
do $$ begin
  if (select count(*) from public.lti_tools) <> 1 then raise exception 'FAILED: the class reads its tools'; end if;
  begin insert into public.lti_tools (community_id, name, client_id, login_url, launch_url) values ((select v from t where k = 'class'), 'Mine', 'x', 'https://a.example.com/l', 'https://a.example.com/x'); raise exception 'FAILED: a student added a tool';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.lti_launches; raise exception 'FAILED: members read launch states';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
select 'courses-c tests: all passed';
rollback;
