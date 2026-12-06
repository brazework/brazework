-- Sponsored clubs and projects (Linear BRA-108): a "Sponsored by [Company]" badge, and a Sponsored list
-- in the sponsor company's portal. Database step 122.
--
-- - A project's sponsor (capstone-sponsors.sql) links to the company's Brazework account: a verified
--   company whose domain matches one of the sponsor's email addresses. Sponsors with no account keep
--   working by email, as before. The badge names the company account when there is one, otherwise the
--   name the team typed.
-- - A club sponsorship is offered by a Brazework admin once the company has paid (or a pilot is agreed),
--   for a term, and the club's officers accept it. Nobody can claim a sponsorship that wasn't paid.
-- - The company's admins see what it sponsors, private projects included (never a milestone the student
--   keeps private, never a club's member list). The public sees the badge only where it can already see
--   the club or project.
-- - A private project with a linked sponsor goes public only when both agree: the team (its usual privacy
--   switch) and the sponsor (public_ok). A sponsor can never publish the team's work on its own.

-- ---------- 1. A project's sponsor, linked to the company's account ----------
alter table public.project_sponsors add column if not exists org_id text references public.organizations (id) on delete set null;
alter table public.project_sponsors add column if not exists public_ok boolean not null default false;
create index if not exists project_sponsors_org_idx on public.project_sponsors (org_id);

-- The verified company whose domain matches one of the project's sponsor addresses. When more than one
-- does, the one named like the company the team typed wins, then the first address added.
create or replace function public.sponsor_org_for(p_project text) returns text
language sql stable security definer set search_path = public as $$
  select o.id
    from public.project_sponsors s
    join public.project_sponsor_contacts c on c.project_id = s.project_id
    join public.organizations o on lower(o.domain) = split_part(c.email, '@', 2)
   where s.project_id = p_project and o.type = 'company' and o.verification_status = 'verified'
   order by (lower(o.name) = lower(s.company)) desc, c.id
   limit 1
$$;

-- Set (or clear) the link. A new company starts without having agreed to make the project public.
create or replace function public.relink_project_sponsor(p_project text) returns void
language plpgsql security definer set search_path = public as $$
declare v text := public.sponsor_org_for(p_project);
begin
  update public.project_sponsors
     set org_id = v, public_ok = case when org_id is distinct from v then false else public_ok end
   where project_id = p_project and org_id is distinct from v;
end $$;

create or replace function public.project_sponsor_contacts_relink() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.relink_project_sponsor(coalesce(new.project_id, old.project_id));
  return null;
end $$;
drop trigger if exists project_sponsor_contacts_relink on public.project_sponsor_contacts;
create trigger project_sponsor_contacts_relink after insert or delete on public.project_sponsor_contacts
  for each row execute function public.project_sponsor_contacts_relink();

-- A company verified (or suspended, or moved to another domain) later: relink the projects whose sponsor
-- addresses are on its old or new domain.
create or replace function public.organizations_sponsor_relink() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select distinct c.project_id from public.project_sponsor_contacts c
            where split_part(c.email, '@', 2) in (lower(coalesce(old.domain, '')), lower(coalesce(new.domain, '')))
               or c.project_id in (select project_id from public.project_sponsors where org_id = new.id) loop
    perform public.relink_project_sponsor(r.project_id);
  end loop;
  return null;
end $$;
drop trigger if exists organizations_sponsor_relink on public.organizations;
create trigger organizations_sponsor_relink after update of verification_status, domain, type on public.organizations
  for each row execute function public.organizations_sponsor_relink();

-- Projects sponsored before this step.
do $$ declare r record; begin
  for r in select project_id from public.project_sponsors loop perform public.relink_project_sponsor(r.project_id); end loop;
end $$;

-- ---------- 2. Club sponsorships ----------
create table if not exists public.club_sponsors (
  id bigint generated always as identity primary key,
  community_id text not null references public.communities (id) on delete cascade,
  org_id text not null references public.organizations (id) on delete cascade,
  term text not null check (char_length(term) between 2 and 40 and term !~ '[<>\r\n]'),
  starts_on date not null default current_date,
  ends_on date check (ends_on is null or ends_on >= starts_on),
  status text not null default 'offered' check (status in ('offered', 'active', 'declined', 'ended')),
  public_ok boolean not null default true,
  set_by uuid,
  answered_by uuid,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
-- One open sponsorship per club and company.
create unique index if not exists club_sponsors_open_idx on public.club_sponsors (community_id, org_id) where status in ('offered', 'active');
create index if not exists club_sponsors_org_idx on public.club_sponsors (org_id);

-- Nobody reads or writes it directly: the functions below do, each checking who's asking.
alter table public.club_sponsors enable row level security;
revoke all on public.club_sponsors from anon, authenticated;
drop policy if exists "members only" on public.club_sponsors;
create policy "members only" on public.club_sponsors as restrictive for select to authenticated using ((select public.is_member()));

-- A sponsorship counts while it's accepted and inside its dates.
create or replace function public.club_sponsor_live(s public.club_sponsors) returns boolean
language sql stable set search_path = public as $$
  select s.status = 'active' and s.starts_on <= current_date and (s.ends_on is null or s.ends_on >= current_date)
$$;

-- A Brazework admin offers it, once paid or a pilot is agreed. A club, never a class.
create or replace function public.offer_club_sponsor(p_club text, p_org text, p_term text, p_starts date default null, p_ends date default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare t text := btrim(regexp_replace(coalesce(p_term, ''), '\s+', ' ', 'g')); v bigint;
begin
  if not public.is_forge_admin() then raise exception 'Only a Brazework admin sets up a club sponsorship.' using errcode = '42501'; end if;
  if not exists (select 1 from public.communities where id = p_club and type <> 'class') then
    raise exception 'Pick a club. Class projects name their sponsor on the project.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.organizations where id = p_org and type = 'company' and verification_status = 'verified') then
    raise exception 'The sponsor must be a verified company on Brazework.' using errcode = 'P0001';
  end if;
  if char_length(t) not between 2 and 40 or t ~ '[<>]' then raise exception 'Name the term, for example "Spring 2027".' using errcode = 'P0001'; end if;
  if p_ends is not null and p_ends < coalesce(p_starts, current_date) then raise exception 'The end date is before the start.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.club_sponsors where community_id = p_club and org_id = p_org and status in ('offered', 'active')) then
    raise exception 'This company already sponsors the club, or has an offer waiting.' using errcode = 'P0001';
  end if;
  insert into public.club_sponsors (community_id, org_id, term, starts_on, ends_on, set_by)
  values (p_club, p_org, t, coalesce(p_starts, current_date), p_ends, auth.uid()) returning id into v;
  return v;
end $$;

-- The club's owner or admins accept or decline it.
create or replace function public.answer_club_sponsor(p_id bigint, p_accept boolean) returns text
language plpgsql security definer set search_path = public as $$
declare s public.club_sponsors;
begin
  select * into s from public.club_sponsors where id = p_id;
  if s.id is null or public.my_rank(s.community_id) < 4 then raise exception 'Only the club''s owner or admins answer this.' using errcode = '42501'; end if;
  if s.status <> 'offered' then raise exception 'This offer was already answered.' using errcode = 'P0001'; end if;
  update public.club_sponsors set status = case when p_accept then 'active' else 'declined' end, answered_by = auth.uid(), answered_at = now() where id = p_id;
  return case when p_accept then 'active' else 'declined' end;
end $$;

-- Ending it: a Brazework admin, the club's owner or admins, or the company's admins.
create or replace function public.end_club_sponsor(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare s public.club_sponsors;
begin
  select * into s from public.club_sponsors where id = p_id;
  if s.id is null or not (public.is_forge_admin() or public.my_rank(s.community_id) >= 4 or public.is_org_admin(s.org_id)) then
    raise exception 'Only Brazework, the club''s admins or the sponsor end this.' using errcode = '42501';
  end if;
  if s.status not in ('offered', 'active') then return; end if;
  update public.club_sponsors set status = 'ended', ends_on = greatest(s.starts_on, current_date) where id = p_id;
end $$;

-- A club's sponsorships, waiting and live, for its owner and admins and for Brazework admins.
create or replace function public.club_sponsor_rows(p_club text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_forge_admin() or public.my_rank(p_club) >= 4) then raise exception 'Only the club''s owner or admins see this.' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'company', o.name, 'term', s.term, 'starts_on', s.starts_on, 'ends_on', s.ends_on,
                                        'status', s.status, 'live', public.club_sponsor_live(s)) order by s.created_at desc)
      from public.club_sponsors s join public.organizations o on o.id = s.org_id
     where s.community_id = p_club and s.status in ('offered', 'active')), '[]');
end $$;

-- Every waiting and live club sponsorship, for Brazework admins.
create or replace function public.admin_club_sponsors() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_forge_admin() then raise exception 'Only a Brazework admin sees this.' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'club_id', c.id, 'club', c.name, 'org_id', o.id, 'company', o.name, 'term', s.term,
                                        'starts_on', s.starts_on, 'ends_on', s.ends_on, 'status', s.status, 'live', public.club_sponsor_live(s))
                     order by s.status, s.created_at desc)
      from public.club_sponsors s join public.communities c on c.id = s.community_id join public.organizations o on o.id = s.org_id
     where s.status in ('offered', 'active')), '[]');
end $$;

-- The caller is an admin of a company that sponsors this project, directly or through its club.
create or replace function public.sponsor_sees_project(p_project text) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    exists (select 1 from public.project_sponsors s join public.organizations o on o.id = s.org_id
             where s.project_id = p_project and o.verification_status = 'verified' and public.is_org_admin(s.org_id))
    or exists (select 1 from public.projects p join public.club_sponsors s on s.community_id = p.community_id
                join public.organizations o on o.id = s.org_id
                where p.id = p_project and o.verification_status = 'verified' and public.club_sponsor_live(s) and public.is_org_admin(s.org_id)))
$$;

-- ---------- 3. The badge ----------
-- "Sponsored by [Company]" for each club or project the caller can already see: anyone, signed out too,
-- for public projects and clubs; the team and the sponsor for a private project.
create or replace function public.sponsor_badges(p_projects text[], p_clubs text[])
returns table (kind text, id text, company text)
language sql stable security definer set search_path = public as $$
  select 'project', s.project_id, coalesce(o.name, s.company)
    from public.project_sponsors s
    left join public.organizations o on o.id = s.org_id
   where s.project_id = any (coalesce(p_projects[1:200], '{}'))
     and exists (select 1 from public.project_sponsor_contacts x where x.project_id = s.project_id)
     and (public.can_read_project(s.project_id) or public.sponsor_sees_project(s.project_id))
  union all
  select 'club', s.community_id, min(o.name)
    from public.club_sponsors s join public.organizations o on o.id = s.org_id
   where s.community_id = any (coalesce(p_clubs[1:200], '{}')) and public.club_sponsor_live(s)
   group by s.community_id
$$;

-- ---------- 4. What the sponsor sees ----------
-- The company's Sponsored list, for its admins: each project (private ones too) and each live club, with
-- how far along it is. Counts never include a milestone its student keeps private.
create or replace function public.org_sponsorships(p_org text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_org_admin(p_org) then raise exception 'Only your organization''s admins see this.' using errcode = '42501'; end if;
  if not exists (select 1 from public.organizations where id = p_org and verification_status = 'verified') then return jsonb_build_object('projects', '[]'::jsonb, 'clubs', '[]'::jsonb); end if;
  return jsonb_build_object(
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'private', p.private, 'public_ok', s.public_ok,
               'group', c.name, 'signed', ms.signed, 'waiting', ms.waiting, 'last', ms.last) order by coalesce(ms.last, p.updated_at) desc)
        from public.project_sponsors s join public.projects p on p.id = s.project_id
        left join public.communities c on c.id = p.community_id
        cross join lateral (select count(*) filter (where m.status = 'verified')::int as signed,
                                   count(*) filter (where m.status = 'pending')::int as waiting,
                                   max(greatest(m.created_at, m.reviewed_at)) as last
                              from public.milestones m where m.project_id = p.id and not coalesce(m.private, false)) ms
       where s.org_id = p_org and exists (select 1 from public.project_sponsor_contacts x where x.project_id = s.project_id)), '[]'),
    'clubs', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'term', s.term, 'ends_on', s.ends_on,
               'projects', (select count(*)::int from public.projects p where p.community_id = c.id),
               'signed', (select count(*)::int from public.milestones m join public.projects p on p.id = m.project_id
                           where p.community_id = c.id and m.status = 'verified' and not coalesce(m.private, false)),
               'events', (select count(*)::int from public.events e where e.community_id = c.id and e.starts_at >= now())) order by c.name)
        from public.club_sponsors s join public.communities c on c.id = s.community_id
       where s.org_id = p_org and public.club_sponsor_live(s)), '[]'));
end $$;

-- One sponsored project, for the sponsor: what it is, who's on it and its milestones (never one its
-- student keeps private), and whether the sponsor has agreed to it going public.
create or replace function public.sponsored_project(p_project text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.sponsor_sees_project(p_project) then raise exception 'Only the project''s sponsor sees this here.' using errcode = '42501'; end if;
  return (
    select jsonb_build_object('id', p.id, 'title', p.title, 'summary', p.summary, 'status', p.status, 'private', p.private,
             'group', c.name, 'group_id', c.id,
             'direct', s.project_id is not null and public.is_org_admin(s.org_id), 'public_ok', coalesce(s.public_ok, false),
             'company', coalesce(o.name, s.company),
             'team', coalesce((select jsonb_agg(distinct btrim(pr.first_name || ' ' || pr.last_name))
                                 from public.profiles pr where pr.id = p.owner_id
                                    or pr.id in (select uid from public.project_members pm where pm.project_id = p.id)), '[]'),
             'milestones', coalesce((select jsonb_agg(jsonb_build_object('title', m.title, 'status', m.status, 'achieved_on', m.achieved_on,
                                       'signed_by', case when m.status = 'verified' then m.reviewer_name end, 'signed_at', m.reviewed_at)
                                       order by coalesce(m.achieved_on, m.created_at::date) desc)
                                      from public.milestones m where m.project_id = p.id and not coalesce(m.private, false)
                                       and m.status in ('pending', 'verified')), '[]'))
      from public.projects p
      left join public.communities c on c.id = p.community_id
      left join public.project_sponsors s on s.project_id = p.id
      left join public.organizations o on o.id = s.org_id
     where p.id = p_project);
end $$;

-- One sponsored club, for the sponsor: about it, its projects (private ones too, by title and progress)
-- and its upcoming events. Never its member list.
create or replace function public.sponsored_club(p_club text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.club_sponsors s join public.organizations o on o.id = s.org_id
                 where s.community_id = p_club and public.club_sponsor_live(s) and o.verification_status = 'verified' and public.is_org_admin(s.org_id)) then
    raise exception 'Only the club''s sponsor sees this here.' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object('id', c.id, 'name', c.name, 'about', c.about, 'members', c.member_count,
             'term', (select min(s.term) from public.club_sponsors s where s.community_id = c.id and public.club_sponsor_live(s) and public.is_org_admin(s.org_id)),
             'projects', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'private', p.private,
                                      'signed', (select count(*)::int from public.milestones m where m.project_id = p.id and m.status = 'verified' and not coalesce(m.private, false)))
                                      order by p.updated_at desc)
                                     from public.projects p where p.community_id = c.id), '[]'),
             'events', coalesce((select jsonb_agg(jsonb_build_object('title', e.title, 'starts_at', e.starts_at) order by e.starts_at)
                                   from public.events e where e.community_id = c.id and e.starts_at >= now()), '[]'))
      from public.communities c where c.id = p_club);
end $$;

-- ---------- 5. Going public takes both ----------
-- The sponsor's half: agree (or stop agreeing) to a private project going public. Only a company that
-- sponsors the project directly, and this never changes the project itself.
create or replace function public.set_sponsor_public_ok(p_project text, p_ok boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.project_sponsors s join public.organizations o on o.id = s.org_id
                 where s.project_id = p_project and o.verification_status = 'verified' and public.is_org_admin(s.org_id)) then
    raise exception 'Only the project''s sponsor answers this.' using errcode = '42501';
  end if;
  update public.project_sponsors set public_ok = coalesce(p_ok, false) where project_id = p_project;
  return coalesce(p_ok, false);
end $$;

-- The team's half is its usual privacy switch, which now waits for a linked sponsor's yes.
create or replace function public.projects_sponsor_public_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.private and not new.private and not public.is_forge_admin()
     and exists (select 1 from public.project_sponsors s join public.organizations o on o.id = s.org_id
                  where s.project_id = new.id and o.verification_status = 'verified' and not s.public_ok) then
    raise exception 'Your sponsor hasn''t agreed to make this project public yet. Ask them from the project.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists projects_sponsor_public_guard on public.projects;
create trigger projects_sponsor_public_guard before update of private on public.projects
  for each row execute function public.projects_sponsor_public_guard();

-- The team's view of its sponsor, as in capstone-sponsors.sql, plus the company account it's linked to
-- and whether the sponsor agreed to the project going public.
create or replace function public.project_sponsor(p_project text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'company', s.company,
    'org', o.name,
    'linked', s.org_id is not null and o.verification_status = 'verified',
    'public_ok', s.public_ok,
    'can_edit', public.can_set_sponsor(p_project),
    'signed', (select count(*) from public.milestones m where m.project_id = p_project and m.status = 'verified' and m.reviewer_role = 'sponsor'),
    'contacts', case when public.can_set_sponsor(p_project) then coalesce((
      select jsonb_agg(jsonb_build_object('email', c.email, 'stopped', c.stopped_at is not null,
               'last_sent', (select max(x.sent_at) from public.sponsor_sends x where x.contact_id = c.id)) order by c.email)
        from public.project_sponsor_contacts c where c.project_id = p_project), '[]') end)
  from public.project_sponsors s
  left join public.organizations o on o.id = s.org_id
  where s.project_id = p_project and auth.uid() is not null and public.is_member() and public.can_read_project(p_project)
$$;

create or replace function public.sponsor_listings_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

-- ---------- Who can call what ----------
revoke execute on function public.sponsor_org_for(text), public.relink_project_sponsor(text), public.project_sponsor_contacts_relink(),
  public.organizations_sponsor_relink(), public.projects_sponsor_public_guard() from public, anon, authenticated;
revoke execute on function public.offer_club_sponsor(text, text, text, date, date), public.answer_club_sponsor(bigint, boolean),
  public.end_club_sponsor(bigint), public.club_sponsor_rows(text), public.admin_club_sponsors(), public.sponsor_sees_project(text),
  public.org_sponsorships(text), public.sponsored_project(text), public.sponsored_club(text), public.set_sponsor_public_ok(text, boolean),
  public.project_sponsor(text), public.club_sponsor_live(public.club_sponsors) from public, anon;
grant execute on function public.offer_club_sponsor(text, text, text, date, date), public.answer_club_sponsor(bigint, boolean),
  public.end_club_sponsor(bigint), public.club_sponsor_rows(text), public.admin_club_sponsors(), public.sponsor_sees_project(text),
  public.org_sponsorships(text), public.sponsored_project(text), public.sponsored_club(text), public.set_sponsor_public_ok(text, boolean),
  public.project_sponsor(text), public.club_sponsor_live(public.club_sponsors) to authenticated;
-- The badge is public: signed-out visitors see it on public clubs and projects (and only there).
revoke execute on function public.sponsor_badges(text[], text[]) from public;
grant execute on function public.sponsor_badges(text[], text[]) to anon, authenticated;
grant execute on function public.sponsor_listings_ready() to anon, authenticated;
