-- The interviewer's brief and the marks after the call. Run once, after torch-interviews-flow.sql.
-- Additive and safe to run again.
--
-- A brief (interviews.report -> 'brief', written by the server with the result) carries two questions for
-- the company's own interviewer. After the call they mark how each answer went. Both belong to the company:
--   * Only the company's admins read a brief, set the time, and write or read marks.
--   * The candidate never sees the two questions or a mark: open_interview(), my_interview() and the
--     receipt don't carry them, and the server names areas only (lib/torch/brief.ts forCandidate).
--   * No other company sees them. org_question_stats() counts one company's own marks and nothing else.
-- A mark is about an answer, never a person: no totals per candidate, nothing that follows them.

alter table public.interviews add column if not exists meets_at timestamptz; -- when the company's own interview is

create table if not exists public.interview_marks (
  interview_id uuid not null references public.interviews (id) on delete cascade,
  question smallint not null check (question in (1, 2)),
  org_id text not null references public.organizations (id) on delete cascade,
  -- What kind of question it was and the role's field, copied when it's marked, to learn which kinds work.
  kind text not null check (kind in ('choice', 'problem', 'measure', 'steps', 'change')),
  field text,
  mark text not null check (mark in ('held_up', 'partly', 'did_not', 'not_asked')),
  note text not null default '' check (char_length(note) <= 1000),
  marked_by uuid references public.profiles (id) on delete set null,
  marked_at timestamptz not null default now(),
  primary key (interview_id, question)
);
create index if not exists interview_marks_org_idx on public.interview_marks (org_id, kind);
alter table public.interview_marks enable row level security; -- no policies: only the functions below
revoke all on public.interview_marks from anon, authenticated;

-- ---------- The company ----------

create or replace function public.set_interview_time(p_id uuid, p_at timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare i public.interviews;
begin
  select * into i from public.interviews where id = p_id for update;
  if i.id is null or i.org_id is null or not public.is_org_admin(i.org_id) then raise exception 'Not one of your company''s interviews.' using errcode = '42501'; end if;
  if i.state = 'withdrawn' then raise exception 'This invite is closed.' using errcode = 'P0001'; end if;
  if p_at is not null and (p_at < now() - interval '1 year' or p_at > now() + interval '1 year') then raise exception 'Pick a date within a year.' using errcode = 'P0001'; end if;
  update public.interviews set meets_at = p_at where id = i.id;
end $$;

-- Mark one of the brief's two questions, or change a mark. An empty mark takes it back.
create or replace function public.mark_brief_question(p_id uuid, p_question int, p_mark text, p_note text default '') returns void
language plpgsql security definer set search_path = public as $$
declare i public.interviews; q jsonb;
begin
  select * into i from public.interviews where id = p_id for update;
  if i.id is null or i.org_id is null or not public.is_org_admin(i.org_id) then raise exception 'Not one of your company''s interviews.' using errcode = '42501'; end if;
  if i.state <> 'reported' or p_question is null or p_question not in (1, 2) then raise exception 'Mark a question once the brief is ready.' using errcode = 'P0001'; end if;
  q := i.report -> 'brief' -> 'questions' -> (p_question - 1);
  if q is null then raise exception 'This report has no brief to mark.' using errcode = 'P0001'; end if;
  if coalesce(p_mark, '') = '' then delete from public.interview_marks where interview_id = i.id and question = p_question; return; end if;
  if p_mark not in ('held_up', 'partly', 'did_not', 'not_asked') then raise exception 'Pick held up, partly, didn''t or didn''t ask.' using errcode = 'P0001'; end if;
  if char_length(coalesce(p_note, '')) > 1000 then raise exception 'Keep the note under 1,000 characters.' using errcode = 'P0001'; end if;
  insert into public.interview_marks (interview_id, question, org_id, kind, field, mark, note, marked_by)
    values (i.id, p_question, i.org_id, q ->> 'kind', i.field, p_mark, btrim(coalesce(p_note, '')), auth.uid())
  on conflict (interview_id, question) do update set mark = excluded.mark, note = excluded.note, marked_by = excluded.marked_by, marked_at = now();
end $$;

-- What the brief's page needs beside org_interview(): the time and the marks.
create or replace function public.brief_marks(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare i public.interviews;
begin
  select * into i from public.interviews where id = p_id;
  if i.id is null or i.org_id is null or not public.is_org_admin(i.org_id) then raise exception 'Not one of your company''s interviews.' using errcode = '42501'; end if;
  return jsonb_build_object('meets_at', i.meets_at, 'marks', coalesce((
    select jsonb_agg(jsonb_build_object('question', m.question, 'mark', m.mark, 'note', m.note) order by m.question)
    from public.interview_marks m where m.interview_id = i.id), '[]'));
end $$;

-- Every open interview for the company's desk. `answers`: per question Torch asked, explained or not.
create or replace function public.org_desk(p_org text) returns table (
  id uuid, email text, role_id uuid, role_title text, status text, result text, title text, answers jsonb, has_brief boolean,
  marked int, meets_at timestamptz, created_at timestamptz, reported_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_org_admin(p_org) then raise exception 'Only your company''s admins can see its interviews.' using errcode = '42501'; end if;
  return query
    select i.id, i.email, r.id, r.title, public.interview_status(i), i.result, case when i.state = 'reported' then i.title else '' end,
      case when i.state = 'reported' then coalesce(jsonb_path_query_array(i.report, '$.brief.answers[*].clear'), '[]') else '[]'::jsonb end,
      i.state = 'reported' and i.report -> 'brief' is not null,
      (select count(*)::int from public.interview_marks m where m.interview_id = i.id), i.meets_at, i.created_at, i.reported_at
    from public.interviews i join public.roles r on r.id = i.role_id
    where i.org_id = p_org and i.state <> 'withdrawn' order by i.created_at desc limit 200;
end $$;

-- Which kinds of question told the company something, from its own marks only.
create or replace function public.org_question_stats(p_org text) returns table (kind text, asked int, held_up int, partly int, did_not int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_org_admin(p_org) then raise exception 'Only your company''s admins can see its marks.' using errcode = '42501'; end if;
  return query
    select m.kind, count(*)::int, count(*) filter (where m.mark = 'held_up')::int, count(*) filter (where m.mark = 'partly')::int, count(*) filter (where m.mark = 'did_not')::int
    from public.interview_marks m where m.org_id = p_org and m.mark <> 'not_asked' group by m.kind order by count(*) desc, m.kind;
end $$;

create or replace function public.torch_brief_ready() returns boolean language sql stable set search_path = public as $$ select true $$;

revoke execute on function public.set_interview_time(uuid, timestamptz), public.mark_brief_question(uuid, int, text, text), public.brief_marks(uuid),
  public.org_desk(text), public.org_question_stats(text) from public, anon;
grant execute on function public.set_interview_time(uuid, timestamptz), public.mark_brief_question(uuid, int, text, text), public.brief_marks(uuid),
  public.org_desk(text), public.org_question_stats(text) to authenticated;
grant execute on function public.torch_brief_ready() to anon, authenticated, service_role;
