-- Step 135: portfolios. Run after lineup.sql. Additive and safe to run again.
--
-- A member arranges their own profile (which projects lead, the order of its parts, its tone, where they worked and
-- studied) and may give it one public address, /by/<handle>, that anyone can open without an account.
--
-- What may be seen, and by whom:
--   - Members see the arrangement, as they see the profile it arranges.
--   - Nothing is public until its owner turns the address on, and it stops the moment they turn it off.
--   - Out in public it shows only public projects and signed, public results, never a private one, an email address, a
--     birthday, or anything still waiting. Files: only pictures, video and 3D parts the owner added themselves to the
--     public projects they chose to lead with.
--   - Where they worked and studied is their own word, and the page says so.

create table if not exists public.portfolios (
  uid uuid primary key references public.profiles (id) on delete cascade,
  handle text unique check (handle is null or handle ~ '^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$'),
  public boolean not null default false check (not public or handle is not null),
  tone text not null default 'plain' check (tone in ('plain', 'graphite', 'blue', 'green', 'copper', 'plum')),
  lead jsonb not null default '[]' check (jsonb_typeof(lead) = 'array' and jsonb_array_length(lead) <= 24),
  sections jsonb not null default '[]' check (jsonb_typeof(sections) = 'array' and jsonb_array_length(sections) <= 10 and pg_column_size(sections) <= 600),
  entries jsonb not null default '[]' check (jsonb_typeof(entries) = 'array' and jsonb_array_length(entries) <= 20 and pg_column_size(entries) <= 16000),
  updated_at timestamptz not null default now()
);
alter table public.portfolios enable row level security;
revoke all on public.portfolios from anon, authenticated;
grant select on public.portfolios to authenticated;
drop policy if exists "read portfolios" on public.portfolios;
create policy "read portfolios" on public.portfolios for select to authenticated using (true);
drop policy if exists "members only" on public.portfolios;
create policy "members only" on public.portfolios as restrictive for select to authenticated using ((select public.is_member()));

create or replace function public.save_portfolio(p_tone text, p_lead jsonb, p_sections jsonb, p_entries jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mine jsonb;
begin
  if me is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  -- Only your own projects lead your page.
  select coalesce(jsonb_agg(x.id order by x.n), '[]') into mine
    from (select e.id, e.n from jsonb_array_elements_text(coalesce(p_lead, '[]')) with ordinality e(id, n) join public.projects p on p.id = e.id and p.owner_id = me order by e.n limit 24) x;
  insert into public.portfolios (uid, tone, lead, sections, entries) values (me, p_tone, mine, p_sections, p_entries)
    on conflict (uid) do update set tone = excluded.tone, lead = excluded.lead, sections = excluded.sections, entries = excluded.entries, updated_at = now();
end $$;

create or replace function public.publish_portfolio(p_on boolean, p_handle text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); h text := lower(btrim(coalesce(p_handle, '')));
begin
  if me is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not p_on then update public.portfolios set public = false, updated_at = now() where uid = me; return; end if;
  if h !~ '^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$' then raise exception 'Use 3 to 40 letters, numbers or dashes.' using errcode = 'P0001'; end if;
  if h in ('admin', 'brazework', 'torch', 'help', 'support', 'about', 'team', 'new', 'edit', 'official') then raise exception 'That address is kept for Brazework.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.portfolios where handle = h and uid <> me) then raise exception 'Someone already has that address. Try another.' using errcode = 'P0001'; end if;
  insert into public.portfolios (uid, handle, public) values (me, h, true)
    on conflict (uid) do update set handle = h, public = true, updated_at = now();
end $$;

create or replace function public.public_portfolio(p_handle text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'handle', f.handle, 'tone', f.tone, 'lead', f.lead, 'sections', f.sections, 'entries', f.entries,
    'person', jsonb_build_object('id', pr.id, 'first', pr.first_name, 'last', pr.last_name, 'headline', coalesce(pr.headline, ''), 'bio', coalesce(pr.bio, ''), 'field', coalesce(pr.field, ''),
      'location', coalesce(pr.location, ''), 'grad_year', pr.grad_year, 'type', pr.account_type, 'avatar', coalesce(pr.avatar_path, ''), 'open_to', to_jsonb(pr.open_to), 'links', pr.links),
    'projects', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'summary', p.summary, 'tools', to_jsonb(p.tools), 'updated_at', p.updated_at,
        'photos', case when f.lead = '[]' or f.lead ? p.id then coalesce((select jsonb_agg(x.path order by x.at desc) from (select m ->> 'path' path, o.created_at at from public.posts o cross join lateral jsonb_array_elements(coalesce(o.media, '[]')) m
          where o.project_id = p.id and o.author_id = f.uid and o.status = 'visible' and m ->> 'type' = 'image' order by o.created_at desc limit 5) x), '[]') else '[]'::jsonb end,
        'files', case when f.lead = '[]' or f.lead ? p.id then coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.created_at desc) from
          (select pf.id, pf.name, pf.created_at from public.project_files pf where pf.project_id = p.id and pf.kind = 'file' and pf.added_by = f.uid order by pf.created_at desc limit 40) x), '[]') else '[]'::jsonb end) order by p.updated_at desc)
      from public.projects p where p.owner_id = f.uid and not p.private), '[]'),
    'results', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'detail', m.detail, 'project_id', m.project_id, 'reviewer_name', m.reviewer_name, 'reviewer_role', m.reviewer_role,
        'vouched_by', m.vouched_by, 'community_name', m.community_name, 'in_class', exists (select 1 from public.communities c where c.id = m.community_id and c.type = 'class'), 'on', coalesce(m.reviewed_at, m.achieved_on::timestamptz)) order by m.achieved_on desc nulls last, m.id)
      from public.milestones m join public.projects p on p.id = m.project_id where m.owner_id = f.uid and m.status = 'verified' and not m.private and not p.private), '[]'))
  from public.portfolios f join public.profiles pr on pr.id = f.uid
  where f.public and f.handle = lower(p_handle)
$$;

-- One file on a public portfolio, for the route that streams it (web/src/app/api/portfolio-files).
create or replace function public.portfolio_file(p_handle text, p_id bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', pf.name, 'path', pf.path, 'size', pf.size)
  from public.portfolios f join public.projects p on p.owner_id = f.uid and not p.private and (f.lead = '[]' or f.lead ? p.id)
  join public.project_files pf on pf.project_id = p.id and pf.id = p_id and pf.kind = 'file' and pf.added_by = f.uid
  where f.public and f.handle = lower(p_handle) and lower(pf.name) ~ '\.(jpe?g|png|webp|gif|mp4|webm|mov|stl|obj|glb|gltf|3mf)$'
$$;
create or replace function public.portfolio_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
revoke execute on function public.save_portfolio(text, jsonb, jsonb, jsonb), public.publish_portfolio(boolean, text), public.public_portfolio(text), public.portfolio_file(text, bigint) from public, anon;
grant execute on function public.save_portfolio(text, jsonb, jsonb, jsonb), public.publish_portfolio(boolean, text), public.portfolio_ready() to authenticated;
grant execute on function public.public_portfolio(text), public.portfolio_file(text, bigint) to anon, authenticated;
