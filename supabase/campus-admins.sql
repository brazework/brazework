-- Step 111: campus admins (Linear BRA-7, part 1 of 2: structure, roles and scope).
-- A school is organized as campus → colleges → departments, and each level has its own admins:
--   - campus admin       everything at the school (today's official school admins become these)
--   - college admin      their college and its departments (the dean's office)
--   - department admin   their department
--   - view-only          sees what an admin at that level sees, changes nothing
-- Delegation only goes down: you add admins only below your own level, and view-only people at your
-- level or below. Only Brazework admins set up a school's first campus admin (set_up_school()).
-- Admins only see what's inside their scope: classes and clubs are placed in a college or department,
-- and anything not placed yet is visible to campus admins only. A dean sees students only through
-- the clubs and classes placed in their college; the full student list stays with the campus.
-- Part 2 (verification routing to the dean, reminders, the new badge) builds on these tables.
-- Additive and safe to re-run.

-- ---------- 1. Colleges and departments ----------
create table if not exists public.school_units (
  id text primary key default gen_random_uuid()::text,
  domain text not null check (domain ~ '^([a-z0-9-]+\.)*[a-z0-9-]+\.[a-z]{2,}$'),
  -- A college has no parent; a department's parent is a college of the same school.
  parent_id text references public.school_units (id) on delete cascade,
  kind text not null check (kind in ('college', 'department')),
  name text not null check (char_length(btrim(name)) between 2 and 120 and name !~ '[<>]'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'college') = (parent_id is null))
);
create unique index if not exists school_units_name_idx on public.school_units (domain, coalesce(parent_id, ''), lower(btrim(name)));
create index if not exists school_units_parent_idx on public.school_units (parent_id);
create index if not exists school_units_created_by_fk_idx on public.school_units (created_by);

-- ---------- 2. Who runs what ----------
-- unit_id null means the campus level.
create table if not exists public.school_admins (
  domain text not null check (domain ~ '^([a-z0-9-]+\.)*[a-z0-9-]+\.[a-z]{2,}$'),
  unit_id text references public.school_units (id) on delete cascade,
  uid uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('admin', 'viewer')),
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now()
);
create unique index if not exists school_admins_one_idx on public.school_admins (domain, coalesce(unit_id, ''), uid);
create index if not exists school_admins_uid_idx on public.school_admins (uid);
create index if not exists school_admins_unit_idx on public.school_admins (unit_id);
create index if not exists school_admins_added_by_fk_idx on public.school_admins (added_by);

-- Today's official school admins become campus admins, so nobody loses anything.
insert into public.school_admins (domain, unit_id, uid, role)
select o.domain, null, a.uid, 'admin'
  from public.organizations o join public.organization_admins a on a.org_id = o.id
 where o.type = 'school' and o.official and o.domain is not null
on conflict do nothing;

-- Anyone added to an official school's organization account later (set_up_school, or the demo
-- school's setup) is a campus admin too, so the two lists can't drift apart.
create or replace function public.school_org_admin_mirror() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.school_admins (domain, unit_id, uid, role)
  select o.domain, null, new.uid, 'admin' from public.organizations o
   where o.id = new.org_id and o.type = 'school' and o.official and o.domain is not null
  on conflict (domain, coalesce(unit_id, ''), uid) do update set role = 'admin';
  return new;
end $$;
drop trigger if exists school_org_admin_mirror on public.organization_admins;
create trigger school_org_admin_mirror after insert on public.organization_admins
  for each row execute function public.school_org_admin_mirror();

-- ---------- 3. Your role at a level ----------
-- Your role at a unit (or at the campus when p_unit is null): the strongest role you hold at that
-- level or above it. Brazework admins count as admins everywhere.
create or replace function public.school_role(p_domain text, p_unit text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when public.is_forge_admin() then 'admin'
    else (select a.role from public.school_admins a
           where a.domain = lower(p_domain) and a.uid = auth.uid()
             and (a.unit_id is null
                  or a.unit_id = p_unit
                  or a.unit_id = (select u.parent_id from public.school_units u where u.id = p_unit))
           order by (a.role = 'admin') desc limit 1)
  end
$$;
revoke execute on function public.school_role(text, text) from anon, public;
grant execute on function public.school_role(text, text) to authenticated;

-- Whether you hold any role at the school at all (campus, college or department).
create or replace function public.is_school_staff(p_domain text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_forge_admin() or exists (select 1 from public.school_admins where domain = lower(p_domain) and uid = auth.uid())
$$;
revoke execute on function public.is_school_staff(text) from anon, public;
grant execute on function public.is_school_staff(text) to authenticated;

-- Speaking for the school (deciding club links, the faculty list, the campus numbers) is now a campus
-- admin's job. Same callers, same answer for everyone who had it: the backfill above made every
-- official school admin a campus admin. View-only people and deans don't get it.
create or replace function public.speaks_for_school(p_domain text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.school_admins a
      join public.organizations o on o.domain = a.domain and o.type = 'school' and o.official and o.verification_status = 'verified'
     where a.domain = lower(p_domain) and a.unit_id is null and a.role = 'admin' and a.uid = auth.uid())
$$;
revoke execute on function public.speaks_for_school(text) from anon, public;
grant execute on function public.speaks_for_school(text) to authenticated;

-- Brazework admins set up a school (unchanged), and the person they name is its first campus admin.
create or replace function public.set_up_school(p_name text, p_domain text, p_admin_email text) returns text
language plpgsql security definer set search_path = public as $$
declare v_domain text := lower(btrim(coalesce(p_domain, ''))); v_org text; v_uid uuid;
begin
  if not public.is_forge_admin() then raise exception 'Brazework admins only.' using errcode = '42501'; end if;
  if v_domain !~ '^([a-z0-9-]+\.)*[a-z0-9-]+\.(edu(\.[a-z]{2})?|ac\.[a-z]{2})$' then raise exception 'Use the school''s academic domain, like hartford.edu.' using errcode = 'P0001'; end if;
  select id into v_uid from auth.users where lower(email) = lower(btrim(p_admin_email));
  if v_uid is null then raise exception 'No Brazework account uses %. Ask them to sign up first.', p_admin_email using errcode = 'P0001'; end if;
  select id into v_org from public.organizations where domain = v_domain;
  if v_org is null then
    insert into public.organizations (type, name, domain, official, created_by) values ('school', btrim(p_name), v_domain, true, auth.uid()) returning id into v_org;
  else
    update public.organizations set type = 'school', official = true, verification_status = 'verified', name = coalesce(nullif(btrim(p_name), ''), name) where id = v_org;
  end if;
  insert into public.organization_admins (org_id, uid) values (v_org, v_uid) on conflict do nothing;
  insert into public.school_admins (domain, unit_id, uid, role, added_by) values (v_domain, null, v_uid, 'admin', auth.uid())
  on conflict (domain, coalesce(unit_id, ''), uid) do update set role = 'admin';
  return v_org;
end $$;
revoke execute on function public.set_up_school(text, text, text) from anon, public;
grant execute on function public.set_up_school(text, text, text) to authenticated;

-- ---------- 4. Who sees the structure ----------
alter table public.school_units enable row level security;
alter table public.school_admins enable row level security;
revoke all on public.school_units, public.school_admins from anon, authenticated;
grant select on public.school_units, public.school_admins to authenticated;

-- A unit is seen by whoever holds a role at it or above it (a dean sees their college and its
-- departments, never another college).
drop policy if exists "units in your scope" on public.school_units;
create policy "units in your scope" on public.school_units for select to authenticated
  using (public.school_role(domain, id) is not null);
-- Admins at a level are seen by whoever holds a role at that level or above, and you see your own.
drop policy if exists "admins in your scope" on public.school_admins;
create policy "admins in your scope" on public.school_admins for select to authenticated
  using (uid = auth.uid() or public.school_role(domain, unit_id) is not null);
drop policy if exists "members only" on public.school_units;
create policy "members only" on public.school_units as restrictive for select to authenticated using ((select public.is_member()));
drop policy if exists "members only" on public.school_admins;
create policy "members only" on public.school_admins as restrictive for select to authenticated using ((select public.is_member()));

-- ---------- 5. Building the structure ----------
-- Campus admins add colleges; college admins (or campus admins) add departments to a college.
create or replace function public.add_school_unit(p_domain text, p_parent text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare v_domain text := lower(btrim(coalesce(p_domain, ''))); v_parent public.school_units; v_id text;
begin
  if p_parent is null then
    if public.school_role(v_domain, null) is distinct from 'admin' then raise exception 'Only a campus admin can add a college.' using errcode = '42501'; end if;
  else
    select * into v_parent from public.school_units where id = p_parent and domain = v_domain;
    if v_parent.id is null then raise exception 'That college isn''t at this school.' using errcode = 'P0001'; end if;
    if v_parent.kind <> 'college' then raise exception 'Departments go under a college.' using errcode = 'P0001'; end if;
    if public.school_role(v_domain, v_parent.id) is distinct from 'admin' then raise exception 'Only that college''s admins or a campus admin can add a department.' using errcode = '42501'; end if;
  end if;
  insert into public.school_units (domain, parent_id, kind, name, created_by)
  values (v_domain, p_parent, case when p_parent is null then 'college' else 'department' end, btrim(p_name), auth.uid())
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'There''s already one called %.', btrim(p_name) using errcode = 'P0001';
end $$;
revoke execute on function public.add_school_unit(text, text, text) from anon, public;
grant execute on function public.add_school_unit(text, text, text) to authenticated;

-- Renaming or removing a unit takes the same rights as adding it. Removing a college removes its
-- departments and their admins; anything placed there goes back to the campus.
create or replace function public.can_shape_unit(p_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select public.school_role(u.domain, u.parent_id) = 'admin' from public.school_units u where u.id = p_id), false)
$$;
revoke execute on function public.can_shape_unit(text) from anon, public;
grant execute on function public.can_shape_unit(text) to authenticated;

create or replace function public.rename_school_unit(p_id text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.can_shape_unit(p_id) then raise exception 'Only the admins above it can rename this.' using errcode = '42501'; end if;
  update public.school_units set name = btrim(p_name) where id = p_id;
exception when unique_violation then
  raise exception 'There''s already one called %.', btrim(p_name) using errcode = 'P0001';
end $$;
revoke execute on function public.rename_school_unit(text, text) from anon, public;
grant execute on function public.rename_school_unit(text, text) to authenticated;

create or replace function public.remove_school_unit(p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.can_shape_unit(p_id) then raise exception 'Only the admins above it can remove this.' using errcode = '42501'; end if;
  delete from public.school_units where id = p_id;
end $$;
revoke execute on function public.remove_school_unit(text) from anon, public;
grant execute on function public.remove_school_unit(text) to authenticated;

-- ---------- 6. Adding and removing people ----------
-- Whether you may give p_role at p_unit (null = campus): an admin only below your own level, view-only
-- at your level or below. The campus's own admins come from Brazework.
create or replace function public.can_grant_school_role(p_domain text, p_unit text, p_role text) returns boolean
language sql stable security definer set search_path = public as $$
  -- coalesce: no role at all is a plain no, never a null that an IF would skip past.
  select coalesce(case
    when public.is_forge_admin() then true
    when p_role = 'viewer' then public.school_role(p_domain, p_unit) = 'admin'
    when p_role = 'admin' and p_unit is null then false
    when p_role = 'admin' then (
      select public.school_role(u.domain, u.parent_id) = 'admin' from public.school_units u where u.id = p_unit and u.domain = lower(p_domain))
    else false
  end, false)
$$;
revoke execute on function public.can_grant_school_role(text, text, text) from anon, public;
grant execute on function public.can_grant_school_role(text, text, text) to authenticated;

-- Add someone by email. They need a Brazework account with a confirmed address at the school.
create or replace function public.add_school_admin(p_domain text, p_unit text, p_email text, p_role text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_domain text := lower(btrim(coalesce(p_domain, ''))); v_uid uuid; v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if p_role not in ('admin', 'viewer') then raise exception 'Pick admin or view-only.' using errcode = 'P0001'; end if;
  if p_unit is not null and not exists (select 1 from public.school_units where id = p_unit and domain = v_domain) then
    raise exception 'That college or department isn''t at this school.' using errcode = 'P0001';
  end if;
  if not public.can_grant_school_role(v_domain, p_unit, p_role) then
    raise exception '%', case when p_role = 'admin' and p_unit is null then 'Brazework sets up campus admins. Get in touch to add one.'
                              when p_role = 'admin' then 'You can only add admins below your own level.'
                              else 'You can only add people at your level or below.' end using errcode = '42501';
  end if;
  if not public.is_forge_admin() and not public.email_at_domain(v_email, v_domain) then
    raise exception 'Use their % address.', v_domain using errcode = 'P0001';
  end if;
  select id into v_uid from auth.users where lower(email) = v_email and email_confirmed_at is not null;
  if v_uid is null then raise exception 'No Brazework account uses %. Ask them to sign up with it first.', v_email using errcode = 'P0001'; end if;
  insert into public.school_admins (domain, unit_id, uid, role, added_by) values (v_domain, p_unit, v_uid, p_role, auth.uid())
  on conflict (domain, coalesce(unit_id, ''), uid) do update set role = excluded.role, added_by = excluded.added_by, added_at = now();
  return v_uid;
end $$;
revoke execute on function public.add_school_admin(text, text, text, text) from anon, public;
grant execute on function public.add_school_admin(text, text, text, text) to authenticated;

-- Remove someone: whoever could have added them, or they step down themselves.
create or replace function public.remove_school_admin(p_domain text, p_unit text, p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_domain text := lower(btrim(coalesce(p_domain, ''))); v_role text;
begin
  select role into v_role from public.school_admins where domain = v_domain and unit_id is not distinct from p_unit and uid = p_uid;
  if v_role is null then return; end if;
  if p_uid <> auth.uid() and not public.can_grant_school_role(v_domain, p_unit, v_role) then
    raise exception 'Only someone above them can remove them.' using errcode = '42501';
  end if;
  delete from public.school_admins where domain = v_domain and unit_id is not distinct from p_unit and uid = p_uid;
  -- A campus admin also leaves the school's organization account, which only campus admins hold.
  if p_unit is null and v_role = 'admin' then
    delete from public.organization_admins a using public.organizations o
     where a.org_id = o.id and o.type = 'school' and o.domain = v_domain and a.uid = p_uid;
  end if;
end $$;
revoke execute on function public.remove_school_admin(text, text, uuid) from anon, public;
grant execute on function public.remove_school_admin(text, text, uuid) to authenticated;

-- The people in your scope, with the level they're at.
create or replace function public.school_admin_list(p_domain text)
returns table (unit_id text, uid uuid, first_name text, last_name text, email text, role text, added_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.unit_id, a.uid, p.first_name, p.last_name, u.email::text, a.role, a.added_at
    from public.school_admins a
    join public.profiles p on p.id = a.uid
    join auth.users u on u.id = a.uid
   where a.domain = lower(p_domain) and public.school_role(a.domain, a.unit_id) is not null
   order by a.unit_id nulls first, (a.role = 'admin') desc, p.first_name, p.last_name
$$;
revoke execute on function public.school_admin_list(text) from anon, public;
grant execute on function public.school_admin_list(text) to authenticated;

-- ---------- 7. Placing classes and clubs ----------
alter table public.communities add column if not exists unit_id text references public.school_units (id) on delete set null;
create index if not exists communities_unit_idx on public.communities (unit_id) where unit_id is not null;
alter table public.club_school_links add column if not exists unit_id text references public.school_units (id) on delete set null;
create index if not exists club_school_links_unit_idx on public.club_school_links (unit_id) where unit_id is not null;

-- Moving something takes admin rights where it is now (the campus, if it isn't placed) and where it's going.
create or replace function public.can_move_in_school(p_domain text, p_from text, p_to text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.school_role(p_domain, p_from) = 'admin'
     and (p_to is null or (exists (select 1 from public.school_units where id = p_to and domain = lower(p_domain))
                           and public.school_role(p_domain, p_to) = 'admin')), false)
$$;
revoke execute on function public.can_move_in_school(text, text, text) from anon, public;
grant execute on function public.can_move_in_school(text, text, text) to authenticated;

-- A class's placement can only change through place_class(): its professor can still edit the rest.
create or replace function public.communities_unit_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.unit_id is distinct from old.unit_id and coalesce(current_setting('brazework.placing', true), '') <> 'on' then
    raise exception 'A school admin places classes in a college or department.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists communities_unit_guard on public.communities;
create trigger communities_unit_guard before update of unit_id on public.communities
  for each row execute function public.communities_unit_guard();
create or replace function public.communities_unit_insert_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.unit_id := null;  -- placed later, by the school
  return new;
end $$;
drop trigger if exists communities_unit_insert_guard on public.communities;
create trigger communities_unit_insert_guard before insert on public.communities
  for each row when (new.unit_id is not null) execute function public.communities_unit_insert_guard();

create or replace function public.place_class(p_cid text, p_unit text) returns void
language plpgsql security definer set search_path = public as $$
declare v public.communities;
begin
  select * into v from public.communities where id = p_cid and type = 'class';
  if v.id is null or v.school_domain is null then raise exception 'That class isn''t at a school.' using errcode = 'P0001'; end if;
  if not public.can_move_in_school(v.school_domain, v.unit_id, p_unit) then
    raise exception 'You can only place classes within your own college or department.' using errcode = '42501';
  end if;
  perform set_config('brazework.placing', 'on', true);
  update public.communities set unit_id = p_unit where id = p_cid;
  perform set_config('brazework.placing', '', true);
end $$;
revoke execute on function public.place_class(text, text) from anon, public;
grant execute on function public.place_class(text, text) to authenticated;

create or replace function public.place_club(p_cid text, p_unit text) returns void
language plpgsql security definer set search_path = public as $$
declare v public.club_school_links;
begin
  select * into v from public.club_school_links where community_id = p_cid;
  if v.community_id is null then raise exception 'That club hasn''t asked to be listed under a school.' using errcode = 'P0001'; end if;
  if not public.can_move_in_school(v.school_domain, v.unit_id, p_unit) then
    raise exception 'You can only place clubs within your own college or department.' using errcode = '42501';
  end if;
  update public.club_school_links set unit_id = p_unit where community_id = p_cid;
end $$;
revoke execute on function public.place_club(text, text) from anon, public;
grant execute on function public.place_club(text, text) to authenticated;

-- ---------- 8. What each level sees ----------
-- Your structure: every unit in your scope with your role there and what's placed in it. Campus
-- staff also get a row with id null for what isn't placed yet. Students are counted only through the
-- clubs and classes placed in the unit (and its departments, for a college).
create or replace function public.school_scope(p_domain text)
returns table (id text, parent_id text, kind text, name text, my_role text, clubs integer, classes integer, students integer, verified integer)
language sql stable security definer set search_path = public as $$
  with d as (select lower(p_domain) as domain),
  units as (
    select u.id, u.parent_id, u.kind, u.name, public.school_role(u.domain, u.id) as my_role
      from public.school_units u, d where u.domain = d.domain and public.school_role(u.domain, u.id) is not null
    union all
    select null, null, 'campus', '', public.school_role(d.domain, null) from d where public.school_role(d.domain, null) is not null
  ),
  -- What sits in a unit, counting a college's departments with it. Unplaced things sit at the campus row.
  placed as (
    select l.community_id as cid, l.unit_id from public.club_school_links l, d where l.school_domain = d.domain and l.status = 'verified'
    union all
    select c.id, c.unit_id from public.communities c, d where c.type = 'class' and c.school_domain = d.domain
  ),
  belongs as (
    select p.cid, p.unit_id as uid_ from placed p where p.unit_id is not null
    union all
    select p.cid, u.parent_id from placed p join public.school_units u on u.id = p.unit_id where u.parent_id is not null
    union all
    select p.cid, null from placed p where p.unit_id is null
  )
  select n.id, n.parent_id, n.kind, n.name, n.my_role,
         (select count(*)::int from belongs b join public.communities c on c.id = b.cid where b.uid_ is not distinct from n.id and c.type <> 'class'),
         (select count(*)::int from belongs b join public.communities c on c.id = b.cid where b.uid_ is not distinct from n.id and c.type = 'class'),
         (select count(distinct m.uid)::int from belongs b join public.community_members m on m.community_id = b.cid where b.uid_ is not distinct from n.id),
         (select count(*)::int from belongs b join public.milestones ms on ms.community_id = b.cid where b.uid_ is not distinct from n.id and ms.status = 'verified')
    from units n
   order by n.id nulls first, n.kind, n.name
$$;
revoke execute on function public.school_scope(text) from anon, public;
grant execute on function public.school_scope(text) to authenticated;

-- The clubs and classes you can place: everything in your scope, with where it sits now.
create or replace function public.school_placeable(p_domain text)
returns table (kind text, id text, name text, detail text, unit_id text)
language sql stable security definer set search_path = public as $$
  select 'club', l.community_id, c.name, '', l.unit_id
    from public.club_school_links l join public.communities c on c.id = l.community_id
   where l.school_domain = lower(p_domain) and l.status = 'verified' and public.school_role(l.school_domain, l.unit_id) = 'admin'
  union all
  select 'class', c.id, c.name, concat_ws(' · ', nullif(c.course, ''), nullif(c.term, '')), c.unit_id
    from public.communities c
   where c.type = 'class' and c.school_domain = lower(p_domain) and public.school_role(c.school_domain, c.unit_id) = 'admin'
  order by 1, 3
$$;
revoke execute on function public.school_placeable(text) from anon, public;
grant execute on function public.school_placeable(text) to authenticated;

-- Lets the app check this step has run (lib/db-features.ts).
create or replace function public.campus_admins_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.campus_admins_ready() to authenticated;
