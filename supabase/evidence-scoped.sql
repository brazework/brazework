-- Step 122: a dean's or department admin's own evidence export (Linear BRA-102). Run after
-- profile-view-sharing.sql. Additive and safe to run again.
--
-- The accreditation evidence export (school_evidence, last made in class-signoffs.sql) was for campus
-- admins only, so a dean found no way to take their college's signed work away for a self-study, though
-- pricing promises it. Now an admin at any level (campus, college or department: campus-admins.sql) can
-- export, and each gets only what their role covers. View-only people still can't: a named student's
-- record leaves Brazework only through someone who runs that part of the school.
--   - a campus admin: everything, as before (classes and verified clubs, placed or not);
--   - a college admin (a dean): the classes and verified clubs placed in their college or its departments;
--   - a department admin: those placed in their department.
-- What's in a row is unchanged (the same 12 columns, the same rules): only verified work and signed plans,
-- a milestone its student keeps private is still "Private milestone" with no project, details, proof or
-- id. No new data, no new reader beyond the school's own admins, and anyone else still gets 42501.
-- The rule is one call per row: school_role(domain, the unit the class or club is placed in) = 'admin',
-- which is exactly what school_scope() already shows each level (unplaced work counts at the campus only).

create or replace function public.school_evidence(p_domain text) returns table (
  student text, project text, milestone text, detail text, setting text, term text, verified_by text, verifier_role text,
  verified_on date, evidence text, milestone_id text, signoff text)
language plpgsql stable security definer set search_path = public as $$
declare d text := lower(p_domain);
begin
  if not (public.runs_school(d) or public.is_forge_admin()
          or exists (select 1 from public.school_admins a where a.domain = d and a.uid = auth.uid() and a.role = 'admin')) then
    raise exception 'Only your school''s admins see this.' using errcode = '42501';
  end if;
  return query
    select * from (
      select btrim(pr.first_name || ' ' || pr.last_name),
             case when m.private then '' else p.title end,
             case when m.private then 'Private milestone' else m.title end,
             case when m.private then '' else m.detail end,
             c.name, c.term, m.reviewer_name, m.reviewer_role, m.reviewed_at::date,
             case when m.private then ''
                  else coalesce(nullif(m.evidence, ''), case when jsonb_array_length(m.evidence_items) > 0 then jsonb_array_length(m.evidence_items) || ' attached' else '' end) end,
             case when m.private then null else m.id end,
             case when c.type = 'class' and exists (select 1 from public.milestone_vouches v where v.milestone_id = m.id and v.state = 'vouched' and v.class_id = c.id)
                  then 'result' else '' end
        from public.milestones m join public.communities c on c.id = m.community_id
        join public.projects p on p.id = m.project_id join public.profiles pr on pr.id = m.owner_id
        left join public.club_school_links l on l.community_id = c.id and l.school_domain = d and l.status = 'verified'
       where m.status = 'verified'
         and ((c.type = 'class' and c.school_domain = d) or l.community_id is not null)
         and (public.runs_school(d) or public.school_role(d, case when c.type = 'class' then c.unit_id else l.unit_id end) = 'admin')
      union all
      select btrim(pr.first_name || ' ' || pr.last_name), p.title, 'Project plan', cp.plan,
             c.name, c.term, cp.signer_name, 'professor', cp.answered_at::date, '', null::text, 'plan'
        from public.class_plans cp
        join public.communities c on c.id = cp.class_id and c.type = 'class' and c.school_domain = d
        join public.projects p on p.id = cp.project_id and p.community_id = cp.class_id
        join public.profiles pr on pr.id = p.owner_id
       where cp.state = 'signed'
         and (public.runs_school(d) or public.school_role(d, c.unit_id) = 'admin')
    ) x
    order by 9 desc nulls last
    limit 5000;
end $$;
revoke execute on function public.school_evidence(text) from anon, public;
grant execute on function public.school_evidence(text) to authenticated;

-- The app reads this to know the scoped export is here (lib/db-features.ts).
create or replace function public.evidence_scoped_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.evidence_scoped_ready() to authenticated;
