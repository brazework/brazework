-- Step 117: capstone sponsors, for real (Linear BRA-32, docs/verified-work-data.md item 0.6). Run after
-- school-showcase.sql (step 116). Additive and safe to re-run.
--
-- The landing page and /schools promise "Sponsors sign off results by email and meet the team". Until
-- now a sponsor could only sign the way anyone signs (vouches.sql). Now a class project names its
-- sponsor company and up to 5 sponsor emails, and the sponsor follows the team with no account:
--
-- 1. Who names the sponsor: the project's owner or admins, or the class's faculty and TAs (rank 3+).
--    Only a class project (a project under a community of type 'class') has a sponsor.
--    set_project_sponsor() checks each address the way an ask to sign does: never a throwaway inbox,
--    never anyone on the project's team.
-- 2. What the sponsor gets: an email when one of the project's milestones is logged (asked to be
--    signed) and when one is signed. A trigger queues each one (sponsor_updates); /api/cron/sponsors
--    sends them (service role only: sponsor_sends_due, claim_sponsor_send, release_sponsor_send).
-- 3. Signing off by link: the "logged" email carries a sign link that is an ordinary ask to sign
--    (milestone_vouches, relationship 'sponsor'), made by the server for that one milestone and that
--    one address, so the sponsor signs exactly as anyone signs: the link proves the inbox, it signs only
--    its own milestone, it works once and expires in 14 days, and the signature carries the existing
--    trust label (work-email-signers.sql, personal-email-signers.sql): "Sam Rivera, Eng Manager ·
--    acme.com", "(company not verified)" or "(personal email)". Members can't ask as 'sponsor'
--    themselves: request_vouch still takes only the six relationships a member picks.
-- 4. Following the team: every email also carries a follow link (sponsor_links, sha256 only, 90 days)
--    to /sponsor/<token>: the project, its class, the team's names and its milestones (title, date,
--    signed or waiting, who signed), and a switch to stop or restart the emails. Never evidence,
--    details, grades, files or anything from another project.
-- 5. The school sees names and counts only: school_sponsors() (the school's admins) gives each company
--    with how many classes and projects it sponsors and how many results it signed; class_sponsors()
--    (the class's members and the school's admins) adds which project, only where the reader may
--    already read that project. Never a sponsor's email, a milestone, or private work.
-- 6. What a student keeps private stays private, from sponsors too. A milestone its student marked
--    private (milestones.private) is never in a sponsor's email, never on the follow page, and never
--    gets a sponsor's sign link; marking one private closes any open sponsor ask on it, and a sponsor's
--    link to it shows nothing of it (vouch_preview). Being named a sponsor doesn't override that choice.
-- 7. Talk to this team: from the follow page the sponsor writes the team a short message, with no
--    account (sponsor_write). It lands on the project's page for the team and the class's faculty
--    (sponsor_thread), as a notification for each of them, and (sent by the server) as an email to each
--    student on the team. The team replies in Brazework (reply_to_sponsor) and Brazework emails the
--    sponsor, so no student's address ever reaches the sponsor; a student who wants to share theirs
--    writes it in a reply. A stopped or expired link can't write; 3 messages a day per link and 8 a
--    month per sponsor address, as a sponsor's signatures are limited.

-- ---------- 1. 'sponsor' is a way to know someone's work ----------
alter table public.milestone_vouches drop constraint if exists milestone_vouches_relationship_check;
alter table public.milestone_vouches add constraint milestone_vouches_relationship_check
  check (relationship in ('professor', 'ta', 'pi', 'manager', 'mentor', 'other', 'sponsor'));

-- ---------- 2. The sponsor and its people ----------
create table if not exists public.project_sponsors (
  project_id text primary key references public.projects (id) on delete cascade,
  company text not null check (char_length(company) between 2 and 80 and company !~ '[<>\r\n]'),
  set_by uuid,
  updated_at timestamptz not null default now()
);
create table if not exists public.project_sponsor_contacts (
  id bigint generated always as identity primary key,
  project_id text not null references public.project_sponsors (project_id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) between 6 and 254),
  added_by uuid,
  added_at timestamptz not null default now(),
  stopped_at timestamptz,
  unique (project_id, email)
);
create index if not exists project_sponsor_contacts_added_idx on public.project_sponsor_contacts (added_by, added_at);

-- What happened that sponsors hear about: one row per milestone and kind, queued by the trigger below.
create table if not exists public.sponsor_updates (
  id bigint generated always as identity primary key,
  milestone_id text not null references public.milestones (id) on delete cascade,
  kind text not null check (kind in ('logged', 'signed')),
  created_at timestamptz not null default now(),
  unique (milestone_id, kind)
);
create index if not exists sponsor_updates_created_idx on public.sponsor_updates (created_at);
-- Each email sent (or being sent): one per update and sponsor address, so nobody gets one twice.
create table if not exists public.sponsor_sends (
  update_id bigint not null references public.sponsor_updates (id) on delete cascade,
  contact_id bigint not null references public.project_sponsor_contacts (id) on delete cascade,
  vouch_id bigint references public.milestone_vouches (id) on delete set null,
  sent_at timestamptz not null default now(),
  primary key (update_id, contact_id)
);
create index if not exists sponsor_sends_contact_idx on public.sponsor_sends (contact_id);
create index if not exists sponsor_sends_vouch_idx on public.sponsor_sends (vouch_id);
-- Follow links: only their sha256, one per email sent.
create table if not exists public.sponsor_links (
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
  contact_id bigint not null references public.project_sponsor_contacts (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '90 days'
);
create index if not exists sponsor_links_contact_idx on public.sponsor_links (contact_id);

-- Nobody reads or writes these directly: the functions below do, each checking who's asking.
alter table public.project_sponsors enable row level security;
alter table public.project_sponsor_contacts enable row level security;
alter table public.sponsor_updates enable row level security;
alter table public.sponsor_sends enable row level security;
alter table public.sponsor_links enable row level security;
revoke all on public.project_sponsors, public.project_sponsor_contacts, public.sponsor_updates, public.sponsor_sends, public.sponsor_links from anon, authenticated;

-- ---------- 3. Who names the sponsor ----------
-- A class project's owner or admins (project_role counts the class's owner and admins as admins), or
-- the class's faculty and TAs.
create or replace function public.can_set_sponsor(p_project text) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from public.projects p join public.communities c on c.id = p.community_id
     where p.id = p_project and c.type = 'class'
       and (public.project_role(p.id, auth.uid()) in ('owner', 'admin') or public.my_rank(c.id) >= 3))
$$;

-- Someone who is no longer a sponsor can't sign by an old link: their open asks on the project close.
create or replace function public.withdraw_sponsor_asks(p_project text, p_keep text[]) returns void
language sql security definer set search_path = public as $$
  update public.milestone_vouches v set state = 'withdrawn'
   where v.relationship = 'sponsor' and v.state = 'asked' and not (lower(v.email) = any (coalesce(p_keep, '{}')))
     and v.milestone_id in (select m.id from public.milestones m where m.project_id = p_project)
$$;

-- Name the sponsor company and its people (1 to 5 addresses; the list replaces the last one). An empty
-- company and no addresses removes the sponsor. Returns the company and the addresses added now (their
-- ids, so the server can send each one a welcome with its own follow link). Someone who stopped the
-- emails stays stopped if they're named again.
create or replace function public.set_project_sponsor(p_project text, p_company text, p_emails text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  co text := btrim(regexp_replace(coalesce(p_company, ''), '\s+', ' ', 'g'));
  addrs text[];
  e text;
  added jsonb;
begin
  if auth.uid() is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not public.can_set_sponsor(p_project) then
    raise exception 'Only the project''s owner or admins, or the class''s faculty, name its sponsor.' using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct x), '{}') into addrs
    from (select lower(btrim(a)) as x from unnest(coalesce(p_emails, '{}')) a) s where x <> '';

  if co = '' and cardinality(addrs) = 0 then
    perform public.withdraw_sponsor_asks(p_project, '{}');
    delete from public.project_sponsors where project_id = p_project;
    return jsonb_build_object('company', '', 'added', '[]'::jsonb);
  end if;
  if char_length(co) not between 2 and 80 then raise exception 'Add the sponsor company''s name.' using errcode = 'P0001'; end if;
  if co ~ '[<>]' then raise exception 'Leave out < and > in the company name.' using errcode = 'P0001'; end if;
  if cardinality(addrs) = 0 then raise exception 'Add at least one email at the sponsor.' using errcode = 'P0001'; end if;
  if cardinality(addrs) > 5 then raise exception 'Up to 5 sponsor emails a project.' using errcode = 'P0001'; end if;
  foreach e in array addrs loop
    if char_length(e) > 254 or public.vouch_email_kind(e) = '' then
      raise exception '% can''t follow the team: use the address they really use (not a throwaway inbox).', e using errcode = 'P0001';
    end if;
    if exists (select 1 from auth.users u where lower(u.email) = e and public.on_project_team(p_project, u.id)) then
      raise exception '% is on the project''s team. A sponsor is someone outside it.', e using errcode = 'P0001';
    end if;
  end loop;
  -- At most 20 new sponsor addresses a week per member, so this can't be used to mail strangers.
  if (select count(*) from public.project_sponsor_contacts c where c.added_by = auth.uid() and c.added_at > now() - interval '7 days')
     + (select count(*) from unnest(addrs) a where not exists (select 1 from public.project_sponsor_contacts c where c.project_id = p_project and c.email = a)) > 20 then
    raise exception 'You''ve added 20 sponsor emails this week. Try again in a few days.' using errcode = 'P0001';
  end if;

  insert into public.project_sponsors (project_id, company, set_by, updated_at) values (p_project, co, auth.uid(), now())
  on conflict (project_id) do update set company = excluded.company, set_by = excluded.set_by, updated_at = now();
  perform public.withdraw_sponsor_asks(p_project, addrs);
  delete from public.project_sponsor_contacts where project_id = p_project and not (email = any (addrs));
  with ins as (
    insert into public.project_sponsor_contacts (project_id, email, added_by)
    select p_project, a, auth.uid() from unnest(addrs) a
    on conflict (project_id, email) do nothing
    returning id, email
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'email', email) order by email), '[]') into added from ins;
  return jsonb_build_object('company', co, 'added', added);
end $$;

-- A project's sponsor, for whoever can read the project: the company and how many results it signed.
-- The addresses (and whether each still gets the emails) only for those who can change them.
create or replace function public.project_sponsor(p_project text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'company', s.company,
    'can_edit', public.can_set_sponsor(p_project),
    'signed', (select count(*) from public.milestones m where m.project_id = p_project and m.status = 'verified' and m.reviewer_role = 'sponsor'),
    'contacts', case when public.can_set_sponsor(p_project) then coalesce((
      select jsonb_agg(jsonb_build_object('email', c.email, 'stopped', c.stopped_at is not null,
               'last_sent', (select max(x.sent_at) from public.sponsor_sends x where x.contact_id = c.id)) order by c.email)
        from public.project_sponsor_contacts c where c.project_id = p_project), '[]') end)
  from public.project_sponsors s
  where s.project_id = p_project and auth.uid() is not null and public.is_member() and public.can_read_project(p_project)
$$;

-- ---------- 4. What sponsors hear about ----------
-- A milestone on a sponsored project asked to be signed (pending, from a draft or new), or signed.
create or replace function public.milestones_sponsor_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.private then return null; end if;  -- the student keeps it private: sponsors never hear of it
  if not exists (select 1 from public.project_sponsor_contacts c where c.project_id = new.project_id and c.stopped_at is null) then return null; end if;
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status = 'draft') then
    insert into public.sponsor_updates (milestone_id, kind) values (new.id, 'logged') on conflict do nothing;
  elsif new.status = 'verified' and (tg_op = 'INSERT' or old.status is distinct from 'verified') then
    insert into public.sponsor_updates (milestone_id, kind) values (new.id, 'signed') on conflict do nothing;
  end if;
  return null;
end $$;
drop trigger if exists milestones_sponsor_update on public.milestones;
create trigger milestones_sponsor_update after insert or update of status on public.milestones
  for each row execute function public.milestones_sponsor_update();

-- The emails due (service role only), from the last 7 days: one row per update and sponsor address
-- that still gets the emails and hasn't had it. A "logged" one only while the milestone still waits; a
-- "signed" one never to the sponsor who signed it, nor about something signed before they were named.
-- can_sign: the email may carry a sign link (nobody on the team now, no open ask to that address).
create or replace function public.sponsor_sends_due(p_limit integer default 200)
returns table (update_id bigint, contact_id bigint, kind text, email text, company text, project_id text, project text,
               class text, term text, member text, team text, title text, signed_by text, can_sign boolean)
language sql stable security definer set search_path = public as $$
  select u.id, c.id, u.kind, c.email, s.company, p.id, p.title, cm.name, cm.term,
         btrim(pr.first_name || ' ' || pr.last_name),
         (select string_agg(btrim(tp.first_name || ' ' || tp.last_name), ', ' order by t.ord)
            from (select p.owner_id as uid, 0 as ord union all select pm.uid, 1 from public.project_members pm where pm.project_id = p.id and pm.role <> 'viewer') t
            join public.profiles tp on tp.id = t.uid
           where not exists (select 1 from public.community_members f where f.community_id = cm.id and f.uid = t.uid and f.role in ('owner', 'admin', 'moderator'))),
         m.title,
         case when u.kind = 'signed' then coalesce(nullif(m.vouched_by, ''), nullif(m.reviewer_name, ''), 'the class') end,
         u.kind = 'logged'
           and not exists (select 1 from auth.users au where lower(au.email) = c.email and public.on_project_team(p.id, au.id))
           and not exists (select 1 from public.milestone_vouches v where v.milestone_id = m.id and lower(v.email) = c.email and v.state = 'asked' and v.expires_at > now())
    from public.sponsor_updates u
    join public.milestones m on m.id = u.milestone_id
    join public.projects p on p.id = m.project_id
    join public.project_sponsors s on s.project_id = p.id
    join public.project_sponsor_contacts c on c.project_id = p.id and c.stopped_at is null
    join public.communities cm on cm.id = p.community_id and cm.type = 'class'
    join public.profiles pr on pr.id = m.owner_id
   where u.created_at > now() - interval '7 days'
     and not m.private
     and not exists (select 1 from public.sponsor_sends x where x.update_id = u.id and x.contact_id = c.id)
     and ((u.kind = 'logged' and m.status = 'pending')
          or (u.kind = 'signed' and m.status = 'verified' and u.created_at >= c.added_at
              and not exists (select 1 from public.milestone_vouches v where v.milestone_id = m.id and v.state = 'vouched' and lower(v.email) = c.email)))
   order by u.id, c.id
   limit greatest(1, least(coalesce(p_limit, 200), 1000))
$$;

-- Claim one send before emailing (service role only), so overlapping runs can't both send it. Stores
-- the follow link's hash and, for a "logged" one that may still be signed, makes the ask behind the
-- sign link (only its hash). Returns the ask's id, 0 when the email carries no sign link, or null when
-- it was already claimed or isn't due.
create or replace function public.claim_sponsor_send(p_update bigint, p_contact bigint, p_token_hash text, p_link_hash text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  u public.sponsor_updates; c public.project_sponsor_contacts; m public.milestones; vid bigint;
begin
  if coalesce(p_link_hash, '') !~ '^[0-9a-f]{64}$' then return null; end if;
  select * into u from public.sponsor_updates where id = p_update;
  select * into c from public.project_sponsor_contacts where id = p_contact and stopped_at is null;
  if u.id is null or c.id is null then return null; end if;
  select * into m from public.milestones where id = u.milestone_id for update;
  if m.id is null or m.project_id <> c.project_id or m.private then return null; end if;
  insert into public.sponsor_sends (update_id, contact_id) values (u.id, c.id) on conflict do nothing;
  if not found then return null; end if;
  insert into public.sponsor_links (hash, contact_id) values (p_link_hash, c.id);
  if u.kind = 'logged' and m.status = 'pending' and coalesce(p_token_hash, '') ~ '^[0-9a-f]{64}$'
     and not exists (select 1 from auth.users au where lower(au.email) = c.email and public.on_project_team(m.project_id, au.id))
     and not exists (select 1 from public.milestone_vouches v where v.milestone_id = m.id and lower(v.email) = c.email and v.state = 'asked' and v.expires_at > now()) then
    insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash)
    values (m.id, m.owner_id, c.email, 'sponsor', p_token_hash) returning id into vid;
    update public.sponsor_sends set vouch_id = vid where update_id = u.id and contact_id = c.id;
    insert into public.verification_events (milestone_id, community_id, actor_id, actor_role, action, note)
    values (m.id, m.community_id, null, 'sponsor', 'vouch_requested', 'sponsor at ' || split_part(c.email, '@', 2));
  end if;
  return coalesce(vid, 0);
end $$;

-- A send whose email never went out: hand the claim back for the next run, and close its ask and link.
create or replace function public.release_sponsor_send(p_update bigint, p_contact bigint, p_link_hash text) returns void
language plpgsql security definer set search_path = public as $$
declare vid bigint;
begin
  delete from public.sponsor_sends where update_id = p_update and contact_id = p_contact returning vouch_id into vid;
  if vid is not null then update public.milestone_vouches set state = 'withdrawn' where id = vid and state = 'asked'; end if;
  delete from public.sponsor_links where hash = p_link_hash and contact_id = p_contact;
end $$;

-- A follow link for the welcome email, sent when someone is named a sponsor (service role only).
create or replace function public.add_sponsor_link(p_contact bigint, p_link_hash text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_link_hash, '') !~ '^[0-9a-f]{64}$' then return false; end if;
  if not exists (select 1 from public.project_sponsor_contacts where id = p_contact and stopped_at is null) then return false; end if;
  insert into public.sponsor_links (hash, contact_id) values (p_link_hash, p_contact) on conflict do nothing;
  return found;
end $$;

-- ---------- 4b. Talk to this team ----------
-- What the sponsor and the team wrote each other about one project. Never an email address: a sponsor
-- is named by the name they gave and the company, a member by their name.
create table if not exists public.sponsor_messages (
  id bigint generated always as identity primary key,
  project_id text not null references public.projects (id) on delete cascade,
  from_sponsor boolean not null,
  contact_id bigint references public.project_sponsor_contacts (id) on delete set null,
  link_hash text check (link_hash is null or link_hash ~ '^[0-9a-f]{64}$'),
  sponsor_email text check (sponsor_email is null or sponsor_email = lower(sponsor_email)),
  author_id uuid references public.profiles (id) on delete set null,
  author_name text not null check (char_length(author_name) between 1 and 80 and author_name !~ '[<>\r\n]'),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists sponsor_messages_project_idx on public.sponsor_messages (project_id, created_at);
create index if not exists sponsor_messages_contact_idx on public.sponsor_messages (contact_id);
create index if not exists sponsor_messages_link_idx on public.sponsor_messages (link_hash, created_at) where link_hash is not null;
create index if not exists sponsor_messages_email_idx on public.sponsor_messages (sponsor_email, created_at) where sponsor_email is not null;
create index if not exists sponsor_messages_author_idx on public.sponsor_messages (author_id, created_at);
alter table public.sponsor_messages enable row level security;
revoke all on public.sponsor_messages from anon, authenticated;

-- A sponsor's message is a notification for the team and the faculty, opening the project.
alter table public.notifications add column if not exists project_id text references public.projects (id) on delete cascade;
create index if not exists notifications_project_idx on public.notifications (project_id) where project_id is not null;
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'like', 'comment', 'follow', 'connect_request', 'connect_accepted', 'community_request', 'community_approved',
  'milestone_request', 'milestone_verified', 'milestone_declined', 'mention', 'company_view', 'proof_shared',
  'school_club_waiting', 'school_club_decided', 'sponsor_message'));

-- The thread, oldest first (internal: the follow page and sponsor_thread() call it).
create or replace function public.sponsor_thread_rows(p_project text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'from_sponsor', m.from_sponsor, 'name', m.author_name,
           'company', case when m.from_sponsor then s.company end, 'body', m.body, 'at', m.created_at) order by m.created_at, m.id), '[]')
  from public.sponsor_messages m left join public.project_sponsors s on s.project_id = m.project_id
  where m.project_id = p_project
$$;

-- Who reads the thread in Brazework: the project's team (owner, admins, teammates) and the class's
-- faculty and TAs.
create or replace function public.can_read_sponsor_thread(p_project text) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from public.projects p join public.communities c on c.id = p.community_id
     where p.id = p_project and c.type = 'class'
       and (public.project_role(p.id, auth.uid()) in ('owner', 'admin', 'member') or public.my_rank(c.id) >= 3))
$$;

create or replace function public.sponsor_thread(p_project text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.is_member() and public.can_read_sponsor_thread(p_project) then public.sponsor_thread_rows(p_project) end
$$;

-- The sponsor writes, from a live follow link. Returns the message's id.
create or replace function public.sponsor_write(p_hash text, p_name text, p_body text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  l public.sponsor_links; c public.project_sponsor_contacts; s public.project_sponsors; p public.projects; cm public.communities;
  nm text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  bd text := btrim(coalesce(p_body, ''));
  mid bigint;
begin
  select * into l from public.sponsor_links where coalesce(p_hash, '') ~ '^[0-9a-f]{64}$' and hash = p_hash and expires_at > now();
  if l.hash is null then raise exception 'This link can''t send messages any more. The newest email from the team has a fresh one.' using errcode = 'P0001'; end if;
  select * into c from public.project_sponsor_contacts where id = l.contact_id;
  if c.id is null or c.stopped_at is not null then
    raise exception 'You stopped this team''s emails. Start them again to write to the team.' using errcode = 'P0001';
  end if;
  select * into s from public.project_sponsors where project_id = c.project_id;
  select * into p from public.projects where id = c.project_id;
  select * into cm from public.communities where id = p.community_id;
  if char_length(nm) not between 2 and 80 or nm ~ '[<>]' then raise exception 'Add your name, so the team knows who wrote.' using errcode = 'P0001'; end if;
  if char_length(bd) not between 10 and 1000 then raise exception 'Write a short message: between 10 and 1,000 characters.' using errcode = 'P0001'; end if;
  if (select count(*) from public.sponsor_messages where link_hash = l.hash and created_at > now() - interval '1 day') >= 3 then
    raise exception 'You''ve sent 3 messages from this link today. Try again tomorrow.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.sponsor_messages where sponsor_email = c.email and created_at > now() - interval '30 days') >= 8 then
    raise exception 'This address has sent 8 messages to teams this month, which is the limit.' using errcode = 'P0001';
  end if;
  insert into public.sponsor_messages (project_id, from_sponsor, contact_id, link_hash, sponsor_email, author_name, body)
  values (p.id, true, c.id, l.hash, c.email, nm, bd) returning id into mid;
  -- The team and the class's faculty hear about it in Brazework.
  insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, community_id, community_name, snippet, project_id)
  select distinct w.uid, null::uuid, nm, '', 'sponsor_message', cm.id, s.company, left(bd, 140), p.id
    from (select p.owner_id as uid
          union select pm.uid from public.project_members pm where pm.project_id = p.id and pm.role <> 'viewer'
          union select f.uid from public.community_members f where f.community_id = cm.id and f.role in ('owner', 'admin', 'moderator')) w
    where exists (select 1 from public.profiles pr where pr.id = w.uid);
  return mid;
end $$;

-- A member of the team (or the class's faculty) replies; Brazework emails the sponsor.
create or replace function public.reply_to_sponsor(p_project text, p_body text) returns bigint
language plpgsql security definer set search_path = public as $$
declare me public.profiles; bd text := btrim(coalesce(p_body, '')); mid bigint;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or not public.can_read_sponsor_thread(p_project) then
    raise exception 'Only the project''s team and the class''s faculty write to its sponsor.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.project_sponsor_contacts c where c.project_id = p_project and c.stopped_at is null) then
    raise exception 'Nobody at the sponsor gets this team''s emails right now.' using errcode = 'P0001';
  end if;
  if char_length(bd) not between 2 and 1000 then raise exception 'Write a reply of up to 1,000 characters.' using errcode = 'P0001'; end if;
  if (select count(*) from public.sponsor_messages where author_id = me.id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'You''ve sent 20 replies today. Try again tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.sponsor_messages (project_id, from_sponsor, author_id, author_name, body)
  values (p_project, false, me.id, left(btrim(coalesce(me.first_name, '') || ' ' || coalesce(me.last_name, '')), 80), bd)
  returning id into mid;
  return mid;
end $$;

-- Who the server emails about one message (service role only). A sponsor's message: each student on
-- the team with a confirmed address who hasn't turned message alerts off. A reply: each sponsor address
-- that still gets the emails (with its id, for a fresh follow link).
create or replace function public.sponsor_message_recipients(p_message bigint)
returns table (contact_id bigint, email text, first_name text, from_sponsor boolean, author text, company text, project_id text, project text, body text)
language sql stable security definer set search_path = public as $$
  with m as (select * from public.sponsor_messages where id = p_message),
       ctx as (select m.*, s.company, p.title, p.owner_id, p.community_id from m join public.projects p on p.id = m.project_id
               left join public.project_sponsors s on s.project_id = m.project_id)
  select null::bigint, u.email::text, pr.first_name, true, x.author_name, x.company, x.project_id, x.title, x.body
    from ctx x
    join lateral (select x.owner_id as uid union select pm.uid from public.project_members pm where pm.project_id = x.project_id and pm.role <> 'viewer') t on true
    join public.profiles pr on pr.id = t.uid
    join auth.users u on u.id = t.uid and u.email_confirmed_at is not null
   where x.from_sponsor
     and not exists (select 1 from public.community_members f where f.community_id = x.community_id and f.uid = t.uid and f.role in ('owner', 'admin', 'moderator'))
     and coalesce((select e.alert_messages from public.email_prefs e where e.user_id = t.uid), true)
  union all
  select c.id, c.email, '', false, x.author_name, x.company, x.project_id, x.title, x.body
    from ctx x join public.project_sponsor_contacts c on c.project_id = x.project_id and c.stopped_at is null
   where not x.from_sponsor
$$;

-- ---------- 5. Following the team, signed out ----------
-- What a follow link shows: the project, its class, the team's names, and its milestones as they stand
-- (asked or signed; never drafts, details or evidence). Null for an unknown or expired link.
create or replace function public.sponsor_follow(p_hash text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'company', s.company, 'email', c.email, 'following', c.stopped_at is null, 'can_write', c.stopped_at is null, 'expires_at', l.expires_at,
    'messages', public.sponsor_thread_rows(p.id),
    'project', p.title, 'summary', p.summary, 'class', cm.name, 'term', cm.term,
    'school', coalesce((select o.name from public.organizations o where o.type = 'school' and lower(o.domain) = lower(cm.school_domain) limit 1), cm.school_domain),
    'team', coalesce((select jsonb_agg(jsonb_build_object('name', btrim(tp.first_name || ' ' || tp.last_name), 'headline', tp.headline) order by t.ord, tp.first_name)
        from (select p.owner_id as uid, 0 as ord union all select pm.uid, 1 from public.project_members pm where pm.project_id = p.id and pm.role <> 'viewer') t
        join public.profiles tp on tp.id = t.uid
       where not exists (select 1 from public.community_members f where f.community_id = cm.id and f.uid = t.uid and f.role in ('owner', 'admin', 'moderator'))), '[]'),
    'milestones', coalesce((select jsonb_agg(jsonb_build_object(
          'title', m.title, 'on', m.achieved_on, 'state', case when m.status = 'verified' then 'signed' else 'waiting' end,
          'by', btrim(mp.first_name || ' ' || mp.last_name),
          'signed_by', case when m.status = 'verified' then coalesce(nullif(m.vouched_by, ''), nullif(m.reviewer_name, ''), cm.name) end,
          'you_signed', exists (select 1 from public.milestone_vouches v where v.milestone_id = m.id and v.state = 'vouched' and lower(v.email) = c.email))
        order by m.achieved_on desc, m.created_at desc)
        from public.milestones m join public.profiles mp on mp.id = m.owner_id
       where m.project_id = p.id and m.status in ('pending', 'verified') and not m.private), '[]'))
  from public.sponsor_links l
  join public.project_sponsor_contacts c on c.id = l.contact_id
  join public.project_sponsors s on s.project_id = c.project_id
  join public.projects p on p.id = s.project_id
  join public.communities cm on cm.id = p.community_id
  where coalesce(p_hash, '') ~ '^[0-9a-f]{64}$' and l.hash = p_hash and l.expires_at > now()
$$;

-- Stop (or restart) the emails from a follow link.
create or replace function public.set_sponsor_emails(p_hash text, p_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare cid bigint;
begin
  select l.contact_id into cid from public.sponsor_links l where coalesce(p_hash, '') ~ '^[0-9a-f]{64}$' and l.hash = p_hash and l.expires_at > now();
  if cid is null then raise exception 'That link isn''t valid any more.' using errcode = 'P0001'; end if;
  update public.project_sponsor_contacts set stopped_at = case when coalesce(p_on, false) then null else coalesce(stopped_at, now()) end where id = cid;
  return coalesce(p_on, false);
end $$;

-- ---------- 5b. Private stays private ----------
-- Marking a milestone private closes every open sponsor ask on it, so no sponsor link can sign it.
create or replace function public.milestones_private_sponsor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.private and not coalesce(old.private, false) then
    update public.milestone_vouches set state = 'withdrawn'
     where milestone_id = new.id and relationship = 'sponsor' and state = 'asked';
  end if;
  return null;
end $$;
drop trigger if exists milestones_private_sponsor on public.milestones;
create trigger milestones_private_sponsor after update of private on public.milestones
  for each row execute function public.milestones_private_sponsor();

-- What a sign link shows (signer-tools.sql's, opened by either link), with one change: a sponsor's link
-- to a milestone its student keeps private shows nothing of it, only that the ask is closed.
create or replace function public.vouch_preview(p_token_hash text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v public.milestone_vouches := public.vouch_by_hash(p_token_hash); m public.milestones; p public.profiles; pr public.projects;
begin
  if v.id is null then return null; end if;
  select * into m from public.milestones where id = v.milestone_id;
  if v.relationship = 'sponsor' and m.private then
    return jsonb_build_object('state', 'withdrawn', 'email', v.email, 'relationship', v.relationship, 'member', '', 'project', '',
      'title', '', 'detail', '', 'evidence', '', 'evidence_items', '[]'::jsonb, 'achieved_on', null, 'expires_at', v.expires_at);
  end if;
  select * into p from public.profiles where id = v.requested_by;
  select * into pr from public.projects where id = m.project_id;
  return jsonb_build_object(
    'state', case when v.state = 'asked' and v.expires_at <= now() then 'expired' else v.state end,
    'email', v.email, 'relationship', v.relationship,
    'member', btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')),
    'project', coalesce(pr.title, ''),
    'title', m.title, 'detail', m.detail, 'evidence', m.evidence, 'evidence_items', m.evidence_items,
    'achieved_on', m.achieved_on, 'expires_at', v.expires_at);
end $$;

-- ---------- 6. What the school and the class see: names and counts ----------
-- The school's admins: each sponsor company, with the classes and projects it sponsors and the results
-- its people signed. Never a project, a milestone or an address.
create or replace function public.school_sponsors(p_domain text)
returns table (company text, classes integer, projects integer, signed integer)
language plpgsql stable security definer set search_path = public as $$
declare d text := lower(p_domain);
begin
  if not public.runs_school(d) then raise exception 'Only your school''s admins see this.' using errcode = '42501'; end if;
  return query
    with sp as (
      select lower(s.company) as k, s.company, p.id as pid, p.community_id as cid
        from public.project_sponsors s
        join public.projects p on p.id = s.project_id
        join public.communities c on c.id = p.community_id
       where c.type = 'class' and c.school_domain = d
         and exists (select 1 from public.project_sponsor_contacts x where x.project_id = s.project_id)
    ), signed as (
      select m.project_id, count(*) as n from public.milestones m
       where m.status = 'verified' and m.reviewer_role = 'sponsor' and m.project_id in (select pid from sp)
       group by m.project_id
    )
    select min(sp.company), count(distinct sp.cid)::int, count(distinct sp.pid)::int, coalesce(sum(signed.n), 0)::int
      from sp left join signed on signed.project_id = sp.pid
     group by sp.k
     order by 3 desc, 1;
end $$;

-- A class's sponsors, for its members and the school's admins: each sponsored project's company and
-- what its people signed. The project (id and title) only where the reader may read the project.
create or replace function public.class_sponsors(p_cid text)
returns table (company text, project_id text, project text, signed integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not exists (select 1 from public.communities c where c.id = p_cid and c.type = 'class'
                 and (public.my_rank(c.id) >= 1 or public.runs_school(c.school_domain))) then
    raise exception 'Only the class and its school see this.' using errcode = '42501';
  end if;
  return query
    select s.company,
           case when public.can_read_project(p.id) then p.id end,
           case when public.can_read_project(p.id) then p.title end,
           (select count(*)::int from public.milestones m where m.project_id = p.id and m.status = 'verified' and m.reviewer_role = 'sponsor')
      from public.project_sponsors s join public.projects p on p.id = s.project_id
     where p.community_id = p_cid and exists (select 1 from public.project_sponsor_contacts x where x.project_id = s.project_id)
     order by s.company, p.title;
end $$;

-- ---------- 7. A member's own asks ----------
-- The ask, as in personal-email-signers.sql, with one change: the sponsor's open asks (made by the
-- server, one per sponsor address) don't use up the member's 3 open asks on a milestone.
create or replace function public.request_vouch(p_milestone text, p_email text, p_relationship text, p_token_hash text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  m public.milestones;
  addr text := lower(btrim(coalesce(p_email, '')));
  new_id bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into m from public.milestones where id = p_milestone for update;
  if m.id is null or m.owner_id <> auth.uid() then raise exception 'You can only ask about your own milestones.' using errcode = '42501'; end if;
  if m.status not in ('draft', 'pending') then raise exception 'This milestone isn''t waiting for proof.' using errcode = 'P0001'; end if;
  if m.evidence = '' and jsonb_array_length(m.evidence_items) = 0 then
    raise exception 'Add evidence first, so they can see what they''re vouching for.' using errcode = 'P0001';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  if p_relationship not in ('professor', 'ta', 'pi', 'manager', 'mentor', 'other') then raise exception 'Pick how they know your work.' using errcode = 'P0001'; end if;
  if not public.vouch_email_ok(addr) then
    raise exception 'Use the email they really use: a throwaway inbox can''t sign.' using errcode = 'P0001';
  end if;
  -- Never yourself, and never anyone on the project's team.
  if exists (select 1 from auth.users u where lower(u.email) = addr
             and (u.id = auth.uid() or public.on_project_team(m.project_id, u.id))) then
    raise exception 'Ask someone who isn''t on the project.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.milestone_vouches where milestone_id = m.id and state = 'asked' and expires_at > now() and relationship <> 'sponsor') >= 3 then
    raise exception 'You''ve asked 3 people about this one already. Wait for them to answer.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.milestone_vouches where milestone_id = m.id and lower(email) = addr and state = 'asked' and expires_at > now()) then
    raise exception 'You''ve already asked them about this one.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.milestone_vouches where requested_by = auth.uid() and created_at > now() - interval '7 days') >= 10 then
    raise exception 'You''ve sent 10 asks this week. Try again in a few days.' using errcode = 'P0001';
  end if;
  insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash)
  values (m.id, auth.uid(), addr, p_relationship, p_token_hash) returning id into new_id;
  if m.status = 'draft' then update public.milestones set status = 'pending' where id = m.id; end if;
  insert into public.verification_events (milestone_id, community_id, actor_id, actor_role, action, note)
  values (m.id, m.community_id, auth.uid(), 'member', 'vouch_requested', p_relationship || ' at ' || split_part(addr, '@', 2));
  return new_id;
end $$;

-- Lets the app (lib/db-features.ts) and the health check see this step has run.
create or replace function public.capstone_sponsors_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

-- Supabase grants new functions to anon and authenticated by name, so each is revoked by name.
revoke execute on function public.can_set_sponsor(text), public.set_project_sponsor(text, text, text[]), public.project_sponsor(text),
  public.school_sponsors(text), public.class_sponsors(text) from public, anon;
grant execute on function public.can_set_sponsor(text), public.set_project_sponsor(text, text, text[]), public.project_sponsor(text),
  public.school_sponsors(text), public.class_sponsors(text), public.capstone_sponsors_ready() to authenticated;
revoke execute on function public.milestones_sponsor_update(), public.milestones_private_sponsor(), public.withdraw_sponsor_asks(text, text[]) from public, anon, authenticated;
revoke execute on function public.request_vouch(text, text, text, text) from public, anon;
grant execute on function public.request_vouch(text, text, text, text) to authenticated;
revoke execute on function public.sponsor_sends_due(integer), public.claim_sponsor_send(bigint, bigint, text, text),
  public.release_sponsor_send(bigint, bigint, text), public.add_sponsor_link(bigint, text) from public, anon, authenticated;
grant execute on function public.sponsor_sends_due(integer), public.claim_sponsor_send(bigint, bigint, text, text),
  public.release_sponsor_send(bigint, bigint, text), public.add_sponsor_link(bigint, text) to service_role;
-- The follow page is opened signed out: the link (its hash) is the only way in, as for a vouch link.
revoke execute on function public.sponsor_follow(text), public.set_sponsor_emails(text, boolean), public.sponsor_write(text, text, text) from public;
grant execute on function public.sponsor_follow(text), public.set_sponsor_emails(text, boolean), public.sponsor_write(text, text, text) to anon, authenticated;
-- Talk to this team: the thread and replies for the team and faculty; addresses only for the server.
revoke execute on function public.sponsor_thread_rows(text), public.sponsor_message_recipients(bigint) from public, anon, authenticated;
grant execute on function public.sponsor_message_recipients(bigint) to service_role;
revoke execute on function public.can_read_sponsor_thread(text), public.sponsor_thread(text), public.reply_to_sponsor(text, text) from public, anon;
grant execute on function public.can_read_sponsor_thread(text), public.sponsor_thread(text), public.reply_to_sponsor(text, text) to authenticated;
