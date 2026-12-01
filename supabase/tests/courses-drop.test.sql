-- Tests for supabase/courses-drop.sql (step 115, Linear BRA-12): Brazework Courses is gone from the
-- database. Runs in one transaction and rolls back. Needs the e2e seed.
\set QUIET on
begin;

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;

-- ---------- The tables ----------
select t.ok(to_regclass('public.' || n) is null, 'no table ' || n)
  from unnest(array['course_modules', 'course_items', 'assignments', 'quiz_keys', 'submissions', 'grades',
                    'assignment_extensions', 'course_accommodations', 'course_sessions', 'attendance',
                    'peer_reviews', 'course_announcements']) n;

-- ---------- The functions: none by these names, with any arguments ----------
select t.ok(not exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace
                         where s.nspname = 'public' and p.proname = n), 'no function ' || n)
  from unnest(array['is_course_staff', 'in_course', 'in_my_group', 'assignments_before_write', 'notify_class',
                    'course_announcements_notify', 'assignments_notify', 'submit_assignment', 'grade_students',
                    'release_grades', 'notify_grades', 'my_due', 'course_students', 'school_courses', 'courses_ready',
                    'set_quiz', 'submissions_quiz_guard', 'due_for', 'set_accommodation', 'set_extension', 'submit_quiz',
                    'open_session', 'course_session_codes', 'check_in', 'mark_attendance', 'close_session',
                    'submit_peer_review', 'my_teammates', 'outcome_scores', 'course_outcomes', 'school_outcomes',
                    'courses_b_ready']) n;
select t.ok(to_regprocedure('public.courses_drop_ready()') is not null, 'the step says it has run');

-- ---------- Nothing left calls them ----------
select t.ok(not exists (select 1 from pg_policies where policyname like 'course files:%'), 'no course-files storage policies');
select t.ok(not exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace
                         where s.nspname = 'public'
                           and p.prosrc ~ '\m(is_course_staff|in_course|in_my_group|course_modules|course_items|quiz_keys|course_sessions|course_announcements|peer_reviews)\M'),
            'no function in public still mentions a course object');

-- ---------- Notifications ----------
select t.ok(pg_get_constraintdef(c.oid) not like '%grade_released%'
            and pg_get_constraintdef(c.oid) not like '%assignment_posted%'
            and pg_get_constraintdef(c.oid) not like '%class_announcement%', 'the course notification kinds are gone')
  from pg_constraint c where c.conname = 'notifications_kind_check' and c.conrelid = 'public.notifications'::regclass;
select t.ok(pg_get_constraintdef(c.oid) like '%school_club_decided%' and pg_get_constraintdef(c.oid) like '%milestone_verified%',
            'the other kinds stay')
  from pg_constraint c where c.conname = 'notifications_kind_check' and c.conrelid = 'public.notifications'::regclass;
do $$
declare u uuid := (select id from auth.users where email = 'maya@forge.test');
begin
  begin
    insert into public.notifications (user_id, kind, snippet) values (u, 'grade_released', 'x');
    raise exception 'FAILED: a grade_released notification was accepted';
  exception when check_violation then raise notice 'ok: a course notification can''t be written';
  end;
end $$;

rollback;
\echo 'courses-drop tests: all passed'
