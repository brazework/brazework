-- Step 132: opportunities, sending proof, and asking a record. Run after proof-page.sql.
-- Additive and safe to run again.
--
-- Until now a company's roles (torch-interviews.sql) were its own list: no member could see one. This
-- step lets a company list a role for members, lets a member answer it with signed work, and lets anyone
-- signed in ask a member's record a question.
--
-- What may be seen, and by whom:
--   - A role is seen by members only while its company lists it, it's open and the company is verified.
--   - Proof is signed work, never a claim: only the member's own results that are signed now and public (the
--     result and its project), at least one. A result that stops being either drops out of what the company
--     reads at once. The company sees the member's name, headline and note, never their email.
--   - A question put to someone's record is told to them without saying who asked. The person who asked
--     reads only their own.
--   - Torch's reading of which result answers which need (role_matches) is the member's alone. A company
--     never gets a score or an order from it: people are listed by when they sent their proof.

alter table public.roles add column if not exists listed boolean not null default false;
alter table public.roles add column if not exists about text not null default '' check (char_length(about) <= 1200);
alter table public.roles add column if not exists place text not null default '' check (char_length(place) <= 80);
alter table public.roles add column if not exists kind text not null default 'job' check (kind in ('job', 'internship', 'contract', 'project'));
create index if not exists roles_listed_idx on public.roles (created_at desc) where listed and state = 'open';

create table if not exists public.role_proofs (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.roles (id) on delete cascade,
  uid uuid not null references public.profiles (id) on delete cascade,
  note text not null default '' check (char_length(note) <= 600),
  milestones jsonb not null check (jsonb_typeof(milestones) = 'array' and jsonb_array_length(milestones) between 1 and 8 and pg_column_size(milestones) <= 1200),
  state text not null default 'sent' check (state in ('sent', 'seen', 'talking', 'closed')),
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  unique (role_id, uid)
);
create index if not exists role_proofs_uid_idx on public.role_proofs (uid, created_at desc);

create table if not exists public.record_questions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  asker_id uuid references public.profiles (id) on delete cascade,
  question text not null check (char_length(question) between 3 and 300),
  -- Null while it's being answered; then whether signed work answers it.
  found text check (found in ('yes', 'partly', 'no')),
  missing text not null default '' check (char_length(missing) <= 300),
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists record_questions_member_idx on public.record_questions (member_id, created_at desc);
create index if not exists record_questions_asker_idx on public.record_questions (asker_id, created_at desc);

create table if not exists public.role_matches (
  uid uuid primary key references public.profiles (id) on delete cascade,
  -- What was read (the member's signed work and the open roles), so it's worked out again only when either changes.
  fingerprint text not null default '' check (char_length(fingerprint) <= 80),
  matches jsonb not null default '[]' check (jsonb_typeof(matches) = 'array' and pg_column_size(matches) <= 60000),
  made_at timestamptz not null default now(),
  -- How many times Torch worked it out today: it costs money, so there's a limit.
  run_day date not null default current_date,
  runs int not null default 0
);

alter table public.role_proofs enable row level security; -- no policies: only the functions below
alter table public.record_questions enable row level security;
alter table public.role_matches enable row level security;
revoke all on public.role_proofs, public.record_questions, public.role_matches from anon, authenticated;
grant select on public.role_matches to authenticated;
drop policy if exists "your matches" on public.role_matches;
create policy "your matches" on public.role_matches for select to authenticated using (uid = auth.uid());
drop policy if exists "members only" on public.role_matches;
create policy "members only" on public.role_matches as restrictive for select to authenticated using ((select public.is_member()));

-- Three more notifications: proof arrived (to the company's admins), a company wants to talk (to the
-- member), and someone asked your record something it couldn't answer (to the member, never saying who).
alter table public.notifications add column if not exists role_id uuid references public.roles (id) on delete cascade;
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'like', 'comment', 'follow', 'connect_request', 'connect_accepted', 'community_request', 'community_approved',
  'milestone_request', 'milestone_verified', 'milestone_declined', 'mention', 'company_view', 'proof_shared',
  'school_club_waiting', 'school_club_decided', 'sponsor_message', 'plan_signed', 'plan_declined',
  'proof_sent', 'proof_answered', 'record_asked'));

insert into public.app_config (key, value) values ('limit_record_questions_per_day', '40'), ('limit_role_proofs_per_day', '10'), ('limit_role_matches_per_day', '6')
on conflict (key) do nothing;

-- ---------- The company lists a role ----------
create or replace function public.set_role_listing(p_role uuid, p_listed boolean, p_about text, p_place text, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.roles;
begin
  select * into r from public.roles where id = p_role for update;
  if r.id is null or not public.is_org_admin(r.org_id) then raise exception 'Not one of your company''s roles.' using errcode = '42501'; end if;
  if p_listed and not exists (select 1 from public.organizations where id = r.org_id and type = 'company' and verification_status = 'verified') then
    raise exception 'Members see your roles once your company is verified.' using errcode = 'P0001';
  end if;
  if p_listed and r.state <> 'open' then raise exception 'This role is closed.' using errcode = 'P0001'; end if;
  if p_kind not in ('job', 'internship', 'contract', 'project') then raise exception 'Pick what kind of work it is.' using errcode = 'P0001'; end if;
  update public.roles set listed = p_listed, about = left(btrim(coalesce(p_about, '')), 1200), place = left(btrim(coalesce(p_place, '')), 80), kind = p_kind where id = r.id;
end $$;

-- What the company's own page needs beside org_roles().
create or replace function public.role_listing(p_role uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('listed', r.listed, 'about', r.about, 'place', r.place, 'kind', r.kind)
  from public.roles r where r.id = p_role and public.is_org_admin(r.org_id)
$$;

-- ---------- The member ----------
create or replace function public.open_roles() returns table (
  id uuid, org_id text, org_name text, title text, field text, skills jsonb, about text, place text, kind text, created_at timestamptz,
  my_state text, my_sent_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, r.org_id, o.name, r.title, r.field, r.skills, r.about, r.place, r.kind, r.created_at, p.state, p.created_at
  from public.roles r
  join public.organizations o on o.id = r.org_id and o.type = 'company' and o.verification_status = 'verified'
  left join public.role_proofs p on p.role_id = r.id and p.uid = auth.uid()
  where (select public.is_member()) and ((r.listed and r.state = 'open') or p.id is not null)
  order by r.created_at desc limit 60
$$;

-- Answer a role with signed work. At least one result, all of them yours, signed now and public.
create or replace function public.send_role_proof(p_role uuid, p_note text, p_milestones text[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r public.roles; ids text[]; new_id uuid; who public.profiles;
begin
  if me is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select x.* into r from public.roles x join public.organizations o on o.id = x.org_id and o.type = 'company' and o.verification_status = 'verified'
    where x.id = p_role and x.listed and x.state = 'open';
  if r.id is null then raise exception 'This opening isn''t taking proof any more.' using errcode = 'P0001'; end if;
  if public.is_org_admin(r.org_id) then raise exception 'This is your own company''s role.' using errcode = 'P0001'; end if;
  select array_agg(distinct m.id) into ids from public.milestones m join public.projects p on p.id = m.project_id
    where m.id = any (coalesce(p_milestones, '{}')) and m.owner_id = me and m.status = 'verified' and not m.private and not p.private;
  if coalesce(cardinality(ids), 0) = 0 then raise exception 'Pick at least one signed result that''s public on your record.' using errcode = 'P0001'; end if;
  if cardinality(ids) > 8 then raise exception 'Send up to 8 results.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('role_proof:' || me, 0));
  if exists (select 1 from public.role_proofs where role_id = r.id and uid = me) then raise exception 'You already sent your proof for this one.' using errcode = 'P0001'; end if;
  if (select count(*) from public.role_proofs where uid = me and created_at > now() - interval '1 day') >= public.config_int('limit_role_proofs_per_day', 10) then
    raise exception 'That''s today''s limit on sending proof. Try again tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.role_proofs (role_id, uid, note, milestones) values (r.id, me, left(btrim(coalesce(p_note, '')), 600), to_jsonb(ids)) returning id into new_id;
  select * into who from public.profiles where id = me;
  insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, community_name, role_id)
    select a.uid, me, who.first_name, who.last_name, 'proof_sent', r.title, r.id from public.organization_admins a where a.org_id = r.org_id;
  return new_id;
end $$;

-- Take it back: the company stops seeing it.
create or replace function public.take_back_role_proof(p_role uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.role_proofs where role_id = p_role and uid = auth.uid();
$$;

-- Torch may read the record against the openings again: true while today's runs last.
create or replace function public.take_role_match() returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int;
begin
  if me is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  insert into public.role_matches as m (uid, runs) values (me, 1)
    on conflict (uid) do update set runs = case when m.run_day = current_date then m.runs + 1 else 1 end, run_day = current_date
    returning runs into n;
  return n <= public.config_int('limit_role_matches_per_day', 6);
end $$;
create or replace function public.save_role_matches(p_fingerprint text, p_matches jsonb) returns void
language sql security definer set search_path = public as $$
  update public.role_matches set fingerprint = left(p_fingerprint, 80), matches = p_matches, made_at = now() where uid = auth.uid();
$$;

-- ---------- The company reads it ----------
create or replace function public.role_proofs_for(p_role uuid) returns table (
  id uuid, uid uuid, first_name text, last_name text, headline text, avatar_path text, note text, state text, created_at timestamptz, results jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.roles r where r.id = p_role and public.is_org_admin(r.org_id)) then
    raise exception 'Not one of your company''s roles.' using errcode = '42501';
  end if;
  return query
    select rp.id, rp.uid, pr.first_name, pr.last_name, coalesce(pr.headline, ''), coalesce(pr.avatar_path, ''), rp.note, rp.state, rp.created_at,
      -- Only what is still signed and still public.
      coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'project', p.title, 'achieved_on', m.achieved_on,
                  'signer', coalesce(nullif(m.vouched_by, ''), m.reviewer_name), 'club', m.community_name) order by m.achieved_on desc)
                from public.milestones m join public.projects p on p.id = m.project_id
                where rp.milestones ? m.id and m.owner_id = rp.uid and m.status = 'verified' and not m.private and not p.private), '[]')
    from public.role_proofs rp join public.profiles pr on pr.id = rp.uid
    where rp.role_id = p_role order by rp.created_at desc limit 300;
end $$;

create or replace function public.move_role_proof(p_id uuid, p_state text) returns void
language plpgsql security definer set search_path = public as $$
declare rp public.role_proofs; r public.roles; o public.organizations;
begin
  select * into rp from public.role_proofs where id = p_id for update;
  select * into r from public.roles where id = rp.role_id;
  if rp.id is null or not public.is_org_admin(r.org_id) then raise exception 'Not one of your company''s openings.' using errcode = '42501'; end if;
  if p_state not in ('seen', 'talking', 'closed') then raise exception 'Pick what happens next.' using errcode = 'P0001'; end if;
  -- Opening the page marks it seen; that never undoes a decision already made.
  if p_state = 'seen' and rp.state <> 'sent' then return; end if;
  if p_state = rp.state then return; end if;
  update public.role_proofs set state = p_state, seen_at = coalesce(seen_at, now()) where id = rp.id;
  if p_state = 'talking' then
    select * into o from public.organizations where id = r.org_id;
    insert into public.notifications (user_id, kind, community_name, snippet, role_id) values (rp.uid, 'proof_answered', o.name, r.title, r.id);
  end if;
end $$;

-- ---------- Asking a record ----------
-- Before Torch reads anything: who's asking whom, within the day's limit. Returns the question's id.
create or replace function public.ask_record(p_member uuid, p_question text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); q text := btrim(regexp_replace(coalesce(p_question, ''), '\s+', ' ', 'g')); new_id uuid;
begin
  if me is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if char_length(q) < 3 or char_length(q) > 300 then raise exception 'Ask one question, up to 300 characters.' using errcode = 'P0001'; end if;
  -- Someone either of them blocked reads as nobody, so a block can't be found out this way.
  if public.blocked_between(me, p_member) or not exists (select 1 from public.profiles where id = p_member) then raise exception 'No member with that record.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('record_question:' || me, 0));
  if (select count(*) from public.record_questions where asker_id = me and created_at > now() - interval '1 day') >= public.config_int('limit_record_questions_per_day', 40) then
    raise exception 'That''s today''s limit on questions. Try again tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.record_questions (member_id, asker_id, question) values (p_member, me, q) returning id into new_id;
  return new_id;
end $$;

-- Once answered: whether signed work answers it. The member hears about it when it doesn't, once a day at most.
create or replace function public.settle_record_question(p_id uuid, p_found text, p_missing text) returns void
language plpgsql security definer set search_path = public as $$
declare q public.record_questions;
begin
  select * into q from public.record_questions where id = p_id and asker_id = auth.uid() for update;
  if q.id is null or q.found is not null then return; end if;
  if p_found not in ('yes', 'partly', 'no') then return; end if;
  update public.record_questions set found = p_found, missing = left(btrim(coalesce(p_missing, '')), 300) where id = q.id;
  if p_found <> 'yes' and q.member_id <> q.asker_id and not exists (
    select 1 from public.notifications where user_id = q.member_id and kind = 'record_asked' and created_at > now() - interval '1 day') then
    insert into public.notifications (user_id, kind, snippet) values (q.member_id, 'record_asked', q.question);
  end if;
end $$;

-- What people asked your record that signed work doesn't answer yet. Never who asked.
create or replace function public.my_open_questions() returns table (id uuid, question text, missing text, found text, times bigint, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select (array_agg(q.id order by q.created_at desc))[1], (array_agg(q.question order by q.created_at desc))[1], (array_agg(q.missing order by q.created_at desc))[1],
    (array_agg(q.found order by q.created_at desc))[1], count(*), max(q.created_at)
  from public.record_questions q
  where q.member_id = auth.uid() and q.asker_id is distinct from auth.uid() and q.found in ('no', 'partly') and q.done_at is null and q.created_at > now() - interval '60 days'
  group by lower(q.question) order by max(q.created_at) desc limit 12
$$;

-- Done with one (answered it with new proof, or it doesn't matter): it leaves the list, repeats included.
create or replace function public.close_record_question(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.record_questions set done_at = now()
  where member_id = auth.uid() and done_at is null
    and lower(question) = (select lower(question) from public.record_questions where id = p_id and member_id = auth.uid());
$$;

revoke execute on function public.set_role_listing(uuid, boolean, text, text, text), public.role_listing(uuid), public.open_roles(),
  public.send_role_proof(uuid, text, text[]), public.take_back_role_proof(uuid), public.role_proofs_for(uuid), public.move_role_proof(uuid, text),
  public.ask_record(uuid, text), public.settle_record_question(uuid, text, text), public.my_open_questions(), public.close_record_question(uuid),
  public.take_role_match(), public.save_role_matches(text, jsonb) from public, anon;
grant execute on function public.set_role_listing(uuid, boolean, text, text, text), public.role_listing(uuid), public.open_roles(),
  public.send_role_proof(uuid, text, text[]), public.take_back_role_proof(uuid), public.role_proofs_for(uuid), public.move_role_proof(uuid, text),
  public.ask_record(uuid, text), public.settle_record_question(uuid, text, text), public.my_open_questions(), public.close_record_question(uuid),
  public.take_role_match(), public.save_role_matches(text, jsonb) to authenticated;

create or replace function public.opportunities_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.opportunities_ready() to authenticated;
