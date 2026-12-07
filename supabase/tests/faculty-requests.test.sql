-- Tests for supabase/faculty-requests.sql (step 126, Linear BRA-120), acting as real members. Runs in
-- one transaction and rolls back. Needs the e2e seed: Maya is a Brazework admin.
-- At ucampus.edu, which has no pilot yet: Vic chairs Mechanical Engineering, Dana teaches there,
-- Cara asks without a department, Ben is a member with no role, and Olga works elsewhere.
\set QUIET on
begin;

update auth.users set email = 'ben@ucampus.edu', email_confirmed_at = coalesce(email_confirmed_at, now()) where email = 'ben@forge.test';
update auth.users set email = 'cara@ucampus.edu', email_confirmed_at = coalesce(email_confirmed_at, now()) where email = 'cara@forge.test';
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data) values
  (gen_random_uuid(), 'authenticated', 'authenticated', 'dana@ucampus.edu', now(), '{"accountType": "professional", "firstName": "Dana", "lastName": "Prof", "birthday": "1980-01-01"}'),
  (gen_random_uuid(), 'authenticated', 'authenticated', 'vic@ucampus.edu', now(), '{"accountType": "professional", "firstName": "Vic", "lastName": "Chair", "birthday": "1981-01-01"}'),
  (gen_random_uuid(), 'authenticated', 'authenticated', 'olga@elsewhere.org', now(), '{"accountType": "professional", "firstName": "Olga", "lastName": "Out", "birthday": "1982-01-01"}');

select id as ben from auth.users where email = 'ben@ucampus.edu' \gset
select id as cara from auth.users where email = 'cara@ucampus.edu' \gset
select id as dana from auth.users where email = 'dana@ucampus.edu' \gset
select id as vic from auth.users where email = 'vic@ucampus.edu' \gset
select id as olga from auth.users where email = 'olga@elsewhere.org' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.cara', :'cara', false), set_config('t.dana', :'dana', false),
       set_config('t.vic', :'vic', false), set_config('t.olga', :'olga', false), set_config('t.maya', :'maya', false);
insert into public.forge_admins (uid) values (:'maya') on conflict do nothing;

create schema t;
grant usage on schema t to authenticated, anon;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
create function t.must_fail(q text, needle text) returns void language plpgsql as $$
begin
  begin execute q;
  exception when others then
    if position(lower(needle) in lower(sqlerrm)) = 0 then raise exception 'FAILED: expected "%" but got "%" for: %', needle, sqlerrm, q; end if;
    return;
  end;
  raise exception 'FAILED: expected an error ("%") for: %', needle, q;
end $$;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
grant execute on all functions in schema t to authenticated, anon;

select t.ok(public.faculty_requests_ready(), 'the step is in');

-- ---------- A department pilot comes from Brazework ----------
select t.as_('vic'); set local role authenticated;
select t.must_fail($$select public.start_department_pilot('ucampus.edu', 'University of Campus', 'College of Engineering', 'Mechanical Engineering', 'vic@ucampus.edu')$$, 'Brazework admins only');
reset role;

select t.as_('maya'); set local role authenticated;
select t.must_fail($$select public.start_department_pilot('gmail.com', 'Gmail', 'College', 'Dept', 'vic@gmail.com')$$, 'academic domain');
select t.must_fail($$select public.start_department_pilot('ucampus.edu', 'University of Campus', 'College of Engineering', 'Mechanical Engineering', 'olga@elsewhere.org')$$, 'ucampus.edu address');
select t.must_fail($$select public.start_department_pilot('ucampus.edu', 'University of Campus', 'College of Engineering', 'Mechanical Engineering', 'nobody@ucampus.edu')$$, 'No Brazework account');
select set_config('t.me', public.start_department_pilot('ucampus.edu', 'University of Campus', 'College of Engineering', 'Mechanical Engineering', 'Vic@ucampus.edu'), true);
-- Starting it again finds the same college and department.
select t.ok(public.start_department_pilot('ucampus.edu', 'University of Campus', 'college of engineering', 'mechanical engineering ', 'vic@ucampus.edu') = current_setting('t.me'),
  'starting the same pilot again reuses the department');
reset role;
select t.ok((select school from public.school_domains where domain = 'ucampus.edu') = 'University of Campus', 'the pilot names the school');
select t.ok((select count(*) = 2 from public.school_units where domain = 'ucampus.edu'), 'one college and one department, not two of each');
select t.ok((select count(*) = 1 from public.school_admins where domain = 'ucampus.edu' and unit_id = current_setting('t.me') and uid = :'vic' and role = 'admin'),
  'the chair is the department''s admin');
select t.ok(not exists (select 1 from public.school_admins where domain = 'ucampus.edu' and unit_id is null), 'nobody becomes a campus admin');
select t.ok(exists (select 1 from public.school_faculty where domain = 'ucampus.edu' and email = 'vic@ucampus.edu'), 'the chair is on the faculty list');

-- ---------- Asking ----------
select t.as_('olga'); set local role authenticated;
select t.must_fail($$select public.request_faculty('Professor', 'https://elsewhere.org/olga')$$, 'school email');
reset role;

select t.as_('vic'); set local role authenticated;
select t.must_fail($$select public.request_faculty('Professor', 'https://ucampus.edu/vic')$$, 'already on');
reset role;

select t.as_('dana'); set local role authenticated;
select t.ok((select jsonb_array_length(public.school_departments()) = 1 and public.school_departments()->0->>'name' = 'Mechanical Engineering'),
  'Dana can pick the department');
select t.ok(public.my_faculty_request() is null, 'no request yet');
select t.must_fail($$select public.request_faculty('Professor', 'http://ucampus.edu/dana', current_setting('t.me'))$$, 'https://');
select t.must_fail($$select public.request_faculty('P', 'https://ucampus.edu/dana', current_setting('t.me'))$$, 'your title');
select t.must_fail($$select public.request_faculty('Professor', 'https://ucampus.edu/dana', 'not-a-unit')$$, 'isn''t at your school');
select set_config('t.dreq', public.request_faculty('Associate Professor of Mechanical Engineering', 'https://me.ucampus.edu/people/dana', current_setting('t.me'))::text, true);
select t.must_fail($$select public.request_faculty('Professor', 'https://ucampus.edu/dana')$$, 'already asked');
select t.ok(public.my_faculty_request()->>'status' = 'open' and public.my_faculty_request()->>'unit' = 'Mechanical Engineering', 'Dana sees her open request');
select t.must_fail($$select public.decide_faculty_request(current_setting('t.dreq')::bigint, true)$$, 'department');
select t.must_fail($$insert into public.faculty_requests (domain, uid, email, title, evidence_url) values ('ucampus.edu', auth.uid(), 'dana@ucampus.edu', 'Prof', 'https://x.edu')$$, 'permission denied');
select t.must_fail($$select public.create_class('ME 410', 'Senior Design', 'Spring 2027', '')$$, 'faculty');
reset role;

select t.as_('cara'); set local role authenticated;
select set_config('t.creq', public.request_faculty('Lecturer', 'https://ucampus.edu/cara')::text, true);
reset role;

-- ---------- Who sees and decides ----------
select t.as_('ben'); set local role authenticated;
select t.ok((select count(*) = 0 from public.faculty_requests), 'a member with no role sees no requests');
select t.must_fail($$select public.decide_faculty_request(current_setting('t.dreq')::bigint, true)$$, 'Only the school''s admins');
reset role;

select t.as_('vic'); set local role authenticated;
select t.ok((select count(*) = 1 from public.faculty_requests), 'the chair sees only the request placed in the department');
select t.must_fail($$select public.decide_faculty_request(current_setting('t.creq')::bigint, true)$$, 'Only the school''s admins');
select t.must_fail($$select public.decide_faculty_request(current_setting('t.dreq')::bigint, true, '<b>')$$, '< and >');
select t.ok(public.decide_faculty_request(current_setting('t.dreq')::bigint, true, 'Welcome') = 'approved', 'the chair approves Dana');
select t.must_fail($$select public.decide_faculty_request(current_setting('t.dreq')::bigint, false)$$, 'isn''t open');
reset role;

select t.ok((select status = 'approved' and decided_by = :'vic' and decided_at is not null from public.faculty_requests where id = current_setting('t.dreq')::bigint),
  'the decision records who and when');

select t.as_('dana'); set local role authenticated;
select t.ok(public.is_faculty('ucampus.edu'), 'Dana is on the faculty list');
select t.ok(public.my_faculty_request()->>'status' = 'approved', 'Dana sees she was approved');
select t.ok(public.create_class('ME 410', 'Senior Design', 'Spring 2027', '') is not null, 'Dana starts a class at once');
select t.must_fail($$select public.request_faculty('Professor', 'https://ucampus.edu/dana')$$, 'already on');
reset role;

-- A request with no department waits for the campus, which is Brazework until the school joins.
select t.as_('maya'); set local role authenticated;
select t.ok((select count(*) = 2 from public.faculty_requests where domain = 'ucampus.edu'), 'Brazework sees every request');
select t.ok(public.decide_faculty_request(current_setting('t.creq')::bigint, false, 'We couldn''t find you on the school''s site.') = 'declined', 'Brazework declines Cara');
reset role;

select t.as_('cara'); set local role authenticated;
select t.ok(public.my_faculty_request()->>'status' = 'declined' and public.my_faculty_request()->>'note' like 'We couldn%', 'Cara sees why');
select t.ok(not public.is_faculty('ucampus.edu'), 'a declined request adds nobody');
-- After a decline, she can ask again, and withdraw it.
select set_config('t.creq2', public.request_faculty('Lecturer in Accounting', 'https://business.ucampus.edu/people/cara')::text, true);
select public.withdraw_faculty_request(current_setting('t.creq2')::bigint);
select t.must_fail($$select public.withdraw_faculty_request(current_setting('t.creq2')::bigint)$$, 'No open request');
select t.ok(public.my_faculty_request()->>'status' = 'declined', 'a withdrawn request doesn''t show as hers');
reset role;

-- Signed out, none of it is callable.
set local role anon;
select t.must_fail($$select public.request_faculty('Professor', 'https://ucampus.edu/x')$$, 'permission denied');
select t.must_fail($$select * from public.faculty_requests$$, 'permission denied');
reset role;

rollback;
