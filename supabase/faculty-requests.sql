-- Step 126: professors ask for faculty status themselves, and a pilot can start at one department
-- (Linear BRA-120). Run after unsigned-reminder.sql. Additive and safe to re-run.
--
-- Until now only a school's campus admins or Brazework admins could put someone on the faculty list
-- (school_faculty, school-portal.sql), and only someone on it can start a class. A school without a
-- pilot has no admins, so every professor waited on Brazework to add them by hand.
--
-- 1. Faculty requests. A member signed in with a confirmed email at a school asks to be on its faculty
--    list: their title, optionally the department they teach in, and a link to their page on the
--    school's own site (a faculty directory or department page). One open request per person per school.
-- 2. Who decides: the school's campus admins or Brazework admins (runs_school), and for a request placed
--    in a department, that department's admins or its college's (school_role = 'admin'). Approving puts
--    the member on school_faculty, so they can start a class at once. Every request and decision stays
--    in the table, with who decided and when.
-- 3. A department pilot. A Brazework admin starts a school at one department: the school's name, a
--    college, the department, and its chair (who must have a confirmed account at the school). The chair
--    becomes that department's admin and is put on the faculty list. Nobody becomes a campus admin: the
--    campus level stays with Brazework until the school joins (set_up_school).
-- 4. school_departments(): the departments a member can pick when asking (names only).

-- ---------- 1. Requests ----------
create table if not exists public.faculty_requests (
  id bigint generated always as identity primary key,
  domain text not null check (domain ~ '^([a-z0-9-]+\.)*[a-z0-9-]+\.[a-z]{2,}$'),
  unit_id text references public.school_units (id) on delete set null,
  uid uuid not null references public.profiles (id) on delete cascade,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+$' and char_length(email) <= 254),
  name text not null default '' check (char_length(name) <= 80 and name !~ '[<>]'),
  title text not null check (char_length(btrim(title)) between 2 and 80 and title !~ '[<>]'),
  evidence_url text not null check (char_length(evidence_url) <= 300 and evidence_url ~* '^https://\S+$'),
  status text not null default 'open' check (status in ('open', 'approved', 'declined', 'withdrawn')),
  decided_by uuid references public.profiles (id) on delete set null,
  decision_note text not null default '' check (char_length(decision_note) <= 300 and decision_note !~ '[<>]'),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index if not exists faculty_requests_one_open on public.faculty_requests (domain, uid) where status = 'open';
create index if not exists faculty_requests_uid_idx on public.faculty_requests (uid);
create index if not exists faculty_requests_unit_idx on public.faculty_requests (unit_id);
create index if not exists faculty_requests_open_idx on public.faculty_requests (domain, created_at) where status = 'open';
create index if not exists faculty_requests_decided_by_fk_idx on public.faculty_requests (decided_by);

-- Whether you decide faculty requests at this school, for this department (null: the whole school).
create or replace function public.can_decide_faculty(p_domain text, p_unit text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.runs_school(p_domain)
    or (p_unit is not null and public.school_role(p_domain, p_unit) = 'admin'), false)
$$;
revoke execute on function public.can_decide_faculty(text, text) from anon, public;
grant execute on function public.can_decide_faculty(text, text) to authenticated;

alter table public.faculty_requests enable row level security;
revoke all on public.faculty_requests from anon, authenticated;
grant select on public.faculty_requests to authenticated;
drop policy if exists "your requests, or the ones you decide" on public.faculty_requests;
create policy "your requests, or the ones you decide" on public.faculty_requests for select to authenticated
  using (uid = auth.uid() or public.can_decide_faculty(domain, unit_id));
drop policy if exists "members only" on public.faculty_requests;
create policy "members only" on public.faculty_requests as restrictive for select to authenticated using ((select public.is_member()));

-- ---------- 2. Asking ----------
create or replace function public.request_faculty(p_title text, p_evidence_url text, p_unit text default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_email text := public.my_confirmed_email(); v_domain text; me public.profiles; v_id bigint;
  v_url text := btrim(coalesce(p_evidence_url, '')); v_title text := btrim(coalesce(p_title, ''));
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or v_email is null then raise exception 'Sign in with your confirmed school email first.' using errcode = '42501'; end if;
  if not public.is_school_email(v_email) then raise exception 'Ask from your school email (ending in .edu or your school''s own domain).' using errcode = 'P0001'; end if;
  select (public.school_for_host(split_part(v_email, '@', 2))).domain into v_domain;
  v_domain := coalesce(v_domain, split_part(v_email, '@', 2));
  if public.is_faculty(v_domain) then raise exception 'You''re already on your school''s faculty list.' using errcode = 'P0001'; end if;
  if char_length(v_title) not between 2 and 80 or v_title ~ '[<>]' then raise exception 'Give your title, like Associate Professor of Mechanical Engineering.' using errcode = 'P0001'; end if;
  if v_url !~* '^https://\S+$' or char_length(v_url) > 300 then raise exception 'Link to your page on your school''s site (it starts with https://).' using errcode = 'P0001'; end if;
  if p_unit is not null and not exists (select 1 from public.school_units where id = p_unit and domain = v_domain and kind = 'department') then
    raise exception 'That department isn''t at your school.' using errcode = 'P0001';
  end if;
  insert into public.faculty_requests (domain, unit_id, uid, email, name, title, evidence_url)
  values (v_domain, p_unit, me.id, v_email, left(btrim(coalesce(me.first_name, '') || ' ' || coalesce(me.last_name, '')), 80), v_title, v_url)
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'You''ve already asked. Your school''s admins or Brazework will decide soon.' using errcode = 'P0001';
end $$;

create or replace function public.withdraw_faculty_request(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.faculty_requests set status = 'withdrawn', decided_at = now()
   where id = p_id and uid = auth.uid() and status = 'open';
  if not found then raise exception 'No open request of yours here.' using errcode = 'P0001'; end if;
end $$;

-- Your latest request at your school, if any: { id, status, title, unit, note, created_at }.
create or replace function public.my_faculty_request() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', r.id, 'status', r.status, 'title', r.title, 'unit', u.name, 'note', r.decision_note, 'created_at', r.created_at)
    from public.faculty_requests r left join public.school_units u on u.id = r.unit_id
   where r.uid = auth.uid() and r.status <> 'withdrawn'
   order by r.created_at desc limit 1
$$;

-- ---------- 3. Deciding ----------
create or replace function public.decide_faculty_request(p_id bigint, p_approve boolean, p_note text default '') returns text
language plpgsql security definer set search_path = public as $$
declare r public.faculty_requests; v_note text := left(btrim(coalesce(p_note, '')), 300);
begin
  select * into r from public.faculty_requests where id = p_id for update;
  if r.id is null or r.status <> 'open' then raise exception 'This request isn''t open any more.' using errcode = 'P0001'; end if;
  if not public.can_decide_faculty(r.domain, r.unit_id) then raise exception 'Only the school''s admins for that department, or Brazework, decide this.' using errcode = '42501'; end if;
  if r.uid = auth.uid() then raise exception 'Someone else decides your own request.' using errcode = '42501'; end if;
  if v_note ~ '[<>]' then raise exception 'Leave out < and > in the note.' using errcode = 'P0001'; end if;
  if p_approve then
    insert into public.school_faculty (domain, email, name, title, added_by)
    values (r.domain, r.email, r.name, r.title, auth.uid())
    on conflict (domain, email) do update set name = excluded.name, title = excluded.title;
  end if;
  update public.faculty_requests
     set status = case when p_approve then 'approved' else 'declined' end, decided_by = auth.uid(), decision_note = v_note, decided_at = now()
   where id = p_id;
  return case when p_approve then 'approved' else 'declined' end;
end $$;

-- ---------- 4. A pilot at one department ----------
create or replace function public.start_department_pilot(p_domain text, p_school text, p_college text, p_department text, p_chair_email text) returns text
language plpgsql security definer set search_path = public as $$
declare v_domain text := lower(btrim(coalesce(p_domain, ''))); v_email text := lower(btrim(coalesce(p_chair_email, '')));
  v_uid uuid; v_college text; v_dept text; me public.profiles; them public.profiles;
begin
  if not public.is_forge_admin() then raise exception 'Brazework admins only.' using errcode = '42501'; end if;
  if v_domain !~ '^([a-z0-9-]+\.)*[a-z0-9-]+\.(edu(\.[a-z]{2})?|ac\.[a-z]{2})$' and not exists (select 1 from public.school_domains where domain = v_domain) then
    raise exception 'Use the school''s academic domain, like hartford.edu.' using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(p_school, ''))) not between 2 and 160 then raise exception 'Give the school''s name.' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_college, ''))) not between 2 and 120 then raise exception 'Give the college the department is in, like College of Engineering.' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_department, ''))) not between 2 and 120 then raise exception 'Give the department''s name.' using errcode = 'P0001'; end if;
  if not public.email_at_domain(v_email, v_domain) then raise exception 'Use the chair''s % address.', v_domain using errcode = 'P0001'; end if;
  select id into v_uid from auth.users where lower(email) = v_email and email_confirmed_at is not null;
  if v_uid is null then raise exception 'No Brazework account uses %. Ask them to sign up with it first.', v_email using errcode = 'P0001'; end if;

  insert into public.school_domains (domain, school) values (v_domain, btrim(p_school))
  on conflict (domain) do update set school = coalesce(nullif(public.school_domains.school, ''), excluded.school);

  select id into v_college from public.school_units
   where domain = v_domain and parent_id is null and lower(btrim(name)) = lower(btrim(p_college));
  if v_college is null then
    insert into public.school_units (domain, parent_id, kind, name, created_by) values (v_domain, null, 'college', btrim(p_college), auth.uid()) returning id into v_college;
  end if;
  select id into v_dept from public.school_units
   where domain = v_domain and parent_id = v_college and lower(btrim(name)) = lower(btrim(p_department));
  if v_dept is null then
    insert into public.school_units (domain, parent_id, kind, name, created_by) values (v_domain, v_college, 'department', btrim(p_department), auth.uid()) returning id into v_dept;
  end if;

  insert into public.school_admins (domain, unit_id, uid, role, added_by) values (v_domain, v_dept, v_uid, 'admin', auth.uid())
  on conflict (domain, coalesce(unit_id, ''), uid) do update set role = 'admin', added_by = excluded.added_by, added_at = now();

  select * into them from public.profiles where id = v_uid;
  insert into public.school_faculty (domain, email, name, title, added_by)
  values (v_domain, v_email, left(btrim(coalesce(them.first_name, '') || ' ' || coalesce(them.last_name, '')), 80), 'Department chair', auth.uid())
  on conflict (domain, email) do nothing;
  return v_dept;
end $$;

-- The departments at your school, to pick from when asking (names only).
create or replace function public.school_departments() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'college', c.name) order by c.name, d.name), '[]'::jsonb)
    from public.school_units d join public.school_units c on c.id = d.parent_id
   where d.kind = 'department' and d.domain = (public.my_school()->>'domain')
$$;

create or replace function public.faculty_requests_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

revoke execute on function public.request_faculty(text, text, text), public.withdraw_faculty_request(bigint), public.my_faculty_request(),
  public.decide_faculty_request(bigint, boolean, text), public.start_department_pilot(text, text, text, text, text), public.school_departments()
  from anon, public;
grant execute on function public.request_faculty(text, text, text), public.withdraw_faculty_request(bigint), public.my_faculty_request(),
  public.decide_faculty_request(bigint, boolean, text), public.start_department_pilot(text, text, text, text, text), public.school_departments()
  to authenticated;
grant execute on function public.faculty_requests_ready() to anon, authenticated;
