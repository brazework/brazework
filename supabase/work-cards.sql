-- Step 140, 2026-12-31. Cards: one piece of work on a card its owner can send to anybody, with a line written for them.
-- A card is a link (/w/<id>) that shows only what's already public: the project, its photo, the result somebody signed and who
-- signed it. With the owner's tick, also what they explained to Torch. Turning a card off stops its link at once.
-- Nobody but the owner can list cards. Safe to run again.

create table if not exists public.work_cards (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  owner_id uuid not null references auth.users (id) on delete cascade,
  project_id text not null references public.projects (id) on delete cascade,
  photo text not null default '' check (char_length(photo) <= 300),
  for_name text not null default '' check (char_length(for_name) <= 80),
  note text not null default '' check (char_length(note) <= 280),
  look text not null default 'light' check (look in ('light', 'dark')),
  explained uuid references public.interviews (id) on delete set null,
  views int not null default 0,
  seen_at timestamptz,
  off_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists work_cards_owner on public.work_cards (owner_id, created_at desc);
create index if not exists work_cards_project on public.work_cards (project_id);
alter table public.work_cards enable row level security;
drop policy if exists "Owners see their cards" on public.work_cards;
create policy "Owners see their cards" on public.work_cards for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "members only" on public.work_cards;
create policy "members only" on public.work_cards as restrictive for select to authenticated using ((select public.is_member()));
revoke all on public.work_cards from anon, authenticated;
grant select on public.work_cards to authenticated;

-- Your own finished interview about a project: started from one of its signed results, or about that project by name.
create or replace function public.card_interview(p_project text) returns uuid
language sql stable security definer set search_path = public as $$
  select i.id from public.interviews i join public.projects p on p.id = p_project and p.owner_id = auth.uid()
  where i.owner_id = auth.uid() and i.origin <> 'invited' and i.state = 'reported' and i.result in ('confirmed', 'partly_confirmed')
    and (lower(btrim(i.title)) = lower(btrim(p.title)) or exists (select 1 from public.interview_artifacts a join public.milestones m on m.id = a.milestone_id where a.interview_id = i.id and m.project_id = p.id))
  order by i.reported_at desc nulls last limit 1
$$;

create or replace function public.make_card(p_project text, p_photo text, p_for text, p_note text, p_look text, p_explained boolean) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); made text;
begin
  if me is null then raise exception 'Log in first.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('work_cards:' || me::text));
  if not exists (select 1 from public.projects p where p.id = p_project and p.owner_id = me) then raise exception 'You can only make a card for your own work.' using errcode = '42501'; end if;
  if exists (select 1 from public.projects p where p.id = p_project and p.private) then raise exception 'Only you can see this project. Make it public first, then send a card.' using errcode = 'P0001'; end if;
  if (select count(*) from public.work_cards c where c.owner_id = me and c.created_at > now() - interval '1 day') >= 40 then raise exception 'That''s 40 cards today. Try again tomorrow.' using errcode = 'P0001'; end if;
  -- Only a photo they posted on this project themselves.
  if coalesce(p_photo, '') <> '' and not exists (select 1 from public.posts o cross join lateral jsonb_array_elements(coalesce(o.media, '[]')) m
    where o.project_id = p_project and o.author_id = me and o.status = 'visible' and m ->> 'type' = 'image' and m ->> 'path' = p_photo)
    and not (p_photo ~ '^file:[0-9]{1,15}$' and exists (select 1 from public.project_files pf where pf.id = substr(p_photo, 6)::bigint and pf.project_id = p_project and pf.added_by = me and pf.kind = 'file' and lower(pf.name) ~ '\.(jpe?g|png|webp|gif)$')) then raise exception 'Pick one of the photos on this project.' using errcode = 'P0001'; end if;
  insert into public.work_cards (owner_id, project_id, photo, for_name, note, look, explained)
    values (me, p_project, coalesce(p_photo, ''), left(btrim(coalesce(p_for, '')), 80), left(btrim(coalesce(p_note, '')), 280), case when p_look = 'dark' then 'dark' else 'light' end, case when p_explained then public.card_interview(p_project) end)
    returning id into made;
  return made;
end $$;

create or replace function public.turn_card(p_id text, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.work_cards set off_at = case when p_on then null else coalesce(off_at, now()) end where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'That isn''t one of your cards.' using errcode = '42501'; end if;
end $$;

-- What anybody with the link sees. Everything here is already public on its own page, apart from the line written for them and what
-- the owner chose to add from their interview (only what was clear; never a doubt, a question or a file).
create or replace function public.work_card(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', c.id, 'for', c.for_name, 'note', c.note, 'look', c.look, 'photo', c.photo, 'mine', c.owner_id = auth.uid(),
    'project', jsonb_build_object('id', p.id, 'title', p.title, 'summary', p.summary, 'tools', to_jsonb(p.tools)),
    'person', jsonb_build_object('id', pr.id, 'first', pr.first_name, 'last', pr.last_name, 'headline', coalesce(pr.headline, ''), 'avatar', coalesce(pr.avatar_path, ''),
      'handle', (select f.handle from public.portfolios f where f.uid = c.owner_id and f.public)),
    'signed', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'detail', m.detail, 'by', coalesce(nullif(m.vouched_by, ''), m.reviewer_name), 'club', case when m.vouched_by = '' then m.community_name else '' end, 'on', m.achieved_on) order by m.achieved_on desc, m.id)
      from public.milestones m where m.project_id = p.id and m.owner_id = c.owner_id and m.status = 'verified' and not m.private), '[]'),
    'explained', coalesce((select r.body -> 'confirmed' from public.interview_receipts r join public.interviews i on i.id = r.interview_id where i.id = c.explained and i.owner_id = c.owner_id and i.state = 'reported'), '[]'))
  from public.work_cards c join public.projects p on p.id = c.project_id and p.owner_id = c.owner_id and not p.private join public.profiles pr on pr.id = c.owner_id
  where c.id = p_id and c.off_at is null
$$;

-- The one photo on a card that's a file on its project, for the route that streams it (web/src/app/api/card-files).
create or replace function public.card_file(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', pf.name, 'path', pf.path, 'size', pf.size)
  from public.work_cards c join public.projects p on p.id = c.project_id and p.owner_id = c.owner_id and not p.private
  join public.project_files pf on c.photo ~ '^file:[0-9]{1,15}$' and pf.id = case when c.photo ~ '^file:[0-9]{1,15}$' then substr(c.photo, 6)::bigint end and pf.project_id = p.id and pf.added_by = c.owner_id and pf.kind = 'file'
  where c.id = p_id and c.off_at is null and lower(pf.name) ~ '\.(jpe?g|png|webp|gif)$'
$$;
create or replace function public.saw_card(p_id text) returns void
language sql volatile security definer set search_path = public as $$
  update public.work_cards set views = least(views + 1, 100000), seen_at = now() where id = p_id and off_at is null and owner_id is distinct from auth.uid()
$$;
create or replace function public.work_cards_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
revoke execute on function public.card_interview(text), public.make_card(text, text, text, text, text, boolean), public.turn_card(text, boolean), public.work_card(text), public.saw_card(text), public.card_file(text) from public, anon, authenticated;
grant execute on function public.card_interview(text), public.make_card(text, text, text, text, text, boolean), public.turn_card(text, boolean), public.work_cards_ready() to authenticated;
grant execute on function public.work_card(text), public.card_file(text) to anon, authenticated;
grant execute on function public.saw_card(text) to anon, authenticated;
