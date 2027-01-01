-- Step 127: Torch interviews, proof of real work for any STEM field (Linear BRA-160). Additive; safe to run again.
-- Run after work-checks.sql. Additive; safe to run again. Changes nothing that exists: work_checks stays as it is.
--
-- The product: a person shares one real thing they built (files, photos, a link, a written description of
-- confidential work, or a club-signed milestone). Torch reads it, interviews them in chat about their own
-- decisions, and writes a one-page report for a company and a receipt the person keeps and can share.
--
-- Three ways in (interviews.origin):
--   - invited: a company admin of a verified company sends a link for one of its roles. No account needed;
--     every step the link takes goes through the server, keyed by the link's sha256 (as work-checks.sql does).
--   - self_started: a signed-in professional starts their own interview, with no company involved.
--   - club: a signed-in student starts one from a club-signed milestone.
--
-- Who can do what:
--   - A company admin creates and closes roles, sends invites, reads its own interviews' status, reads a
--     report once it's ready, records an outcome, and reads receipts shared with it until they're revoked.
--   - A person (self_started, club) reads and deletes their own interviews and receipts, and shares or
--     revokes their receipts. An invited candidate does the same through their link, via the server.
--   - Only the server (service role) writes evidence, turns, findings, results, reports and agent runs.
--   - No table is granted to anon or authenticated: the functions below are the only way in.
-- Torch never scores, ranks, hires or rejects anyone; results are set by code from evidence (BRA brief).

-- ---------- Tables ----------

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  org_id text not null references public.organizations (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  title text not null check (char_length(title) between 2 and 120),
  field text not null check (field in ('software', 'mechanical', 'electrical', 'civil', 'lab_science', 'data', 'technician', 'other')),
  -- The 2 to 4 skills that matter, in the company's own words.
  skills jsonb not null default '[]' check (jsonb_typeof(skills) = 'array' and jsonb_array_length(skills) between 1 and 4 and pg_column_size(skills) <= 1000),
  state text not null default 'open' check (state in ('open', 'closed')),
  created_at timestamptz not null default now()
);
create index if not exists roles_org_idx on public.roles (org_id, created_at desc);

create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  origin text not null check (origin in ('invited', 'self_started', 'club')),
  -- invited: the company, the role and the address the link went to.
  org_id text references public.organizations (id) on delete cascade,
  role_id uuid references public.roles (id) on delete cascade,
  email text check (email is null or char_length(email) between 6 and 254),
  sent_by uuid references public.profiles (id) on delete set null,
  token_hash text unique check (token_hash ~ '^[0-9a-f]{64}$'),
  armed_at timestamptz,
  -- self_started and club: the person who owns it.
  owner_id uuid references public.profiles (id) on delete cascade,
  -- What they built, the field and the skills to confirm (copied from the role when invited).
  title text not null default '' check (char_length(title) <= 160),
  field text check (field in ('software', 'mechanical', 'electrical', 'civil', 'lab_science', 'data', 'technician', 'other')),
  skills jsonb not null default '[]' check (jsonb_typeof(skills) = 'array' and jsonb_array_length(skills) <= 4 and pg_column_size(skills) <= 1000),
  described_only boolean not null default false,
  state text not null default 'sent' check (state in ('sent', 'started', 'submitted', 'reported', 'withdrawn')),
  consented_at timestamptz,
  consent_version text check (consent_version is null or char_length(consent_version) <= 40),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  opened_at timestamptz,
  started_at timestamptz,
  submitted_at timestamptz,
  reported_at timestamptz,
  -- Set by code from the findings that survive, never by the model.
  result text check (result in ('holds_up', 'partly_confirmed', 'not_confirmed')),
  report jsonb not null default '{}' check (jsonb_typeof(report) = 'object' and pg_column_size(report) <= 40000),
  -- The company's own record of what happened next, for accuracy work. Their decision, not Torch's.
  outcome text check (outcome in ('interviewed', 'hired', 'not_a_fit')),
  outcome_at timestamptz,
  constraint interviews_origin_shape check (
    (origin = 'invited' and org_id is not null and role_id is not null and email is not null and owner_id is null)
    or (origin in ('self_started', 'club') and owner_id is not null and token_hash is null))
);
create index if not exists interviews_org_idx on public.interviews (org_id, created_at desc) where org_id is not null;
create index if not exists interviews_role_idx on public.interviews (role_id, created_at desc) where role_id is not null;
create index if not exists interviews_owner_idx on public.interviews (owner_id, created_at desc) where owner_id is not null;
create index if not exists interviews_email_idx on public.interviews (role_id, lower(email)) where email is not null;

-- What the person shared. Files live in the private project-files bucket; a description is text.
create table if not exists public.interview_artifacts (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews (id) on delete cascade,
  kind text not null check (kind in ('file', 'photo', 'link', 'description', 'milestone')),
  storage_path text check (storage_path is null or char_length(storage_path) <= 400),
  link_url text check (link_url is null or (link_url ~ '^https://' and char_length(link_url) <= 600)),
  body text check (body is null or char_length(body) <= 8000),
  milestone_id text references public.milestones (id) on delete set null,
  mime text check (mime is null or char_length(mime) <= 120),
  bytes bigint check (bytes is null or bytes between 0 and 52428800),
  -- What the private-info check found, and what the person chose to do about it.
  leak_flags jsonb not null default '[]' check (jsonb_typeof(leak_flags) = 'array' and pg_column_size(leak_flags) <= 4000),
  leak_decision text not null default 'none' check (leak_decision in ('none', 'blurred', 'edited', 'removed')),
  created_at timestamptz not null default now()
);
create index if not exists interview_artifacts_idx on public.interview_artifacts (interview_id);

-- The details Torch found worth asking about. Every claim in a report points to one of these or a turn.
create table if not exists public.interview_evidence (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews (id) on delete cascade,
  artifact_id uuid references public.interview_artifacts (id) on delete cascade,
  label text not null check (label ~ '^[A-Z][0-9]{1,3}$'),
  kind text not null check (char_length(kind) between 1 and 40),
  location text not null default '' check (char_length(location) <= 200),
  summary text not null check (char_length(summary) between 1 and 600),
  created_at timestamptz not null default now(),
  unique (interview_id, label)
);

create table if not exists public.interview_turns (
  id bigint generated always as identity primary key,
  interview_id uuid not null references public.interviews (id) on delete cascade,
  seq int not null check (seq between 1 and 200),
  speaker text not null check (speaker in ('torch', 'person')),
  kind text not null check (kind in ('intro', 'question', 'follow_up', 'answer', 'closing')),
  evidence_labels jsonb not null default '[]' check (jsonb_typeof(evidence_labels) = 'array' and pg_column_size(evidence_labels) <= 500),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  unique (interview_id, seq)
);

-- What the Evaluator claimed, and whether enforcement (code) kept it.
create table if not exists public.interview_findings (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews (id) on delete cascade,
  kind text not null check (kind in ('finding', 'doubt')),
  claim text not null check (char_length(claim) between 1 and 500),
  evidence_labels jsonb not null default '[]' check (jsonb_typeof(evidence_labels) = 'array' and pg_column_size(evidence_labels) <= 500),
  turn_seqs jsonb not null default '[]' check (jsonb_typeof(turn_seqs) = 'array' and pg_column_size(turn_seqs) <= 500),
  kept boolean not null,
  drop_reason text check (drop_reason is null or char_length(drop_reason) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists interview_findings_idx on public.interview_findings (interview_id);

-- The person's receipt: one per interview, written from kept findings only.
create table if not exists public.interview_receipts (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null unique references public.interviews (id) on delete cascade,
  body jsonb not null check (jsonb_typeof(body) = 'object' and pg_column_size(body) <= 20000),
  created_at timestamptz not null default now()
);

-- Each share is its own revocable link, with a view log.
create table if not exists public.receipt_shares (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.interview_receipts (id) on delete cascade,
  company_email text check (company_email is null or char_length(company_email) between 6 and 254),
  org_id text references public.organizations (id) on delete set null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  first_viewed_at timestamptz,
  view_count int not null default 0 check (view_count >= 0),
  revoked_at timestamptz
);
create index if not exists receipt_shares_receipt_idx on public.receipt_shares (receipt_id);
create index if not exists receipt_shares_org_idx on public.receipt_shares (org_id) where org_id is not null;

-- Unclear cases, private-info cases Torch can't settle, and appeals: a person decides.
create table if not exists public.interview_reviews (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews (id) on delete cascade,
  reason text not null check (reason in ('doubt', 'private_info', 'appeal')),
  note text not null default '' check (char_length(note) <= 2000),
  state text not null default 'open' check (state in ('open', 'resolved')),
  decision text check (decision is null or char_length(decision) <= 2000),
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists interview_reviews_open_idx on public.interview_reviews (created_at) where state = 'open';

-- Every model call: which agent, which prompt version, what it cost. Kept after an interview is deleted
-- (interview_id goes null) so spend and per-company budgets still add up.
create table if not exists public.torch_runs (
  id bigint generated always as identity primary key,
  interview_id uuid references public.interviews (id) on delete set null,
  org_id text references public.organizations (id) on delete set null,
  owner_id uuid references public.profiles (id) on delete set null,
  agent text not null check (agent in ('reader', 'planner', 'interviewer', 'evaluator', 'reporter')),
  prompt_version text not null check (char_length(prompt_version) between 1 and 40),
  model text not null check (char_length(model) between 1 and 80),
  input_tokens int not null default 0 check (input_tokens >= 0),
  output_tokens int not null default 0 check (output_tokens >= 0),
  cost_usd numeric(10, 4) not null default 0 check (cost_usd >= 0),
  latency_ms int not null default 0 check (latency_ms >= 0),
  error text check (error is null or char_length(error) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists torch_runs_org_idx on public.torch_runs (org_id, created_at desc) where org_id is not null;
create index if not exists torch_runs_owner_idx on public.torch_runs (owner_id, created_at desc) where owner_id is not null;
create index if not exists torch_runs_interview_idx on public.torch_runs (interview_id) where interview_id is not null;

alter table public.roles enable row level security;
alter table public.interviews enable row level security;
alter table public.interview_artifacts enable row level security;
alter table public.interview_evidence enable row level security;
alter table public.interview_turns enable row level security;
alter table public.interview_findings enable row level security;
alter table public.interview_receipts enable row level security;
alter table public.receipt_shares enable row level security;
alter table public.interview_reviews enable row level security;
alter table public.torch_runs enable row level security;
revoke all on public.roles, public.interviews, public.interview_artifacts, public.interview_evidence,
  public.interview_turns, public.interview_findings, public.interview_receipts, public.receipt_shares,
  public.interview_reviews, public.torch_runs from anon, authenticated;

-- Where an interview stands, as the company sees it.
create or replace function public.interview_status(i public.interviews) returns text
language sql stable set search_path = public as $$
  select case
    when i.state in ('sent', 'started') and i.expires_at <= now() then 'expired'
    when i.state = 'sent' and i.opened_at is not null then 'opened'
    else i.state end
$$;

-- ---------- The company (slice 4) ----------

-- A company admin of a verified company creates a role. Returns its id.
create or replace function public.create_role(p_org text, p_title text, p_field text, p_skills jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare o public.organizations; t text := btrim(coalesce(p_title, '')); new_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into o from public.organizations where id = p_org;
  if o.id is null or not public.is_org_admin(o.id) then raise exception 'Only your company''s admins can create roles.' using errcode = '42501'; end if;
  if o.type <> 'company' or o.verification_status <> 'verified' then
    raise exception 'Roles open once your company is verified.' using errcode = 'P0001';
  end if;
  if char_length(t) < 2 or char_length(t) > 120 then raise exception 'Name the role, in a few words.' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_skills) <> 'array' or jsonb_array_length(p_skills) not between 1 and 4
     or exists (select 1 from jsonb_array_elements(p_skills) s where jsonb_typeof(s) <> 'string' or char_length(btrim(s #>> '{}')) not between 2 and 60) then
    raise exception 'Name one to four skills that matter, in a few words each.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.roles where org_id = o.id and state = 'open') >= 50 then
    raise exception 'Your company has 50 open roles. Close one first.' using errcode = 'P0001';
  end if;
  insert into public.roles (org_id, created_by, title, field, skills) values (o.id, auth.uid(), t, p_field, p_skills) returning id into new_id;
  return new_id;
end $$;

create or replace function public.close_role(p_role uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r public.roles;
begin
  select * into r from public.roles where id = p_role for update;
  if r.id is null or not public.is_org_admin(r.org_id) then raise exception 'Not one of your company''s roles.' using errcode = '42501'; end if;
  update public.roles set state = 'closed' where id = r.id;
end $$;

-- The company's roles with a count of candidates in each state, newest first.
create or replace function public.org_roles(p_org text) returns table (
  id uuid, title text, field text, skills jsonb, state text, created_at timestamptz,
  invited bigint, started bigint, submitted bigint, reported bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_org_admin(p_org) then raise exception 'Only your company''s admins can see its roles.' using errcode = '42501'; end if;
  return query
    select r.id, r.title, r.field, r.skills, r.state, r.created_at,
      count(*) filter (where public.interview_status(i) in ('sent', 'opened')),
      count(*) filter (where public.interview_status(i) = 'started'),
      count(*) filter (where public.interview_status(i) = 'submitted'),
      count(*) filter (where public.interview_status(i) = 'reported')
    from public.roles r left join public.interviews i on i.role_id = r.id
    where r.org_id = p_org group by r.id order by r.created_at desc limit 200;
end $$;

-- A company admin invites a candidate to a role. Returns the interview's id; the server then arms it
-- with the link's hash and emails the link. One open invite per address per role; 50 invites a day.
create or replace function public.send_role_invite(p_role uuid, p_email text) returns uuid
language plpgsql security definer set search_path = public as $$
declare r public.roles; o public.organizations; addr text := lower(btrim(coalesce(p_email, ''))); new_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into r from public.roles where id = p_role;
  if r.id is null or not public.is_org_admin(r.org_id) then raise exception 'Not one of your company''s roles.' using errcode = '42501'; end if;
  if r.state <> 'open' then raise exception 'This role is closed.' using errcode = 'P0001'; end if;
  select * into o from public.organizations where id = r.org_id;
  if o.type <> 'company' or o.verification_status <> 'verified' then
    raise exception 'Invites open once your company is verified.' using errcode = 'P0001';
  end if;
  if addr !~* '^[^@\s]+@[a-z0-9.-]+\.[a-z]{2,}$' or char_length(addr) > 254 then raise exception 'That isn''t an email address.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('role_invite:' || r.id || ':' || addr, 0));
  if exists (select 1 from public.interviews where role_id = r.id and lower(email) = addr
             and state in ('sent', 'started', 'submitted') and expires_at > now()) then
    raise exception 'This candidate already has an open invite for this role.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.interviews where org_id = r.org_id and created_at > now() - interval '1 day') >= 50 then
    raise exception 'Your company has sent 50 invites today. Try again tomorrow, or talk to us about more.' using errcode = 'P0001';
  end if;
  insert into public.interviews (origin, org_id, role_id, email, sent_by, field, skills)
    values ('invited', r.org_id, r.id, addr, auth.uid(), r.field, r.skills) returning id into new_id;
  return new_id;
end $$;

-- A role's candidates. Until a candidate submits, only who and where it stands.
create or replace function public.role_interviews(p_role uuid) returns table (
  id uuid, email text, status text, result text, created_at timestamptz, submitted_at timestamptz, reported_at timestamptz, outcome text)
language plpgsql stable security definer set search_path = public as $$
declare r public.roles;
begin
  select * into r from public.roles x where x.id = p_role;
  if r.id is null or not public.is_org_admin(r.org_id) then raise exception 'Not one of your company''s roles.' using errcode = '42501'; end if;
  return query
    select i.id, i.email, public.interview_status(i), i.result, i.created_at, i.submitted_at, i.reported_at, i.outcome
    from public.interviews i where i.role_id = r.id order by i.created_at desc limit 500;
end $$;

-- A company admin withdraws an invite that hasn't been reported: its link stops working.
create or replace function public.withdraw_role_invite(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare i public.interviews;
begin
  select * into i from public.interviews where id = p_id for update;
  if i.id is null or i.org_id is null or not public.is_org_admin(i.org_id) then raise exception 'Not one of your company''s invites.' using errcode = '42501'; end if;
  if i.state in ('reported', 'withdrawn') then raise exception 'This invite is already closed.' using errcode = 'P0001'; end if;
  update public.interviews set state = 'withdrawn' where id = i.id;
end $$;

-- The company records what happened next. Only on a reported interview.
create or replace function public.record_interview_outcome(p_id uuid, p_outcome text) returns void
language plpgsql security definer set search_path = public as $$
declare i public.interviews;
begin
  select * into i from public.interviews where id = p_id for update;
  if i.id is null or i.org_id is null or not public.is_org_admin(i.org_id) then raise exception 'Not one of your company''s interviews.' using errcode = '42501'; end if;
  if i.state <> 'reported' then raise exception 'Record an outcome once the report is ready.' using errcode = 'P0001'; end if;
  if p_outcome not in ('interviewed', 'hired', 'not_a_fit') then raise exception 'Pick interviewed, hired or not a fit.' using errcode = 'P0001'; end if;
  update public.interviews set outcome = p_outcome, outcome_at = now() where id = i.id;
end $$;

-- ---------- The server, for the candidate's link (service role only, slice 5) ----------

create or replace function public.arm_interview(p_id uuid, p_hash text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_hash, '') !~ '^[0-9a-f]{64}$' then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  update public.interviews set token_hash = p_hash, armed_at = now()
  where id = p_id and origin = 'invited' and armed_at is null and state = 'sent' and expires_at > now();
  if not found then raise exception 'That invite can''t be armed.' using errcode = 'P0001'; end if;
end $$;

-- The interview behind a link: only an armed one, and only while it's open.
create or replace function public.interview_by_hash(p_hash text) returns public.interviews
language sql stable security definer set search_path = public as $$
  select * from public.interviews
  where coalesce(p_hash, '') ~ '^[0-9a-f]{64}$' and token_hash = p_hash and armed_at is not null
    and state <> 'withdrawn' and (state in ('submitted', 'reported') or expires_at > now())
  limit 1
$$;

-- ---------- Feature flag ----------
create or replace function public.torch_interviews_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

-- ---------- Who can call what ----------
revoke execute on function public.create_role(text, text, text, jsonb), public.close_role(uuid), public.org_roles(text),
  public.send_role_invite(uuid, text), public.role_interviews(uuid), public.withdraw_role_invite(uuid),
  public.record_interview_outcome(uuid, text) from public, anon;
grant execute on function public.create_role(text, text, text, jsonb), public.close_role(uuid), public.org_roles(text),
  public.send_role_invite(uuid, text), public.role_interviews(uuid), public.withdraw_role_invite(uuid),
  public.record_interview_outcome(uuid, text) to authenticated;
revoke execute on function public.arm_interview(uuid, text), public.interview_by_hash(text),
  public.interview_status(public.interviews) from public, anon, authenticated;
grant execute on function public.arm_interview(uuid, text), public.interview_by_hash(text),
  public.interview_status(public.interviews) to service_role;
grant execute on function public.torch_interviews_ready() to anon, authenticated, service_role;
