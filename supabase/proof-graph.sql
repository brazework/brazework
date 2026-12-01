-- Step 111: the proof graph's public link (/g/<token>). Run after function-access.sql. Additive and
-- safe to run again.
--
-- The proof graph (web/src/lib/proof-graph.ts) is drawn on a member's profile from what that page
-- already reads. To post it on LinkedIn it needs a page someone signed out can open, and LinkedIn's
-- crawler is signed out too. Until now everything public was one milestone at a time, behind a random
-- id (public_verify, public_proof), so nobody could list a member's work from their profile id. This
-- keeps that true: the graph is public only once its owner shares it, at a random token they can
-- take down again ("Stop sharing" deletes the token, and a new share makes a new one).
--
-- public_proof_graph() is the only way in for someone signed out. It returns the member's name and
-- headline and their milestones that public_verify would show as still valid: the milestone and its
-- project public, and signed now (status 'verified'). Revoked, disputed, refused, pending, draft and
-- private work never appear. For each one: its title, date and project, who signed it, their role
-- and where (club or class, or the email domain a voucher signed from), and the name, title and
-- employer of any engineer who signed it off. Never notes, evidence, emails or member ids of signers.

create table if not exists public.proof_graph_shares (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  token text not null unique check (token ~ '^[0-9a-f]{32}$'),
  created_at timestamptz not null default now()
);
alter table public.proof_graph_shares enable row level security;
revoke all on public.proof_graph_shares from anon, authenticated;
grant select on public.proof_graph_shares to authenticated;
drop policy if exists "own share" on public.proof_graph_shares;
create policy "own share" on public.proof_graph_shares for select to authenticated using (owner_id = auth.uid());
drop policy if exists "members only" on public.proof_graph_shares;
create policy "members only" on public.proof_graph_shares as restrictive for select to authenticated using ((select public.is_member()));

-- Share (or stop sharing) your own graph. Returns the token while it's shared, null once it isn't.
create or replace function public.share_proof_graph(p_on boolean) returns text
language plpgsql security definer set search_path = public as $$
declare tok text;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  if not p_on then
    delete from public.proof_graph_shares where owner_id = auth.uid();
    return null;
  end if;
  insert into public.proof_graph_shares (owner_id, token) values (auth.uid(), replace(gen_random_uuid()::text, '-', ''))
  on conflict (owner_id) do nothing;
  select token into tok from public.proof_graph_shares where owner_id = auth.uid();
  return tok;
end $$;
revoke execute on function public.share_proof_graph(boolean) from public, anon;
grant execute on function public.share_proof_graph(boolean) to authenticated;

create or replace function public.public_proof_graph(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'member', jsonb_build_object('id', pr.id, 'first', pr.first_name, 'last', pr.last_name, 'headline', coalesce(pr.headline, '')),
    'milestones', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'title', m.title, 'achieved_on', m.achieved_on,
        'project', jsonb_build_object('id', p.id, 'title', p.title),
        'reviewer_name', m.reviewer_name, 'reviewer_role', m.reviewer_role, 'vouched_by', m.vouched_by,
        'community_id', m.community_id, 'community_name', m.community_name,
        'community_kind', case when c.type = 'class' then 'class' else 'club' end,
        'pro', coalesce((select jsonb_agg(jsonb_build_object('name', r.reviewer_name, 'title', r.reviewer_title, 'employer', r.employer_name) order by r.created_at)
                         from public.pro_reviews r where r.milestone_id = m.id), '[]'))
        order by m.achieved_on desc nulls last, m.id)
      from public.milestones m
      join public.projects p on p.id = m.project_id
      left join public.communities c on c.id = m.community_id
      where m.owner_id = s.owner_id and m.status = 'verified' and not m.private and not p.private
    ), '[]'))
  from public.proof_graph_shares s
  join public.profiles pr on pr.id = s.owner_id
  where p_token ~ '^[0-9a-f]{32}$' and s.token = p_token
$$;
revoke execute on function public.public_proof_graph(text) from public;
grant execute on function public.public_proof_graph(text) to anon, authenticated;

-- ---------- So the app (and the health check) can tell this step has run ----------
create or replace function public.proof_graph_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.proof_graph_ready() to authenticated;
