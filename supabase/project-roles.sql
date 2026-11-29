-- Project roles (Linear FIX-319): each person's part on a project, typed by hand ("Suspension lead",
-- "CAD", "Data analysis"). Run after function-access.sql. Additive and safe to re-run.
--
-- - project_members.title: a teammate's part. Free text, no preset list: every club and field names
--   its parts differently. Optional (''), up to 60 characters, no line breaks, no spaces at the ends.
-- - projects.owner_title: the same for the person who started the project.
-- - Separate from project_members.role (admin / member / viewer, step 55), which is access, not a part.
-- - Who sets them: exactly who already manages the team. A teammate's part through the existing
--   "owners and admins set roles" rule (the project's owner sets anyone's; an admin, including a club
--   owner or admin on a club project, sets teammates' and viewers' but not other admins'). The owner's
--   part through "edit your projects" (the owner, and on a club project the club's owners and admins).
--   Nobody else, and a teammate can't set their own.

alter table public.project_members add column if not exists title text not null default '';
alter table public.projects add column if not exists owner_title text not null default '';

do $$ begin
  alter table public.project_members add constraint project_members_title_ok
    check (char_length(title) <= 60 and title = btrim(title) and title !~ '[[:cntrl:]]');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.projects add constraint projects_owner_title_ok
    check (char_length(owner_title) <= 60 and owner_title = btrim(owner_title) and owner_title !~ '[[:cntrl:]]');
exception when duplicate_object then null; end $$;

grant insert (title), update (title) on public.project_members to authenticated;
grant insert (owner_title), update (owner_title) on public.projects to authenticated;

-- Lets the app check this step has run (lib/db-features.ts).
create or replace function public.project_roles_ready() returns boolean language sql stable as $$ select true $$;
grant execute on function public.project_roles_ready() to authenticated;
