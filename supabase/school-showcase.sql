-- Step 116: a school's public showcase, and private milestones out of the evidence export. Run after
-- courses-drop.sql. Additive and safe to run again.
--
-- 1. The showcase (/schools promises admissions "a public showcase" of students' verified class and club
--    work). public_school_showcase(domain) is the one way in for someone signed out. It lists what the
--    school's students already made public and someone signed: the same rule as a résumé verify link
--    (public_verify, verify-links.sql), so every item it lists opens at /v/<id>. Signed now, the milestone
--    not private, its project not private (class projects start private: a student opts in), and it
--    belongs to one of the school's classes or a club the school verified. Only for a school that runs
--    Brazework (official, verified, with a campus admin), so nobody can list the students of a school
--    that never signed up.
--    Names, titles, where it was done and who signed it; never details, evidence or contact.
--
-- 2. The evidence export (school_evidence, school-portal.sql). /schools promises "your offices never see
--    a student's private work", and the export listed every signed milestone with its details and proof.
--    A milestone its student keeps private is now listed as "Private milestone": who, where, when and who
--    signed it still count (the school's numbers and charts stay whole), but not its project, title,
--    details, proof or id.

-- ---------- 1. The public showcase ----------
create or replace function public.public_school_showcase(p_domain text) returns jsonb
language sql stable security definer set search_path = public as $$
  with d as (select lower(btrim(p_domain)) as d),
  -- A school that runs Brazework: official and verified, with a campus admin (as speaks_for_school()).
  school as (
    select o.domain, o.name
      from public.organizations o, d
     where o.domain = d.d and o.type = 'school' and o.official and o.verification_status = 'verified'
       and exists (select 1 from public.school_admins a where a.domain = o.domain and a.unit_id is null and a.role = 'admin')
     limit 1),
  settings as (
    select c.id, c.name, c.term, 'class'::text as kind from public.communities c, school s
     where c.type = 'class' and c.school_domain = s.domain
    union
    select c.id, c.name, c.term, 'club' from public.communities c
      join public.club_school_links l on l.community_id = c.id
      join school s on s.domain = l.school_domain
     where l.status = 'verified'),
  shown as (
    select m.id, m.title, m.reviewed_at, m.reviewer_name, m.reviewer_role, m.owner_id,
           p.title as project, st.id as setting_id, st.name as setting, st.term, st.kind,
           btrim(pr.first_name || ' ' || pr.last_name) as student
      from public.milestones m
      join public.projects p on p.id = m.project_id
      join settings st on st.id = m.community_id
      join public.profiles pr on pr.id = m.owner_id
     where m.status = 'verified' and not m.private and not p.private)
  select case when not exists (select 1 from school) then null else jsonb_build_object(
    'school', (select name from school),
    'domain', (select domain from school),
    'signed', (select count(*) from shown),
    'students', (select count(distinct owner_id) from shown),
    'projects', (select count(distinct project) from shown),
    'settings', coalesce((select jsonb_agg(jsonb_build_object('name', x.setting, 'term', x.term, 'kind', x.kind, 'signed', x.n) order by x.n desc, x.setting)
                            from (select setting, term, kind, count(*) as n from shown group by setting_id, setting, term, kind) x), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
                         'id', s.id, 'title', s.title, 'project', s.project, 'student', s.student,
                         'setting', s.setting, 'term', s.term, 'kind', s.kind,
                         'signer', s.reviewer_name, 'signer_role', s.reviewer_role, 'signed_at', s.reviewed_at)
                         order by s.reviewed_at desc nulls last)
                       from (select * from shown order by reviewed_at desc nulls last limit 120) s), '[]'::jsonb)
  ) end
$$;
revoke execute on function public.public_school_showcase(text) from public;
grant execute on function public.public_school_showcase(text) to anon, authenticated;

-- ---------- 2. The evidence export leaves private work out ----------
create or replace function public.school_evidence(p_domain text) returns table (
  student text, project text, milestone text, detail text, setting text, term text, verified_by text, verifier_role text, verified_on date, evidence text, milestone_id text)
language plpgsql stable security definer set search_path = public as $$
declare d text := lower(p_domain);
begin
  if not public.runs_school(d) then raise exception 'Only your school''s admins see this.' using errcode = '42501'; end if;
  return query
    select btrim(pr.first_name || ' ' || pr.last_name),
           case when m.private then '' else p.title end,
           case when m.private then 'Private milestone' else m.title end,
           case when m.private then '' else m.detail end,
           c.name, c.term, m.reviewer_name, m.reviewer_role, m.reviewed_at::date,
           case when m.private then ''
                else coalesce(nullif(m.evidence, ''), case when jsonb_array_length(m.evidence_items) > 0 then jsonb_array_length(m.evidence_items) || ' attached' else '' end) end,
           case when m.private then null else m.id end
      from public.milestones m join public.communities c on c.id = m.community_id
      join public.projects p on p.id = m.project_id join public.profiles pr on pr.id = m.owner_id
     where m.status = 'verified'
       and ((c.type = 'class' and c.school_domain = d)
            or c.id in (select community_id from public.club_school_links where school_domain = d and status = 'verified'))
     order by m.reviewed_at desc
     limit 5000;
end $$;
revoke execute on function public.school_evidence(text) from anon, public;
grant execute on function public.school_evidence(text) to authenticated;

-- ---------- So the app (and the health check) can tell this step has run ----------
create or replace function public.school_showcase_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.school_showcase_ready() to authenticated;
