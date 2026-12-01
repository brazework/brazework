-- Step 113: campus admins, part 2 (Linear BRA-7): club verification goes to the dean.
-- When a club asks to be verified, the school places it in a college (and, if it likes, a department)
-- from Your school. The request then goes to that college's admins, the dean's office, who verify or
-- decline it. Campus admins (and Brazework admins) can still decide any request themselves. A school can
-- also let department chairs decide the requests placed in their department (off by default).
-- Reminders: a request still waiting after one week goes to the dean's office (or to the campus admins
-- if it hasn't been placed yet); after two weeks it goes to the campus admins. Each reminder lands in
-- the app (written here) and by email (web/src/app/api/cron/school-reminders, once a day).
-- Owners hear the decision with its own notification, not "your request to join was approved".
-- Needs step 112 (campus-admins.sql). Additive and safe to re-run.

-- ---------- 1. The department-chair path, per school ----------
create table if not exists public.school_settings (
  domain text primary key check (domain ~ '^([a-z0-9-]+\.)*[a-z0-9-]+\.[a-z]{2,}$'),
  chairs_verify boolean not null default false,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists school_settings_updated_by_fk_idx on public.school_settings (updated_by);
alter table public.school_settings enable row level security;
revoke all on public.school_settings from anon, authenticated;
grant select on public.school_settings to authenticated;
drop policy if exists "the school's staff" on public.school_settings;
create policy "the school's staff" on public.school_settings for select to authenticated using (public.is_school_staff(domain));
drop policy if exists "members only" on public.school_settings;
create policy "members only" on public.school_settings as restrictive for select to authenticated using ((select public.is_member()));

-- Campus admins turn it on or off.
create or replace function public.set_chairs_verify(p_domain text, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_domain text := lower(btrim(coalesce(p_domain, '')));
begin
  if public.school_role(v_domain, null) is distinct from 'admin' then raise exception 'Only a campus admin can change this.' using errcode = '42501'; end if;
  insert into public.school_settings (domain, chairs_verify, updated_by, updated_at) values (v_domain, coalesce(p_on, false), auth.uid(), now())
  on conflict (domain) do update set chairs_verify = excluded.chairs_verify, updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke execute on function public.set_chairs_verify(text, boolean) from anon, public;
grant execute on function public.set_chairs_verify(text, boolean) to authenticated;

-- ---------- 2. Who decides a request ----------
-- The college a unit belongs to (itself, for a college).
create or replace function public.college_of(p_unit text) returns text
language sql stable security definer set search_path = public as $$
  select case when kind = 'college' then id else parent_id end from public.school_units where id = p_unit
$$;
revoke execute on function public.college_of(text) from anon, public;
grant execute on function public.college_of(text) to authenticated;

-- Brazework admins and campus admins decide any request; the dean's office decides those placed in their
-- college; department admins decide those placed in their department when the school allows it.
create or replace function public.can_decide_school_link(p_cid text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select public.is_forge_admin()
        or public.speaks_for_school(l.school_domain)
        or (l.unit_id is not null and public.school_role(l.school_domain, public.college_of(l.unit_id)) = 'admin')
        or (u.kind = 'department' and coalesce(s.chairs_verify, false) and public.school_role(l.school_domain, l.unit_id) = 'admin')
      from public.club_school_links l
      left join public.school_units u on u.id = l.unit_id
      left join public.school_settings s on s.domain = l.school_domain
     where l.community_id = p_cid), false)
$$;
revoke execute on function public.can_decide_school_link(text) from anon, public;
grant execute on function public.can_decide_school_link(text) to authenticated;

-- ---------- 3. Notifications for school staff and club owners ----------
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'like', 'comment', 'follow', 'connect_request', 'connect_accepted', 'community_request', 'community_approved',
  'milestone_request', 'milestone_verified', 'milestone_declined', 'mention', 'company_view', 'proof_shared',
  'class_announcement', 'assignment_posted', 'grade_released',
  'school_club_waiting', 'school_club_decided'));

-- The people a waiting request goes to, at a stage:
--   'new'       the campus admins, to place it (a request no one has placed yet)
--   'placed'    the dean's office of the college it was placed in, plus the department's admins when
--               the school lets chairs decide
--   'week'      after a week: the dean's office (the campus admins, if it still isn't placed)
--   'fortnight' after two weeks: the campus admins
create or replace function public.school_link_recipients(p_cid text, p_stage text)
returns table (uid uuid, email text, first_name text)
language sql stable security definer set search_path = public as $$
  with l as (
    select l.*, u.kind as unit_kind, public.college_of(l.unit_id) as college, coalesce(s.chairs_verify, false) as chairs
      from public.club_school_links l
      left join public.school_units u on u.id = l.unit_id
      left join public.school_settings s on s.domain = l.school_domain
     where l.community_id = p_cid
  ),
  who as (
    select a.uid from public.school_admins a, l
     where a.domain = l.school_domain and a.role = 'admin'
       and case
             when p_stage in ('new', 'fortnight') or (p_stage = 'week' and l.unit_id is null) then a.unit_id is null
             when p_stage in ('placed', 'week') then a.unit_id = l.college
                    or (p_stage = 'placed' and l.chairs and l.unit_kind = 'department' and a.unit_id = l.unit_id)
             else false
           end
  )
  select distinct w.uid, lower(u.email)::text, p.first_name
    from who w join auth.users u on u.id = w.uid and u.email_confirmed_at is not null
    join public.profiles p on p.id = w.uid
$$;
revoke execute on function public.school_link_recipients(text, text) from anon, authenticated, public;

create or replace function public.notify_school_link(p_cid text, p_stage text) returns void
language plpgsql security definer set search_path = public as $$
declare l public.club_school_links; v_club text; v_where text; r record;
begin
  select * into l from public.club_school_links where community_id = p_cid;
  if l.community_id is null or l.status <> 'pending' or l.requested_by is null then return; end if;
  select name into v_club from public.communities where id = p_cid;
  select case when u.kind = 'department' then c.name || ' › ' || u.name else u.name end into v_where
    from public.school_units u left join public.school_units c on c.id = u.parent_id where u.id = l.unit_id;
  for r in select * from public.school_link_recipients(p_cid, p_stage) loop
    perform public.notify(r.uid, l.requested_by, 'school_club_waiting', null, null, p_cid,
      case p_stage
        when 'new' then v_club || ' asked to be verified as a club of ' || l.school_name || '. Place it in a college.'
        when 'placed' then v_club || ' is waiting for verification' || coalesce(' in ' || v_where, '') || '.'
        when 'week' then v_club || ' has waited a week for verification' || coalesce(' in ' || v_where, '') || '.'
        else v_club || ' has waited two weeks for verification' || coalesce(' in ' || v_where, '') || '.'
      end);
  end loop;
end $$;
revoke execute on function public.notify_school_link(text, text) from anon, authenticated, public;

-- ---------- 4. Requests: reminders reset, campus admins hear, a new school clears the placement ----------
alter table public.club_school_links add column if not exists reminded_week_at timestamptz;
alter table public.club_school_links add column if not exists reminded_fortnight_at timestamptz;
create index if not exists club_school_links_pending_idx on public.club_school_links (requested_at) where status = 'pending';

create or replace function public.club_school_links_request_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or old.requested_at is distinct from new.requested_at or old.status <> 'pending'
                                 or old.school_domain is distinct from new.school_domain) then
    new.reminded_week_at := null;
    new.reminded_fortnight_at := null;
    if tg_op = 'UPDATE' and old.school_domain is distinct from new.school_domain then new.unit_id := null; end if;
  end if;
  return new;
end $$;
drop trigger if exists club_school_links_request_guard on public.club_school_links;
create trigger club_school_links_request_guard before insert or update on public.club_school_links
  for each row execute function public.club_school_links_request_guard();

create or replace function public.club_school_links_request_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or old.requested_at is distinct from new.requested_at or old.status <> 'pending'
                                 or old.school_domain is distinct from new.school_domain) then
    perform public.notify_school_link(new.community_id, case when new.unit_id is null then 'new' else 'placed' end);
  end if;
  return null;
end $$;
drop trigger if exists club_school_links_request_notify on public.club_school_links;
create trigger club_school_links_request_notify after insert or update on public.club_school_links
  for each row execute function public.club_school_links_request_notify();

-- Placing a waiting request sends it to the dean's office (same rights as before; see step 112).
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
  if v.status = 'pending' and p_unit is not null and p_unit is distinct from v.unit_id then
    perform public.notify_school_link(p_cid, 'placed');
  end if;
end $$;
revoke execute on function public.place_club(text, text) from anon, public;
grant execute on function public.place_club(text, text) to authenticated;

-- ---------- 5. Deciding ----------
create or replace function public.decide_school_link(p_cid text, p_approve boolean, p_note text default '') returns void
language plpgsql security definer set search_path = public as $$
declare l public.club_school_links; c public.communities;
begin
  select * into l from public.club_school_links where community_id = p_cid for update;
  if l.community_id is null or l.status <> 'pending' then raise exception 'There''s no request waiting for this club.' using errcode = 'P0001'; end if;
  if not public.can_decide_school_link(p_cid) then
    raise exception 'Only the school or a Brazework admin can decide this.' using errcode = '42501';
  end if;
  update public.club_school_links set status = case when p_approve then 'verified' else 'declined' end,
    decided_by = auth.uid(), decided_at = now(), decision_note = left(btrim(coalesce(p_note, '')), 300)
   where community_id = p_cid;
  select * into c from public.communities where id = p_cid;
  perform public.notify(c.owner_id, auth.uid(), 'school_club_decided', null, null, p_cid,
    case when p_approve then c.name || ' is now a verified ' || l.school_name || ' club.'
         else c.name || ' wasn''t verified as a ' || l.school_name || ' club'
              || case when btrim(coalesce(p_note, '')) <> '' then ': ' || left(btrim(p_note), 200) else '.' end end);
end $$;
revoke execute on function public.decide_school_link(text, boolean, text) from anon, public;
grant execute on function public.decide_school_link(text, boolean, text) to authenticated;

-- ---------- 6. Who sees a request ----------
-- Verified links stay public (the badge). A waiting or declined one: the club's officers, Brazework
-- admins, campus staff, and the staff of the college or department it's placed in.
drop policy if exists "verified links, or the ones you handle" on public.club_school_links;
create policy "verified links, or the ones you handle" on public.club_school_links for select to authenticated
  using (status = 'verified' or public.my_rank(community_id) >= 3 or public.is_forge_admin()
         or public.speaks_for_school(school_domain) or public.school_role(school_domain, unit_id) is not null);

-- The officers with a school address behind a request: now for whoever can see the request at the school.
create or replace function public.school_link_backers(p_cid text) returns table (uid uuid, first_name text, last_name text, role text, email text)
language plpgsql stable security definer set search_path = public as $$
declare l public.club_school_links;
begin
  select * into l from public.club_school_links where community_id = p_cid;
  if l.community_id is null then return; end if;
  if not (public.is_forge_admin() or public.speaks_for_school(l.school_domain) or public.school_role(l.school_domain, l.unit_id) is not null) then
    raise exception 'Only the school or a Brazework admin can see this.' using errcode = '42501';
  end if;
  return query
    select m.uid, p.first_name, p.last_name, m.role, lower(u.email)::text
      from public.community_members m
      join public.profiles p on p.id = m.uid
      join auth.users u on u.id = m.uid and u.email_confirmed_at is not null
     where m.community_id = p_cid and m.role in ('owner', 'admin', 'moderator')
       and public.email_at_domain(u.email, l.school_domain)
     order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end, p.first_name;
end $$;
revoke execute on function public.school_link_backers(text) from anon, public;
grant execute on function public.school_link_backers(text) to authenticated;

-- Your school's waiting requests that you can see, with where each sits and what you can do with it.
create or replace function public.school_link_queue(p_domain text)
returns table (community_id text, club text, school_name text, requested_at timestamptz, requester_first text, requester_last text,
               requester_email text, unit_id text, unit_name text, can_decide boolean, can_place boolean, backers integer)
language sql stable security definer set search_path = public as $$
  select l.community_id, c.name, l.school_name, l.requested_at, coalesce(p.first_name, ''), coalesce(p.last_name, ''),
         coalesce(l.requester_email, ''), l.unit_id,
         case when u.kind = 'department' then pu.name || ' › ' || u.name else u.name end,
         public.can_decide_school_link(l.community_id),
         public.school_role(l.school_domain, l.unit_id) = 'admin',
         (select count(*)::int from public.community_members m join auth.users au on au.id = m.uid and au.email_confirmed_at is not null
           where m.community_id = l.community_id and m.role in ('owner', 'admin', 'moderator') and public.email_at_domain(au.email, l.school_domain))
    from public.club_school_links l
    join public.communities c on c.id = l.community_id
    left join public.profiles p on p.id = l.requested_by
    left join public.school_units u on u.id = l.unit_id
    left join public.school_units pu on pu.id = u.parent_id
   where l.school_domain = lower(p_domain) and l.status = 'pending'
     and public.school_role(l.school_domain, l.unit_id) is not null
   order by l.requested_at
$$;
revoke execute on function public.school_link_queue(text) from anon, public;
grant execute on function public.school_link_queue(text) to authenticated;

-- ---------- 7. Reminders (the daily email job calls these with the service role) ----------
-- Each reminder is due once per request: 'week' 7 days after asking, 'fortnight' after 14.
create or replace function public.school_link_reminders_due(p_limit integer default 500)
returns table (community_id text, stage text)
language sql stable security definer set search_path = public as $$
  select l.community_id, s.stage
    from public.club_school_links l
    cross join lateral (values ('week', interval '7 days', l.reminded_week_at), ('fortnight', interval '14 days', l.reminded_fortnight_at)) as s (stage, wait, sent)
   where l.status = 'pending' and s.sent is null and l.requested_at <= now() - s.wait
   order by l.requested_at
   limit greatest(1, least(coalesce(p_limit, 500), 2000))
$$;

-- Claims one reminder (so overlapping runs can't both send it), puts it in the app for each person it
-- goes to, and returns them with what the email needs. Nothing comes back if it was already sent.
create or replace function public.claim_school_link_reminder(p_cid text, p_stage text)
returns table (email text, first_name text, club text, school_name text, unit_name text, days integer, requester text)
language plpgsql security definer set search_path = public as $$
declare l public.club_school_links;
begin
  if p_stage = 'week' then
    update public.club_school_links set reminded_week_at = now()
     where community_id = p_cid and status = 'pending' and reminded_week_at is null and requested_at <= now() - interval '7 days' returning * into l;
  elsif p_stage = 'fortnight' then
    update public.club_school_links set reminded_fortnight_at = now()
     where community_id = p_cid and status = 'pending' and reminded_fortnight_at is null and requested_at <= now() - interval '14 days' returning * into l;
  end if;
  if l.community_id is null then return; end if;
  perform public.notify_school_link(p_cid, p_stage);
  return query
    select r.email, r.first_name, c.name, l.school_name,
           coalesce((select case when u.kind = 'department' then pu.name || ' › ' || u.name else u.name end
                       from public.school_units u left join public.school_units pu on pu.id = u.parent_id where u.id = l.unit_id), ''),
           greatest(1, extract(day from now() - l.requested_at)::int),
           coalesce((select btrim(p.first_name || ' ' || p.last_name) from public.profiles p where p.id = l.requested_by), '')
      from public.school_link_recipients(p_cid, p_stage) r
      join public.communities c on c.id = p_cid;
end $$;
revoke execute on function public.school_link_reminders_due(integer), public.claim_school_link_reminder(text, text) from anon, authenticated, public;
grant execute on function public.school_link_reminders_due(integer), public.claim_school_link_reminder(text, text) to service_role;

-- Lets the app check this step has run (lib/db-features.ts).
create or replace function public.campus_admins_b_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.campus_admins_b_ready() to authenticated;
