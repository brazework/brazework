-- An invited candidate keeps their card in their own account. Run once, after torch-brief.sql.
-- Additive and safe to run again.
--
-- A company's invite goes to an email address, and answering needs no account. This lets the person who
-- answered keep the card once they have one:
--   * claim_my_cards()      every invite sent to the caller's own CONFIRMED address. An unconfirmed one gets nothing.
--   * claim_card(hash)      one invite, by the link that was emailed to them (the server passes its sha256), for
--                           someone whose account uses another address.
--   * leave_card(id)        take it out of their account. The company keeps its brief either way.
-- One account per card, first come. The interview stays the company's: a candidate can read what they
-- shared, their answers and their card, and share the card. They can't delete it, and nothing here gives them
-- the brief, the two questions or a mark. The company isn't told whether a candidate has an account.

alter table public.interviews add column if not exists candidate_id uuid references public.profiles (id) on delete set null;
alter table public.interviews add column if not exists candidate_left_at timestamptz; -- they took it out: don't add it back by email
create index if not exists interviews_candidate_idx on public.interviews (candidate_id, created_at desc) where candidate_id is not null;
create index if not exists interviews_invited_email_idx on public.interviews (lower(email)) where origin = 'invited' and candidate_id is null;

create or replace function public.claim_my_cards() returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); addr text; n int;
begin
  if me is null or not exists (select 1 from public.profiles where id = me) then return 0; end if;
  select lower(u.email) into addr from auth.users u where u.id = me and u.email_confirmed_at is not null;
  if coalesce(addr, '') = '' then return 0; end if;
  update public.interviews set candidate_id = me
  where origin = 'invited' and state = 'reported' and result is distinct from 'not_confirmed' and lower(email) = addr and candidate_id is null and candidate_left_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- The id of the interview when it's theirs now, null when the link is wrong, closed or someone else's.
create or replace function public.claim_card(p_hash text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); got uuid;
begin
  if me is null or coalesce(p_hash, '') !~ '^[0-9a-f]{64}$' or not exists (select 1 from public.profiles where id = me) then return null; end if;
  update public.interviews set candidate_id = me, candidate_left_at = null
  where token_hash = p_hash and origin = 'invited' and state = 'reported' and result is distinct from 'not_confirmed' and (candidate_id is null or candidate_id = me) returning id into got;
  return got;
end $$;

create or replace function public.leave_card(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- Links they made to it go off too: they were theirs to give.
  update public.receipt_shares s set revoked_at = now() from public.interview_receipts r join public.interviews i on i.id = r.interview_id
  where s.receipt_id = r.id and s.revoked_at is null and i.id = p_id and i.candidate_id = auth.uid();
  update public.interviews set candidate_id = null, candidate_left_at = now() where id = p_id and candidate_id = auth.uid() and auth.uid() is not null;
  if not found then raise exception 'Not one of your cards.' using errcode = '42501'; end if;
end $$;

-- ---------- The person's own list, card and links: now with the cards they kept ----------
-- As in torch-interviews-flow.sql, plus candidate_id and the company's name on an invited one.

drop function if exists public.my_interviews();
create or replace function public.my_interviews() returns table (
  id uuid, origin text, title text, field text, described_only boolean, state text, result text,
  created_at timestamptz, reported_at timestamptz, shares bigint, views bigint, milestone_id text, company text)
language sql stable security definer set search_path = public as $$
  select i.id, i.origin, i.title, i.field, i.described_only, i.state, i.result, i.created_at, i.reported_at,
    (select count(*) from public.receipt_shares s join public.interview_receipts r on r.id = s.receipt_id where r.interview_id = i.id and s.revoked_at is null),
    (select coalesce(sum(s.view_count), 0) from public.receipt_shares s join public.interview_receipts r on r.id = s.receipt_id where r.interview_id = i.id),
    (select a.milestone_id from public.interview_artifacts a where a.interview_id = i.id and a.milestone_id is not null order by a.created_at limit 1),
    (select o.name from public.organizations o where o.id = i.org_id and i.origin = 'invited')
  from public.interviews i where (i.owner_id = auth.uid() or i.candidate_id = auth.uid()) and auth.uid() is not null order by i.created_at desc limit 100
$$;

create or replace function public.my_interview(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', i.id, 'origin', i.origin, 'title', i.title, 'field', i.field, 'skills', i.skills, 'described_only', i.described_only,
    'state', i.state, 'result', i.result, 'consented_at', i.consented_at, 'created_at', i.created_at, 'reported_at', i.reported_at,
    'company', (select o.name from public.organizations o where o.id = i.org_id and i.origin = 'invited'),
    'artifacts', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'body', a.body, 'link_url', a.link_url, 'storage_path', a.storage_path,
        'mime', a.mime, 'bytes', a.bytes, 'leak_flags', a.leak_flags, 'leak_decision', a.leak_decision) order by a.created_at)
      from public.interview_artifacts a where a.interview_id = i.id), '[]'),
    'turns', coalesce((select jsonb_agg(jsonb_build_object('seq', t.seq, 'speaker', t.speaker, 'kind', t.kind, 'evidence_labels', t.evidence_labels, 'body', t.body) order by t.seq)
      from public.interview_turns t where t.interview_id = i.id), '[]'),
    'receipt', (select r.body from public.interview_receipts r where r.interview_id = i.id),
    'shares', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'company_email', s.company_email, 'created_at', s.created_at,
        'first_viewed_at', s.first_viewed_at, 'view_count', s.view_count, 'revoked_at', s.revoked_at) order by s.created_at desc)
      from public.receipt_shares s join public.interview_receipts r on r.id = s.receipt_id where r.interview_id = i.id), '[]'))
  from public.interviews i where i.id = p_id and (i.owner_id = auth.uid() or i.candidate_id = auth.uid()) and auth.uid() is not null
$$;

create or replace function public.share_my_receipt(p_id uuid, p_email text, p_hash text) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid; addr text := lower(btrim(coalesce(p_email, ''))); org text; new_id uuid;
begin
  select r.id into rid from public.interview_receipts r join public.interviews i on i.id = r.interview_id
  where i.id = p_id and (i.owner_id = auth.uid() or i.candidate_id = auth.uid()) and auth.uid() is not null and i.result is distinct from 'not_judged';
  if rid is null then raise exception 'Share a receipt once your result is ready.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.interviews where id = p_id and result = 'not_confirmed') then
    raise exception 'There''s no card to share: nothing was explained clearly enough to list.' using errcode = 'P0001';
  end if;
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
  where s.id = p_share and s.receipt_id = r.id and (i.owner_id = auth.uid() or i.candidate_id = auth.uid()) and auth.uid() is not null and s.revoked_at is null;
  if not found then raise exception 'Not one of your open links.' using errcode = '42501'; end if;
end $$;

-- Cards people sent to the company. A card lists only what was explained clearly, so the overall result and
-- the count that older cards carry stay out of what a company can fetch. The company's own brief has the rest.
create or replace function public.org_shared_receipts(p_org text) returns table (
  share_id uuid, company_email text, title text, field text, result text, described_only boolean, shared_at timestamptz, receipt jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_org_admin(p_org) then raise exception 'Only your company''s admins can see this.' using errcode = '42501'; end if;
  return query
    select s.id, s.company_email, i.title, i.field, null::text, i.described_only, s.created_at, r.body - 'result' - 'result_label' - 'explained'
    from public.receipt_shares s join public.interview_receipts r on r.id = s.receipt_id join public.interviews i on i.id = r.interview_id
    where s.org_id = p_org and s.revoked_at is null and i.result in ('holds_up', 'partly_confirmed') order by s.created_at desc limit 200;
end $$;

create or replace function public.torch_keep_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

revoke execute on function public.claim_my_cards(), public.claim_card(text), public.leave_card(uuid), public.my_interviews(), public.my_interview(uuid),
  public.share_my_receipt(uuid, text, text), public.revoke_receipt_share(uuid) from public, anon;
grant execute on function public.claim_my_cards(), public.claim_card(text), public.leave_card(uuid), public.my_interviews(), public.my_interview(uuid),
  public.share_my_receipt(uuid, text, text), public.revoke_receipt_share(uuid) to authenticated;
grant execute on function public.torch_keep_ready() to anon, authenticated, service_role;
