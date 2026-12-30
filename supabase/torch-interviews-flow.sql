-- Step 128: Torch interviews, the flow (Linear BRA-161). Run after torch-interviews.sql. Additive; safe to run again.
--
-- torch-interviews.sql made the tables and the company's roles and invites. This adds the rest:
--   - a signed-in person starts their own interview (self_started, or club from a verified milestone of
--     theirs), lists, deletes and appeals their interviews, and shares a receipt by email with a link they
--     can revoke. The server makes the link and passes its sha256; the raw token never reaches the database.
--   - a company admin reads one interview (the report and its evidence only once it's ready) and the
--     receipts people shared with an address at the company's domain.
--   - Brazework admins (is_forge_admin) work the review queue: unclear cases, private info, appeals.
--   - the server alone (service role) opens an invite by its link, records a result with its receipt, and
--     opens a shared receipt by its link. Evidence, turns, findings and runs are written by the server
--     with the service role directly, after it checks who is asking.
-- Still nothing is granted on the tables to anon or authenticated.

-- ---------- Every field of STEM ----------
-- torch-interviews.sql took eight fields; this widens both checks to all of STEM, keeping those eight. The
-- app's list is web/src/lib/torch/rules.ts FIELD_GROUPS (tests/torch-fields.test.ts keeps them equal).
alter table public.roles drop constraint if exists roles_field_check;
alter table public.roles add constraint roles_field_check check (field in ('biology', 'chemistry', 'physics', 'environment', 'medicine', 'lab_science', 'software', 'data', 'security', 'aerospace', 'chemical', 'civil', 'electrical', 'materials', 'mechanical', 'robotics', 'math', 'technician', 'other'));
alter table public.interviews drop constraint if exists interviews_field_check;
alter table public.interviews add constraint interviews_field_check check (field in ('biology', 'chemistry', 'physics', 'environment', 'medicine', 'lab_science', 'software', 'data', 'security', 'aerospace', 'chemical', 'civil', 'electrical', 'materials', 'mechanical', 'robotics', 'math', 'technician', 'other'));

-- ---------- Not judged yet ----------
-- When Claude is off or fails, nothing decides for it: the interview is recorded as not_judged, waits in the
-- review queue for a person, and its receipt can't be shared until it has a result.
alter table public.interviews drop constraint if exists interviews_result_check;
alter table public.interviews add constraint interviews_result_check check (result in ('holds_up', 'partly_confirmed', 'not_confirmed', 'not_judged'));
alter table public.interview_reviews drop constraint if exists interview_reviews_reason_check;
alter table public.interview_reviews add constraint interview_reviews_reason_check check (reason in ('doubt', 'private_info', 'appeal', 'not_judged'));

-- ---------- The person ----------

-- Start an interview of your own. A club interview starts from one of your club-verified milestones.
create or replace function public.start_my_interview(p_origin text, p_title text, p_field text, p_skills jsonb, p_described boolean, p_milestone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t text := btrim(coalesce(p_title, '')); m public.milestones; new_id uuid; sk jsonb := coalesce(p_skills, '[]');
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if p_origin not in ('self_started', 'club') then raise exception 'Start your own interview, or one from a club milestone.' using errcode = 'P0001'; end if;
  if p_origin = 'club' then
    select * into m from public.milestones where id = p_milestone;
    if m.id is null or m.owner_id <> me then raise exception 'Pick one of your own milestones.' using errcode = '42501'; end if;
    if m.status <> 'verified' then raise exception 'Your club verifies this milestone first.' using errcode = 'P0001'; end if;
    if t = '' then t := m.title; end if;
  elsif p_milestone is not null then
    -- Your own interview about a line already on your record (any status): Torch starts from that line.
    select * into m from public.milestones where id = p_milestone;
    if m.id is null or m.owner_id <> me then raise exception 'Pick one of your own lines.' using errcode = '42501'; end if;
    if t = '' then t := m.title; end if;
  end if;
  if char_length(t) < 2 or char_length(t) > 160 then raise exception 'Name what you built, in a few words.' using errcode = 'P0001'; end if;
  if jsonb_typeof(sk) <> 'array' or jsonb_array_length(sk) > 4
     or exists (select 1 from jsonb_array_elements(sk) s where jsonb_typeof(s) <> 'string' or char_length(btrim(s #>> '{}')) not between 2 and 60) then
    raise exception 'Name up to four skills, in a few words each.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.interviews where owner_id = me and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You''ve started 10 interviews today. Try again tomorrow.' using errcode = 'P0001';
  end if;
  -- Torch's own log outlives a deleted interview, so starting and deleting can't get past the day's limit.
  if (select count(*) from public.torch_runs where owner_id = me and created_at > now() - interval '1 day') >= 100 then
    raise exception 'That''s all Torch can do for you today. Try again tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.interviews (origin, owner_id, title, field, skills, described_only, expires_at)
    values (p_origin, me, t, p_field, sk, coalesce(p_described, false), now() + interval '30 days') returning id into new_id;
  if m.id is not null then
    insert into public.interview_artifacts (interview_id, kind, milestone_id, body)
      values (new_id, 'milestone', m.id, left(m.title || E'\n' || coalesce(m.detail, '') || case when p_origin = 'club' and coalesce(m.community_name, '') <> '' then E'\nVerified by ' || m.community_name else '' end, 8000));
  end if;
  return new_id;
end $$;

drop function if exists public.my_interviews();
create or replace function public.my_interviews() returns table (
  id uuid, origin text, title text, field text, described_only boolean, state text, result text,
  created_at timestamptz, reported_at timestamptz, shares bigint, views bigint, milestone_id text)
language sql stable security definer set search_path = public as $$
  select i.id, i.origin, i.title, i.field, i.described_only, i.state, i.result, i.created_at, i.reported_at,
    (select count(*) from public.receipt_shares s join public.interview_receipts r on r.id = s.receipt_id where r.interview_id = i.id and s.revoked_at is null),
    (select coalesce(sum(s.view_count), 0) from public.receipt_shares s join public.interview_receipts r on r.id = s.receipt_id where r.interview_id = i.id),
    (select a.milestone_id from public.interview_artifacts a where a.interview_id = i.id and a.milestone_id is not null order by a.created_at limit 1)
  from public.interviews i where i.owner_id = auth.uid() and auth.uid() is not null order by i.created_at desc limit 100
$$;

-- One of your interviews, whole: what you shared, the conversation, the receipt and its shares.
create or replace function public.my_interview(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', i.id, 'origin', i.origin, 'title', i.title, 'field', i.field, 'skills', i.skills, 'described_only', i.described_only,
    'state', i.state, 'result', i.result, 'consented_at', i.consented_at, 'created_at', i.created_at, 'reported_at', i.reported_at,
    'artifacts', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'body', a.body, 'link_url', a.link_url, 'storage_path', a.storage_path,
        'mime', a.mime, 'bytes', a.bytes, 'leak_flags', a.leak_flags, 'leak_decision', a.leak_decision) order by a.created_at)
      from public.interview_artifacts a where a.interview_id = i.id), '[]'),
    'turns', coalesce((select jsonb_agg(jsonb_build_object('seq', t.seq, 'speaker', t.speaker, 'kind', t.kind, 'evidence_labels', t.evidence_labels, 'body', t.body) order by t.seq)
      from public.interview_turns t where t.interview_id = i.id), '[]'),
    'receipt', (select r.body from public.interview_receipts r where r.interview_id = i.id),
    'shares', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'company_email', s.company_email, 'created_at', s.created_at,
        'first_viewed_at', s.first_viewed_at, 'view_count', s.view_count, 'revoked_at', s.revoked_at) order by s.created_at desc)
      from public.receipt_shares s join public.interview_receipts r on r.id = s.receipt_id where r.interview_id = i.id), '[]'))
  from public.interviews i where i.id = p_id and i.owner_id = auth.uid() and auth.uid() is not null
$$;

-- Deleting an interview deletes everything in it; the cost log keeps its numbers without the link.
create or replace function public.delete_my_interview(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.interviews where id = p_id and owner_id = auth.uid() and auth.uid() is not null;
  if not found then raise exception 'Not one of your interviews.' using errcode = '42501'; end if;
end $$;

-- Ask a person at Brazework to look again at your result.
create or replace function public.appeal_my_interview(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare i public.interviews; n text := btrim(coalesce(p_note, ''));
begin
  select * into i from public.interviews where id = p_id and owner_id = auth.uid() and auth.uid() is not null;
  if i.id is null then raise exception 'Not one of your interviews.' using errcode = '42501'; end if;
  if i.state <> 'reported' then raise exception 'Ask for a second look once your result is ready.' using errcode = 'P0001'; end if;
  if char_length(n) < 10 or char_length(n) > 2000 then raise exception 'Say in a sentence or two what Torch got wrong.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.interview_reviews where interview_id = i.id and reason = 'appeal' and state = 'open') then
    raise exception 'A person is already looking at this one.' using errcode = 'P0001';
  end if;
  insert into public.interview_reviews (interview_id, reason, note) values (i.id, 'appeal', n);
end $$;

-- Share your receipt with one address. The server makes the link and passes its sha256 (p_hash).
-- A share to an address at a verified company's domain also shows in that company's receipts.
create or replace function public.share_my_receipt(p_id uuid, p_email text, p_hash text) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid; addr text := lower(btrim(coalesce(p_email, ''))); org text; new_id uuid;
begin
  select r.id into rid from public.interview_receipts r join public.interviews i on i.id = r.interview_id
  where i.id = p_id and i.owner_id = auth.uid() and auth.uid() is not null and i.result is distinct from 'not_judged';
  if rid is null then raise exception 'Share a receipt once your result is ready.' using errcode = 'P0001'; end if;
  if addr !~* '^[^@\s]+@[a-z0-9.-]+\.[a-z]{2,}$' or char_length(addr) > 254 then raise exception 'That isn''t an email address.' using errcode = 'P0001'; end if;
  if coalesce(p_hash, '') !~ '^[0-9a-f]{64}$' then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  if (select count(*) from public.receipt_shares where receipt_id = rid and revoked_at is null) >= 20 then
    raise exception 'This receipt has 20 open links. Turn one off first.' using errcode = 'P0001';
  end if;
  select o.id into org from public.organizations o
  where o.type = 'company' and o.verification_status = 'verified' and o.domain is not null and lower(o.domain) = split_part(addr, '@', 2) limit 1;
  insert into public.receipt_shares (receipt_id, company_email, org_id, token_hash) values (rid, addr, org, p_hash) returning id into new_id;
  return new_id;
end $$;

create or replace function public.revoke_receipt_share(p_share uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.receipt_shares s set revoked_at = now()
  from public.interview_receipts r join public.interviews i on i.id = r.interview_id
  where s.id = p_share and s.receipt_id = r.id and i.owner_id = auth.uid() and auth.uid() is not null and s.revoked_at is null;
  if not found then raise exception 'Not one of your open links.' using errcode = '42501'; end if;
end $$;

-- ---------- The company ----------

-- One of the company's interviews. Until it's reported: who and where it stands, nothing they shared.
create or replace function public.org_interview(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare i public.interviews; r public.roles; o public.organizations; done boolean;
begin
  select * into i from public.interviews where id = p_id;
  if i.id is null or i.org_id is null or not public.is_org_admin(i.org_id) then raise exception 'Not one of your company''s interviews.' using errcode = '42501'; end if;
  select * into r from public.roles where id = i.role_id;
  select * into o from public.organizations where id = i.org_id;
  done := i.state = 'reported';
  return jsonb_build_object(
    'id', i.id, 'email', i.email, 'company', o.name, 'role_id', r.id, 'role_title', r.title, 'field', i.field, 'skills', i.skills,
    'status', public.interview_status(i), 'result', i.result, 'outcome', i.outcome, 'created_at', i.created_at,
    'submitted_at', i.submitted_at, 'reported_at', i.reported_at, 'described_only', done and i.described_only, 'title', case when done then i.title else '' end,
    'report', case when done then i.report else '{}'::jsonb end,
    'evidence', case when done then coalesce((select jsonb_agg(jsonb_build_object('label', e.label, 'kind', e.kind, 'location', e.location, 'summary', e.summary) order by e.label)
      from public.interview_evidence e where e.interview_id = i.id), '[]') else '[]'::jsonb end,
    'turns', case when done then coalesce((select jsonb_agg(jsonb_build_object('seq', t.seq, 'speaker', t.speaker, 'kind', t.kind, 'body', t.body) order by t.seq)
      from public.interview_turns t where t.interview_id = i.id), '[]') else '[]'::jsonb end);
end $$;

-- Receipts people shared with an address at the company's domain, newest first. Revoked ones are gone.
create or replace function public.org_shared_receipts(p_org text) returns table (
  share_id uuid, company_email text, title text, field text, result text, described_only boolean, shared_at timestamptz, receipt jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_org_admin(p_org) then raise exception 'Only your company''s admins can see this.' using errcode = '42501'; end if;
  return query
    select s.id, s.company_email, i.title, i.field, i.result, i.described_only, s.created_at, r.body
    from public.receipt_shares s join public.interview_receipts r on r.id = s.receipt_id join public.interviews i on i.id = r.interview_id
    where s.org_id = p_org and s.revoked_at is null order by s.created_at desc limit 200;
end $$;

-- ---------- Brazework admins: the review queue ----------

drop function if exists public.open_interview_reviews();
create or replace function public.open_interview_reviews() returns table (
  id uuid, interview_id uuid, reason text, note text, origin text, title text, result text, described_only boolean, created_at timestamptz, turns jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_forge_admin() then raise exception 'Only Brazework admins can see the review queue.' using errcode = '42501'; end if;
  return query
    select v.id, v.interview_id, v.reason, v.note, i.origin, i.title, i.result, i.described_only, v.created_at,
      coalesce((select jsonb_agg(jsonb_build_object('seq', t.seq, 'speaker', t.speaker, 'body', t.body) order by t.seq) from public.interview_turns t where t.interview_id = i.id), '[]')
    from public.interview_reviews v join public.interviews i on i.id = v.interview_id
    where v.state = 'open' order by v.created_at limit 200;
end $$;

-- A person decides. They may change the result; the note says why, and the report records it.
create or replace function public.resolve_interview_review(p_id uuid, p_decision text, p_result text) returns void
language plpgsql security definer set search_path = public as $$
declare v public.interview_reviews; d text := btrim(coalesce(p_decision, ''));
begin
  if not public.is_forge_admin() then raise exception 'Only Brazework admins can decide reviews.' using errcode = '42501'; end if;
  select * into v from public.interview_reviews where id = p_id for update;
  if v.id is null or v.state <> 'open' then raise exception 'This review is already closed.' using errcode = 'P0001'; end if;
  if p_result is null and exists (select 1 from public.interviews where id = v.interview_id and result = 'not_judged') then raise exception 'Nobody has judged this one: pick a result.' using errcode = 'P0001'; end if;
  if char_length(d) < 5 or char_length(d) > 2000 then raise exception 'Write what you decided and why.' using errcode = 'P0001'; end if;
  if p_result is not null and p_result not in ('holds_up', 'partly_confirmed', 'not_confirmed') then raise exception 'Pick a result Torch uses.' using errcode = 'P0001'; end if;
  update public.interview_reviews set state = 'resolved', decision = d, resolved_by = auth.uid(), resolved_at = now() where id = v.id;
  if p_result is not null then
    update public.interviews set result = p_result,
      report = jsonb_set(report, '{reviewed}', jsonb_build_object('decision', d, 'at', now(), 'result', p_result))
    where id = v.interview_id and state = 'reported';
  end if;
end $$;

-- ---------- The server (service role only) ----------

-- An invite behind its link, marked opened, with what the candidate needs to see.
create or replace function public.open_interview(p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i public.interviews; r public.roles; o public.organizations;
begin
  i := public.interview_by_hash(p_hash);
  if i.id is null then return null; end if;
  if i.opened_at is null then update public.interviews set opened_at = now() where id = i.id; end if;
  select * into r from public.roles where id = i.role_id;
  select * into o from public.organizations where id = i.org_id;
  return jsonb_build_object('id', i.id, 'company', o.name, 'role_title', r.title, 'field', i.field, 'skills', i.skills,
    'state', i.state, 'title', i.title, 'described_only', i.described_only, 'consented_at', i.consented_at, 'expires_at', i.expires_at);
end $$;

-- Torch's result, once: the receipt is written from kept findings only (the server's job).
create or replace function public.record_interview_result(p_id uuid, p_result text, p_report jsonb, p_receipt jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_result not in ('holds_up', 'partly_confirmed', 'not_confirmed', 'not_judged') then raise exception 'Unknown result.' using errcode = 'P0001'; end if;
  update public.interviews set state = 'reported', result = p_result, report = p_report, reported_at = now()
  where id = p_id and state = 'submitted';
  if not found then raise exception 'That interview isn''t waiting for a result.' using errcode = 'P0001'; end if;
  insert into public.interview_receipts (interview_id, body) values (p_id, p_receipt);
end $$;

-- A shared receipt behind its link, counted as a view. Nothing once it's revoked or deleted.
create or replace function public.receipt_by_share_hash(p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.receipt_shares; r public.interview_receipts; i public.interviews;
begin
  if coalesce(p_hash, '') !~ '^[0-9a-f]{64}$' then return null; end if;
  select * into s from public.receipt_shares where token_hash = p_hash and revoked_at is null;
  if s.id is null then return null; end if;
  select * into r from public.interview_receipts where id = s.receipt_id;
  select * into i from public.interviews where id = r.interview_id;
  update public.receipt_shares set view_count = view_count + 1, first_viewed_at = coalesce(first_viewed_at, now()) where id = s.id;
  return jsonb_build_object('receipt', r.body, 'result', i.result, 'title', i.title, 'field', i.field, 'origin', i.origin,
    'described_only', i.described_only, 'reported_at', i.reported_at, 'shared_with', s.company_email);
end $$;

create or replace function public.torch_interviews_flow_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

-- ---------- Who can call what ----------
revoke execute on function public.start_my_interview(text, text, text, jsonb, boolean, text), public.my_interviews(), public.my_interview(uuid),
  public.delete_my_interview(uuid), public.appeal_my_interview(uuid, text), public.share_my_receipt(uuid, text, text), public.revoke_receipt_share(uuid),
  public.org_interview(uuid), public.org_shared_receipts(text), public.open_interview_reviews(), public.resolve_interview_review(uuid, text, text) from public, anon;
grant execute on function public.start_my_interview(text, text, text, jsonb, boolean, text), public.my_interviews(), public.my_interview(uuid),
  public.delete_my_interview(uuid), public.appeal_my_interview(uuid, text), public.share_my_receipt(uuid, text, text), public.revoke_receipt_share(uuid),
  public.org_interview(uuid), public.org_shared_receipts(text), public.open_interview_reviews(), public.resolve_interview_review(uuid, text, text) to authenticated;
revoke execute on function public.open_interview(text), public.record_interview_result(uuid, text, jsonb, jsonb), public.receipt_by_share_hash(text)
  from public, anon, authenticated;
grant execute on function public.open_interview(text), public.record_interview_result(uuid, text, jsonb, jsonb), public.receipt_by_share_hash(text) to service_role;
grant execute on function public.torch_interviews_flow_ready() to anon, authenticated, service_role;
