-- Step 127: the engineer's work record (Linear BRA-150, docs/repositioning-engineers.md). Run after
-- work-checks.sql. Additive and safe to run again.
--
-- An engineer in any STEM field logs what they did this week. Two things come out of it: a private
-- promotion entry (only the owner reads it, stored encrypted by the app) and a public claim of at most
-- 280 characters, written so it can be shown without breaking an NDA. Someone who saw the work signs the
-- claim from one email link, without an account. The signature becomes an attestation: who signed, from
-- which domain, when, and a tamper check (an HMAC over the claim, its skills, the signer's address and
-- the time, keyed by a secret only the database holds). Change the claim and the check no longer
-- matches, and the signature is voided until someone signs the new words.
--
-- What it adds:
--   profiles      stage, current_employer_domain (used only to hide you from your employer's search),
--                 open_to_work, stealth (on by default: no search, only links you send).
--   milestones    zero_ip_summary, impact_metrics, skills_tags, on_dossier, claim_updated_at.
--   milestone_private_notes   the encrypted promotion entry, owner only.
--   attestations  one active signature per milestone; old ones are archived, never deleted.
--   share_links + share_views   private, revocable links to your signed work, with a view log.
--   Functions for the engineer (log_week, save_claim, ask_claim_signature, my_work_record, share links,
--   set_work_profile), the signer (claim_preview, sign_claim, claim_changes; no account) and companies
--   (employer_search, which never returns people at the searcher's own company).
--
-- What it doesn't change: clubs, schools and the existing signing pages keep working as before.

create extension if not exists pgcrypto with schema extensions;

-- ---------- 1. The engineer's profile ----------
alter table public.profiles add column if not exists stage text
  check (stage is null or stage in ('student', 'intern', 'engineer', 'hiring'));
alter table public.profiles add column if not exists current_employer_domain text
  check (current_employer_domain is null or current_employer_domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$');
alter table public.profiles add column if not exists open_to_work boolean not null default false;
alter table public.profiles add column if not exists stealth boolean not null default true;

-- ---------- 2. The claim on a milestone ----------
alter table public.milestones add column if not exists zero_ip_summary text not null default ''
  check (char_length(zero_ip_summary) <= 280 and zero_ip_summary !~ '[<>]');
alter table public.milestones add column if not exists impact_metrics jsonb not null default '[]'::jsonb
  check (jsonb_typeof(impact_metrics) = 'array' and jsonb_array_length(impact_metrics) <= 6);
alter table public.milestones add column if not exists skills_tags text[] not null default '{}'
  check (cardinality(skills_tags) <= 12);
alter table public.milestones add column if not exists on_dossier boolean not null default true;
alter table public.milestones add column if not exists claim_updated_at timestamptz;
-- Sign now, show later: a claim about work that can't be talked about yet (unreleased product, a deal in
-- progress, a program under export control) is signed now and kept sealed. Until it opens, anyone but its
-- owner and its signer sees only the outline: a generic line the owner writes, the skills, the year, and
-- the signer's role, never the claim, its numbers or the signer's company domain (which together could
-- reveal an unannounced project). It opens on release_on, or only when the owner releases it when
-- release_on is null. Export-controlled claims never open by date: the owner must release them by hand,
-- confirming they're cleared.
alter table public.milestones add column if not exists sealed boolean not null default false;
alter table public.milestones add column if not exists release_on date;
alter table public.milestones add column if not exists seal_outline text not null default ''
  check (char_length(seal_outline) <= 120 and seal_outline !~ '[<>]');
alter table public.milestones add column if not exists export_controlled boolean not null default false;

-- The promotion entry: written encrypted by the app (AES-256-GCM, web/src/lib/promo-notes.ts), so this
-- table holds only ciphertext. Owner only, by row-level security.
create table if not exists public.milestone_private_notes (
  milestone_id text primary key references public.milestones (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  notes_enc text not null default '' check (char_length(notes_enc) <= 20000),
  updated_at timestamptz not null default now()
);
alter table public.milestone_private_notes enable row level security;
drop policy if exists "read your own notes" on public.milestone_private_notes;
create policy "read your own notes" on public.milestone_private_notes for select to authenticated using (owner_id = auth.uid());
revoke all on public.milestone_private_notes from anon;
revoke insert, update, delete on public.milestone_private_notes from authenticated;
grant select on public.milestone_private_notes to authenticated;
drop policy if exists "members only" on public.milestone_private_notes;
create policy "members only" on public.milestone_private_notes as restrictive for select to authenticated using ((select public.is_member()));

-- ---------- 3. Signatures (attestations) and their tamper check ----------
-- The key lives only in the database (service role can't read it through the API either). Each database
-- makes its own on first run, so staging and production never share one.
create table if not exists public.attestation_keys (
  id smallint primary key default 1 check (id = 1),
  key bytea not null
);
alter table public.attestation_keys enable row level security;
revoke all on public.attestation_keys from anon, authenticated, service_role;
insert into public.attestation_keys (id, key) values (1, extensions.gen_random_bytes(32)) on conflict (id) do nothing;

create table if not exists public.attestations (
  id uuid primary key default gen_random_uuid(),
  milestone_id text not null references public.milestones (id) on delete cascade,
  vouch_id bigint references public.milestone_vouches (id) on delete set null,
  signer_name text not null default '',
  signer_title text not null default '',
  signer_email text not null default '',
  signer_domain text not null default '',
  signer_kind text not null default '',
  claim text not null default '',
  skills text[] not null default '{}',
  safe_harbor boolean not null default false,
  ip_hash text check (ip_hash is null or ip_hash ~ '^[0-9a-f]{64}$'),
  signed_at timestamptz not null default now(),
  attestation_hash text not null check (attestation_hash ~ '^[0-9a-f]{64}$'),
  archived_at timestamptz,
  archived_reason text check (archived_reason is null or archived_reason in ('edited', 'revoked', 'resigned'))
);
create unique index if not exists attestations_one_active on public.attestations (milestone_id) where archived_at is null;
create index if not exists attestations_domain_idx on public.attestations (signer_domain) where archived_at is null;
alter table public.attestations enable row level security;
revoke all on public.attestations from anon, authenticated;

-- The hash: HMAC-SHA256 over the fields joined by a separator that can't appear in them unescaped.
create or replace function public.attestation_hash_for(p_milestone text, p_claim text, p_skills text[], p_email text, p_at timestamptz)
returns text language sql stable security definer set search_path = public as $$
  select encode(extensions.hmac(
    convert_to(concat_ws(chr(31), p_milestone, p_claim, array_to_string(coalesce(p_skills, '{}'), chr(30)), lower(p_email),
      to_char(p_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')), 'UTF8'),
    (select key from public.attestation_keys where id = 1), 'sha256'), 'hex')
$$;
revoke execute on function public.attestation_hash_for(text, text, text[], text, timestamptz) from public, anon, authenticated;

-- When an ask is signed (answer_vouch_row sets state 'vouched'), the signature becomes an attestation of
-- the claim as it stands. A personal (free-mail) address still signs, as before, but makes no attestation:
-- only a work, company or school address can.
create or replace function public.attest_on_vouch() returns trigger
language plpgsql security definer set search_path = public as $$
declare m public.milestones; kind text := public.vouch_email_kind(new.email); at timestamptz := coalesce(new.answered_at, now()); claim text;
begin
  if new.state <> 'vouched' or old.state = 'vouched' then return new; end if;
  if kind not in ('work', 'company', 'school') then return new; end if;
  select * into m from public.milestones where id = new.milestone_id;
  if m.id is null then return new; end if;
  claim := coalesce(nullif(m.zero_ip_summary, ''), m.title);
  update public.attestations set archived_at = now(), archived_reason = 'resigned' where milestone_id = m.id and archived_at is null;
  insert into public.attestations (milestone_id, vouch_id, signer_name, signer_title, signer_email, signer_domain, signer_kind, claim, skills, signed_at, attestation_hash)
  values (m.id, new.id, new.voucher_name, new.voucher_title, lower(new.email), lower(split_part(new.email, '@', 2)), kind, claim, m.skills_tags, at,
          public.attestation_hash_for(m.id, claim, m.skills_tags, new.email, at));
  return new;
end $$;
drop trigger if exists milestone_vouches_attest on public.milestone_vouches;
create trigger milestone_vouches_attest after update of state on public.milestone_vouches
  for each row execute function public.attest_on_vouch();

-- Editing a signed claim voids its signature: the milestone goes back to draft (unsigned), the
-- attestation is archived as 'edited', and the record says so until someone signs the new words.
create or replace function public.void_signature_on_edit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.zero_ip_summary is distinct from old.zero_ip_summary or new.skills_tags is distinct from old.skills_tags)
     and exists (select 1 from public.attestations a where a.milestone_id = new.id and a.archived_at is null) then
    update public.attestations set archived_at = now(), archived_reason = 'edited' where milestone_id = new.id and archived_at is null;
    new.status := 'draft';
    new.vouched_by := '';
    new.reviewed_at := null;
  end if;
  if new.zero_ip_summary is distinct from old.zero_ip_summary or new.skills_tags is distinct from old.skills_tags then
    new.claim_updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists milestones_void_signature on public.milestones;
create trigger milestones_void_signature before update of zero_ip_summary, skills_tags on public.milestones
  for each row execute function public.void_signature_on_edit();

-- The signer's "ask for changes" note, sent back to the engineer.
alter table public.milestone_vouches add column if not exists change_note text not null default '' check (char_length(change_note) <= 200);

-- verification_status, as the product names it.
create or replace function public.claim_status(m public.milestones) returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.attestations a where a.milestone_id = m.id and a.archived_at is null) then 'verified'
    when m.status = 'verified' then 'verified'
    when exists (select 1 from public.milestone_vouches v where v.milestone_id = m.id and v.state = 'asked' and v.expires_at > now()) then 'pending_signature'
    when exists (select 1 from public.milestone_vouches v where v.milestone_id = m.id and v.state = 'declined' and v.change_note <> ''
                 and v.answered_at >= coalesce(m.claim_updated_at, '-infinity')) then 'disputed'
    when exists (select 1 from public.attestations a where a.milestone_id = m.id and a.archived_reason = 'edited') then 'invalidated'
    else 'draft' end
$$;
revoke execute on function public.claim_status(public.milestones) from public, anon, authenticated;

-- A cheap check the database makes on every claim, whatever the app did (the app's leak check,
-- web/src/lib/leak-check.ts, is the thorough one): no code, no links, no addresses.
create or replace function public.claim_text_ok(p text) returns boolean language sql immutable set search_path = public as $$
  select p !~ '[{}<>`]' and p !~* '(https?://|www\.|[a-z0-9.-]+\.(internal|corp|local)\b|\m(select|insert|update|delete)\s+.*\m(from|into|set)\M|\mdef\s+\w+\(|\mfunction\s+\w+\()'
$$;

-- ---------- 4. The engineer's functions ----------
-- The engineer's own private project for logged work, made the first time it's needed.
create or replace function public.work_log_project() returns text
language plpgsql security definer set search_path = public as $$
declare pid text;
begin
  select id into pid from public.projects where owner_id = auth.uid() and title = 'Work log' and private order by created_at limit 1;
  if pid is null then
    insert into public.projects (owner_id, title, summary, private) values (auth.uid(), 'Work log', 'What I shipped, week by week.', true) returning id into pid;
  end if;
  return pid;
end $$;
revoke execute on function public.work_log_project() from public, anon, authenticated;

create or replace function public.log_week(p_title text, p_claim text, p_skills text[], p_metrics jsonb, p_notes_enc text, p_achieved_on date default current_date)
returns text language plpgsql security definer set search_path = public as $$
declare t text := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g'));
        c text := btrim(regexp_replace(coalesce(p_claim, ''), '\s+', ' ', 'g'));
        sk text[] := (select coalesce(array_agg(distinct left(btrim(s), 40)) filter (where btrim(s) <> ''), '{}') from unnest(coalesce(p_skills, '{}')) s);
        mid text;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if char_length(t) not between 1 and 120 then raise exception 'Give it a short title (up to 120 characters).' using errcode = 'P0001'; end if;
  if char_length(c) not between 10 and 280 then raise exception 'The public claim needs 10 to 280 characters.' using errcode = 'P0001'; end if;
  if not public.claim_text_ok(c) then raise exception 'The public claim looks like it has code or a link in it. Say it in plain words.' using errcode = 'P0001'; end if;
  if cardinality(sk) > 12 then raise exception 'Up to 12 skills.' using errcode = 'P0001'; end if;
  if p_metrics is not null and (jsonb_typeof(p_metrics) <> 'array' or jsonb_array_length(p_metrics) > 6) then
    raise exception 'Up to 6 numbers.' using errcode = 'P0001';
  end if;
  insert into public.milestones (project_id, owner_id, title, detail, status, private, zero_ip_summary, skills_tags, impact_metrics, achieved_on, claim_updated_at)
  values (public.work_log_project(), auth.uid(), t, '', 'draft', true, c, sk, coalesce(p_metrics, '[]'::jsonb), coalesce(p_achieved_on, current_date), now())
  returning id into mid;
  if coalesce(p_notes_enc, '') <> '' then
    insert into public.milestone_private_notes (milestone_id, owner_id, notes_enc) values (mid, auth.uid(), p_notes_enc);
  end if;
  return mid;
end $$;
revoke execute on function public.log_week(text, text, text[], jsonb, text, date) from public, anon;
grant execute on function public.log_week(text, text, text[], jsonb, text, date) to authenticated;

create or replace function public.save_claim(p_id text, p_claim text, p_skills text[], p_on_dossier boolean) returns text
language plpgsql security definer set search_path = public as $$
declare m public.milestones; c text := btrim(regexp_replace(coalesce(p_claim, ''), '\s+', ' ', 'g'));
        sk text[] := (select coalesce(array_agg(distinct left(btrim(s), 40)) filter (where btrim(s) <> ''), '{}') from unnest(coalesce(p_skills, '{}')) s);
begin
  select * into m from public.milestones where id = p_id for update;
  if m.id is null or m.owner_id is distinct from auth.uid() then raise exception 'Only the owner edits this.' using errcode = '42501'; end if;
  if char_length(c) not between 10 and 280 then raise exception 'The public claim needs 10 to 280 characters.' using errcode = 'P0001'; end if;
  if not public.claim_text_ok(c) then raise exception 'The public claim looks like it has code or a link in it. Say it in plain words.' using errcode = 'P0001'; end if;
  if cardinality(sk) > 12 then raise exception 'Up to 12 skills.' using errcode = 'P0001'; end if;
  update public.milestones set zero_ip_summary = c, skills_tags = sk, on_dossier = coalesce(p_on_dossier, on_dossier) where id = m.id;
  return public.claim_status((select x from public.milestones x where x.id = m.id));
end $$;
revoke execute on function public.save_claim(text, text, text[], boolean) from public, anon;
grant execute on function public.save_claim(text, text, text[], boolean) to authenticated;

-- Whether a claim is still sealed today. Dated seals open by themselves; export-controlled ones never do.
create or replace function public.claim_sealed(m public.milestones) returns boolean
language sql stable set search_path = public as $$
  select m.sealed and (m.export_controlled or m.release_on is null or m.release_on > current_date)
$$;
revoke execute on function public.claim_sealed(public.milestones) from public, anon, authenticated;

-- The owner seals a claim (with an outline and an optional release date) or releases it. Sealing never
-- touches the claim's words, so a signature stays valid either way.
create or replace function public.set_claim_seal(p_id text, p_sealed boolean, p_release_on date, p_outline text, p_export_controlled boolean, p_cleared boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare m public.milestones; o text := btrim(regexp_replace(coalesce(p_outline, ''), '\s+', ' ', 'g'));
begin
  select * into m from public.milestones where id = p_id for update;
  if m.id is null or m.owner_id is distinct from auth.uid() then raise exception 'Only the owner changes this.' using errcode = '42501'; end if;
  if coalesce(p_sealed, false) then
    if char_length(o) not between 8 and 120 then raise exception 'Write a short outline (8 to 120 characters) that says nothing confidential.' using errcode = 'P0001'; end if;
    if not public.claim_text_ok(o) then raise exception 'The outline looks like it has code or a link in it. Say it in plain words.' using errcode = 'P0001'; end if;
    -- current_date is UTC; the member picks from their own calendar, which is up to a day either side, so
    -- their "tomorrow" can be UTC's today and their two years can end a day after UTC's.
    if p_release_on is not null and (p_release_on < current_date or p_release_on > current_date + interval '2 years 1 day') then
      raise exception 'Pick a release date in the next two years, or leave it empty to release it yourself.' using errcode = 'P0001';
    end if;
    update public.milestones set sealed = true, seal_outline = o,
      release_on = case when coalesce(p_export_controlled, false) then null else p_release_on end,
      export_controlled = coalesce(p_export_controlled, false)
    where id = m.id;
  else
    if m.export_controlled and not coalesce(p_cleared, false) then
      raise exception 'This one is marked export-controlled. Confirm it''s been cleared to share before you release it.' using errcode = 'P0001';
    end if;
    update public.milestones set sealed = false, release_on = null, export_controlled = false where id = m.id;
  end if;
end $$;
revoke execute on function public.set_claim_seal(text, boolean, date, text, boolean, boolean) from public, anon;
grant execute on function public.set_claim_seal(text, boolean, date, text, boolean, boolean) to authenticated;

-- Asking someone to sign a claim. As request_vouch (vouch-links.sql), but for work that can't be linked:
-- the claim stands in for evidence, and only a work, company or school address can be asked (no Gmail,
-- no throwaways), never your own and never one that looks like yours. Unarmed until the server arms it.
create or replace function public.ask_claim_signature(p_milestone text, p_email text, p_relationship text, p_token_hash text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  m public.milestones;
  p public.profiles;
  addr text := lower(btrim(coalesce(p_email, '')));
  local text := split_part(lower(btrim(coalesce(p_email, ''))), '@', 1);
  mine text;
  new_id bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into m from public.milestones where id = p_milestone for update;
  if m.id is null or m.owner_id <> auth.uid() then raise exception 'You can only ask about your own work.' using errcode = '42501'; end if;
  if m.status not in ('draft', 'pending') then raise exception 'This one isn''t waiting for a signature.' using errcode = 'P0001'; end if;
  if char_length(m.zero_ip_summary) < 10 then raise exception 'Write the public claim first: it''s what they sign.' using errcode = 'P0001'; end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  if p_relationship not in ('professor', 'pi', 'manager', 'mentor', 'other') then raise exception 'Pick how they know your work.' using errcode = 'P0001'; end if;
  if addr !~ '^[^@\s]+@[a-z0-9-]+(\.[a-z0-9-]+)+$' then raise exception 'Check the email address.' using errcode = 'P0001'; end if;
  if public.vouch_email_kind(addr) not in ('work', 'company', 'school') then
    raise exception 'Use their work or school address. Gmail, Outlook and other personal or throwaway inboxes can''t sign.' using errcode = 'P0001';
  end if;
  -- Never you: not your sign-in address, and not an address whose name is yours.
  select * into p from public.profiles where id = auth.uid();
  select lower(email) into mine from auth.users where id = auth.uid();
  if addr = mine or local = split_part(mine, '@', 1)
     or (char_length(coalesce(p.last_name, '')) >= 2 and local ~ ('^' || regexp_replace(lower(coalesce(p.first_name, '')), '[^a-z]', '', 'g') || '[._-]?' || regexp_replace(lower(p.last_name), '[^a-z]', '', 'g') || '\d*$'))
     or (char_length(coalesce(p.last_name, '')) >= 2 and local ~ ('^' || left(regexp_replace(lower(coalesce(p.first_name, '')), '[^a-z]', '', 'g'), 1) || '[._-]?' || regexp_replace(lower(p.last_name), '[^a-z]', '', 'g') || '\d*$')) then
    raise exception 'That looks like your own address. Ask someone who saw the work.' using errcode = 'P0001';
  end if;
  update public.milestone_vouches set state = 'withdrawn'
   where milestone_id = m.id and class_id is null and state = 'asked' and armed_at is null and created_at < now() - interval '10 minutes';
  if (select count(*) from public.milestone_vouches where milestone_id = m.id and state = 'asked' and expires_at > now()) >= 3 then
    raise exception 'You''ve asked 3 people about this one already. Wait for them to answer.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.milestone_vouches where milestone_id = m.id and lower(email) = addr and state = 'asked' and expires_at > now()) then
    raise exception 'You''ve already asked them about this one.' using errcode = 'P0001';
  end if;
  if public.asks_this_week(auth.uid()) >= 10 then raise exception 'You''ve sent 10 asks this week. Try again in a few days.' using errcode = 'P0001'; end if;
  insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash, armed_at)
  values (m.id, auth.uid(), addr, p_relationship, p_token_hash, null) returning id into new_id;
  if m.status = 'draft' then update public.milestones set status = 'pending' where id = m.id; end if;
  insert into public.verification_events (milestone_id, community_id, actor_id, actor_role, action, note)
  values (m.id, m.community_id, auth.uid(), 'member', 'vouch_requested', p_relationship || ' at ' || split_part(addr, '@', 2));
  return new_id;
end $$;
revoke execute on function public.ask_claim_signature(text, text, text, text) from public, anon;
grant execute on function public.ask_claim_signature(text, text, text, text) to authenticated;

-- The engineer's record: every logged claim with its status, signer and whether the check still holds.
create or replace function public.my_work_record() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(row order by (row->>'achieved_on') desc, (row->>'created_at') desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', m.id, 'title', m.title, 'claim', m.zero_ip_summary, 'skills', to_jsonb(m.skills_tags), 'metrics', m.impact_metrics,
      'on_dossier', m.on_dossier, 'achieved_on', m.achieved_on, 'created_at', m.created_at,
      'status', public.claim_status(m),
      'seal', jsonb_build_object('on', public.claim_sealed(m), 'release_on', m.release_on, 'outline', m.seal_outline,
                                 'export_controlled', m.export_controlled),
      'notes_enc', (select n.notes_enc from public.milestone_private_notes n where n.milestone_id = m.id),
      'signer', (select jsonb_build_object('name', a.signer_name, 'title', a.signer_title, 'domain', a.signer_domain, 'kind', a.signer_kind,
                   'signed_at', a.signed_at, 'hash', a.attestation_hash,
                   'valid', a.attestation_hash = public.attestation_hash_for(a.milestone_id, a.claim, a.skills, a.signer_email, a.signed_at)
                            and a.claim = coalesce(nullif(m.zero_ip_summary, ''), m.title) and a.skills = m.skills_tags)
                 from public.attestations a where a.milestone_id = m.id and a.archived_at is null),
      'asked', (select jsonb_build_object('email', v.email, 'expires_at', v.expires_at) from public.milestone_vouches v
                 where v.milestone_id = m.id and v.state = 'asked' and v.expires_at > now() order by v.created_at desc limit 1),
      'change_note', (select v.change_note from public.milestone_vouches v where v.milestone_id = m.id and v.state = 'declined' and v.change_note <> ''
                 and v.answered_at >= coalesce(m.claim_updated_at, '-infinity') order by v.answered_at desc limit 1)
    ) as row
    from public.milestones m
    where m.owner_id = auth.uid() and m.zero_ip_summary <> ''
  ) s
$$;
revoke execute on function public.my_work_record() from public, anon;
grant execute on function public.my_work_record() to authenticated;

create or replace function public.set_work_profile(p_stage text, p_employer_domain text, p_open_to_work boolean, p_stealth boolean) returns void
language plpgsql security definer set search_path = public as $$
declare d text := nullif(lower(btrim(regexp_replace(coalesce(p_employer_domain, ''), '^(https?://)?(www\.)?|/.*$', '', 'g'))), '');
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if p_stage is not null and p_stage not in ('student', 'intern', 'engineer', 'hiring') then raise exception 'Pick a stage.' using errcode = 'P0001'; end if;
  if d is not null and d !~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' then raise exception 'Enter your employer''s domain, like acme.com.' using errcode = 'P0001'; end if;
  update public.profiles set stage = coalesce(p_stage, stage), current_employer_domain = d,
    open_to_work = coalesce(p_open_to_work, open_to_work), stealth = coalesce(p_stealth, stealth) where id = auth.uid();
end $$;
revoke execute on function public.set_work_profile(text, text, boolean, boolean) from public, anon;
grant execute on function public.set_work_profile(text, text, boolean, boolean) to authenticated;

-- Your own work settings. The columns aren't granted to readers of profiles (the employer domain is
-- private: it only hides you), so you read them here, and only yours.
create or replace function public.my_work_profile() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('first_name', p.first_name, 'stage', p.stage, 'current_employer_domain', p.current_employer_domain,
    'open_to_work', p.open_to_work, 'stealth', p.stealth)
  from public.profiles p where p.id = auth.uid()
$$;
revoke execute on function public.my_work_profile() from public, anon;
grant execute on function public.my_work_profile() to authenticated;

-- ---------- 5. The signer (no account) ----------
-- What the signer sees: the claim, its numbers and skills, whose it is. Never the private entry, never
-- the title (it may hold names the claim leaves out).
create or replace function public.claim_preview(p_token_hash text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v public.milestone_vouches := public.vouch_by_hash(p_token_hash); m public.milestones; p public.profiles;
begin
  if v.id is null then return null; end if;
  select * into m from public.milestones where id = v.milestone_id;
  if m.id is null or m.zero_ip_summary = '' then return null; end if;
  select * into p from public.profiles where id = v.requested_by;
  return jsonb_build_object(
    'state', case when v.state = 'asked' and v.expires_at <= now() then 'expired' else v.state end,
    'email', v.email, 'kind', public.vouch_email_kind(v.email), 'relationship', v.relationship,
    'member', btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), 'first', coalesce(p.first_name, ''),
    'claim', m.zero_ip_summary, 'skills', to_jsonb(m.skills_tags), 'metrics', m.impact_metrics,
    'achieved_on', m.achieved_on, 'expires_at', v.expires_at,
    'seal', jsonb_build_object('on', public.claim_sealed(m), 'release_on', m.release_on, 'outline', m.seal_outline,
                               'export_controlled', m.export_controlled),
    'attestation', (select jsonb_build_object('hash', a.attestation_hash, 'signed_at', a.signed_at, 'domain', a.signer_domain)
                    from public.attestations a where a.vouch_id = v.id order by a.signed_at desc limit 1));
end $$;
revoke execute on function public.claim_preview(text) from public;
grant execute on function public.claim_preview(text) to anon, authenticated;

-- Confirm & sign. The Safe Harbor box must be ticked; what they saw is the claim itself, so the page
-- doesn't ask them to write a paragraph. The 30-day cap and every other rule are answer_vouch_row's.
create or replace function public.sign_claim(p_token_hash text, p_name text, p_title text, p_safe_harbor boolean, p_ip_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v public.milestone_vouches := public.vouch_by_hash(p_token_hash); m public.milestones; a public.attestations;
begin
  if v.id is null then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  if not coalesce(p_safe_harbor, false) then raise exception 'Tick the Safe Harbor box to sign.' using errcode = 'P0001'; end if;
  select * into m from public.milestones where id = v.milestone_id;
  if m.id is null or m.zero_ip_summary = '' then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  perform public.answer_vouch_row(v.id, true, p_name, p_title,
    'I saw this work and confirm the summary is accurate: ' || left(m.zero_ip_summary, 500),
    case v.relationship when 'manager' then 'Their manager or lead' when 'professor' then 'Their professor' when 'pi' then 'Their PI'
      when 'mentor' then 'Their mentor' else 'I worked with them' end);
  update public.attestations set safe_harbor = true, ip_hash = case when p_ip_hash ~ '^[0-9a-f]{64}$' then p_ip_hash end
   where vouch_id = v.id and archived_at is null returning * into a;
  return jsonb_build_object('state', 'vouched', 'hash', a.attestation_hash, 'signed_at', a.signed_at, 'domain', a.signer_domain);
end $$;
revoke execute on function public.sign_claim(text, text, text, boolean, text) from public;
grant execute on function public.sign_claim(text, text, text, boolean, text) to anon, authenticated;

-- Ask for changes / decline, with a one-line note for the engineer. Nobody else sees it.
create or replace function public.claim_changes(p_token_hash text, p_note text) returns text
language plpgsql security definer set search_path = public as $$
declare v public.milestone_vouches := public.vouch_by_hash(p_token_hash); n text := btrim(regexp_replace(coalesce(p_note, ''), '\s+', ' ', 'g'));
begin
  if v.id is null then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  if char_length(n) > 200 or n ~ '[<>]' then raise exception 'Keep the note to one line (200 characters).' using errcode = 'P0001'; end if;
  perform public.answer_vouch_row(v.id, false, '', '', '', '');
  update public.milestone_vouches set change_note = n where id = v.id;
  return 'declined';
end $$;
revoke execute on function public.claim_changes(text, text) from public;
grant execute on function public.claim_changes(text, text) to anon, authenticated;

-- ---------- 6. Share links ----------
create table if not exists public.share_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  slug_hash text not null unique check (slug_hash ~ '^[0-9a-f]{64}$'),
  label text not null check (char_length(btrim(label)) between 1 and 80 and label !~ '[<>]'),
  expires_at timestamptz,
  revoked boolean not null default false,
  view_count integer not null default 0,
  last_viewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists share_links_owner_idx on public.share_links (owner_id, created_at desc);
alter table public.share_links enable row level security;
revoke all on public.share_links from anon, authenticated;

create table if not exists public.share_views (
  id bigint generated always as identity primary key,
  link_id uuid not null references public.share_links (id) on delete cascade,
  viewer_domain text not null default '',
  viewed_at timestamptz not null default now()
);
alter table public.share_views enable row level security;
revoke all on public.share_views from anon, authenticated;

-- Makes a link and returns its slug once; only its sha256 is stored.
create or replace function public.create_share_link(p_label text, p_days integer) returns text
language plpgsql security definer set search_path = public as $$
declare slug text := encode(extensions.gen_random_bytes(18), 'hex'); l text := btrim(coalesce(p_label, ''));
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if char_length(l) not between 1 and 80 or l ~ '[<>]' then raise exception 'Name the link, like "Sent to Skydio".' using errcode = 'P0001'; end if;
  if p_days is not null and p_days not between 1 and 365 then raise exception 'Pick 1 to 365 days, or no end.' using errcode = 'P0001'; end if;
  if (select count(*) from public.share_links where owner_id = auth.uid() and not revoked) >= 25 then
    raise exception 'You have 25 open links. Revoke one first.' using errcode = 'P0001';
  end if;
  insert into public.share_links (owner_id, slug_hash, label, expires_at)
  values (auth.uid(), encode(sha256(convert_to(slug, 'UTF8')), 'hex'), l, case when p_days is null then null else now() + make_interval(days => p_days) end);
  return slug;
end $$;
revoke execute on function public.create_share_link(text, integer) from public, anon;
grant execute on function public.create_share_link(text, integer) to authenticated;

create or replace function public.revoke_share_link(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.share_links set revoked = true where id = p_id and owner_id = auth.uid()
$$;
revoke execute on function public.revoke_share_link(uuid) from public, anon;
grant execute on function public.revoke_share_link(uuid) to authenticated;

create or replace function public.my_share_links() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'label', l.label, 'expires_at', l.expires_at, 'revoked', l.revoked,
    'active', not l.revoked and (l.expires_at is null or l.expires_at > now()),
    'view_count', l.view_count, 'last_viewed_at', l.last_viewed_at, 'created_at', l.created_at,
    'domains', (select coalesce(jsonb_agg(distinct v.viewer_domain) filter (where v.viewer_domain <> ''), '[]'::jsonb) from public.share_views v where v.link_id = l.id))
    order by l.created_at desc), '[]'::jsonb)
  from public.share_links l where l.owner_id = auth.uid()
$$;
revoke execute on function public.my_share_links() from public, anon;
grant execute on function public.my_share_links() to authenticated;

-- One attestation as a viewer may see it: signer's name, title, domain, date, and whether the check holds.
create or replace function public.attestation_public(p_milestone text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', a.signer_name, 'title', a.signer_title, 'domain', a.signer_domain, 'kind', a.signer_kind,
    'signed_at', a.signed_at, 'hash', a.attestation_hash,
    'valid', a.attestation_hash = public.attestation_hash_for(a.milestone_id, a.claim, a.skills, a.signer_email, a.signed_at)
             and a.claim = coalesce(nullif(m.zero_ip_summary, ''), m.title) and a.skills = m.skills_tags)
  from public.attestations a join public.milestones m on m.id = a.milestone_id
  where a.milestone_id = p_milestone and a.archived_at is null
$$;
revoke execute on function public.attestation_public(text) from public, anon, authenticated;

-- The signed work a person shows: claims with an active attestation, on their dossier.
create or replace function public.signed_claims_of(p_owner uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  -- A sealed claim shows only its outline, skills, year and that a verified work or school address signed:
  -- no words, numbers, exact date, signer title (free text can name a program) or company domain, so nothing put together from it reveals the project.
  select coalesce(jsonb_agg(case when public.claim_sealed(m) then
      jsonb_build_object('id', m.id, 'sealed', true, 'outline', m.seal_outline, 'skills', to_jsonb(m.skills_tags),
        'year', extract(year from m.achieved_on)::int, 'release_on', case when m.export_controlled then null else m.release_on end,
        'signer', (select jsonb_build_object('title', '', 'kind', a.signer_kind, 'valid', (x->>'valid')::boolean)
                   from public.attestations a, lateral (select public.attestation_public(m.id) as x) v
                   where a.milestone_id = m.id and a.archived_at is null))
    else jsonb_build_object('id', m.id, 'sealed', false, 'claim', m.zero_ip_summary, 'skills', to_jsonb(m.skills_tags),
      'metrics', m.impact_metrics, 'achieved_on', m.achieved_on, 'signer', public.attestation_public(m.id)) end
    order by m.achieved_on desc), '[]'::jsonb)
  from public.milestones m
  where m.owner_id = p_owner and m.on_dossier and m.zero_ip_summary <> ''
    and exists (select 1 from public.attestations a where a.milestone_id = m.id and a.archived_at is null)
$$;
revoke execute on function public.signed_claims_of(uuid) from public, anon, authenticated;

-- Opening a link (anyone with it, signed in or not). Logs the view and tells the owner, at most once an
-- hour per link. A revoked or expired link shows nothing at all.
create or replace function public.open_share_link(p_slug text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l public.share_links; p public.profiles; dom text := '';
begin
  select * into l from public.share_links where slug_hash = encode(sha256(convert_to(coalesce(p_slug, ''), 'UTF8')), 'hex');
  if l.id is null or l.revoked or (l.expires_at is not null and l.expires_at <= now()) then return jsonb_build_object('state', 'inactive'); end if;
  select * into p from public.profiles where id = l.owner_id;
  if auth.uid() is not null and auth.uid() <> l.owner_id then
    select coalesce(o.domain, '') into dom from public.organization_admins oa join public.organizations o on o.id = oa.org_id
     where oa.uid = auth.uid() and o.type = 'company' and o.verification_status = 'verified' limit 1;
    dom := coalesce(dom, '');
  end if;
  if auth.uid() is distinct from l.owner_id then
    insert into public.share_views (link_id, viewer_domain) values (l.id, dom);
    if l.last_viewed_at is null or l.last_viewed_at < now() - interval '1 hour' then
      insert into public.notifications (user_id, kind, community_name)
      values (l.owner_id, 'company_view', case when dom <> '' then dom || ' opened "' || l.label || '"' else 'Someone opened "' || l.label || '"' end);
    end if;
    update public.share_links set view_count = view_count + 1, last_viewed_at = now() where id = l.id;
  end if;
  return jsonb_build_object('state', 'active', 'label', l.label,
    'name', btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), 'headline', coalesce(p.headline, ''),
    'stage', p.stage, 'claims', public.signed_claims_of(l.owner_id));
end $$;
revoke execute on function public.open_share_link(text) from public;
grant execute on function public.open_share_link(text) to anon, authenticated;

-- ---------- 7. Companies: search signed work ----------
-- Only admins of a verified company. Only people who turned on open-to-work (stealth people are never
-- listed). Never anyone whose current employer is the searcher's company, by the company's domain or
-- the searcher's own email domain.
create or replace function public.employer_search(p_skill text, p_domain text, p_stage text, p_min_signed integer) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare org public.organizations; mine text; sk text := lower(btrim(coalesce(p_skill, ''))); dm text := lower(btrim(coalesce(p_domain, '')));
begin
  select o.* into org from public.organization_admins oa join public.organizations o on o.id = oa.org_id
   where oa.uid = auth.uid() and o.type = 'company' and o.verification_status = 'verified' limit 1;
  if org.id is null then raise exception 'Search is for verified companies.' using errcode = '42501'; end if;
  select lower(split_part(email, '@', 2)) into mine from auth.users where id = auth.uid();
  return coalesce((
    select jsonb_agg(row order by (row->>'signed')::int desc, row->>'name') from (
      select jsonb_build_object('id', p.id, 'name', btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')),
        'headline', coalesce(p.headline, ''), 'stage', p.stage,
        'signed', (select count(*) from public.milestones m join public.attestations a on a.milestone_id = m.id and a.archived_at is null
                   where m.owner_id = p.id and m.on_dossier),
        'domains', (select coalesce(jsonb_agg(distinct a.signer_domain), '[]'::jsonb) from public.milestones m
                    join public.attestations a on a.milestone_id = m.id and a.archived_at is null
                    where m.owner_id = p.id and m.on_dossier and not public.claim_sealed(m)),
        'skills', (select coalesce(jsonb_agg(distinct s), '[]'::jsonb) from public.milestones m
                   join public.attestations a on a.milestone_id = m.id and a.archived_at is null, unnest(m.skills_tags) s
                   where m.owner_id = p.id and m.on_dossier),
        'claims', public.signed_claims_of(p.id)) as row
      from public.profiles p
      where p.open_to_work and not p.stealth and p.id <> auth.uid()
        and (p.current_employer_domain is null or (p.current_employer_domain <> coalesce(org.domain, '') and p.current_employer_domain <> coalesce(mine, '')))
        and (p_stage is null or p_stage = '' or p.stage = p_stage)
        and exists (select 1 from public.milestones m join public.attestations a on a.milestone_id = m.id and a.archived_at is null
                    where m.owner_id = p.id and m.on_dossier
                      and (sk = '' or exists (select 1 from unnest(m.skills_tags) s where lower(s) like '%' || sk || '%')
                           or (not public.claim_sealed(m) and lower(m.zero_ip_summary) like '%' || sk || '%'))
                      and (dm = '' or (not public.claim_sealed(m) and (a.signer_domain = dm or a.signer_domain like '%.' || dm))))
    ) s where (row->>'signed')::int >= greatest(coalesce(p_min_signed, 1), 1)
  ), '[]'::jsonb);
end $$;
revoke execute on function public.employer_search(text, text, text, integer) from public, anon;
grant execute on function public.employer_search(text, text, text, integer) to authenticated;

create or replace function public.engineer_record_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.engineer_record_ready() to anon, authenticated;
