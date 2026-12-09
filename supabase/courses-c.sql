-- Brazework Courses, phase C: what a campus needs to switch (docs/strategy.md, "Brazework Courses").
-- Run after courses-b.sql. Additive and safe to re-run.
--
-- 1. Discussions: threads in a course (optionally under a module) and their replies. Everyone in the
--    class reads and writes; the author or the course's staff remove; staff pin. The thread's author
--    hears about replies.
-- 2. Roster sync from the student information system (OneRoster 1.1 CSV): the school's admins send
--    classes with their teacher and students by email. A class whose teacher already has a confirmed
--    account is created (or updated) at once, owned by them; the rest wait in roster_pending and are
--    created when that teacher signs in (sync_my_classes). Every teacher goes on the faculty list.
-- 3. LTI 1.3: tools a class's staff register (a publisher's homework, a simulation), launched from a
--    module item of kind 'lti'. Brazework is the platform: it signs the launch (web/src/lib/lti.ts).

-- ---------- 1. Discussions ----------
create table if not exists public.course_threads (
  id text primary key default gen_random_uuid()::text,
  community_id text not null references public.communities (id) on delete cascade,
  module_id text references public.course_modules (id) on delete set null,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  pinned boolean not null default false,
  reply_count integer not null default 0,
  last_reply_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists course_threads_class_idx on public.course_threads (community_id, pinned desc, created_at desc);
create index if not exists course_threads_module_idx on public.course_threads (module_id);
create index if not exists course_threads_author_idx on public.course_threads (author_id);

create table if not exists public.course_replies (
  id text primary key default gen_random_uuid()::text,
  thread_id text not null references public.course_threads (id) on delete cascade,
  community_id text not null references public.communities (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  created_at timestamptz not null default now()
);
create index if not exists course_replies_thread_idx on public.course_replies (thread_id, created_at);
create index if not exists course_replies_class_idx on public.course_replies (community_id);
create index if not exists course_replies_author_idx on public.course_replies (author_id);

alter table public.course_threads enable row level security;
alter table public.course_replies enable row level security;
revoke all on public.course_threads, public.course_replies from anon, authenticated;
grant select, insert, delete on public.course_threads, public.course_replies to authenticated;
grant update (pinned) on public.course_threads to authenticated;

drop policy if exists "the class reads threads" on public.course_threads;
create policy "the class reads threads" on public.course_threads for select to authenticated using (public.in_course(community_id));
drop policy if exists "the class starts threads" on public.course_threads;
create policy "the class starts threads" on public.course_threads for insert to authenticated
  with check (public.in_course(community_id) and author_id = auth.uid() and pinned = false
    and (module_id is null or exists (select 1 from public.course_modules m where m.id = module_id and m.community_id = course_threads.community_id)));
drop policy if exists "staff pin threads" on public.course_threads;
create policy "staff pin threads" on public.course_threads for update to authenticated
  using (public.is_course_staff(community_id)) with check (public.is_course_staff(community_id));
drop policy if exists "author or staff remove threads" on public.course_threads;
create policy "author or staff remove threads" on public.course_threads for delete to authenticated
  using (author_id = auth.uid() or public.is_course_staff(community_id));

drop policy if exists "the class reads replies" on public.course_replies;
create policy "the class reads replies" on public.course_replies for select to authenticated using (public.in_course(community_id));
drop policy if exists "the class replies" on public.course_replies;
create policy "the class replies" on public.course_replies for insert to authenticated
  with check (public.in_course(community_id) and author_id = auth.uid()
    and exists (select 1 from public.course_threads t where t.id = thread_id and t.community_id = course_replies.community_id));
drop policy if exists "author or staff remove replies" on public.course_replies;
create policy "author or staff remove replies" on public.course_replies for delete to authenticated
  using (author_id = auth.uid() or public.is_course_staff(community_id));

-- Reply counts, and the thread's author hears about each reply (not their own).
create or replace function public.course_replies_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.course_threads; me public.profiles; c public.communities;
begin
  if tg_op = 'DELETE' then
    update public.course_threads set reply_count = greatest(reply_count - 1, 0) where id = old.thread_id;
    return old;
  end if;
  update public.course_threads set reply_count = reply_count + 1, last_reply_at = new.created_at where id = new.thread_id returning * into t;
  if t.author_id is distinct from new.author_id then
    select * into me from public.profiles where id = new.author_id;
    select * into c from public.communities where id = new.community_id;
    insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, community_id, community_name, snippet)
    values (t.author_id, me.id, coalesce(me.first_name, ''), coalesce(me.last_name, ''), 'class_reply', c.id, c.name, left(t.title, 200));
  end if;
  return new;
end $$;
drop trigger if exists course_replies_after on public.course_replies;
create trigger course_replies_after after insert or delete on public.course_replies
  for each row execute function public.course_replies_after();

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'like', 'comment', 'follow', 'connect_request', 'connect_accepted', 'community_request', 'community_approved',
  'milestone_request', 'milestone_verified', 'milestone_declined', 'mention', 'company_view', 'proof_shared',
  'class_announcement', 'assignment_posted', 'grade_released', 'class_reply'));

-- ---------- 2. Roster sync (OneRoster) ----------
create table if not exists public.roster_pending (
  domain text not null,
  sourced_id text not null check (char_length(sourced_id) between 1 and 120),
  course text not null,
  title text not null,
  term text not null,
  teacher_email text not null check (teacher_email ~ '^[^@\s]+@[^@\s]+$'),
  students text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (domain, sourced_id)
);
create index if not exists roster_pending_teacher_idx on public.roster_pending (teacher_email);
alter table public.roster_pending enable row level security;
revoke all on public.roster_pending from anon, authenticated;
grant select on public.roster_pending to authenticated;
drop policy if exists "the school's admins read pending classes" on public.roster_pending;
create policy "the school's admins read pending classes" on public.roster_pending for select to authenticated using (public.runs_school(domain));

-- Which class a OneRoster class became, so the next sync updates it instead of making another.
alter table public.communities add column if not exists source_id text;
create unique index if not exists communities_source_idx on public.communities (school_domain, source_id) where source_id is not null;

-- Makes (or updates) one synced class for a teacher who has a confirmed account. Internal.
create or replace function public.roster_class_upsert(p_domain text, p_sourced text, p_course text, p_title text, p_term text, p_teacher uuid, p_students text[])
returns text language plpgsql security definer set search_path = public as $$
declare cid text; t public.profiles; e text;
begin
  select id into cid from public.communities where school_domain = p_domain and source_id = p_sourced;
  select * into t from public.profiles where id = p_teacher;
  if cid is null then
    insert into public.communities (name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain, course, term, source_id)
    values (left(p_course || ' · ' || p_title, 60), '', '', 'class', 'approval', '{}', '', p_teacher, trim(t.first_name || ' ' || t.last_name), p_domain, p_course, p_term, p_sourced)
    returning id into cid;
  else
    update public.communities set name = left(p_course || ' · ' || p_title, 60), course = p_course, term = p_term where id = cid;
  end if;
  insert into public.community_members (community_id, uid, role) values (cid, p_teacher, 'owner')
  on conflict (community_id, uid) do update set role = 'owner';
  foreach e in array coalesce(p_students, '{}') loop
    insert into public.class_roster (community_id, email) values (cid, lower(e)) on conflict do nothing;
  end loop;
  insert into public.community_members (community_id, uid, role)
  select cid, u.id, 'member' from public.class_roster r join auth.users u on lower(u.email) = r.email and u.email_confirmed_at is not null
    join public.profiles p on p.id = u.id
   where r.community_id = cid and u.id <> p_teacher and not public.is_banned(cid, u.id)
  on conflict do nothing;
  return cid;
end $$;
revoke execute on function public.roster_class_upsert(text, text, text, text, text, uuid, text[]) from anon, public, authenticated;

-- The school's admins send the term's classes: [{ "sourced_id", "course", "title", "term",
-- "teacher_email", "students": ["..."] }]. Returns how many were made now and how many wait for their
-- teacher to sign in.
create or replace function public.sync_roster(p_domain text, p_classes jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d text := lower(btrim(p_domain)); c jsonb; teacher uuid; n_now int := 0; n_wait int := 0; v_course text; v_term text; v_email text; v_students text[];
begin
  if not public.runs_school(d) then raise exception 'Only the school''s Brazework admins sync rosters.' using errcode = '42501'; end if;
  if jsonb_typeof(p_classes) <> 'array' or jsonb_array_length(p_classes) > 2000 then raise exception 'Send up to 2,000 classes at a time.' using errcode = 'P0001'; end if;
  for c in select * from jsonb_array_elements(p_classes) loop
    v_course := upper(btrim(coalesce(c->>'course', '')));
    v_term := btrim(coalesce(c->>'term', ''));
    v_email := lower(btrim(coalesce(c->>'teacher_email', '')));
    if coalesce(c->>'sourced_id', '') = '' or v_course = '' or coalesce(btrim(c->>'title'), '') = '' or v_email !~ '^[^@\s]+@[^@\s]+$' then continue; end if;
    select coalesce(array_agg(lower(btrim(x))), '{}') into v_students from jsonb_array_elements_text(coalesce(c->'students', '[]'::jsonb)) x where btrim(x) ~ '^[^@\s]+@[^@\s]+$';
    insert into public.school_faculty (domain, email, added_by) values (d, v_email, auth.uid()) on conflict do nothing;
    select u.id into teacher from auth.users u join public.profiles p on p.id = u.id where lower(u.email) = v_email and u.email_confirmed_at is not null;
    if teacher is not null then
      perform public.roster_class_upsert(d, c->>'sourced_id', left(v_course, 12), left(btrim(c->>'title'), 44), left(v_term, 20), teacher, v_students);
      delete from public.roster_pending where domain = d and sourced_id = c->>'sourced_id';
      n_now := n_now + 1;
    else
      insert into public.roster_pending (domain, sourced_id, course, title, term, teacher_email, students, updated_at)
      values (d, c->>'sourced_id', left(v_course, 12), left(btrim(c->>'title'), 44), left(v_term, 20), v_email, v_students, now())
      on conflict (domain, sourced_id) do update set course = excluded.course, title = excluded.title, term = excluded.term,
        teacher_email = excluded.teacher_email, students = excluded.students, updated_at = now();
      n_wait := n_wait + 1;
    end if;
  end loop;
  return jsonb_build_object('created', n_now, 'waiting', n_wait);
end $$;
revoke execute on function public.sync_roster(text, jsonb) from anon, public;
grant execute on function public.sync_roster(text, jsonb) to authenticated;

-- A teacher's pending classes become theirs when they sign in (called by Your school, with
-- sync_my_classes). Returns how many.
create or replace function public.claim_pending_classes() returns integer
language plpgsql security definer set search_path = public as $$
declare e text := public.my_confirmed_email(); r public.roster_pending; n int := 0;
begin
  if e is null or not exists (select 1 from public.profiles where id = auth.uid()) then return 0; end if;
  for r in select * from public.roster_pending where teacher_email = e loop
    perform public.roster_class_upsert(r.domain, r.sourced_id, r.course, r.title, r.term, auth.uid(), r.students);
    delete from public.roster_pending where domain = r.domain and sourced_id = r.sourced_id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.claim_pending_classes() from anon, public;
grant execute on function public.claim_pending_classes() to authenticated;

-- ---------- 3. LTI 1.3 tools ----------
create table if not exists public.lti_tools (
  id text primary key default gen_random_uuid()::text,
  community_id text not null references public.communities (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  client_id text not null check (char_length(client_id) between 1 and 200),
  deployment_id text not null default gen_random_uuid()::text,
  login_url text not null check (login_url ~* '^https://\S+$' and char_length(login_url) <= 500),
  launch_url text not null check (launch_url ~* '^https://\S+$' and char_length(launch_url) <= 500),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists lti_tools_class_idx on public.lti_tools (community_id);
create index if not exists lti_tools_created_by_idx on public.lti_tools (created_by);
alter table public.lti_tools enable row level security;
revoke all on public.lti_tools from anon, authenticated;
grant select, insert, delete on public.lti_tools to authenticated;
drop policy if exists "the class reads its tools" on public.lti_tools;
create policy "the class reads its tools" on public.lti_tools for select to authenticated using (public.in_course(community_id));
drop policy if exists "staff add tools" on public.lti_tools;
create policy "staff add tools" on public.lti_tools for insert to authenticated with check (public.is_course_staff(community_id));
drop policy if exists "staff remove tools" on public.lti_tools;
create policy "staff remove tools" on public.lti_tools for delete to authenticated using (public.is_course_staff(community_id));

-- A module item can launch a tool.
alter table public.course_items add column if not exists lti_tool_id text references public.lti_tools (id) on delete cascade;
create index if not exists course_items_lti_idx on public.course_items (lti_tool_id);
alter table public.course_items drop constraint if exists course_items_kind_check;
alter table public.course_items add constraint course_items_kind_check check (kind in ('page', 'link', 'file', 'lti'));
alter table public.course_items drop constraint if exists course_items_shape;
alter table public.course_items add constraint course_items_shape check (
  (kind = 'page' and url is null and path is null and lti_tool_id is null)
  or (kind = 'link' and url is not null and path is null and lti_tool_id is null)
  or (kind = 'file' and url is null and lti_tool_id is null and path is not null and path ~ ('^' || community_id || '/materials/[A-Za-z0-9-]{8,64}\.[a-z0-9_]{1,10}$'))
  or (kind = 'lti' and lti_tool_id is not null and path is null and (url is null or url ~* '^https://\S+$')));

-- One-time launch states (OIDC third-party login): the tool sends back state and nonce; a launch is
-- good once, for ten minutes.
create table if not exists public.lti_launches (
  state text primary key,
  nonce text not null,
  item_id text not null references public.course_items (id) on delete cascade,
  uid uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists lti_launches_item_idx on public.lti_launches (item_id);
create index if not exists lti_launches_uid_idx on public.lti_launches (uid);
alter table public.lti_launches enable row level security;
revoke all on public.lti_launches from anon, authenticated;   -- only the server (service role) touches it

-- ---------- Members only ----------
do $$ declare t text; begin
  foreach t in array array['course_threads', 'course_replies', 'roster_pending', 'lti_tools'] loop
    execute format('drop policy if exists "members only" on public.%I', t);
    execute format('create policy "members only" on public.%I as restrictive for select to authenticated using ((select public.is_member()))', t);
  end loop;
end $$;

create or replace function public.courses_c_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.courses_c_ready() to anon, authenticated;
