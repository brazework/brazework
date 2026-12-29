-- Step 131: one proof page. /v/<id> (verify-links.sql) answers three questions about a signed result:
-- is it real (its evidence), who saw it (the signer, and what a reader needs to weigh the signature), and
-- can they explain it (answers the member gave Torch and chose to show). Run after torch-keep.sql.
-- Additive and safe to re-run.
--
-- What may become public, and who decides:
--   - Only the member whose own interview it is, one answer at a time (show_on_proof). Off by default.
--   - Only an interview they started themselves about that same signed, public result. Never one a company
--     asked for (interviews.origin 'invited'), and never work they said was confidential (described_only).
--   - Only answers Torch, or a person at Brazework, kept as clearly explained, and never one a doubt cites
--     too. What stayed unclear is said nowhere, so a page without answers says nothing about why.
-- About the signer: the kind of address they signed from (already in the printed label), how many different
-- people's public work they've signed, and whether the member signed theirs too. All of it counts public,
-- signed work only, so nothing private shows through a number. No address is ever returned.

create table if not exists public.proof_answers (
  milestone_id text primary key references public.milestones (id) on delete cascade,
  interview_id uuid not null references public.interviews (id) on delete cascade,
  turn_seqs int[] not null check (cardinality(turn_seqs) between 1 and 3),
  created_at timestamptz not null default now()
);
create index if not exists proof_answers_interview_idx on public.proof_answers (interview_id);
alter table public.proof_answers enable row level security; -- no policies: only the functions below
revoke all on public.proof_answers from anon, authenticated;

-- The answers an interview may show, each with the question it answers. Internal: no one is granted it.
create or replace function public.showable_answers(p_interview uuid) returns table (seq int, question text, answer text)
language sql stable security definer set search_path = public as $$
  select a.seq, q.body, a.body
  from public.interviews i
  join public.interview_turns a on a.interview_id = i.id and a.speaker = 'person' and a.kind = 'answer'
  join lateral (select t.body from public.interview_turns t
                 where t.interview_id = i.id and t.seq < a.seq and t.speaker = 'torch' and t.kind in ('question', 'follow_up')
                 order by t.seq desc limit 1) q on true
  where i.id = p_interview and i.origin in ('self_started', 'club') and not i.described_only
    and i.state = 'reported' and i.result in ('holds_up', 'partly_confirmed')
    and exists (select 1 from public.interview_findings f where f.interview_id = i.id and f.kept and f.kind = 'finding' and f.turn_seqs @> to_jsonb(a.seq))
    and not exists (select 1 from public.interview_findings f where f.interview_id = i.id and f.kept and f.kind = 'doubt' and f.turn_seqs @> to_jsonb(a.seq))
$$;
revoke execute on function public.showable_answers(uuid) from public, anon, authenticated;

-- The signed, public result an interview is about, if it's the interviewed member's own.
create or replace function public.interview_result_id(p_interview uuid) returns text
language sql stable security definer set search_path = public as $$
  select m.id
  from public.interviews i
  join public.interview_artifacts a on a.interview_id = i.id and a.kind = 'milestone'
  join public.milestones m on m.id = a.milestone_id and m.owner_id = i.owner_id and m.status = 'verified' and not m.private
  join public.projects p on p.id = m.project_id and not p.private
  where i.id = p_interview order by a.created_at limit 1
$$;
revoke execute on function public.interview_result_id(uuid) from public, anon, authenticated;

-- What the member can choose from on their card's page, or null when there's nothing to choose.
create or replace function public.proof_choices(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('milestone_id', m.id, 'title', m.title,
    'answers', (select jsonb_agg(jsonb_build_object('seq', s.seq, 'q', s.question, 'a', s.answer) order by s.seq) from public.showable_answers(i.id) s),
    'shown', coalesce((select to_jsonb(x.turn_seqs) from public.proof_answers x where x.milestone_id = m.id and x.interview_id = i.id), '[]'),
    'replaces', exists (select 1 from public.proof_answers x where x.milestone_id = m.id and x.interview_id <> i.id))
  from public.interviews i join public.milestones m on m.id = public.interview_result_id(i.id)
  where i.id = p_id and i.owner_id = auth.uid() and exists (select 1 from public.showable_answers(i.id))
$$;

-- Show these answers on the result's proof page, or take them off (an empty list). Returns the result's id.
create or replace function public.show_on_proof(p_id uuid, p_turns int[]) returns text
language plpgsql security definer set search_path = public as $$
declare i public.interviews; mid text; picks int[] := array(select distinct x from unnest(coalesce(p_turns, '{}')) x where x is not null order by x);
begin
  select * into i from public.interviews where id = p_id for update;
  if i.id is null or auth.uid() is null or i.owner_id is distinct from auth.uid() then
    raise exception 'Only your own interview can go on your proof page.' using errcode = '42501';
  end if;
  if cardinality(picks) = 0 then
    delete from public.proof_answers where interview_id = i.id returning milestone_id into mid;
    return mid;
  end if;
  mid := public.interview_result_id(i.id);
  if mid is null then raise exception 'Answers go on a result that''s signed and public.' using errcode = 'P0001'; end if;
  if cardinality(picks) > 3 or exists (select 1 from unnest(picks) x where x not in (select s.seq from public.showable_answers(i.id) s)) then
    raise exception 'Pick from the answers you explained clearly.' using errcode = 'P0001';
  end if;
  insert into public.proof_answers (milestone_id, interview_id, turn_seqs) values (mid, i.id, picks)
    on conflict (milestone_id) do update set interview_id = excluded.interview_id, turn_seqs = excluded.turn_seqs, created_at = now();
  return mid;
end $$;
revoke execute on function public.proof_choices(uuid), public.show_on_proof(uuid, int[]) from public, anon;
grant execute on function public.proof_choices(uuid), public.show_on_proof(uuid, int[]) to authenticated;

-- What helps a reader weigh a signature. Internal: public_verify() is the way in, for a public result.
-- A signer is one account (a club officer, or the member whose confirmed address signed) or one address.
create or replace function public.signer_facts(p_milestone text) returns jsonb
language sql stable security definer set search_path = public as $$
  with m as (
    select x.*, (select lower(v.email) from public.milestone_vouches v where v.milestone_id = x.id and v.state = 'vouched' order by v.answered_at desc limit 1) as addr
    from public.milestones x where x.id = p_milestone and x.status = 'verified'
  ), s as (
    select m.*, coalesce(m.reviewer_id, (select u.id from auth.users u where lower(u.email) = m.addr and u.email_confirmed_at is not null limit 1)) as signer_uid from m
  ), open_work as ( -- public, signed work, and who signed each piece
    select o.id, o.owner_id, o.reviewer_id, (select lower(v.email) from public.milestone_vouches v where v.milestone_id = o.id and v.state = 'vouched' order by v.answered_at desc limit 1) as addr
    from public.milestones o join public.projects p on p.id = o.project_id
    where o.status = 'verified' and not o.private and not p.private
      and (o.owner_id = (select signer_uid from s) or o.reviewer_id = (select signer_uid from s)
        or exists (select 1 from public.milestone_vouches v where v.milestone_id = o.id and v.state = 'vouched' and lower(v.email) = (select addr from s)))
  )
  select jsonb_build_object(
    'address', case when s.vouched_by = '' or s.addr is null then null
                    when s.vouched_by like '%(personal email)' then 'personal'
                    when s.vouched_by like '%(company not verified)' then 'work'
                    else nullif(public.vouch_email_kind(s.addr), '') end,
    'people', (select count(distinct o.owner_id) from open_work o where o.reviewer_id = s.signer_uid or o.addr = s.addr),
    'swapped', exists (select 1 from open_work o where o.owner_id = s.signer_uid and s.signer_uid <> s.owner_id
                        and (o.reviewer_id = s.owner_id or o.addr = (select lower(u.email) from auth.users u where u.id = s.owner_id))))
  from s
$$;
revoke execute on function public.signer_facts(text) from public, anon, authenticated;

-- The public verify page, as in milestone-late-evidence.sql, plus signer_facts and explained. Both only
-- while the signature stands: a revoked result vouches for nothing. A video shows only when it was added
-- with the public mark (web/src/lib/proof-media.ts savedMedia); older ones were for the signer only, so
-- they are still counted and not shown.
create or replace function public.public_verify(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  with m as (
    -- Signed now, or revoked (only a verified milestone can be, always with a reason, which a later
    -- dispute or its rejection keeps). Older verified rows predate the event log, so the log isn't needed.
    select m.*, (m.status in ('verified', 'revoked') or (m.status in ('disputed', 'refused', 'declined') and m.revoked_reason <> '')) as was_signed
    from public.milestones m where m.id = p_id
  )
  select jsonb_build_object(
    'id', m.id, 'title', m.title, 'detail', m.detail, 'achieved_on', m.achieved_on, 'project', p.title,
    'state', case when m.status = 'verified' then 'valid' when m.status = 'disputed' then 'disputed' else 'revoked' end,
    'member', jsonb_build_object('id', pr.id, 'first', pr.first_name, 'last', pr.last_name, 'headline', coalesce(pr.headline, '')),
    'signer', jsonb_build_object('kind', case when m.vouched_by <> '' then 'vouch' else 'club' end,
      'name', m.reviewer_name, 'role', m.reviewer_role, 'club', m.community_name, 'vouched_by', m.vouched_by, 'at', m.reviewed_at),
    'pro', coalesce((select jsonb_agg(jsonb_build_object('name', r.reviewer_name, 'title', r.reviewer_title, 'employer', r.employer_name, 'at', r.created_at) order by r.created_at)
                     from public.pro_reviews r where r.milestone_id = m.id), '[]'),
    'evidence', coalesce((select jsonb_agg(case when e->>'type' in ('link', 'commit') then jsonb_strip_nulls(jsonb_build_object('type', e->>'type', 'url', e->>'url', 'after_signing', case when (e->>'after_signing')::boolean then true end, 'added_at', case when (e->>'after_signing')::boolean then e->>'added_at' end))
                                                when e->>'type' = 'video' then jsonb_strip_nulls(jsonb_build_object('type', 'video', 'path', e->>'path', 'poster', case when public.media_path_ok(coalesce(e->>'poster', ''), m.owner_id) then nullif(e->>'poster', '') end))
                                                else jsonb_build_object('type', 'image', 'path', e->>'path') end order by o)
                          from jsonb_array_elements(m.evidence_items) with ordinality x(e, o) where e->>'type' in ('link', 'commit', 'image') or (e->>'type' = 'video' and e->>'public' = 'true')), '[]'),
    'legacy_evidence', case when m.evidence ~ '^https://[^\s]+$' then m.evidence else '' end,
    'kept_private', (select count(*) from jsonb_array_elements(m.evidence_items) e where e->>'type' in ('file', 'event') or (e->>'type' = 'video' and e->>'public' is distinct from 'true')),
    'revoked_at', case when m.status <> 'verified' then (select max(e.created_at) from public.verification_events e where e.milestone_id = m.id and e.action = 'revoked') end,
    'signer_facts', public.signer_facts(m.id),
    'explained', case when m.status = 'verified' then (select jsonb_build_object('at', i.reported_at,
                       'answers', jsonb_agg(jsonb_build_object('q', s.question, 'a', s.answer) order by s.seq))
                     from public.proof_answers x join public.interviews i on i.id = x.interview_id and i.owner_id = m.owner_id
                     join public.showable_answers(x.interview_id) s on s.seq = any (x.turn_seqs)
                     where x.milestone_id = m.id and public.interview_result_id(i.id) = m.id group by i.reported_at) end,
    'checked_at', now())
  from m
  join public.projects p on p.id = m.project_id
  join public.profiles pr on pr.id = m.owner_id
  where not m.private and not p.private and m.was_signed
    and m.status in ('verified', 'revoked', 'disputed', 'refused', 'declined')
$$;
revoke execute on function public.public_verify(text) from public;
grant execute on function public.public_verify(text) to anon, authenticated;

-- A photo or video on signed work can't be deleted, so it can't be replaced under the same name after
-- someone signed what they saw. Hiding the work still takes the page down, and deleting the account still
-- removes the files (that runs as the service role).
create or replace function public.media_is_signed(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.milestones m
    where m.owner_id::text = split_part(p_name, '/', 1) and m.status in ('verified', 'revoked', 'disputed')
      and (right(m.evidence, char_length(p_name) + 1) = '/' || p_name
        or exists (select 1 from jsonb_array_elements(m.evidence_items) e
                    where p_name in (e->>'path', e->>'poster') or right(e->>'url', char_length(p_name) + 1) = '/' || p_name)))
$$;
revoke execute on function public.media_is_signed(text) from public, anon;
grant execute on function public.media_is_signed(text) to authenticated;
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    execute 'drop policy if exists "media: delete your own files" on storage.objects';
    execute $p$create policy "media: delete your own files" on storage.objects for delete to authenticated
      using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text and not public.media_is_signed(name))$p$;
  end if;
end $$;

create or replace function public.proof_page_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.proof_page_ready() to anon, authenticated, service_role;
