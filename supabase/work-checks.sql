-- Step 126: work checks, a company asks a job applicant to show their work (Linear BRA-131, the
-- company-first direction, Josh 2026-12-08). Run after unsigned-reminder.sql. Additive; safe to run again.
--
-- The flow: a company admin sends a check to an applicant's email for a role. The server makes the link,
-- arms the check with its sha256 (as vouch-links.sql does for asks) and emails it. The applicant opens it
-- with no account, names a public project and their GitHub account, and Torch reads the project and asks
-- three questions about it; they answer, and may name someone who saw the work. Torch then records a
-- result (green, yellow or red) with plain reasons, and the company reads the report.
--
-- Who can do what:
--   - A company admin of a verified company sends, withdraws and reads its own checks, and nothing else.
--     Until the applicant submits, the company sees only that the check exists and where it stands:
--     never the project, the questions or the answers in progress (org_work_checks, org_work_check).
--   - Applicants never call the database. Every step a link takes (open, start, submit) goes through the
--     server, which calls service-role-only functions keyed by the link's hash, so nobody can make a link
--     of their own, read a check by guessing, or write a result.
--   - Only the server records a result (record_work_check_report), once, after the applicant submits.
--   - Nothing about a check is public, and no table is granted to anon or authenticated.
-- It's proof the applicant chose to share, never a background check (docs/strategy.md, 2026-11-30).

create table if not exists public.work_checks (
  id uuid primary key default gen_random_uuid(),
  org_id text not null references public.organizations (id) on delete cascade,
  sent_by uuid references public.profiles (id) on delete set null,
  email text not null check (char_length(email) between 6 and 254),
  role_title text not null check (char_length(role_title) between 2 and 120),
  -- The link: only its sha256, and only once the server has armed the check with the link it emails.
  token_hash text unique check (token_hash ~ '^[0-9a-f]{64}$'),
  armed_at timestamptz,
  state text not null default 'sent' check (state in ('sent', 'started', 'submitted', 'reported', 'withdrawn')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  opened_at timestamptz,
  started_at timestamptz,
  submitted_at timestamptz,
  reported_at timestamptz,
  -- What the applicant shared, and what Torch made of it.
  repo_url text not null default '' check (repo_url = '' or repo_url ~ '^https://github\.com/[A-Za-z0-9-]{1,39}/[A-Za-z0-9._-]{1,100}$'),
  github_login text not null default '' check (github_login = '' or github_login ~ '^[A-Za-z0-9-]{1,39}$'),
  authorship jsonb not null default '{}' check (jsonb_typeof(authorship) = 'object' and pg_column_size(authorship) <= 4000),
  questions jsonb not null default '[]' check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) <= 5 and pg_column_size(questions) <= 8000),
  answers jsonb not null default '[]' check (jsonb_typeof(answers) = 'array' and jsonb_array_length(answers) <= 5 and pg_column_size(answers) <= 12000),
  voucher_email text not null default '' check (char_length(voucher_email) <= 254),
  result text check (result in ('green', 'yellow', 'red')),
  reasons jsonb not null default '[]' check (jsonb_typeof(reasons) = 'array' and jsonb_array_length(reasons) <= 5 and pg_column_size(reasons) <= 4000),
  flags jsonb not null default '[]' check (jsonb_typeof(flags) = 'array' and jsonb_array_length(flags) <= 10 and pg_column_size(flags) <= 4000),
  -- The rest of the report (the notes beside each answer, the vouch once given).
  report jsonb not null default '{}' check (jsonb_typeof(report) = 'object' and pg_column_size(report) <= 20000)
);
create index if not exists work_checks_org_idx on public.work_checks (org_id, created_at desc);
create index if not exists work_checks_email_idx on public.work_checks (org_id, lower(email));
alter table public.work_checks enable row level security;
-- No direct reads or writes for anyone signed in or out: the functions below are the only way in.
revoke all on public.work_checks from anon, authenticated;

-- Where a check stands, as the company sees it: an unopened or unfinished link past its date is expired.
create or replace function public.work_check_status(c public.work_checks) returns text
language sql stable set search_path = public as $$
  select case
    when c.state in ('sent', 'started') and c.expires_at <= now() then 'expired'
    when c.state = 'sent' and c.opened_at is not null then 'opened'
    else c.state end
$$;

-- ---------- The company ----------

-- A company admin sends a check. Returns the check's id; the server then arms it and emails the link.
create or replace function public.send_work_check(p_org text, p_email text, p_role text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  o public.organizations;
  addr text := lower(btrim(coalesce(p_email, '')));
  role_t text := btrim(coalesce(p_role, ''));
  new_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into o from public.organizations where id = p_org;
  if o.id is null or not public.is_org_admin(o.id) then raise exception 'Only your company''s admins can send checks.' using errcode = '42501'; end if;
  if o.type <> 'company' or o.verification_status <> 'verified' then
    raise exception 'Work checks open once your company is verified.' using errcode = 'P0001';
  end if;
  if addr !~* '^[^@\s]+@[a-z0-9.-]+\.[a-z]{2,}$' or char_length(addr) > 254 then raise exception 'That isn''t an email address.' using errcode = 'P0001'; end if;
  if char_length(role_t) < 2 or char_length(role_t) > 120 then raise exception 'Name the role, in a few words.' using errcode = 'P0001'; end if;
  -- Two sends to the same applicant at once wait for each other, so only one check is ever open.
  perform pg_advisory_xact_lock(hashtextextended('work_check:' || o.id || ':' || addr, 0));
  if exists (select 1 from public.work_checks where org_id = o.id and lower(email) = addr
             and state in ('sent', 'started', 'submitted') and expires_at > now()) then
    raise exception 'This applicant already has a check open. Wait for it, or withdraw it first.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.work_checks where org_id = o.id and created_at > now() - interval '1 day') >= 50 then
    raise exception 'Your company has sent 50 checks today. Try again tomorrow, or talk to us about more.' using errcode = 'P0001';
  end if;
  insert into public.work_checks (org_id, sent_by, email, role_title) values (o.id, auth.uid(), addr, role_t) returning id into new_id;
  return new_id;
end $$;

-- A company admin withdraws a check that hasn't been reported: its link stops working.
create or replace function public.withdraw_work_check(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.work_checks;
begin
  select * into c from public.work_checks where id = p_id for update;
  if c.id is null or not public.is_org_admin(c.org_id) then raise exception 'Not one of your company''s checks.' using errcode = '42501'; end if;
  if c.state in ('reported', 'withdrawn') then raise exception 'This check is already closed.' using errcode = 'P0001'; end if;
  update public.work_checks set state = 'withdrawn' where id = c.id;
end $$;

-- The company's checks, newest first. Until the applicant submits, only who, for what, and where it
-- stands: the project, questions and answers stay with the applicant.
create or replace function public.org_work_checks(p_org text) returns table (
  id uuid, email text, role_title text, status text, result text, created_at timestamptz, submitted_at timestamptz, reported_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_org_admin(p_org) then raise exception 'Only your company''s admins can see its checks.' using errcode = '42501'; end if;
  return query
    select c.id, c.email, c.role_title, public.work_check_status(c), c.result, c.created_at, c.submitted_at, c.reported_at
    from public.work_checks c where c.org_id = p_org order by c.created_at desc limit 200;
end $$;

-- One check, for its report. What the applicant shared shows only once they've submitted it.
create or replace function public.org_work_check(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.work_checks; shared boolean;
begin
  select * into c from public.work_checks where id = p_id;
  if c.id is null or not public.is_org_admin(c.org_id) then raise exception 'Not one of your company''s checks.' using errcode = '42501'; end if;
  shared := c.state in ('submitted', 'reported');
  return jsonb_build_object(
    'id', c.id, 'email', c.email, 'role_title', c.role_title, 'status', public.work_check_status(c),
    'created_at', c.created_at, 'submitted_at', c.submitted_at, 'reported_at', c.reported_at,
    'repo_url', case when shared then c.repo_url end, 'github_login', case when shared then c.github_login end,
    'authorship', case when shared then c.authorship end, 'questions', case when shared then c.questions end,
    'answers', case when shared then c.answers end,
    'result', c.result, 'reasons', c.reasons, 'flags', c.flags, 'report', c.report);
end $$;

-- ---------- The server, for the applicant's link (service role only) ----------

-- Arms a new check with the hash of the link the server is about to email. Once, while unexpired.
create or replace function public.arm_work_check(p_id uuid, p_hash text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_hash, '') !~ '^[0-9a-f]{64}$' then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  update public.work_checks set token_hash = p_hash, armed_at = now()
  where id = p_id and armed_at is null and state = 'sent' and expires_at > now();
  if not found then raise exception 'That check can''t be armed.' using errcode = 'P0001'; end if;
end $$;

-- The check behind a link: only an armed one, and only while it's open (not withdrawn or expired).
create or replace function public.work_check_by_hash(p_hash text) returns public.work_checks
language sql stable security definer set search_path = public as $$
  select * from public.work_checks
  where coalesce(p_hash, '') ~ '^[0-9a-f]{64}$' and token_hash = p_hash and armed_at is not null
    and state <> 'withdrawn' and (state in ('submitted', 'reported') or expires_at > now())
  limit 1
$$;

-- What the applicant's page shows: the company, the role, where it stands, and Torch's questions once
-- asked. Marks the link opened. Null when the link doesn't open a check.
create or replace function public.open_work_check(p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.work_checks; o public.organizations;
begin
  c := public.work_check_by_hash(p_hash);
  if c.id is null then return null; end if;
  if c.opened_at is null then update public.work_checks set opened_at = now() where id = c.id; end if;
  select * into o from public.organizations where id = c.org_id;
  return jsonb_build_object('id', c.id, 'company', o.name, 'role_title', c.role_title, 'state', c.state,
    'repo_url', c.repo_url, 'github_login', c.github_login, 'questions', c.questions, 'expires_at', c.expires_at);
end $$;

-- The applicant named a project and Torch read it: keep what they shared and Torch's questions. Can be
-- run again (a different project) until they submit.
create or replace function public.start_work_check(p_hash text, p_repo text, p_login text, p_authorship jsonb, p_questions jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare c public.work_checks;
begin
  c := public.work_check_by_hash(p_hash);
  if c.id is null or c.state not in ('sent', 'started') then raise exception 'This link isn''t open.' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) not between 1 and 5 then
    raise exception 'A check asks one to five questions.' using errcode = 'P0001';
  end if;
  update public.work_checks set repo_url = coalesce(p_repo, ''), github_login = coalesce(p_login, ''),
    authorship = coalesce(p_authorship, '{}'), questions = p_questions, answers = '[]',
    state = 'started', started_at = now(), opened_at = coalesce(opened_at, now())
  where id = c.id;
  return c.id;
end $$;

-- The applicant answers every question and sends it; optionally someone who saw the work. Once.
create or replace function public.submit_work_check(p_hash text, p_answers jsonb, p_voucher_email text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c public.work_checks; v text := lower(btrim(coalesce(p_voucher_email, '')));
begin
  c := public.work_check_by_hash(p_hash);
  if c.id is null or c.state <> 'started' then raise exception 'This check can''t be sent now.' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) <> jsonb_array_length(c.questions) then
    raise exception 'Answer every question.' using errcode = 'P0001';
  end if;
  if exists (select 1 from jsonb_array_elements(p_answers) a
             where jsonb_typeof(a) <> 'string' or char_length(btrim(a #>> '{}')) < 10 or char_length(a #>> '{}') > 1500) then
    raise exception 'Each answer needs a sentence or two (up to 1,500 characters).' using errcode = 'P0001';
  end if;
  if v <> '' and (v !~* '^[^@\s]+@[a-z0-9.-]+\.[a-z]{2,}$' or v = lower(c.email)) then
    raise exception 'Name someone else who saw the work, by their email.' using errcode = 'P0001';
  end if;
  update public.work_checks set answers = p_answers, voucher_email = v, state = 'submitted', submitted_at = now() where id = c.id;
  return c.id;
end $$;

-- Torch's result, once, after the applicant submits. Explains; never decides.
create or replace function public.record_work_check_report(p_id uuid, p_result text, p_reasons jsonb, p_flags jsonb, p_report jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_result is null or p_result not in ('green', 'yellow', 'red') then raise exception 'A result is green, yellow or red.' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_reasons) <> 'array' or jsonb_array_length(p_reasons) not between 1 and 5 then
    raise exception 'A result comes with one to five reasons.' using errcode = 'P0001';
  end if;
  update public.work_checks set result = p_result, reasons = p_reasons, flags = coalesce(p_flags, '[]'),
    report = coalesce(p_report, '{}'), state = 'reported', reported_at = now()
  where id = p_id and state = 'submitted';
  if not found then raise exception 'Only a submitted check gets a result, once.' using errcode = 'P0001'; end if;
end $$;

create or replace function public.work_checks_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

-- ---------- Who can call what ----------
revoke execute on function public.send_work_check(text, text, text), public.withdraw_work_check(uuid),
  public.org_work_checks(text), public.org_work_check(uuid) from public, anon;
grant execute on function public.send_work_check(text, text, text), public.withdraw_work_check(uuid),
  public.org_work_checks(text), public.org_work_check(uuid) to authenticated;
revoke execute on function public.arm_work_check(uuid, text), public.work_check_by_hash(text), public.open_work_check(text),
  public.start_work_check(text, text, text, jsonb, jsonb), public.submit_work_check(text, jsonb, text),
  public.record_work_check_report(uuid, text, jsonb, jsonb, jsonb), public.work_check_status(public.work_checks)
  from public, anon, authenticated;
grant execute on function public.arm_work_check(uuid, text), public.work_check_by_hash(text), public.open_work_check(text),
  public.start_work_check(text, text, text, jsonb, jsonb), public.submit_work_check(text, jsonb, text),
  public.record_work_check_report(uuid, text, jsonb, jsonb, jsonb), public.work_check_status(public.work_checks)
  to service_role;
grant execute on function public.work_checks_ready() to anon, authenticated, service_role;
