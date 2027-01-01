-- Step 148: hires, and practice problems. Run after build-workspace.sql (and torch-introductions.sql, challenges.sql). Additive
-- and safe to run again.
--
-- Two things a company does here that end in something real:
--   1. It hires someone it met through an introduction. That's recorded only when both sides say so, each on their own.
--      Nothing is charged by this file. The company agreed the fee before its first introduction (hire_terms, below), it says
--      which of the two amounts applies, and the founders send an invoice.
--   2. It posts a practice problem. A builder ships an answer, and the company's own person signs it, because they saw it work.
--
-- The rules, held here and not only on the page:
--   - One side saying "hired" records nothing and tells nobody.
--   - Only the admins of a verified company sign, only work sent to their own problem, never their own work and never a
--     project they're on. A signature says who signed and where they work.
--   - Nobody's work is ranked or turned down here. A company that isn't ready to sign simply hasn't signed.
--   - A company's first open problem is free. One with a prize still goes through a sponsorship, so a promise of money is
--     looked at by a person before it's shown to anyone.

create table if not exists public.hires (
  id uuid primary key default gen_random_uuid(),
  ask_id uuid not null unique references public.match_asks (id) on delete cascade,
  org_id text not null references public.organizations (id) on delete cascade,
  uid uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  state text not null default 'new' check (state in ('new', 'invoiced', 'paid', 'waived')),
  created_at timestamptz not null default now()
);
create index if not exists hires_org_idx on public.hires (org_id, created_at desc);
create index if not exists hires_uid_idx on public.hires (uid);
alter table public.hires enable row level security;
revoke all on public.hires from anon, authenticated; -- no policies: only the functions below

create or replace function public.match_asks_hired() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.person_says = 'hired' and new.company_says = 'hired' then
    insert into public.hires (ask_id, org_id, uid, title)
      select new.id, n.org_id, new.uid, n.title from public.company_needs n where n.id = new.need_id
      on conflict (ask_id) do nothing;
  end if;
  return null;
end $$;
drop trigger if exists match_asks_hired on public.match_asks;
create trigger match_asks_hired after update of person_says, company_says on public.match_asks for each row execute function public.match_asks_hired();

-- What the company agreed to pay, kept as it was agreed: changing the fees later changes no agreement already made.
-- Two amounts, inside the range on /pricing; the founders set them in /admin without a deploy.
insert into public.app_config (key, value) values ('hire_fee_first', '3000'), ('hire_fee_experienced', '5000') on conflict (key) do nothing;
create table if not exists public.hire_terms (
  id uuid primary key default gen_random_uuid(),
  org_id text not null references public.organizations (id) on delete cascade,
  agreed_by uuid references public.profiles (id) on delete set null,
  agreed_name text not null,
  agreed_role text not null check (char_length(agreed_role) between 2 and 80),
  fee_first int not null check (fee_first > 0),
  fee_experienced int not null check (fee_experienced > 0),
  lines jsonb not null,
  agreed_at timestamptz not null default now()
);
create unique index if not exists hire_terms_org_key on public.hire_terms (org_id);
alter table public.hire_terms enable row level security;
revoke all on public.hire_terms from anon, authenticated; -- no policies: only the functions below
alter table public.hires add column if not exists level text check (level in ('first', 'experienced'));
alter table public.hires add column if not exists fee int;

create or replace function public.hire_terms_lines(p_first int, p_experienced int) returns jsonb
language sql immutable set search_path = public as $$
  select jsonb_build_array(
    'Meeting people is free, however many you meet.',
    'You pay one flat fee when you hire someone Brazework introduced to you: $' || to_char(p_first, 'FM999,999') || ' for an internship or a first job, $' || to_char(p_experienced, 'FM999,999') || ' for anyone with more experience.',
    'It''s a hire when you and that person both say so here. Then we send you an invoice. Nothing is charged before that.',
    'The person you hire never pays anything.',
    'Torch, our AI agent, suggests people. Someone at your company decides who to meet and who to hire.',
    'These amounts stay as you agreed them, even if our prices change.')
$$;
-- The terms for a company's own admins: what they agreed, or what they'd be agreeing to.
create or replace function public.org_hire_terms(p_org text) returns table (fee_first int, fee_experienced int, lines jsonb, agreed_name text, agreed_role text, agreed_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare f int := public.config_int('hire_fee_first', 3000); x int := public.config_int('hire_fee_experienced', 5000);
begin
  if not public.is_org_admin(p_org) then raise exception 'Not your company.' using errcode = '42501'; end if;
  return query select t.fee_first, t.fee_experienced, t.lines, t.agreed_name, t.agreed_role, t.agreed_at from public.hire_terms t where t.org_id = p_org;
  if not found then return query select f, x, public.hire_terms_lines(f, x), null::text, null::text, null::timestamptz; end if;
end $$;
-- The amounts they read come back with the yes, so nobody agrees to a number that changed while the page was open.
create or replace function public.agree_hire_terms(p_org text, p_role text, p_first int, p_experienced int) returns void
language plpgsql security definer set search_path = public as $$
declare f int := public.config_int('hire_fee_first', 3000); x int := public.config_int('hire_fee_experienced', 5000); r text := btrim(coalesce(p_role, '')); nm text;
begin
  if auth.uid() is null or not public.is_org_admin(p_org) or not exists (select 1 from public.organizations where id = p_org and type = 'company' and verification_status = 'verified') then
    raise exception 'Only an admin of a verified company can agree to this.' using errcode = '42501';
  end if;
  if char_length(r) not between 2 and 80 or r ~ '[<>]' then raise exception 'Say what your role is.' using errcode = 'P0001'; end if;
  if p_first is distinct from f or p_experienced is distinct from x then raise exception 'The fee changed while this page was open. Reload and read it again.' using errcode = 'P0001'; end if;
  select btrim(first_name || ' ' || last_name) into nm from public.profiles where id = auth.uid();
  insert into public.hire_terms (org_id, agreed_by, agreed_name, agreed_role, fee_first, fee_experienced, lines) values (p_org, auth.uid(), nm, r, f, x, public.hire_terms_lines(f, x)) on conflict (org_id) do nothing;
end $$;
-- No company asks for an introduction, or says yes to one, before it has agreed the fee.
create or replace function public.match_asks_terms() returns trigger
language plpgsql security definer set search_path = public as $$
declare o text;
begin
  if (tg_op = 'INSERT' and new.via = 'company') or (tg_op = 'UPDATE' and new.via = 'person' and new.state = 'yes' and old.state <> 'yes') then
    select org_id into o from public.company_needs where id = new.need_id;
    if auth.uid() is not null and public.is_org_admin(o) and not exists (select 1 from public.hire_terms where org_id = o) then
      raise exception 'Agree the hiring fee first. It''s once for your company, and meeting people stays free.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists match_asks_terms on public.match_asks;
create trigger match_asks_terms before insert or update of state on public.match_asks for each row execute function public.match_asks_terms();

drop function if exists public.org_hires(text); drop function if exists public.admin_hires();
create or replace function public.org_hires(p_org text) returns table (id uuid, person text, uid uuid, title text, state text, created_at timestamptz, level text, fee int)
language sql stable security definer set search_path = public as $$
  select h.id, btrim(p.first_name || ' ' || p.last_name), h.uid, h.title, h.state, h.created_at, h.level, h.fee
  from public.hires h join public.profiles p on p.id = h.uid where h.org_id = p_org and public.is_org_admin(p_org) order by h.created_at desc limit 50
$$;
-- Which of the two amounts this hire is. The company says; the amount comes from what it agreed. It can change until the invoice goes.
create or replace function public.set_hire_level(p_id uuid, p_level text) returns void
language plpgsql security definer set search_path = public as $$
declare h public.hires; t public.hire_terms;
begin
  select * into h from public.hires where id = p_id for update;
  if h.id is null or not public.is_org_admin(h.org_id) then raise exception 'Not one of your company''s.' using errcode = '42501'; end if;
  if p_level not in ('first', 'experienced') then raise exception 'Pick one of the two.' using errcode = 'P0001'; end if;
  if h.state <> 'new' then raise exception 'The invoice for this one is already out. Write to us if it''s wrong.' using errcode = 'P0001'; end if;
  select * into t from public.hire_terms where org_id = h.org_id;
  if t.id is null then raise exception 'Agree the hiring fee first.' using errcode = 'P0001'; end if;
  update public.hires set level = p_level, fee = case p_level when 'first' then t.fee_first else t.fee_experienced end where id = h.id;
end $$;
create or replace function public.admin_hires() returns table (id uuid, company text, person text, title text, state text, created_at timestamptz, level text, fee int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_forge_admin() then raise exception 'Brazework admins only.' using errcode = '42501'; end if;
  return query select h.id, o.name, btrim(p.first_name || ' ' || p.last_name), h.title, h.state, h.created_at, h.level, h.fee
    from public.hires h join public.organizations o on o.id = h.org_id join public.profiles p on p.id = h.uid order by h.created_at desc limit 200;
end $$;
create or replace function public.hire_fees() returns table (fee_first int, fee_experienced int, agreed int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_forge_admin() then raise exception 'Brazework admins only.' using errcode = '42501'; end if;
  return query select public.config_int('hire_fee_first', 3000), public.config_int('hire_fee_experienced', 5000), (select count(*)::int from public.hire_terms);
end $$;
create or replace function public.set_hire_fees(p_first int, p_experienced int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_forge_admin() then raise exception 'Brazework admins only.' using errcode = '42501'; end if;
  if p_first is null or p_experienced is null or p_first <= 0 or p_experienced < p_first then raise exception 'The second amount is the same or higher.' using errcode = 'P0001'; end if;
  insert into public.app_config (key, value) values ('hire_fee_first', to_jsonb(p_first)), ('hire_fee_experienced', to_jsonb(p_experienced)) on conflict (key) do update set value = excluded.value;
end $$;
create or replace function public.set_hire_state(p_id uuid, p_state text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_forge_admin() then raise exception 'Brazework admins only.' using errcode = '42501'; end if;
  if p_state not in ('new', 'invoiced', 'paid', 'waived') then raise exception 'Unknown state.' using errcode = 'P0001'; end if;
  update public.hires set state = p_state where id = p_id;
  if not found then raise exception 'No such hire.' using errcode = 'P0001'; end if;
end $$;

-- ---------- Real problems ----------
alter table public.challenge_entries add column if not exists milestone_id text references public.milestones (id) on delete set null;
alter table public.challenge_entries add column if not exists shipped_at timestamptz;
create index if not exists challenge_entries_milestone_idx on public.challenge_entries (milestone_id) where milestone_id is not null;

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'like', 'comment', 'follow', 'connect_request', 'connect_accepted', 'community_request', 'community_approved',
  'milestone_request', 'milestone_verified', 'milestone_declined', 'mention', 'company_view', 'proof_shared',
  'school_club_waiting', 'school_club_decided', 'sponsor_message', 'plan_signed', 'plan_declined',
  'proof_sent', 'proof_answered', 'record_asked', 'intro_answered', 'match_asked', 'match_yes',
  'match_offered', 'intro_times', 'intro_set', 'intro_nudge', 'torch_found', 'challenge_shipped'));

-- As in challenges.sql, and a verified company's first open problem is free when it has no prize.
create or replace function public.publish_challenge(p_id text) returns text
language plpgsql security definer set search_path = public as $$
declare c public.challenges; free boolean;
begin
  select * into c from public.challenges where id = p_id for update;
  if c.id is null or not public.is_org_admin(c.org_id) then raise exception 'Only the sponsor''s admins can publish this challenge.' using errcode = '42501'; end if;
  if c.status <> 'draft' then raise exception 'This challenge is already live.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('publish_challenge:' || c.org_id, 0));
  free := btrim(c.prize) = '' and exists (select 1 from public.organizations o where o.id = c.org_id and o.type = 'company' and o.verification_status = 'verified')
    and not exists (select 1 from public.challenges x where x.org_id = c.org_id and x.id <> c.id and x.status = 'open' and x.sponsorship not in ('paid', 'pilot'));
  if c.sponsorship not in ('paid', 'pilot') and btrim(c.prize) <> '' then raise exception 'Sponsor the challenge first. Someone here reads a prize before anyone else does.' using errcode = 'P0001'; end if;
  if c.sponsorship not in ('paid', 'pilot') and not free then
    raise exception 'Your first open problem is free. Close it, or sponsor this one, to post another.' using errcode = 'P0001';
  end if;
  if free and c.sponsorship not in ('paid', 'pilot') and not c.practice_ok then
    raise exception 'Say it''s a practice problem first: one you''ve already solved or made up, and won''t use the answers to.' using errcode = 'P0001';
  end if;
  if c.deadline <= now() + interval '1 day' then raise exception 'Set a deadline at least a day away.' using errcode = 'P0001'; end if;
  update public.challenges set status = 'open' where id = p_id;
  return 'open';
end $$;

-- "It works": the builder points their entry at the result, and the company hears about it.
create or replace function public.ship_entry(p_entry bigint, p_milestone text) returns void
language plpgsql security definer set search_path = public as $$
declare e public.challenge_entries; c public.challenges; m public.milestones; me public.profiles;
begin
  select * into e from public.challenge_entries where id = p_entry and uid = auth.uid() for update;
  if e.id is null then raise exception 'That isn''t your entry.' using errcode = '42501'; end if;
  select * into c from public.challenges where id = e.challenge_id;
  if c.status not in ('open', 'judging') then raise exception 'This one is closed.' using errcode = 'P0001'; end if;
  select * into m from public.milestones where id = p_milestone and owner_id = auth.uid() and project_id = e.project_id;
  if m.id is null or m.status not in ('draft', 'pending') then raise exception 'Pick a result on this project that isn''t signed yet.' using errcode = 'P0001'; end if;
  if m.evidence = '' and jsonb_array_length(m.evidence_items) = 0 then raise exception 'Add a photo or a link that shows it first.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.challenge_entries x join public.milestones y on y.id = x.milestone_id where x.id = e.id and y.status = 'verified') then raise exception 'They already signed this.' using errcode = 'P0001'; end if;
  update public.challenge_entries set milestone_id = m.id, shipped_at = now() where id = e.id;
  select * into me from public.profiles where id = auth.uid();
  insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, milestone_id, community_name, snippet)
    select a.uid, auth.uid(), me.first_name, me.last_name, 'challenge_shipped', null, c.id, left(c.title, 140) from public.organization_admins a where a.org_id = c.org_id and e.milestone_id is distinct from m.id;
end $$;

-- What was sent to a problem: for the company that posted it, and each builder's own.
create or replace function public.challenge_ships(p_challenge text) returns table (entry_id bigint, title text, detail text, evidence text, evidence_items jsonb, signed boolean, signed_by text, shipped_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.id, m.title, m.detail, m.evidence, m.evidence_items, m.status = 'verified', m.vouched_by, e.shipped_at
  from public.challenge_entries e join public.challenges c on c.id = e.challenge_id join public.milestones m on m.id = e.milestone_id
  where e.challenge_id = p_challenge and (e.uid = auth.uid() or public.is_org_admin(c.org_id)) order by e.shipped_at
$$;

create or replace function public.sign_entry(p_entry bigint, p_role text, p_saw text) returns void
language plpgsql security definer set search_path = public as $$
declare e public.challenge_entries; c public.challenges; o public.organizations; m public.milestones; me public.profiles; nm text; tt text := btrim(coalesce(p_role, '')); sw text := btrim(coalesce(p_saw, '')); label text;
begin
  select * into e from public.challenge_entries where id = p_entry;
  select * into c from public.challenges where id = e.challenge_id;
  select * into o from public.organizations where id = c.org_id;
  if c.id is null or not public.is_org_admin(c.org_id) or o.type <> 'company' or o.verification_status <> 'verified' then raise exception 'Only the company that posted this can sign it.' using errcode = '42501'; end if;
  if e.uid = auth.uid() or exists (select 1 from public.project_members x where x.project_id = e.project_id and x.uid = auth.uid())
    or exists (select 1 from public.organization_admins a where a.org_id = o.id and a.uid = e.uid) then
    raise exception 'Someone who didn''t work on it has to sign it.' using errcode = 'P0001';
  end if;
  select * into m from public.milestones where id = e.milestone_id for update;
  if m.id is null then raise exception 'They haven''t sent a result yet.' using errcode = 'P0001'; end if;
  if m.status not in ('draft', 'pending') then raise exception 'This one is already answered.' using errcode = 'P0001'; end if;
  if char_length(tt) > 80 or tt ~ '[<>]' then raise exception 'Keep your role short.' using errcode = 'P0001'; end if;
  if char_length(sw) not between 20 and 600 then raise exception 'Say what you saw it do, in a sentence or two.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sign_entry:' || o.id, 0));
  if (select count(*) from public.challenge_entries x join public.challenges y on y.id = x.challenge_id join public.milestones z on z.id = x.milestone_id
      where y.org_id = o.id and z.status = 'verified' and z.reviewer_id is not null and z.reviewed_at > now() - interval '30 days') >= 40 then
    raise exception 'That''s this month''s limit on signing.' using errcode = 'P0001';
  end if;
  select * into me from public.profiles where id = auth.uid();
  nm := btrim(me.first_name || ' ' || me.last_name);
  label := left(left(nm || case when tt <> '' then ', ' || tt else '' end, 90) || ' · ' || o.name, 160);
  update public.milestone_vouches set state = 'withdrawn' where milestone_id = m.id and state = 'asked';
  update public.milestones set status = 'verified', reviewer_id = auth.uid(), reviewer_name = nm, reviewer_role = 'other', vouched_by = label, review_note = left(sw, 300), reviewed_at = now() where id = m.id;
  insert into public.verification_events (milestone_id, community_id, actor_id, actor_role, action, note) values (m.id, m.community_id, auth.uid(), 'other', 'vouched', label);
  insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, community_id, community_name, snippet)
    values (e.uid, auth.uid(), me.first_name, me.last_name, 'milestone_verified', m.community_id, '', left(m.title, 140));
end $$;

-- A problem with no prize has no places to hand out, so closing it is one step. With a prize it's as before (challenges.sql).
create or replace function public.close_challenge(p_id text) returns text
language plpgsql security definer set search_path = public as $$
declare c public.challenges;
begin
  select * into c from public.challenges where id = p_id for update;
  if c.id is null or not public.is_org_admin(c.org_id) then raise exception 'Only the sponsor''s admins can do that.' using errcode = '42501'; end if;
  if c.status = 'open' and btrim(c.prize) = '' then update public.challenges set status = 'closed' where id = p_id; return 'closed'; end if;
  if c.status = 'open' then update public.challenges set status = 'judging' where id = p_id; return 'judging'; end if;
  if c.status = 'judging' then
    if not exists (select 1 from public.challenge_entries where challenge_id = p_id and placement is not null) then
      raise exception 'Pick at least one winner first.' using errcode = 'P0001';
    end if;
    update public.challenges set status = 'closed' where id = p_id; return 'closed';
  end if;
  raise exception 'This challenge isn''t live.' using errcode = 'P0001';
end $$;

-- What the research on hiring rules asks for (2027-01-01). Held here, so no page can forget it.
--
-- A problem with no prize is practice: the company has already solved it, or made it up, and agrees not to use the answer.
-- Free work on something a company needs is unpaid work, whatever the builder keeps.
alter table public.challenges add column if not exists practice_ok boolean not null default false;
grant insert (practice_ok), update (practice_ok) on public.challenges to authenticated;
-- What was promised when it went live stays as it was: a prize is read by a person before anyone sees it, and practice stays practice.
create or replace function public.challenges_keep_promise() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status <> 'draft' and auth.uid() is not null and not public.is_forge_admin() then
    raise exception 'The prize can''t change once it''s live. Close this one and post another.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists challenges_keep_promise on public.challenges;
create trigger challenges_keep_promise before update of prize, practice_ok on public.challenges for each row
  when (old.prize is distinct from new.prize or old.practice_ok is distinct from new.practice_ok) execute function public.challenges_keep_promise();

-- Places where introductions wait: Colorado until its AI notices and review steps exist, New Jersey and Massachusetts until
-- Brazework is registered there. Read from what someone wrote as their place, so an empty one isn't caught.
create or replace function public.intros_wait(p_place text) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(p_place, '') ~* '\m(colorado|new jersey|massachusetts)\M' or coalesce(p_place, '') ~ ',\s*(CO|NJ|MA)\M'
$$;
create or replace function public.set_findable(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if p_on and public.intros_wait((select location from public.profiles where id = auth.uid())) then
    raise exception 'Introductions aren''t open where you live yet. Your record and signatures work as always.' using errcode = 'P0001';
  end if;
  if p_on and public.plus_on(auth.uid()) then raise exception 'Introductions are off while you have Plus. They open again when it ends.' using errcode = 'P0001'; end if;
  insert into public.match_settings (uid, findable) values (auth.uid(), coalesce(p_on, false)) on conflict (uid) do update set findable = excluded.findable, updated_at = now();
end $$;

-- Plus or introductions, never both at once (Josh, 2027-01-01: Torch stays paid). Several states treat charging someone for
-- a service while introducing them to employers as charging a job seeker, so a person on Plus isn't introduced until it ends.
-- Their switch is kept, so it picks up again by itself. The same test as has_plus() (plus-plans.sql), for anyone.
create or replace function public.plus_on(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.member_plans where user_id = p_uid and (
    (status = 'active' and (current_period_end is null or current_period_end + interval '2 days' > now()) and (ends_at is null or ends_at > now()))
    or (status = 'past_due' and grace_until > now())))
$$;
-- Checked again at every step towards an introduction, since a place or a plan can change after someone is found.
create or replace function public.match_asks_no_plus() returns trigger
language plpgsql security definer set search_path = public as $$
declare own boolean := auth.uid() is not distinct from new.uid;
begin
  if tg_op = 'UPDATE' and not (new.state = 'yes' and old.state <> 'yes') then return new; end if;
  if public.plus_on(new.uid) then
    if own then raise exception 'Introductions are off while you have Plus. They open again when it ends.' using errcode = 'P0001'; end if;
    raise exception 'They''ve paused introductions for now.' using errcode = 'P0001';
  end if;
  if public.intros_wait((select location from public.profiles where id = new.uid)) then
    if own then raise exception 'Introductions aren''t open where you live yet. Your record and signatures work as always.' using errcode = 'P0001'; end if;
    raise exception 'They''ve paused introductions for now.' using errcode = 'P0001';
  end if;
  if public.intros_wait((select place from public.company_needs where id = new.need_id)) then
    raise exception 'Introductions aren''t open for jobs there yet.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists match_asks_no_plus on public.match_asks;
create trigger match_asks_no_plus before insert or update of state on public.match_asks for each row execute function public.match_asks_no_plus();

-- The role of whoever signed, without their name: "Ray Okoro, platform lead" is "Platform lead".
create or replace function public.signer_role(p_by text) returns text
language sql immutable set search_path = public as $$
  select case when btrim(r) = '' then 'Someone who saw it' else upper(left(btrim(r), 1)) || substr(btrim(r), 2) end
  from (select case when position(',' in coalesce(p_by, '')) > 0 then split_part(substr(p_by, position(',' in p_by) + 1), ' · ', 1) else '' end as r) x
$$;

-- Until someone says yes, a company gets stand-ins for their id and their results' ids, made from a key that's never given
-- out. Their real ids open their public profile, so they'd name them. One company need, one stand-in: two can't be compared.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'match_settings' and column_name = 'salt') then
    alter table public.match_settings add column salt uuid not null default gen_random_uuid();
    update public.company_needs set reading = '[]', fingerprint = ''; -- readings kept before this step name real ids
  end if;
end $$;
revoke select on public.match_settings from authenticated;
grant select (uid, findable, updated_at) on public.match_settings to authenticated;
create or replace function public.match_handle(p_need uuid, p_uid uuid) returns uuid
language sql stable security definer set search_path = public as $$ select md5(s.salt::text || '|' || p_need::text)::uuid from public.match_settings s where s.uid = p_uid $$;
create or replace function public.result_handle(p_need uuid, p_uid uuid, p_result text) returns text
language sql stable security definer set search_path = public as $$ select 'r' || md5(s.salt::text || '|' || p_need::text || '|' || p_result) from public.match_settings s where s.uid = p_uid $$;

-- As in matches.sql, and a company meets the work first. Who made it, who signed it and where it lives are given only once
-- that person has said yes to this company, or put themselves forward to it: "uid" in ask, and "ref" on each result, are the real ids.
create or replace function public.match_pool(p_need uuid) returns table (uid uuid, first_name text, last_name text, headline text, field text, account_type text, avatar_path text, open_to text[], results jsonb, ask jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.runs_need(p_need) then raise exception 'Not one of your company''s.' using errcode = '42501'; end if;
  return query
    select public.match_handle(p_need, p.id), case when k.ok then p.first_name else '' end, case when k.ok then p.last_name else '' end, case when k.ok then coalesce(p.headline, '') else '' end, coalesce(p.field, ''), p.account_type,
      case when k.ok then coalesce(p.avatar_path, '') else '' end, p.open_to, w.results,
      case when q.id is null then null else jsonb_build_object('id', q.id, 'state', q.state, 'at', q.created_at, 'uid', case when k.ok then p.id end) end
    from public.match_settings s join public.profiles p on p.id = s.uid
    left join public.match_asks q on q.need_id = p_need and q.uid = p.id
    cross join lateral (select coalesce(q.state in ('yes', 'offered') or (q.via = 'person'), false) as ok) k
    cross join lateral (select jsonb_agg(jsonb_build_object('id', public.result_handle(p_need, p.id, m.id), 'ref', case when k.ok then m.id end, 'title', m.title, 'detail', m.detail, 'project', case when k.ok then pj.title else '' end, 'project_id', case when k.ok then pj.id else '' end,
        'by', case when k.ok then coalesce(nullif(m.vouched_by, ''), m.reviewer_name) else public.signer_role(m.vouched_by) end, 'at', case when k.ok then m.community_name else '' end, 'on', m.achieved_on) order by m.achieved_on desc) as results
      from (select * from public.milestones x where x.owner_id = p.id and x.status = 'verified' and not x.private order by x.achieved_on desc limit 30) m join public.projects pj on pj.id = m.project_id and not pj.private) w
    where s.findable and w.results is not null and not public.blocked_between(auth.uid(), p.id)
      and not public.intros_wait(p.location) and not public.plus_on(p.id) and not exists (select 1 from public.company_needs n where n.id = p_need and public.intros_wait(n.place))
      and not exists (select 1 from public.organization_admins a join public.company_needs n on n.org_id = a.org_id where n.id = p_need and a.uid = p.id)
    order by s.updated_at desc limit 200;
end $$;
-- As in matches.sql, asking by the stand-ins from match_pool(). A real id isn't taken, or asking would tell whose it is.
create or replace function public.ask_match(p_need uuid, p_uid uuid, p_note text, p_results text[]) returns void
language plpgsql security definer set search_path = public as $$
declare n public.company_needs; ids text[]; o text; who uuid;
begin
  if not public.runs_need(p_need) then raise exception 'Not one of your company''s.' using errcode = '42501'; end if;
  select * into n from public.company_needs where id = p_need and state = 'open';
  if n.id is null then raise exception 'This one is closed.' using errcode = 'P0001'; end if;
  select s.uid into who from public.match_settings s where s.findable and md5(s.salt::text || '|' || p_need::text)::uuid = p_uid;
  if who is null or public.blocked_between(auth.uid(), who) then raise exception 'They aren''t open to matches any more.' using errcode = 'P0001'; end if;
  select array_agg(m.id) into ids from public.milestones m join public.projects p on p.id = m.project_id
    where m.owner_id = who and m.status = 'verified' and not m.private and not p.private and public.result_handle(p_need, who, m.id) = any (coalesce(p_results, '{}'));
  if coalesce(cardinality(ids), 0) = 0 then raise exception 'Say which signed result made you write.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('match_ask:' || n.org_id, 0));
  if exists (select 1 from public.match_asks where need_id = n.id and uid = who) then raise exception 'You already asked them about this.' using errcode = 'P0001'; end if;
  if (select count(*) from public.match_asks a join public.company_needs x on x.id = a.need_id where x.org_id = n.org_id and a.created_at > now() - interval '1 day') >= public.config_int('limit_match_asks_per_day', 20) then
    raise exception 'That''s today''s limit on asking people. Try again tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.match_asks (need_id, uid, asked_by, note, results) values (n.id, who, auth.uid(), left(btrim(coalesce(p_note, '')), 600), to_jsonb(ids[1:6]));
  select name into o from public.organizations where id = n.org_id;
  insert into public.notifications (user_id, kind, community_name, snippet) values (who, 'match_asked', o, n.title);
end $$;
-- What Torch read about you, from the company's reading, which names only stand-ins: turned back into your own results.
create or replace function public.my_fit_reasons() returns table (need_id uuid, reasons jsonb)
language sql stable security definer set search_path = public as $$
  select n.id, (select jsonb_agg(r || jsonb_build_object('result', (select m.id from public.milestones m where m.owner_id = auth.uid() and public.result_handle(n.id, auth.uid(), m.id) = r ->> 'result')) order by i) from jsonb_array_elements(x -> 'reasons') with ordinality u(r, i))
  from public.company_needs n join public.organizations o on o.id = n.org_id and o.type = 'company' and o.verification_status = 'verified' cross join lateral jsonb_array_elements(case jsonb_typeof(n.reading) when 'array' then n.reading else '[]' end) x
  where n.state = 'open' and x ->> 'uid' = public.match_handle(n.id, auth.uid())::text and exists (select 1 from public.match_settings s where s.uid = auth.uid() and s.findable) limit 60
$$;
create or replace function public.open_needs() returns table (id uuid, company text, title text, field text, needs jsonb, place text, working_on text)
language sql stable security definer set search_path = public as $$
  select n.id, o.name, n.title, n.field, n.needs, n.place, n.working_on
  from public.company_needs n join public.organizations o on o.id = n.org_id and o.type = 'company' and o.verification_status = 'verified'
  where (select public.is_member()) and n.state = 'open' and exists (select 1 from public.match_settings s where s.uid = auth.uid() and s.findable) and not public.is_org_admin(n.org_id)
    and not public.plus_on(auth.uid()) and not public.intros_wait(n.place) and not public.intros_wait((select p.location from public.profiles p where p.id = auth.uid()))
  order by n.created_at desc limit 60
$$;
-- As in torch-introductions.sql, and someone who hasn't said yes yet has no name on the company's side.
create or replace function public.my_intros() returns table (id uuid, side text, state text, via text, note text, title text, working_on text, needs jsonb, company text, uid uuid, person text, results jsonb,
  conversation_id text, times jsonb, my_times boolean, meets_at timestamptz, i_say text, they_say text, created_at timestamptz, answered_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.id, s.side, a.state, a.via, a.note, n.title, n.working_on, n.needs, o.name, case when h.ok then a.uid end, case when h.ok then btrim(p.first_name || ' ' || p.last_name) else 'Someone' end,
    coalesce((select jsonb_agg(jsonb_build_object('id', case when h.ok then m.id else public.result_handle(a.need_id, a.uid, m.id) end, 'title', m.title, 'by', case when h.ok then coalesce(nullif(m.vouched_by, ''), m.reviewer_name) else public.signer_role(m.vouched_by) end) order by m.achieved_on desc) from public.milestones m join public.projects j on j.id = m.project_id
      where a.results ? m.id and m.owner_id = a.uid and m.status = 'verified' and (s.side = 'person' or (not m.private and not j.private))), '[]'),
    a.conversation_id, a.times, (a.times_by = a.uid) = (s.side = 'person'), a.meets_at,
    case s.side when 'person' then a.person_says else a.company_says end,
    case when a.person_says in ('met', 'next', 'hired') and a.company_says in ('met', 'next', 'hired') then case s.side when 'person' then a.company_says else a.person_says end end,
    a.created_at, a.answered_at
  from public.match_asks a join public.company_needs n on n.id = a.need_id join public.organizations o on o.id = n.org_id join public.profiles p on p.id = a.uid
    cross join lateral (select case when a.uid = auth.uid() then 'person' when public.runs_need(a.need_id) then 'company' end as side) s
    cross join lateral (select s.side = 'person' or a.state = 'yes' or a.via = 'person' as ok) h
  where s.side is not null and (a.uid = auth.uid() or n.org_id in (select x.org_id from public.organization_admins x where x.uid = auth.uid()))
  order by a.created_at desc limit 60
$$;
revoke all on function public.intros_wait(text), public.signer_role(text), public.plus_on(uuid), public.match_asks_no_plus(), public.challenges_keep_promise(), public.match_handle(uuid, uuid), public.result_handle(uuid, uuid, text) from public, anon, authenticated;

create or replace function public.hiring_loop_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
revoke execute on function public.match_asks_hired(), public.match_asks_terms(), public.hire_terms_lines(int, int), public.org_hire_terms(text), public.agree_hire_terms(text, text, int, int), public.set_hire_level(uuid, text), public.hire_fees(), public.set_hire_fees(int, int) from public, anon, authenticated;
grant execute on function public.org_hire_terms(text), public.agree_hire_terms(text, text, int, int), public.set_hire_level(uuid, text), public.hire_fees(), public.set_hire_fees(int, int) to authenticated;
revoke execute on function public.org_hires(text), public.admin_hires(), public.set_hire_state(uuid, text), public.ship_entry(bigint, text), public.challenge_ships(text), public.sign_entry(bigint, text, text), public.hiring_loop_ready() from public, anon, authenticated;
grant execute on function public.org_hires(text), public.admin_hires(), public.set_hire_state(uuid, text), public.ship_entry(bigint, text), public.challenge_ships(text), public.sign_entry(bigint, text, text), public.hiring_loop_ready() to authenticated;
