-- Step 147: a live workspace for each build, and a log that writes itself. Run after torch-checks.sql.
-- Additive and safe to run again.
--
-- 1. build_notes: what the people building something want remembered between sittings: the plan, what broke, what they
--    decided, what they did, and the one next step. Only the people building it read them. Never a visitor, a viewer on the
--    team or a company.
-- 2. A new kind of draft, 'progress' (tool_drafts): what happened since last time, private until its owner adds it.
--    a) It gathers itself: commits, merged pull requests and releases on the linked repo, and photos and files added to the
--       project without a word said about them. One waiting draft a project, which grows until it's decided.
--    b) A connected AI tool leaves one (save_progress), or Torch does, marked AI-assisted.
--    Adding it to the log makes one update, puts its files and links under it, and keeps its notes. Keeping it private only
--    writes the notes. Putting it away does neither, and the same work isn't offered again.
-- 3. mcp_my_build: what an AI tool reads to pick a build up where it was left.
-- 4. The number to watch: people who logged something two weeks running.

-- ---------- 1. Notes ----------
create table if not exists public.build_notes (
  id uuid primary key default gen_random_uuid(),
  project_id text not null references public.projects (id) on delete cascade,
  uid uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('plan', 'broke', 'decided', 'next', 'did')),
  body text not null check (char_length(btrim(body)) between 1 and 600),
  state text not null default 'open' check (state in ('open', 'done', 'dropped')),
  via text not null default '' check (char_length(via) <= 40 and via !~ '[<>]'),
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists build_notes_project_idx on public.build_notes (project_id, created_at desc);
create index if not exists build_notes_uid_idx on public.build_notes (uid);
-- One next step at a time.
create unique index if not exists build_notes_one_next on public.build_notes (project_id) where kind = 'next' and state = 'open';
alter table public.build_notes enable row level security;
revoke all on public.build_notes from anon, authenticated;
grant select on public.build_notes to authenticated;
drop policy if exists "the people building it" on public.build_notes;
create policy "the people building it" on public.build_notes for select to authenticated using (public.am_on_project_team(project_id));
drop policy if exists "members only" on public.build_notes;
create policy "members only" on public.build_notes as restrictive for select to authenticated using ((select public.is_member()));

-- Writes one note as the signed-in member. A new next step takes the old one's place.
create or replace function public.add_build_note(p_project text, p_kind text, p_body text, p_via text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare txt text := btrim(coalesce(p_body, '')); new_id uuid;
begin
  if auth.uid() is null or not public.is_member() or not public.am_on_project_team(p_project) then raise exception 'Only the people building this can add to it.' using errcode = '42501'; end if;
  if p_kind not in ('plan', 'broke', 'decided', 'next', 'did') then raise exception 'Not a kind of note.' using errcode = '22023'; end if;
  if char_length(txt) not between 1 and 600 then raise exception 'Keep it between 1 and 600 characters.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('build_notes:' || p_project, 0));
  if (select count(*) from public.build_notes where project_id = p_project) >= 500 then raise exception 'This build is holding 500 notes. Remove some first.' using errcode = 'P0001'; end if;
  if p_kind = 'next' then update public.build_notes set state = 'dropped', done_at = now() where project_id = p_project and kind = 'next' and state = 'open'; end if;
  insert into public.build_notes (project_id, uid, kind, body, state, via, done_at)
  values (p_project, auth.uid(), p_kind, txt, case when p_kind = 'did' then 'done' else 'open' end, left(regexp_replace(coalesce(p_via, ''), '[<>]', '', 'g'), 40), case when p_kind = 'did' then now() end)
  returning id into new_id;
  return new_id;
end $$;

-- Done, or open again. Opening a next step again puts away the one that took its place.
create or replace function public.set_build_note(p_id uuid, p_done boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare n public.build_notes;
begin
  select * into n from public.build_notes where id = p_id;
  if n.id is null or not public.am_on_project_team(n.project_id) then raise exception 'That note isn''t on one of your builds.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('build_notes:' || n.project_id, 0));
  if n.kind = 'next' and not p_done then update public.build_notes set state = 'dropped', done_at = now() where project_id = n.project_id and kind = 'next' and state = 'open' and id <> n.id; end if;
  update public.build_notes set state = case when p_done then 'done' else 'open' end, done_at = case when p_done then now() end where id = n.id;
  return true;
end $$;

-- Gone for good: whoever wrote it, or the project's owner.
create or replace function public.remove_build_note(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from public.build_notes n where n.id = p_id and public.am_on_project_team(n.project_id)
    and (n.uid = auth.uid() or public.project_role(n.project_id, auth.uid()) = 'owner');
  return found;
end $$;

-- ---------- 2. Progress drafts ----------
alter table public.tool_drafts drop constraint if exists tool_drafts_kind_check;
alter table public.tool_drafts add constraint tool_drafts_kind_check check (kind in
  ('post', 'milestone', 'project', 'project_edit', 'teammate', 'rsvp', 'join', 'invite', 'message', 'event', 'club_post', 'follow', 'progress'));

-- Up to p_max short lines out of a JSON list; anything that isn't text is left out.
create or replace function public.progress_lines(p jsonb, p_max int) returns jsonb
language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg(left(x, 600) order by o), '[]') from (
    select btrim(e #>> '{}') as x, o from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) with ordinality l(e, o)
    where jsonb_typeof(e) = 'string' and btrim(e #>> '{}') <> '' order by o limit p_max) s
$$;

-- What a tool or Torch hands in, checked as the signed-in member, who must own the project.
create or replace function public.tool_check_progress(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pid text := coalesce(public.tool_text(p, 'project_id'), ''); did text := coalesce(public.tool_text(p, 'did'), ''); nxt text := coalesce(public.tool_text(p, 'next'), '');
  broke jsonb := public.progress_lines(p->'broke', 6); decided jsonb := public.progress_lines(p->'decided', 6); plan jsonb := public.progress_lines(p->'plan', 12); ttl text;
begin
  perform public.tool_check_target(pid, null, true);
  if char_length(did) > 3000 then raise exception 'Keep what was done under 3,000 characters.' using errcode = 'P0001'; end if;
  if char_length(nxt) > 600 then raise exception 'Keep the next step under 600 characters.' using errcode = 'P0001'; end if;
  if did = '' and nxt = '' and broke = '[]' and decided = '[]' and plan = '[]' then
    raise exception 'Say at least one thing: what was done, what broke, what was decided, or the next step.' using errcode = 'P0001';
  end if;
  select title into ttl from public.projects where id = pid;
  return jsonb_build_object('project_id', pid, 'project_title', ttl, 'body', did, 'broke', broke, 'decided', decided, 'plan', plan, 'next', nxt, 'assisted', true,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('kind', 'link', 'title', left(regexp_replace(u, '^https://', ''), 200), 'url', u) order by o), '[]') from (
      select u #>> '{}' as u, o from jsonb_array_elements(case when jsonb_typeof(p->'links') = 'array' then p->'links' else '[]'::jsonb end) with ordinality l(u, o)
      where jsonb_typeof(u) = 'string' and (u #>> '{}') ~ '^https://[^\s<>"]+$' and char_length(u #>> '{}') between 12 and 400 order by o limit 8) s));
end $$;

-- Torch, in the app, leaving a draft for the member it's talking to.
create or replace function public.draft_build_progress(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare c jsonb; new_id uuid;
begin
  if auth.uid() is null or not public.is_member() then raise exception 'Log in again.' using errcode = '42501'; end if;
  c := public.tool_check_progress(p);
  if (select count(*) from public.tool_drafts where user_id = auth.uid() and status = 'waiting') >= 30 then raise exception 'You have 30 drafts waiting. Review some first.' using errcode = 'P0001'; end if;
  if (select count(*) from public.tool_drafts where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 20 then raise exception 'That''s 20 drafts this hour. Try again later.' using errcode = 'P0001'; end if;
  insert into public.tool_drafts (user_id, kind, payload, via, source) values (auth.uid(), 'progress', c, 'Torch', 'From your conversation') returning id into new_id;
  return new_id;
end $$;

-- Gathers what happened on a project since its last gathered draft was decided (14 days at most) into the one waiting draft.
-- Work from the linked repo, and the owner's own files that no update mentions. Nothing left to say clears it.
create or replace function public.gather_progress(p_project text) returns void
language plpgsql security definer set search_path = public as $$
declare pr public.projects; since timestamptz; found jsonb; k text := 'log:' || p_project || ':'; waiting uuid; gh boolean;
begin
  select * into pr from public.projects where id = p_project;
  if pr.id is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended('gather:' || p_project, 0));
  select greatest(now() - interval '14 days', max(d.decided_at)) into since from public.tool_drafts d
   where d.user_id = pr.owner_id and d.kind = 'progress' and d.status <> 'waiting' and left(d.source_key, char_length(k)) = k;
  since := coalesce(since, now() - interval '14 days');
  select coalesce(jsonb_agg(x.j order by x.at), '[]'), coalesce(bool_or(x.repo), false) into found, gh from (
    select * from (
      select e.occurred_at as at, true as repo, jsonb_build_object('kind', e.kind, 'title', e.title, 'url', e.url, 'by', e.actor, 'at', e.occurred_at) as j
        from public.build_events e where e.project_id = p_project and e.kind in ('push', 'pr_merged', 'release') and e.occurred_at > since
      union all
      select f.created_at, false, jsonb_build_object('kind', 'file', 'title', f.name, 'file', f.id, 'at', f.created_at)
        from public.project_files f where f.project_id = p_project and f.added_by = pr.owner_id and f.post_id is null and f.kind = 'file' and f.created_at > since
          -- What they put up with the project isn't news: they just did it.
          and f.created_at > pr.created_at + interval '2 minutes') a
    order by at desc limit 20) x;
  select id into waiting from public.tool_drafts where user_id = pr.owner_id and kind = 'progress' and status = 'waiting' and left(source_key, char_length(k)) = k;
  if found = '[]' then
    delete from public.tool_drafts where id = waiting;
  elsif waiting is not null then
    update public.tool_drafts set payload = payload || jsonb_build_object('items', found, 'project_title', pr.title), via = case when gh then 'GitHub' else 'Your files' end where id = waiting;
  elsif (select count(*) from public.tool_drafts where user_id = pr.owner_id and status = 'waiting') < 30 then
    insert into public.tool_drafts (user_id, kind, payload, via, source, source_key)
    values (pr.owner_id, 'progress', jsonb_build_object('project_id', p_project, 'project_title', pr.title, 'body', '', 'broke', '[]'::jsonb, 'decided', '[]'::jsonb, 'plan', '[]'::jsonb, 'next', '', 'assisted', false, 'items', found),
            case when gh then 'GitHub' else 'Your files' end, '', k || gen_random_uuid());
  end if;
end $$;

-- After work lands or files come and go (not when an update is deleted: its files were spoken for). Gathering is a kindness: if it fails, the commit or the upload still goes in.
create or replace function public.gather_progress_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid text;
begin
  for pid in select distinct project_id from changed where project_id is not null loop
    begin perform public.gather_progress(pid); exception when others then raise warning 'gather_progress: %', sqlerrm; end;
  end loop;
  return null;
end $$;
drop trigger if exists build_events_gather on public.build_events;
create trigger build_events_gather after insert on public.build_events referencing new table as changed for each statement execute function public.gather_progress_after();
drop trigger if exists project_files_gather on public.project_files;
create trigger project_files_gather after insert on public.project_files referencing new table as changed for each statement execute function public.gather_progress_after();
drop trigger if exists project_files_ungather on public.project_files;
create trigger project_files_ungather after delete on public.project_files referencing old table as changed for each statement execute function public.gather_progress_after();

-- The owner decides. p_share: one update on the build's log, with its files and links under it. Otherwise it's kept between
-- the people building it. Either way the notes they left ticked go in the workspace.
create or replace function public.approve_progress(p_id uuid, p_body text, p_notes jsonb, p_share boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d public.tool_drafts; pid text; txt text := btrim(coalesce(p_body, '')); new_id text; k text; line text; i jsonb; v text;
begin
  if auth.uid() is null then raise exception 'Log in again.' using errcode = '42501'; end if;
  select * into d from public.tool_drafts where id = p_id and user_id = auth.uid() and kind = 'progress' for update;
  if d.id is null then raise exception 'That draft isn''t yours.' using errcode = '42501'; end if;
  if d.status <> 'waiting' then raise exception 'That draft was already decided.' using errcode = 'P0001'; end if;
  pid := d.payload->>'project_id';
  perform public.tool_check_target(pid, null, true);
  v := case when d.via = 'Your files' then '' else d.via end;
  if p_share then
    if char_length(txt) not between 1 and 3000 then raise exception 'Say what you did, in up to 3,000 characters.' using errcode = 'P0001'; end if;
    insert into public.posts (author_id, body, kind, tags, project_id, via) select auth.uid(), txt, 'project', coalesce(tags[1:3], '{}'), pid, nullif(v, '') from public.projects where id = pid returning id into new_id;
    -- Marked decided first, so putting its files under the update doesn't gather them again.
    update public.tool_drafts set status = 'posted', result_id = new_id, decided_at = now(), payload = payload || jsonb_build_object('body', txt) where id = d.id;
    for i in select * from jsonb_array_elements(coalesce(d.payload->'items', '[]')) loop
      if i->>'kind' = 'file' then
        update public.project_files set post_id = new_id where id = (i->>'file')::bigint and project_id = pid and added_by = auth.uid() and post_id is null;
      elsif i->>'kind' = 'link' and (select count(*) from public.project_files where project_id = pid) < 100 then
        insert into public.project_files (project_id, kind, name, url, post_id) values (pid, 'link', i->>'title', i->>'url', new_id);
      end if;
    end loop;
  else
    update public.tool_drafts set status = 'posted', decided_at = now(), payload = payload || jsonb_build_object('body', txt) where id = d.id;
    if txt <> '' then perform public.add_build_note(pid, 'did', left(txt, 600), v); end if;
  end if;
  foreach k in array array['plan', 'broke', 'decided'] loop
    for line in select jsonb_array_elements_text(public.progress_lines(p_notes->k, 12)) loop perform public.add_build_note(pid, k, line, v); end loop;
  end loop;
  if btrim(coalesce(p_notes->>'next', '')) <> '' then perform public.add_build_note(pid, 'next', left(p_notes->>'next', 600), v); end if;
  return jsonb_build_object('url', case when new_id is null then '/projects/' || pid else '/projects/' || pid || '#log' end, 'shared', p_share, 'post', new_id);
end $$;

-- ---------- 3. What an AI tool reads and leaves ----------
create or replace function public.mcp_my_build(p_hash text, p_project text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.api_tokens := public.mcp_token_for(p_hash, 'read'); me uuid := t.user_id; pid text := nullif(btrim(coalesce(p_project, '')), ''); pr public.projects;
  notes jsonb;
begin
  if pid is null then
    select p.id into pid from public.projects p where p.owner_id = me
    order by (p.status = 'in_progress') desc, greatest(p.updated_at, (select max(created_at) from public.posts where project_id = p.id), (select max(created_at) from public.build_notes where project_id = p.id), (select max(occurred_at) from public.build_events where project_id = p.id)) desc nulls last limit 1;
    if pid is null then raise exception 'There''s no build yet. Add one first (create_project), or in Brazework.' using errcode = 'P0001'; end if;
  end if;
  select * into pr from public.projects where id = pid;
  if pr.id is null or coalesce(public.project_role(pid, me), '') not in ('owner', 'admin', 'member') then raise exception 'That isn''t one of your projects. my_projects lists them with their ids.' using errcode = 'P0001'; end if;
  select jsonb_object_agg(k, l) into notes from (select k, coalesce((select jsonb_agg(jsonb_build_object('text', n.body, 'on', n.created_at::date) order by n.created_at desc)
      from (select * from public.build_notes b where b.project_id = pid and b.kind = k and (b.state = 'open' or k = 'did') order by b.created_at desc limit 12) n), '[]') as l from unnest(array['plan', 'broke', 'decided', 'did', 'next']) k) x;
  update public.api_tokens set last_used_at = now() where id = t.id;
  return jsonb_build_object('project_id', pr.id, 'title', pr.title, 'summary', pr.summary, 'status', pr.status, 'private', pr.private, 'url', '/projects/' || pr.id,
    'can_save', pr.owner_id = me,
    'next_step', notes->'next'->0->>'text', 'plan', notes->'plan', 'still_broken', notes->'broke', 'decided', notes->'decided', 'kept_private', notes->'did',
    'log', coalesce((select jsonb_agg(jsonb_build_object('on', x.created_at::date, 'text', left(x.body, 500)) order by x.created_at desc) from (select * from public.posts where project_id = pid and status = 'visible' order by created_at desc limit 6) x), '[]'),
    'landed', coalesce((select jsonb_agg(jsonb_build_object('on', x.occurred_at::date, 'text', x.title, 'url', x.url) order by x.occurred_at desc) from (select * from public.build_events where project_id = pid and kind in ('push', 'pr_merged', 'release') order by occurred_at desc limit 8) x), '[]'),
    'milestones', coalesce((select jsonb_agg(jsonb_build_object('title', x.title, 'status', x.status) order by x.created_at desc) from (select * from public.milestones where project_id = pid and status in ('draft', 'logged', 'pending', 'verified') and (owner_id = me or status = 'verified') order by created_at desc limit 10) x), '[]'),
    'waiting_drafts', (select count(*) from public.tool_drafts where user_id = me and status = 'waiting' and payload->>'project_id' = pid));
end $$;

create or replace function public.mcp_save_progress(p_hash text, p_payload jsonb, p_source text default '', p_source_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.api_tokens := public.mcp_token_for(p_hash, 'draft'); r jsonb;
begin
  perform set_config('request.jwt.claim.sub', t.user_id::text, true);
  -- 'log:' keys are the gathered drafts' own.
  r := public.tool_save_draft(t, 'progress', public.tool_action_check('progress', p_payload), p_source, case when p_source_key ilike 'log:%' then 'tool-' || p_source_key else p_source_key end)
    || jsonb_build_object('project_id', p_payload->>'project_id', 'review_url', '/projects/' || (p_payload->>'project_id') || '#drafts');
  perform set_config('request.jwt.claim.sub', '', true);
  return r;
end $$;

-- ---------- 4. The number to watch ----------
-- People who logged something (an update on a build, or a result) in the last 7 days, in the 7 before, and in both.
create or replace function public.admin_two_weeks() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_forge_admin() then raise exception 'Brazework admins only.' using errcode = '42501'; end if;
  return (with logged as (
      select author_id as uid, created_at from public.posts where project_id is not null and status = 'visible' and created_at > now() - interval '14 days'
      union all select owner_id, created_at from public.milestones where created_at > now() - interval '14 days'),
    w as (select uid, bool_or(created_at > now() - interval '7 days') as this_week, bool_or(created_at <= now() - interval '7 days') as last_week from logged where uid is not null group by uid)
    select jsonb_build_object('this_week', count(*) filter (where this_week), 'last_week', count(*) filter (where last_week), 'both', count(*) filter (where this_week and last_week)) from w);
end $$;

create or replace function public.build_workspace_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

revoke execute on function public.add_build_note(text, text, text, text), public.set_build_note(uuid, boolean), public.remove_build_note(uuid), public.progress_lines(jsonb, int), public.tool_check_progress(jsonb),
  public.draft_build_progress(jsonb), public.gather_progress(text), public.gather_progress_after(), public.approve_progress(uuid, text, jsonb, boolean), public.admin_two_weeks(), public.build_workspace_ready() from public, anon, authenticated;
grant execute on function public.add_build_note(text, text, text, text), public.set_build_note(uuid, boolean), public.remove_build_note(uuid), public.draft_build_progress(jsonb),
  public.approve_progress(uuid, text, jsonb, boolean), public.admin_two_weeks(), public.build_workspace_ready() to authenticated;
revoke execute on function public.mcp_my_build(text, text), public.mcp_save_progress(text, jsonb, text, text) from public;
grant execute on function public.mcp_my_build(text, text), public.mcp_save_progress(text, jsonb, text, text) to anon, authenticated;
