-- Step 136: company matching. Run after portfolio.sql. Additive and safe to run again.
--
-- A verified company says what it's working on and what it needs. Brazework finds people whose signed work shows it, the
-- company asks to talk, and the person decides. There is no job post and no application.
--
-- The rules, held here and not only on the page:
--   - Nobody is in a match until they turn it on themselves (match_settings), and turning it off takes them out at once.
--   - A company sees only what they already show in public: name, headline, and signed results on public projects. No email
--     address, nothing private, nothing waiting. Blocks between people hold.
--   - Which signed result fits which need is worked out and shown. No score is kept about a person, here or anywhere.
--   - A chat opens, and the company gets an email address to send Torch's questions to, only after the person says yes.

create table if not exists public.match_settings (
  uid uuid primary key references public.profiles (id) on delete cascade,
  findable boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.company_needs (
  id uuid primary key default gen_random_uuid(),
  org_id text not null references public.organizations (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  working_on text not null check (char_length(working_on) between 20 and 1200),
  field text not null,
  needs jsonb not null check (jsonb_typeof(needs) = 'array' and jsonb_array_length(needs) between 1 and 6 and pg_column_size(needs) <= 1200),
  place text not null default '' check (char_length(place) <= 80),
  state text not null default 'open' check (state in ('open', 'closed')),
  -- Torch's reading: whose signed results show which need. Kept until the need or the work changes.
  fingerprint text not null default '' check (char_length(fingerprint) <= 80),
  reading jsonb not null default '[]' check (jsonb_typeof(reading) = 'array' and pg_column_size(reading) <= 120000),
  run_day date not null default current_date,
  runs int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists company_needs_org_idx on public.company_needs (org_id, created_at desc);
create table if not exists public.match_asks (
  id uuid primary key default gen_random_uuid(),
  need_id uuid not null references public.company_needs (id) on delete cascade,
  uid uuid not null references public.profiles (id) on delete cascade,
  asked_by uuid not null references public.profiles (id) on delete cascade,
  note text not null default '' check (char_length(note) <= 600),
  results jsonb not null check (jsonb_typeof(results) = 'array' and jsonb_array_length(results) between 1 and 6 and pg_column_size(results) <= 1000),
  state text not null default 'asked' check (state in ('asked', 'yes', 'no')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  unique (need_id, uid)
);
create index if not exists match_asks_uid_idx on public.match_asks (uid, created_at desc);

alter table public.match_settings enable row level security;
alter table public.company_needs enable row level security; -- no policies on these two: only the functions below
alter table public.match_asks enable row level security;
revoke all on public.match_settings, public.company_needs, public.match_asks from anon, authenticated;
grant select on public.match_settings to authenticated;
drop policy if exists "your setting" on public.match_settings;
create policy "your setting" on public.match_settings for select to authenticated using (uid = auth.uid());
drop policy if exists "members only" on public.match_settings;
create policy "members only" on public.match_settings as restrictive for select to authenticated using ((select public.is_member()));

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'like', 'comment', 'follow', 'connect_request', 'connect_accepted', 'community_request', 'community_approved',
  'milestone_request', 'milestone_verified', 'milestone_declined', 'mention', 'company_view', 'proof_shared',
  'school_club_waiting', 'school_club_decided', 'sponsor_message', 'plan_signed', 'plan_declined',
  'proof_sent', 'proof_answered', 'record_asked', 'intro_answered', 'match_asked', 'match_yes'));

insert into public.app_config (key, value) values ('limit_match_readings_per_day', '6'), ('limit_match_asks_per_day', '20') on conflict (key) do nothing;

-- A verified company's admin, for one of its needs.
create or replace function public.runs_need(p_need uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.company_needs n join public.organizations o on o.id = n.org_id and o.type = 'company' and o.verification_status = 'verified'
    where n.id = p_need and public.is_org_admin(n.org_id))
$$;

create or replace function public.set_findable(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  insert into public.match_settings (uid, findable) values (auth.uid(), coalesce(p_on, false)) on conflict (uid) do update set findable = excluded.findable, updated_at = now();
end $$;

create or replace function public.create_need(p_org text, p_title text, p_working text, p_field text, p_needs text[], p_place text) returns uuid
language plpgsql security definer set search_path = public as $$
declare new_id uuid; list jsonb;
begin
  if auth.uid() is null or not public.is_org_admin(p_org) then raise exception 'Not your company.' using errcode = '42501'; end if;
  if not exists (select 1 from public.organizations where id = p_org and type = 'company' and verification_status = 'verified') then
    raise exception 'Matching opens once your company is verified.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.company_needs where org_id = p_org and state = 'open') >= 10 then raise exception 'You have 10 open. Close one first.' using errcode = 'P0001'; end if;
  select jsonb_agg(x) into list from (select left(btrim(n), 80) as x from unnest(p_needs) with ordinality u(n, i) where btrim(coalesce(n, '')) <> '' order by i limit 6) t;
  if list is null then raise exception 'Name at least one thing you need.' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_working, ''))) < 20 then raise exception 'Say a little more about what you''re working on.' using errcode = 'P0001'; end if;
  insert into public.company_needs (org_id, created_by, title, working_on, field, needs, place)
    values (p_org, auth.uid(), left(btrim(p_title), 80), left(btrim(p_working), 1200), p_field, list, left(btrim(coalesce(p_place, '')), 80)) returning id into new_id;
  return new_id;
end $$;

create or replace function public.close_need(p_need uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.runs_need(p_need) then raise exception 'Not one of your company''s.' using errcode = '42501'; end if;
  update public.company_needs set state = 'closed' where id = p_need;
end $$;

create or replace function public.org_needs(p_org text) returns table (id uuid, title text, working_on text, field text, needs jsonb, place text, state text, created_at timestamptz, fingerprint text, reading jsonb, asked int, yes int)
language sql stable security definer set search_path = public as $$
  select n.id, n.title, n.working_on, n.field, n.needs, n.place, n.state, n.created_at, n.fingerprint, n.reading,
    (select count(*)::int from public.match_asks a where a.need_id = n.id), (select count(*)::int from public.match_asks a where a.need_id = n.id and a.state = 'yes')
  from public.company_needs n where n.org_id = p_org and public.runs_need(n.id) order by (n.state = 'open') desc, n.created_at desc limit 40
$$;

-- People who asked to be found, with the signed work they show in public, and where this company stands with each.
create or replace function public.match_pool(p_need uuid) returns table (uid uuid, first_name text, last_name text, headline text, field text, account_type text, avatar_path text, open_to text[], results jsonb, ask jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.runs_need(p_need) then raise exception 'Not one of your company''s.' using errcode = '42501'; end if;
  return query
    select p.id, p.first_name, p.last_name, coalesce(p.headline, ''), coalesce(p.field, ''), p.account_type, coalesce(p.avatar_path, ''), p.open_to, w.results,
      (select jsonb_build_object('id', a.id, 'state', a.state, 'at', a.created_at) from public.match_asks a where a.need_id = p_need and a.uid = p.id)
    from public.match_settings s join public.profiles p on p.id = s.uid
    cross join lateral (select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'detail', m.detail, 'project', pj.title, 'project_id', pj.id, 'by', coalesce(nullif(m.vouched_by, ''), m.reviewer_name), 'at', m.community_name, 'on', m.achieved_on) order by m.achieved_on desc) as results
      from (select * from public.milestones x where x.owner_id = p.id and x.status = 'verified' and not x.private order by x.achieved_on desc limit 30) m join public.projects pj on pj.id = m.project_id and not pj.private) w
    where s.findable and w.results is not null and not public.blocked_between(auth.uid(), p.id)
      and not exists (select 1 from public.organization_admins a join public.company_needs n on n.org_id = a.org_id where n.id = p_need and a.uid = p.id)
    order by s.updated_at desc limit 200;
end $$;

create or replace function public.take_need_reading(p_need uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.runs_need(p_need) then raise exception 'Not one of your company''s.' using errcode = '42501'; end if;
  update public.company_needs set runs = case when run_day = current_date then runs + 1 else 1 end, run_day = current_date where id = p_need returning runs into n;
  return n <= public.config_int('limit_match_readings_per_day', 6);
end $$;
create or replace function public.save_need_reading(p_need uuid, p_fingerprint text, p_reading jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.runs_need(p_need) then raise exception 'Not one of your company''s.' using errcode = '42501'; end if;
  update public.company_needs set fingerprint = left(p_fingerprint, 80), reading = p_reading where id = p_need;
end $$;

create or replace function public.ask_match(p_need uuid, p_uid uuid, p_note text, p_results text[]) returns void
language plpgsql security definer set search_path = public as $$
declare n public.company_needs; ids text[]; o text;
begin
  if not public.runs_need(p_need) then raise exception 'Not one of your company''s.' using errcode = '42501'; end if;
  select * into n from public.company_needs where id = p_need and state = 'open';
  if n.id is null then raise exception 'This one is closed.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.match_settings where uid = p_uid and findable) or public.blocked_between(auth.uid(), p_uid) then raise exception 'They aren''t open to matches any more.' using errcode = 'P0001'; end if;
  select array_agg(m.id) into ids from public.milestones m join public.projects p on p.id = m.project_id
    where m.id = any (coalesce(p_results, '{}')) and m.owner_id = p_uid and m.status = 'verified' and not m.private and not p.private;
  if coalesce(cardinality(ids), 0) = 0 then raise exception 'Say which signed result made you write.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('match_ask:' || n.org_id, 0));
  if exists (select 1 from public.match_asks where need_id = n.id and uid = p_uid) then raise exception 'You already asked them about this.' using errcode = 'P0001'; end if;
  if (select count(*) from public.match_asks a join public.company_needs x on x.id = a.need_id where x.org_id = n.org_id and a.created_at > now() - interval '1 day') >= public.config_int('limit_match_asks_per_day', 20) then
    raise exception 'That''s today''s limit on asking people. Try again tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.match_asks (need_id, uid, asked_by, note, results) values (n.id, p_uid, auth.uid(), left(btrim(coalesce(p_note, '')), 600), to_jsonb(ids[1:6]));
  select name into o from public.organizations where id = n.org_id;
  insert into public.notifications (user_id, kind, community_name, snippet) values (p_uid, 'match_asked', o, n.title);
end $$;

-- What companies asked you, and the companies whose needs are open. The second only while you're findable.
create or replace function public.my_match_asks() returns table (id uuid, state text, created_at timestamptz, note text, company text, org_id text, title text, working_on text, needs jsonb, place text, results jsonb, asked_by uuid, asker text)
language sql stable security definer set search_path = public as $$
  select a.id, a.state, a.created_at, a.note, o.name, o.id, n.title, n.working_on, n.needs, n.place,
    coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title)) from public.milestones m where a.results ? m.id and m.owner_id = a.uid and m.status = 'verified'), '[]'), a.asked_by, btrim(p.first_name || ' ' || p.last_name)
  from public.match_asks a join public.company_needs n on n.id = a.need_id join public.organizations o on o.id = n.org_id join public.profiles p on p.id = a.asked_by
  where a.uid = auth.uid() order by (a.state = 'asked') desc, a.created_at desc limit 40
$$;
create or replace function public.open_needs() returns table (id uuid, company text, title text, field text, needs jsonb, place text, working_on text)
language sql stable security definer set search_path = public as $$
  select n.id, o.name, n.title, n.field, n.needs, n.place, n.working_on
  from public.company_needs n join public.organizations o on o.id = n.org_id and o.type = 'company' and o.verification_status = 'verified'
  where (select public.is_member()) and n.state = 'open' and exists (select 1 from public.match_settings s where s.uid = auth.uid() and s.findable) and not public.is_org_admin(n.org_id)
  order by n.created_at desc limit 60
$$;

create or replace function public.answer_match(p_id uuid, p_yes boolean) returns text
language plpgsql security definer set search_path = public as $$
declare a public.match_asks; n public.company_needs; x uuid; y uuid; cid text; who public.profiles;
begin
  select * into a from public.match_asks where id = p_id and uid = auth.uid() for update;
  if a.id is null then raise exception 'That isn''t yours to answer.' using errcode = '42501'; end if;
  if a.state <> 'asked' then raise exception 'You already answered this one.' using errcode = 'P0001'; end if;
  update public.match_asks set state = case when p_yes then 'yes' else 'no' end, answered_at = now() where id = a.id;
  if not p_yes then return null; end if;
  select * into n from public.company_needs where id = a.need_id; select * into who from public.profiles where id = a.uid;
  x := least(a.uid, a.asked_by); y := greatest(a.uid, a.asked_by);
  insert into public.conversations (user_a, user_b, started_by, status, people)
    values (x, y, a.asked_by, 'active', jsonb_build_object(x::text, coalesce(public.person_info(x), '{}'::jsonb), y::text, coalesce(public.person_info(y), '{}'::jsonb)))
    on conflict (user_a, user_b) do update set status = 'active' returning id into cid;
  -- Their yes is the first message, so the chat is in both inboxes and the company knows what it's about.
  insert into public.messages (conversation_id, sender_id, body) values (cid, a.uid, 'Yes, let''s talk about “' || n.title || '”.');
  insert into public.notifications (user_id, actor_id, actor_first, actor_last, kind, community_name, snippet) values (a.asked_by, a.uid, who.first_name, who.last_name, 'match_yes', n.title, n.title);
  return cid;
end $$;

-- The email address to send Torch's questions to, once they've said yes to this company.
create or replace function public.match_email(p_need uuid, p_uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select u.email::text from public.match_asks a join auth.users u on u.id = a.uid where a.need_id = p_need and a.uid = p_uid and a.state = 'yes' and public.runs_need(p_need)
$$;
create or replace function public.matches_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
revoke execute on function public.runs_need(uuid), public.set_findable(boolean), public.create_need(text, text, text, text, text[], text), public.close_need(uuid), public.org_needs(text), public.match_pool(uuid), public.take_need_reading(uuid),
  public.save_need_reading(uuid, text, jsonb), public.ask_match(uuid, uuid, text, text[]), public.my_match_asks(), public.open_needs(), public.answer_match(uuid, boolean), public.match_email(uuid, uuid) from public, anon;
grant execute on function public.set_findable(boolean), public.create_need(text, text, text, text, text[], text), public.close_need(uuid), public.org_needs(text), public.match_pool(uuid), public.take_need_reading(uuid),
  public.save_need_reading(uuid, text, jsonb), public.ask_match(uuid, uuid, text, text[]), public.my_match_asks(), public.open_needs(), public.answer_match(uuid, boolean), public.match_email(uuid, uuid), public.matches_ready() to authenticated;
