-- Step 115: Brazework Courses removed (Linear BRA-12; docs/product-audit-2026-12.md, row "Courses").
-- The founders cut Courses on 2026-11-29: Brazework sits beside the school's LMS instead of being one.
-- The app stopped using all of this in the school portal rebuild (BRA-12, PR #339); this step takes
-- away what courses.sql (step 106) and courses-b.sql (step 108) created. Both files stay in
-- order.txt, so a fresh database is built the same way production was, then cleaned here.
--
-- Gone: modules and their items, assignments, quiz keys, submissions, grades, extensions,
-- accommodations, course sessions and attendance, peer reviews, course announcements, every course
-- RPC and trigger function, the course-files storage policies (and the bucket itself when it's
-- empty), and the three course notification kinds with any notifications of those kinds.
--
-- Grades are student records (FERPA). Check production's course tables are empty, or export them,
-- before this step is merged: it deletes them for good.
--
-- No CASCADE anywhere: if something outside Courses still depends on one of these objects, the step
-- fails loudly instead of quietly taking that with it. Safe to re-run.

-- ---------- 1. Course files: nobody reads or uploads them any more ----------
-- The storage policies call is_course_staff, in_course and in_my_group, so they go before those do.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    execute 'drop policy if exists "course files: read in the class" on storage.objects';
    execute 'drop policy if exists "course files: upload" on storage.objects';
    execute 'drop policy if exists "course files: uploader or staff deletes" on storage.objects';
    -- The bucket goes only when it's empty. Hosted Supabase refuses SQL deletes from storage tables
    -- once files exist (they must go through the Storage API), so a bucket with files stays, closed
    -- to everyone but the service role, and is emptied and deleted from the dashboard.
    if exists (select 1 from storage.objects where bucket_id = 'course-files') then
      raise notice 'course-files still has files: empty and delete the bucket from Supabase Storage.';
    else
      begin
        delete from storage.buckets where id = 'course-files';
      exception when others then
        raise notice 'Could not delete the course-files bucket (%): delete it from Supabase Storage.', sqlerrm;
      end;
    end if;
  end if;
end $$;

-- ---------- 2. The tables (their policies, indexes and triggers go with them) ----------
-- One statement, so the foreign keys between them (items → modules, submissions → assignments,
-- attendance → sessions, ...) don't decide the order.
drop table if exists
  public.peer_reviews,
  public.attendance,
  public.course_sessions,
  public.assignment_extensions,
  public.course_accommodations,
  public.quiz_keys,
  public.grades,
  public.submissions,
  public.course_announcements,
  public.assignments,
  public.course_items,
  public.course_modules;

-- ---------- 3. The functions ----------
-- courses.sql
drop function if exists public.is_course_staff(text);
drop function if exists public.in_course(text);
drop function if exists public.in_my_group(text);
drop function if exists public.assignments_before_write();
drop function if exists public.notify_class(text, text, text);
drop function if exists public.course_announcements_notify();
drop function if exists public.assignments_notify();
drop function if exists public.submit_assignment(text, text, text, text, text, text, text);
drop function if exists public.grade_students(text, uuid[], numeric, jsonb, text, boolean);
drop function if exists public.release_grades(text);
drop function if exists public.notify_grades(text, uuid[]);
drop function if exists public.my_due(integer);
drop function if exists public.course_students(text);
drop function if exists public.school_courses(text);
drop function if exists public.courses_ready();
-- courses-b.sql
drop function if exists public.set_quiz(text, jsonb);
drop function if exists public.submissions_quiz_guard();
drop function if exists public.due_for(text, uuid);
drop function if exists public.set_accommodation(text, uuid, integer, integer, text);
drop function if exists public.set_extension(text, uuid, timestamptz);
drop function if exists public.submit_quiz(text, jsonb);
drop function if exists public.open_session(text, text, integer);
drop function if exists public.course_session_codes(text);
drop function if exists public.check_in(text);
drop function if exists public.mark_attendance(text, uuid, text);
drop function if exists public.close_session(text);
drop function if exists public.submit_peer_review(text, uuid, integer, text);
drop function if exists public.my_teammates(text);
drop function if exists public.outcome_scores(text, text);
drop function if exists public.course_outcomes(text);
drop function if exists public.school_outcomes(text);
drop function if exists public.courses_b_ready();

-- ---------- 4. Notifications: no more class announcements, new assignments or released grades ----------
-- The list is campus-admins-b.sql's (step 113) without the three course kinds. A later step that
-- changes this constraint starts from this list.
delete from public.notifications where kind in ('class_announcement', 'assignment_posted', 'grade_released');
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'like', 'comment', 'follow', 'connect_request', 'connect_accepted', 'community_request', 'community_approved',
  'milestone_request', 'milestone_verified', 'milestone_declined', 'mention', 'company_view', 'proof_shared',
  'school_club_waiting', 'school_club_decided'));

-- Lets the health check (and db-steps.yml) see this step has run. Steps 106 and 108 count as applied
-- once it has, so they aren't run again to bring Courses back.
create or replace function public.courses_drop_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.courses_drop_ready() to authenticated;
