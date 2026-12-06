-- Unsigned milestones can show on public projects, labeled "Not signed" (Linear BRA-112).
-- "Just log it" (BRA-110) saves a draft nobody has been asked about. The member can now choose to show
-- it while it isn't signed: it's readable by anyone who can read the project, while it's a draft or
-- waiting for a signature, shown, and not private. A private project still hides everything
-- (can_read_project). Signed stays what counts: Talent search, the signed counts, proof cards, verify
-- pages, the résumé and the review export all read status = 'verified' (or backed), so none of them
-- change. Additive: one column (off by default, so no existing draft starts showing), its grants, the
-- read rule (backed.sql's, plus one line), and a ready check.

alter table public.milestones add column if not exists show_unsigned boolean not null default false;

-- Set when it's logged; the owner turns it on or off later ("show or hide your milestones" lets only
-- the owner update a row, verification.sql).
grant insert (show_unsigned) on public.milestones to authenticated;
grant update (show_unsigned) on public.milestones to authenticated;

-- Who can read a milestone: backed.sql's rule, plus a shown, unsigned one on a project they can read.
drop policy if exists "read milestones" on public.milestones;
create policy "read milestones" on public.milestones for select to authenticated using (
  owner_id = auth.uid()
  or (status = 'verified' and not private and public.can_read_project(project_id))
  or (status <> 'draft' and public.my_rank(community_id) >= 3)
  or (status = 'logged' and not private and public.can_read_project(project_id) and public.milestone_backed(id))
  or (status in ('draft', 'pending') and show_unsigned and not private and public.can_read_project(project_id))
);

-- Lets the app check this step has run (lib/db-features.ts).
create or replace function public.unsigned_shown_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
revoke execute on function public.unsigned_shown_ready() from public, anon;
grant execute on function public.unsigned_shown_ready() to authenticated;
