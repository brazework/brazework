-- Step 138: Torch's introductions. Run after torch-work.sql (and matches.sql, which it builds on). Additive and safe to run again.
--
-- Torch is the go-between. It asks each side on its own, opens one shared chat when both have said yes, passes times back and
-- forth, reminds a quiet side once, and asks both what happened.
--
-- The rules, held here and not only on the page:
--   - Nothing starts without the person who owns that side: a company asks (matches.sql), or a person puts themselves forward.
--   - Until both say yes a company sees only what the person already shows in public. The email address opens on the second yes.
--   - A no ends it. That company can't ask about the same need again, and neither can the person. The other side sees "not now".
--   - One reminder a side for each thing it owes, in the app, and none after a no.
--   - What each side says happened is its own. The other side sees it only when both have said they met.
--   - Nothing here ranks, scores or rejects anyone, and no plan changes who is introduced.

alter table public.match_asks add column if not exists via text not null default 'company';
alter table public.match_asks add column if not exists conversation_id text;
alter table public.match_asks add column if not exists times jsonb;
alter table public.match_asks add column if not exists times_by uuid references public.profiles (id) on delete set null;
alter table public.match_asks add column if not exists meets_at timestamptz;
alter table public.match_asks add column if not exists person_says text;
alter table public.match_asks add column if not exists company_says text;
alter table public.match_asks add column if not exists nudged jsonb not null default '{}';
-- Chats that a yes opened before this step.
update public.match_asks a set conversation_id = c.id from public.conversations c where a.state = 'yes' and a.conversation_id is null and c.user_a = least(a.uid, a.asked_by) and c.user_b = greatest(a.uid, a.asked_by);
alter table public.match_asks drop constraint if exists match_asks_state_check;
alter table public.match_asks add constraint match_asks_state_check check (state in ('asked', 'offered', 'yes', 'no'));
alter table public.match_asks drop constraint if exists match_asks_via_check;
alter table public.match_asks add constraint match_asks_via_check check (via in ('company', 'person'));
alter table public.match_asks drop constraint if exists match_asks_times_check;
alter table public.match_asks add constraint match_asks_times_check check (times is null or (jsonb_typeof(times) = 'array' and jsonb_array_length(times) between 1 and 3));
alter table public.match_asks drop constraint if exists match_asks_says_check;
alter table public.match_asks add constraint match_asks_says_check check (coalesce(person_says, 'met') in ('met', 'next', 'hired', 'not_met', 'ended') and coalesce(company_says, 'met') in ('met', 'next', 'hired', 'not_met', 'ended'));

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'like', 'comment', 'follow', 'connect_request', 'connect_accepted', 'community_request', 'community_approved',
  'milestone_request', 'milestone_verified', 'milestone_declined', 'mention', 'company_view', 'proof_shared',
  'school_club_waiting', 'school_club_decided', 'sponsor_message', 'plan_signed', 'plan_declined',
  'proof_sent', 'proof_answered', 'record_asked', 'intro_answered', 'match_asked', 'match_yes',
  'match_offered', 'intro_times', 'intro_set', 'intro_nudge', 'torch_found'));
insert into public.app_config (key, value) values ('limit_match_offers_per_day', '5') on conflict (key) do nothing;

-- Which side of an introduction is asking: 'person', 'company' or null.
create or replace function public.intro_side(p_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when a.uid = auth.uid() then 'person' when public.runs_need(a.need_id) then 'company' end from public.match_asks a where a.id = p_id
$$;

-- "Put me forward": the person says yes first, and Torch takes it to the company with the signed results that fit.
create or replace function public.put_me_forward(p_need uuid, p_note text, p_results text[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare n public.company_needs; ids text[]; me public.profiles; new_id uuid;
begin
  if auth.uid() is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not exists (select 1 from public.match_settings s where s.uid = auth.uid() and s.findable) then raise exception 'Let companies find you first.' using errcode = 'P0001'; end if;
  select x.* into n from public.company_needs x join public.organizations o on o.id = x.org_id and o.type = 'company' and o.verification_status = 'verified' where x.id = p_need and x.state = 'open';
  if n.id is null or public.is_org_admin(n.org_id) or public.blocked_between(auth.uid(), n.created_by) then raise exception 'This one isn''t open.' using errcode = 'P0001'; end if;
  select array_agg(m.id) into ids from public.milestones m join public.projects p on p.id = m.project_id
    where m.id = any (coalesce(p_results, '{}')) and m.owner_id = auth.uid() and m.status = 'verified' and not m.private and not p.private;
  if coalesce(cardinality(ids), 0) = 0 then raise exception 'Pick a signed result that shows it.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('match_offer:' || auth.uid()::text, 0));
  if exists (select 1 from public.match_asks a where a.need_id = n.id and a.uid = auth.uid()) then raise exception 'Torch already took this to them.' using errcode = 'P0001'; end if;
  if (select count(*) from public.match_asks a where a.uid = auth.uid() and a.via = 'person' and a.created_at > now() - interval '1 day') >= public.config_int('limit_match_offers_per_day', 5) then
    raise exception 'That''s today''s limit. A few that fit well do better than many.' using errcode = 'P0001';
  end if;
  insert into public.match_asks (need_id, uid, asked_by, note, results, state, via) values (n.id, auth.uid(), n.created_by, left(btrim(coalesce(p_note, '')), 600), to_jsonb(ids[1:6]), 'offered', 'person') returning id into new_id;
  select * into me from public.profiles where id = auth.uid();
  insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, community_name, snippet) values (n.created_by, auth.uid(), me.first_name, me.last_name, 'match_offered', n.title, n.title);
  return new_id;
end $$;

-- The second yes, from either side, opens the chat. (matches.sql had the person's half; this replaces it and adds the company's.)
create or replace function public.open_intro(p_id uuid, p_from uuid, p_body text) returns text
language plpgsql security definer set search_path = public as $$
declare a public.match_asks; x uuid; y uuid; cid text;
begin
  select * into a from public.match_asks where id = p_id;
  x := least(a.uid, a.asked_by); y := greatest(a.uid, a.asked_by);
  insert into public.conversations (user_a, user_b, started_by, status, people)
    values (x, y, a.asked_by, 'active', jsonb_build_object(x::text, coalesce(public.person_info(x), '{}'::jsonb), y::text, coalesce(public.person_info(y), '{}'::jsonb)))
    on conflict (user_a, user_b) do update set status = 'active' returning id into cid;
  insert into public.messages (conversation_id, sender_id, body) values (cid, p_from, p_body);
  update public.match_asks set conversation_id = cid where id = a.id;
  return cid;
end $$;
create or replace function public.answer_match(p_id uuid, p_yes boolean) returns text
language plpgsql security definer set search_path = public as $$
declare a public.match_asks; n public.company_needs; cid text; who public.profiles;
begin
  select * into a from public.match_asks where id = p_id and uid = auth.uid() for update;
  if a.id is null then raise exception 'That isn''t yours to answer.' using errcode = '42501'; end if;
  if a.state <> 'asked' then raise exception 'You already answered this one.' using errcode = 'P0001'; end if;
  update public.match_asks set state = case when p_yes then 'yes' else 'no' end, answered_at = now() where id = a.id;
  if not p_yes then return null; end if;
  select * into n from public.company_needs where id = a.need_id; select * into who from public.profiles where id = a.uid;
  cid := public.open_intro(a.id, a.uid, 'Yes, let''s talk about “' || n.title || '”.');
  insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, community_name, snippet) values (a.asked_by, a.uid, who.first_name, who.last_name, 'match_yes', n.title, n.title);
  return cid;
end $$;
create or replace function public.answer_offer(p_id uuid, p_yes boolean) returns text
language plpgsql security definer set search_path = public as $$
declare a public.match_asks; n public.company_needs; cid text; o text;
begin
  select * into a from public.match_asks where id = p_id for update;
  if a.id is null or not public.runs_need(a.need_id) then raise exception 'Not one of your company''s.' using errcode = '42501'; end if;
  if a.state <> 'offered' then raise exception 'You already answered this one.' using errcode = 'P0001'; end if;
  if p_yes and public.blocked_between(auth.uid(), a.uid) then raise exception 'This one isn''t open any more.' using errcode = 'P0001'; end if;
  update public.match_asks set state = case when p_yes then 'yes' else 'no' end, answered_at = now(), asked_by = auth.uid() where id = a.id;
  if not p_yes then return null; end if;
  select * into n from public.company_needs where id = a.need_id; select name into o from public.organizations where id = n.org_id;
  cid := public.open_intro(a.id, auth.uid(), 'Yes, we''d like to talk about “' || n.title || '”.');
  insert into public.notifications (user_id, kind, community_name, snippet) values (a.uid, 'match_yes', o, n.title);
  return cid;
end $$;

-- Times: one side offers up to three, the other picks one.
create or replace function public.offer_times(p_id uuid, p_times timestamptz[]) returns void
language plpgsql security definer set search_path = public as $$
declare a public.match_asks; n public.company_needs; o text; side text := public.intro_side(p_id); t jsonb;
begin
  select * into a from public.match_asks where id = p_id for update;
  if side is null then raise exception 'That isn''t yours.' using errcode = '42501'; end if;
  if a.state <> 'yes' then raise exception 'Both of you say yes first.' using errcode = 'P0001'; end if;
  select jsonb_agg(x order by x) into t from (select distinct x from unnest(p_times) x where x > now() and x < now() + interval '60 days' order by x limit 3) q;
  if t is null then raise exception 'Pick a time that''s still ahead.' using errcode = 'P0001'; end if;
  update public.match_asks set times = t, times_by = auth.uid(), meets_at = null, nudged = nudged - 'times' where id = a.id;
  select * into n from public.company_needs where id = a.need_id; select name into o from public.organizations where id = n.org_id;
  insert into public.notifications (user_id, kind, community_name, snippet) values (case side when 'person' then a.asked_by else a.uid end, 'intro_times', case side when 'person' then n.title else o end, n.title);
end $$;
create or replace function public.pick_time(p_id uuid, p_time timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare a public.match_asks; n public.company_needs; o text; side text := public.intro_side(p_id);
begin
  select * into a from public.match_asks where id = p_id for update;
  if side is null then raise exception 'That isn''t yours.' using errcode = '42501'; end if;
  if a.state <> 'yes' or a.times is null or (a.times_by = a.uid) = (side = 'person') then raise exception 'These are your own times. They pick one.' using errcode = 'P0001'; end if;
  if p_time <= now() or not exists (select 1 from jsonb_array_elements_text(a.times) x where x::timestamptz = p_time) then raise exception 'Pick one of the times they offered.' using errcode = 'P0001'; end if;
  update public.match_asks set meets_at = p_time where id = a.id;
  select * into n from public.company_needs where id = a.need_id; select name into o from public.organizations where id = n.org_id;
  insert into public.notifications (user_id, kind, community_name, snippet) values (case side when 'person' then a.asked_by else a.uid end, 'intro_set', case side when 'person' then n.title else o end, n.title);
end $$;

create or replace function public.say_what_happened(p_id uuid, p_what text) returns void
language plpgsql security definer set search_path = public as $$
declare side text := public.intro_side(p_id);
begin
  if side is null then raise exception 'That isn''t yours.' using errcode = '42501'; end if;
  if p_what not in ('met', 'next', 'hired', 'not_met', 'ended') then raise exception 'Pick what happened.' using errcode = 'P0001'; end if;
  update public.match_asks set person_says = case side when 'person' then p_what else person_says end, company_says = case side when 'company' then p_what else company_says end where id = p_id and state = 'yes';
  if not found then raise exception 'Both of you say yes first.' using errcode = 'P0001'; end if;
end $$;

-- Your introductions, on either side, with only what your side may see.
create or replace function public.my_intros() returns table (id uuid, side text, state text, via text, note text, title text, working_on text, needs jsonb, company text, uid uuid, person text, results jsonb,
  conversation_id text, times jsonb, my_times boolean, meets_at timestamptz, i_say text, they_say text, created_at timestamptz, answered_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.id, s.side, a.state, a.via, a.note, n.title, n.working_on, n.needs, o.name, a.uid, btrim(p.first_name || ' ' || p.last_name),
    coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'by', coalesce(nullif(m.vouched_by, ''), m.reviewer_name)) order by m.achieved_on desc) from public.milestones m join public.projects j on j.id = m.project_id
      where a.results ? m.id and m.owner_id = a.uid and m.status = 'verified' and (s.side = 'person' or (not m.private and not j.private))), '[]'),
    a.conversation_id, a.times, (a.times_by = a.uid) = (s.side = 'person'), a.meets_at,
    case s.side when 'person' then a.person_says else a.company_says end,
    case when a.person_says in ('met', 'next', 'hired') and a.company_says in ('met', 'next', 'hired') then case s.side when 'person' then a.company_says else a.person_says end end,
    a.created_at, a.answered_at
  from public.match_asks a join public.company_needs n on n.id = a.need_id join public.organizations o on o.id = n.org_id join public.profiles p on p.id = a.uid
    cross join lateral (select case when a.uid = auth.uid() then 'person' when public.runs_need(a.need_id) then 'company' end as side) s
  where s.side is not null and (a.uid = auth.uid() or n.org_id in (select x.org_id from public.organization_admins x where x.uid = auth.uid()))
  order by a.created_at desc limit 60
$$;

-- What Torch already read about you for open needs: your own results and the reason, never anyone else's.
create or replace function public.my_fit_reasons() returns table (need_id uuid, reasons jsonb)
language sql stable security definer set search_path = public as $$
  select n.id, x -> 'reasons' from public.company_needs n join public.organizations o on o.id = n.org_id and o.type = 'company' and o.verification_status = 'verified' cross join lateral jsonb_array_elements(case jsonb_typeof(n.reading) when 'array' then n.reading else '[]' end) x
  where n.state = 'open' and x ->> 'uid' = auth.uid()::text and exists (select 1 from public.match_settings s where s.uid = auth.uid() and s.findable) limit 60
$$;

-- Torch's follow-up, once an hour from the server only: one quiet reminder a side for each thing it owes. Returns how many.
create or replace function public.intro_follow_ups() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select a.id, a.uid, a.asked_by, c.title, o.name as company, w.what, w.who from public.match_asks a join public.company_needs c on c.id = a.need_id join public.organizations o on o.id = c.org_id
    cross join lateral (values
      ('answer', case when a.state = 'asked' and a.created_at < now() - interval '3 days' then 'person' when a.state = 'offered' and a.created_at < now() - interval '3 days' then 'company' end),
      ('times', case when a.state = 'yes' and a.times is not null and a.meets_at is null and a.answered_at < now() - interval '2 days' then case when a.times_by = a.uid then 'company' else 'person' end end),
      ('after_person', case when a.meets_at < now() - interval '1 day' and a.person_says is null then 'person' end),
      ('after_company', case when a.meets_at < now() - interval '1 day' and a.company_says is null then 'company' end)) w(what, who)
    where c.state = 'open' and a.created_at > now() - interval '60 days' and w.who is not null and not (a.nudged ? w.what) and not public.blocked_between(a.uid, a.asked_by)
    order by a.created_at limit 500 for update of a skip locked
  loop
    update public.match_asks set nudged = nudged || jsonb_build_object(r.what, now()) where id = r.id;
    insert into public.notifications (user_id, kind, community_name, snippet)
      values (case r.who when 'person' then r.uid else r.asked_by end, 'intro_nudge', case r.who when 'person' then r.company else r.title end, case when r.what like 'after%' then 'after' else r.what end);
    n := n + 1;
  end loop;
  return n;
end $$;
-- The public signed work behind a brief, so each question can sit beside a photo of it. Only when that person already said yes to
-- this company (their name and email are shared then), and only what they keep public.
create or replace function public.brief_work(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare i public.interviews; who uuid;
begin
  select * into i from public.interviews where id = p_id;
  if i.id is null or i.org_id is null or not public.is_org_admin(i.org_id) then raise exception 'Not one of your company''s interviews.' using errcode = '42501'; end if;
  select a.uid into who from public.match_asks a join public.company_needs n on n.id = a.need_id join auth.users u on u.id = a.uid
    where n.org_id = i.org_id and a.state = 'yes' and (a.uid = i.candidate_id or (u.email_confirmed_at is not null and lower(u.email) = lower(i.email))) order by a.created_at desc limit 1;
  if who is null or i.state <> 'reported' then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'by', coalesce(nullif(m.vouched_by, ''), m.reviewer_name)) order by m.achieved_on desc)
    from public.milestones m join public.projects p on p.id = m.project_id where m.owner_id = who and m.status = 'verified' and not m.private and not p.private), '[]');
end $$;

create or replace function public.intros_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

revoke execute on function public.intro_side(uuid), public.brief_work(uuid), public.open_intro(uuid, uuid, text), public.intro_follow_ups(), public.put_me_forward(uuid, text, text[]), public.answer_match(uuid, boolean), public.answer_offer(uuid, boolean),
  public.offer_times(uuid, timestamptz[]), public.pick_time(uuid, timestamptz), public.say_what_happened(uuid, text), public.my_intros(), public.my_fit_reasons() from public, anon, authenticated;
grant execute on function public.put_me_forward(uuid, text, text[]), public.answer_match(uuid, boolean), public.answer_offer(uuid, boolean), public.offer_times(uuid, timestamptz[]), public.pick_time(uuid, timestamptz),
  public.say_what_happened(uuid, text), public.my_intros(), public.my_fit_reasons(), public.brief_work(uuid), public.intros_ready() to authenticated;
grant execute on function public.intro_follow_ups() to service_role;
