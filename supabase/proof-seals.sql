-- Step 141, 2026-12-31. A seal on every signature: what was claimed, who signed it and the exact files, written down and
-- digitally signed by Brazework the moment it's signed (web/src/lib/seal.ts holds the key's half; the database never sees it).
-- Anyone can then check that nothing changed since. It shows who signed and that the record is unchanged. It doesn't show the
-- claim itself is true: that's what the person who saw it is for. Nobody, signed in or not, can write, change or remove a seal
-- here; one goes only when its milestone does, as when somebody deletes their account. Safe to run again.

create table if not exists public.proof_seals (
  id bigint generated always as identity primary key,
  milestone_id text not null references public.milestones (id) on delete cascade,
  signed_at timestamptz not null,
  body text not null check (char_length(body) between 2 and 20000),
  signature text not null check (signature ~ '^[A-Za-z0-9+/]{86}==$'),
  key_id text not null check (key_id ~ '^[0-9a-f]{16}$'),
  made_at timestamptz not null default now(),
  unique (milestone_id, signed_at)
);
alter table public.proof_seals enable row level security;
revoke all on public.proof_seals from anon, authenticated, service_role;

create or replace function public.proof_seals_keep() returns trigger language plpgsql set search_path = public as $$
begin
  -- Deleting the milestone removes its seals (a deeper trigger); nothing else may.
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then return old; end if;
  raise exception 'A seal can''t be changed or removed.' using errcode = '42501';
end $$;
drop trigger if exists proof_seals_keep on public.proof_seals;
create trigger proof_seals_keep before update or delete on public.proof_seals for each row execute function public.proof_seals_keep();

-- What a seal is made from, and later compared with. Evidence added after signing isn't part of what was signed.
create or replace function public.seal_facts(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('milestone', m.id, 'member', m.owner_id, 'title', m.title, 'detail', m.detail, 'achieved_on', m.achieved_on,
    'signer', jsonb_build_object('kind', case when m.vouched_by <> '' then 'vouch' else 'club' end, 'name', m.reviewer_name, 'role', m.reviewer_role, 'club', m.community_name, 'vouched_by', m.vouched_by),
    'signed_at', to_char(m.reviewed_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'link', m.evidence,
    'evidence', coalesce((select jsonb_agg(e order by o) from jsonb_array_elements(m.evidence_items) with ordinality x(e, o) where (e ->> 'after_signing')::boolean is not true), '[]'))
  from public.milestones m where m.id = p_id and m.reviewed_at is not null
$$;
-- Signed, and not sealed yet.
create or replace function public.seals_due(p_limit int) returns setof jsonb
language sql stable security definer set search_path = public as $$
  select public.seal_facts(m.id) from public.milestones m
  where m.status = 'verified' and m.reviewed_at is not null
    and not exists (select 1 from public.proof_seals s where s.milestone_id = m.id and s.signed_at = m.reviewed_at)
  order by m.reviewed_at desc limit least(greatest(p_limit, 1), 200)
$$;
-- Kept only if it's still about the signature that stands: a change in between is refused, and sealed on the next look.
create or replace function public.save_seal(p_id text, p_facts jsonb, p_body text, p_signature text, p_key text) returns boolean
language plpgsql security definer set search_path = public as $$
declare at timestamptz; n int;
begin
  select m.reviewed_at into at from public.milestones m where m.id = p_id and m.status = 'verified' for share;
  if at is null or public.seal_facts(p_id) is distinct from p_facts then return false; end if;
  insert into public.proof_seals (milestone_id, signed_at, body, signature, key_id) values (p_id, at, p_body, p_signature, p_key) on conflict (milestone_id, signed_at) do nothing;
  get diagnostics n = row_count;
  return n > 0;
end $$;
-- The newest seal beside what the record says now, only while the signature's own page is public.
create or replace function public.seal_check(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('body', s.body, 'signature', s.signature, 'key', s.key_id, 'made_at', s.made_at, 'now', public.seal_facts(p_id))
  from public.proof_seals s where s.milestone_id = p_id and public.public_verify(p_id) is not null
  order by s.signed_at desc, s.id desc limit 1
$$;
create or replace function public.proof_seals_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

revoke execute on function public.proof_seals_keep(), public.seal_facts(text), public.seals_due(int), public.save_seal(text, jsonb, text, text, text), public.seal_check(text), public.proof_seals_ready() from public, anon, authenticated;
grant execute on function public.seals_due(int), public.save_seal(text, jsonb, text, text, text), public.seal_check(text) to service_role;
grant execute on function public.proof_seals_ready() to authenticated;
