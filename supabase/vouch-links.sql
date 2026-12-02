-- Step 120: no member can make a link that signs their own milestone (Linear BRA-58). Run after
-- class-signoffs.sql. Safe to run again.
--
-- The bug: request_vouch() took the link's hash from its caller. The app made the link on the server
-- (lib/vouch-ask.ts), but anyone signed in could call the function directly with the public anon key,
-- pass the sha256 of a token they made up, addressed to any email, then open /vouch/<token> signed out
-- and sign their own milestone as that person. mcp_request_vouch() (an AI tool's token) had the same hole.
--
-- The fix is class-signoffs.sql's pattern, for every ask:
-- 1. An ask a member makes is unarmed (milestone_vouches.armed_at null). Whatever hash the caller passes
--    opens nothing: vouch_by_hash(), behind every way a link is opened (vouch_preview, answer_vouch,
--    vouch_inbox, answer_vouches, the reminder's link), finds only armed asks.
-- 2. Only the server arms it: arm_class_ask('vouch', id, hash) (service role only, once, only an
--    unanswered, unexpired ask) puts in the hash of the link it emails right after, replacing the
--    caller's. The member never sees that link.
-- 3. Asks the server makes itself (a capstone sponsor's, claim_sponsor_send) and every ask made before
--    this step are armed: armed_at now defaults to now(), and only request_vouch() inserts it as null.
--    Members can't insert into milestone_vouches directly.
-- An unarmed plain ask stops holding a slot after 10 minutes, as an unarmed class ask does.
--
-- request_vouch() and mcp_request_vouch() keep their arguments, so the app and AI tools call them the
-- same way. Signatures already given aren't touched here: see docs/next-migration.md for the check.

-- ---------- 1. Every ask made before this step, and every ask the server inserts, is armed ----------
-- Once only (before vouch_links_ready() exists): asks made before this step were emailed by the server.
do $$
begin
  if to_regprocedure('public.vouch_links_ready()') is null then
    update public.milestone_vouches set armed_at = created_at where armed_at is null and class_id is null;
  end if;
end $$;
alter table public.milestone_vouches alter column armed_at set default now();

-- ---------- 2. A link opens only an armed ask ----------
-- The ask behind a link (the first email's or the reminder's), as in signer-tools.sql, only once armed.
create or replace function public.vouch_by_hash(p_hash text) returns public.milestone_vouches
language sql stable security definer set search_path = public as $$
  select * from public.milestone_vouches
  where coalesce(p_hash, '') ~ '^[0-9a-f]{64}$' and (token_hash = p_hash or reminder_hash = p_hash) and armed_at is not null
  limit 1
$$;

-- ---------- 3. Asking: unarmed until the server arms it ----------
-- request_vouch as in class-signoffs.sql, with two changes: the ask is inserted unarmed, and a plain ask
-- the server never armed stops holding a slot after 10 minutes. p_token_hash is still checked and kept,
-- but it opens nothing: arming replaces it.
create or replace function public.request_vouch(p_milestone text, p_email text, p_relationship text, p_token_hash text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  m public.milestones;
  addr text := lower(btrim(coalesce(p_email, '')));
  new_id bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into m from public.milestones where id = p_milestone for update;
  if m.id is null or m.owner_id <> auth.uid() then raise exception 'You can only ask about your own milestones.' using errcode = '42501'; end if;
  if m.status not in ('draft', 'pending') then raise exception 'This milestone isn''t waiting for proof.' using errcode = 'P0001'; end if;
  if m.evidence = '' and jsonb_array_length(m.evidence_items) = 0 then
    raise exception 'Add evidence first, so they can see what they''re vouching for.' using errcode = 'P0001';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  if p_relationship not in ('professor', 'ta', 'pi', 'manager', 'mentor', 'other') then raise exception 'Pick how they know your work.' using errcode = 'P0001'; end if;
  if not public.vouch_email_ok(addr) then
    raise exception 'Use the email they really use: a throwaway inbox can''t sign.' using errcode = 'P0001';
  end if;
  -- Never yourself, and never anyone on the project's team.
  if exists (select 1 from auth.users u where lower(u.email) = addr
             and (u.id = auth.uid() or public.on_project_team(m.project_id, u.id))) then
    raise exception 'Ask someone who isn''t on the project.' using errcode = 'P0001';
  end if;
  -- A plain ask the server never armed (its email didn't go out) stops holding a slot after 10 minutes.
  update public.milestone_vouches set state = 'withdrawn'
   where milestone_id = m.id and class_id is null and state = 'asked' and armed_at is null and created_at < now() - interval '10 minutes';
  if (select count(*) from public.milestone_vouches where milestone_id = m.id and state = 'asked' and expires_at > now() and relationship <> 'sponsor') >= 3 then
    raise exception 'You''ve asked 3 people about this one already. Wait for them to answer.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.milestone_vouches where milestone_id = m.id and lower(email) = addr and state = 'asked' and expires_at > now()) then
    raise exception 'You''ve already asked them about this one.' using errcode = 'P0001';
  end if;
  if public.asks_this_week(auth.uid()) >= 10 then
    raise exception 'You''ve sent 10 asks this week. Try again in a few days.' using errcode = 'P0001';
  end if;
  -- Unarmed: whatever hash the caller passed opens nothing. The server arms it with the link it emails.
  insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash, armed_at)
  values (m.id, auth.uid(), addr, p_relationship, p_token_hash, null) returning id into new_id;
  if m.status = 'draft' then update public.milestones set status = 'pending' where id = m.id; end if;
  insert into public.verification_events (milestone_id, community_id, actor_id, actor_role, action, note)
  values (m.id, m.community_id, auth.uid(), 'member', 'vouch_requested', p_relationship || ' at ' || split_part(addr, '@', 2));
  return new_id;
end $$;


-- ---------- 4. Arming: the server, with the link it's about to email ----------
-- As in class-signoffs.sql, with the 'vouch' kind for a plain ask (not a class's, not a sponsor's).
create or replace function public.arm_class_ask(p_kind text, p_id bigint, p_hash text) returns boolean
language plpgsql security definer set search_path = public as $$
declare armed boolean := false;
begin
  if coalesce(p_hash, '') !~ '^[0-9a-f]{64}$' then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  if p_kind = 'plan' then
    update public.class_plans x set token_hash = p_hash, armed_at = now()
     where x.id = p_id and x.state = 'asked' and x.expires_at > now() and x.armed_at is null
       and public.class_professor_email(x.class_id) is not distinct from lower(x.email)
    returning true into armed;
  elsif p_kind = 'result' then
    update public.milestone_vouches x set token_hash = p_hash, armed_at = now()
     where x.id = p_id and x.class_id is not null and x.state = 'asked' and x.expires_at > now() and x.armed_at is null
       and public.class_professor_email(x.class_id) is not distinct from lower(x.email)
    returning true into armed;
  elsif p_kind = 'vouch' then
    update public.milestone_vouches x set token_hash = p_hash, armed_at = now()
     where x.id = p_id and x.class_id is null and x.relationship <> 'sponsor' and x.state = 'asked' and x.expires_at > now() and x.armed_at is null
    returning true into armed;
  else
    raise exception 'Unknown kind of ask.' using errcode = 'P0001';
  end if;
  return coalesce(armed, false);
end $$;

-- ---------- 5. Several at once, and the reminder: armed asks only ----------
-- As in class-signoffs.sql. The asks listed with a link, and answered from it, must be armed too, so an
-- ask a member made by calling the database never rides along on a real signer's page.
create or replace function public.vouch_inbox(p_token_hash text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v public.milestone_vouches := public.vouch_by_hash(p_token_hash);
begin
  if not public.vouch_link_open(v) then return '[]'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'relationship', w.relationship, 'expires_at', w.expires_at,
      'member', btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), 'project', coalesce(pr.title, ''),
      'title', m.title, 'detail', m.detail, 'achieved_on', m.achieved_on,
      'links', (select coalesce(jsonb_agg(u), '[]') from (select m.evidence as u where m.evidence ~ '^https://'
                 union all select e->>'url' from jsonb_array_elements(m.evidence_items) e where e->>'url' ~ '^https://') l))
      order by w.created_at)
    from public.milestone_vouches w
    join public.milestones m on m.id = w.milestone_id
    join public.profiles p on p.id = w.requested_by
    left join public.projects pr on pr.id = m.project_id
    where lower(w.email) = lower(v.email) and w.id <> v.id and w.state = 'asked' and w.expires_at > now()
      and m.status in ('draft', 'pending')
      and w.armed_at is not null and (w.class_id is null or v.class_id is not null)), '[]');
end $$;

create or replace function public.answer_vouches(p_token_hash text, p_name text, p_title text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v public.milestone_vouches := public.vouch_by_hash(p_token_hash); it jsonb; w public.milestone_vouches; r text; res jsonb := '[]'; wid bigint;
begin
  if v.id is null then raise exception 'That link isn''t valid.' using errcode = 'P0001'; end if;
  if not public.vouch_link_open(v) then raise exception 'This link has expired. Ask them to send a new one.' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'Pick between 1 and 20 to answer.' using errcode = 'P0001';
  end if;
  for it in select value from jsonb_array_elements(p_items) loop
    wid := case when coalesce(it->>'id', '') ~ '^[0-9]{1,18}$' then (it->>'id')::bigint end;
    select * into w from public.milestone_vouches where id = wid;
    if w.id is null or w.armed_at is null or lower(w.email) <> lower(v.email) or (w.class_id is not null and v.class_id is null) then
      res := res || jsonb_build_object('id', it->'id', 'ok', false, 'message', 'That ask wasn''t sent to you.');
      continue;
    end if;
    begin
      r := public.answer_vouch_row(w.id, coalesce((it->>'vouch')::boolean, true), p_name, p_title, it->>'saw', it->>'knows_from');
      res := res || jsonb_build_object('id', w.id, 'ok', true, 'result', r);
    exception when sqlstate 'P0001' then
      res := res || jsonb_build_object('id', w.id, 'ok', false, 'message', sqlerrm);
    end;
  end loop;
  return res;
end $$;



-- vouch_reminders_due as in class-signoffs.sql, leaving out any ask the server never armed.
create or replace function public.vouch_reminders_due(p_limit int default 200)
returns table (id bigint, email text, relationship text, member text, title text, project text, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select v.id, v.email, v.relationship, btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), m.title, coalesce(pr.title, ''), v.expires_at
  from public.milestone_vouches v
  join public.milestones m on m.id = v.milestone_id
  join public.profiles p on p.id = v.requested_by
  left join public.projects pr on pr.id = m.project_id
  where v.state = 'asked' and v.reminded_at is null and v.created_at <= now() - interval '3 days'
    and v.expires_at > now() + interval '1 day' and m.status in ('draft', 'pending')
    and v.armed_at is not null
  order by v.id limit least(greatest(p_limit, 1), 500)
$$;


-- ---------- So the app (and the health check) can tell this step has run ----------
create or replace function public.vouch_links_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

-- Supabase grants new functions to anon and authenticated by name, so each is revoked by name.
revoke execute on function public.vouch_by_hash(text) from public, anon, authenticated;
revoke execute on function public.arm_class_ask(text, bigint, text) from public, anon, authenticated;
grant execute on function public.arm_class_ask(text, bigint, text) to service_role;
revoke execute on function public.request_vouch(text, text, text, text) from public, anon;
grant execute on function public.request_vouch(text, text, text, text) to authenticated;
revoke execute on function public.vouch_inbox(text), public.answer_vouches(text, text, text, jsonb) from public;
grant execute on function public.vouch_inbox(text), public.answer_vouches(text, text, text, jsonb) to anon, authenticated;
revoke execute on function public.vouch_reminders_due(int) from public, anon, authenticated;
grant execute on function public.vouch_reminders_due(int) to service_role;
revoke execute on function public.vouch_links_ready() from public, anon;
grant execute on function public.vouch_links_ready() to authenticated;
