-- Step 118: how far new members get in their first session (Linear BRA-34). On 29 Nov production had 6
-- members: 5 in a club, 1 with a project, none with signed work (docs/verified-work-data.md, item 0.9).
-- Home now walks a new member from one sentence to a project, its first milestone and an ask to sign
-- (web/src/app/(app)/feed/first-session.tsx); this counts whether it works. Aggregates only, Brazework
-- admins only, read-only.
--
-- For every member, the first time they reached each step:
--   project    their first project (one they own)
--   milestone  their first milestone, a draft included
--   asked      their first ask for a signature: the earliest email ask (milestone_vouches) or club or
--              email request (verification_events 'submitted' / 'vouch_requested') on a milestone that
--              isn't a draft or GitHub-backed only ('logged'); a milestone with neither recorded counts
--              from when it was made
--   signed     any milestone of theirs verified (signed by a club officer or a person they asked)
-- Two sign-up cohorts: everyone, and the last 30 days. For project, milestone and asked, also how many
-- got there within a day of signing up (their first session, near enough).
--
-- Additive and safe to re-run.

create or replace function public.admin_first_session() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_forge_admin() then raise exception 'Brazework admins only.' using errcode = '42501'; end if;
  with members as (
    select p.id, p.created_at,
      (select min(pr.created_at) from public.projects pr where pr.owner_id = p.id) as project_at,
      (select min(m.created_at) from public.milestones m where m.owner_id = p.id) as milestone_at,
      (select min(coalesce(least(
                (select min(v.created_at) from public.milestone_vouches v where v.milestone_id = m.id),
                (select min(e.created_at) from public.verification_events e where e.milestone_id = m.id and e.action in ('submitted', 'vouch_requested'))
              ), m.created_at))
         from public.milestones m where m.owner_id = p.id and m.status not in ('draft', 'logged')) as asked_at,
      exists (select 1 from public.milestones m where m.owner_id = p.id and m.status = 'verified') as signed
    from public.profiles p
  ),
  tagged as (
    select 'all' as cohort, * from members
    union all
    select 'recent', * from members where created_at > now() - interval '30 days'
  )
  select jsonb_build_object('recent_days', 30) || jsonb_object_agg(cohort, stats) into r
  from (
    select k.cohort, jsonb_build_object(
      'signed_up', count(t.id),
      'project', count(t.project_at),
      'milestone', count(t.milestone_at),
      'asked', count(t.asked_at),
      'signed', count(t.id) filter (where t.signed),
      'project_1d', count(t.id) filter (where t.project_at <= t.created_at + interval '1 day'),
      'milestone_1d', count(t.id) filter (where t.milestone_at <= t.created_at + interval '1 day'),
      'asked_1d', count(t.id) filter (where t.asked_at <= t.created_at + interval '1 day')
    ) as stats
    from (values ('all'), ('recent')) as k(cohort)
    left join tagged t on t.cohort = k.cohort
    group by k.cohort
  ) s;
  return r;
end $$;
revoke execute on function public.admin_first_session() from anon, public;
grant execute on function public.admin_first_session() to authenticated;

-- So the health check (and the app) can tell this step has run.
create or replace function public.first_session_funnel_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.first_session_funnel_ready() to anon, authenticated;
