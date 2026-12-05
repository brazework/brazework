-- Named visibility is private by default, prospective, owner-only and revocable.
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select id as cara from auth.users where email = 'cara@forge.test' \gset
select set_config('test.viewer', :'maya', true);

create function pg_temp.assert_sharing(ok boolean, scenario text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FAILED: %', scenario; end if;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub', :'maya', true);
select pg_temp.assert_sharing(not public.my_profile_view_sharing(), 'defaults to private');
select public.share_profile_visit(:'ben');
select set_config('request.jwt.claim.sub', :'ben', true);
select pg_temp.assert_sharing((select count(*) = 0 from public.my_named_profile_viewers(now() - interval '7 days')), 'private visit has no name');
select pg_temp.assert_sharing((public.my_analytics('7d') #>> '{current,views}')::int >= 1, 'private visit counts');

select set_config('request.jwt.claim.sub', :'maya', true);
select public.set_profile_view_sharing(true);
select set_config('request.jwt.claim.sub', :'ben', true);
select pg_temp.assert_sharing((select count(*) = 0 from public.my_named_profile_viewers(now() - interval '7 days')), 'opt-in does not expose past views');

-- The server could have rendered the page yesterday before the tab became visible.
reset role;
update public.profile_views
   set day = day - 1, viewed_at = viewed_at - interval '1 day'
 where profile_id = :'ben' and viewer = :'maya';
set local role authenticated;

select set_config('request.jwt.claim.sub', :'maya', true);
select public.share_profile_visit(:'ben');
select set_config('request.jwt.claim.sub', :'ben', true);
select pg_temp.assert_sharing((select count(*) = 1 from public.my_named_profile_viewers(now() - interval '7 days') where id = current_setting('test.viewer')::uuid), 'name and photo row appears for a new visit');
select pg_temp.assert_sharing((select count(*) = 0 from public.my_named_profile_viewers(statement_timestamp() + interval '1 day')), 'dashboard period limits the result');

select set_config('request.jwt.claim.sub', :'cara', true);
select pg_temp.assert_sharing((select count(*) = 0 from public.my_named_profile_viewers(now() - interval '7 days')), 'another member cannot read it');
select pg_temp.assert_sharing(not has_table_privilege(current_user, 'public.profile_views', 'select'), 'raw visit rows still inaccessible');

reset role;
insert into public.message_blocks (blocker, blocked) values (:'maya', :'ben');
set local role authenticated;
select set_config('request.jwt.claim.sub', :'ben', true);
select pg_temp.assert_sharing((select count(*) = 0 from public.my_named_profile_viewers(now() - interval '7 days')), 'blocking hides a previously shared visit');
reset role;
delete from public.message_blocks where blocker = :'maya' and blocked = :'ben';

set local role authenticated;
select set_config('request.jwt.claim.sub', :'maya', true);
select public.set_profile_view_sharing(false);
select set_config('request.jwt.claim.sub', :'ben', true);
select pg_temp.assert_sharing((select count(*) = 0 from public.my_named_profile_viewers(now() - interval '7 days')), 'opting out revokes previous sharing');
select set_config('request.jwt.claim.sub', :'maya', true);
select public.set_profile_view_sharing(true);
select set_config('request.jwt.claim.sub', :'ben', true);
select pg_temp.assert_sharing((select count(*) = 0 from public.my_named_profile_viewers(now() - interval '7 days')), 're-enabling does not expose previous visits');

set local role anon;
select pg_temp.assert_sharing(not has_function_privilege(current_user, 'public.my_named_profile_viewers(timestamptz)', 'execute'), 'unauthenticated caller cannot access named viewers');
reset role;
rollback;
\echo 'profile-view-sharing tests: all passed'
