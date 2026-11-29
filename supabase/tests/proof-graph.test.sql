-- Tests for supabase/proof-graph.sql: a member's graph is public only once they share it, at a
-- random token; signed out, it shows their public, signed work and who signed it, and nothing else
-- (not private, pending, revoked, or on a private project; no notes or evidence); stopping sharing
-- takes it down; nobody can read or make someone else's token. Runs in one transaction; rolls back.
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.maya', :'maya', false);

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', current_setting('t.' || who), true); end $$;
grant usage on schema t to authenticated, anon;
grant execute on all functions in schema t to authenticated, anon;

-- Ben's seed work: m1 and m2 signed and public, m3 signed on a private project. Add a private signed
-- one, a pending one, and a vouched one; m1 also gets a review note that must never leak.
set local session_replication_role = replica;
insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, status, reviewer_name, reviewed_at, private) values
  ('gpriv', 'p1', :'ben', 'rkt', 'Rocketry Club', 'Private but signed', 'verified', 'Maya Patel', now(), true),
  ('gpend', 'p1', :'ben', 'rkt', 'Rocketry Club', 'Waiting for the club', 'pending', '', null, false);
insert into public.milestones (id, project_id, owner_id, title, status, reviewer_name, reviewer_role, vouched_by, reviewed_at, private) values
  ('gvouch', 'p2', :'ben', 'Bench test with the lab', 'verified', 'Priya Lee', 'professor', 'Priya Lee, Assistant Professor · utexas.edu', now(), false);
update public.milestones set review_note = 'secret-review-note' where id = 'm1';
set local session_replication_role = origin;

-- ---------- Not shared: nothing to see ----------
select set_config('request.jwt.claim.sub', '', true); set local role anon;
select t.ok(public.public_proof_graph('0123456789abcdef0123456789abcdef') is null, 'an unknown token shows nothing');
select t.ok(public.public_proof_graph('not a token') is null, 'a malformed token shows nothing');
select t.ok(not has_table_privilege('anon', 'public.proof_graph_shares', 'select'), 'signed out, the share table is closed');
reset role;

-- ---------- Ben shares ----------
select t.as_('ben'); set local role authenticated;
select public.share_proof_graph(true) as tok \gset
select t.ok(:'tok' ~ '^[0-9a-f]{32}$', 'sharing makes a random token');
select t.ok(public.share_proof_graph(true) = :'tok', 'sharing again keeps the same link');
select t.ok((select count(*) from public.proof_graph_shares) = 1, 'Ben sees his own share');
reset role;
select t.as_('maya'); set local role authenticated;
select t.ok((select count(*) from public.proof_graph_shares) = 0, 'Maya can''t read Ben''s token');
reset role;

select set_config('request.jwt.claim.sub', '', true); set local role anon;
select public.public_proof_graph(:'tok') as g \gset
select t.ok((:'g'::jsonb->'member'->>'first') = 'Ben', 'signed out, the shared graph names its member');
select t.ok((select array_agg(e->>'id' order by e->>'id') from jsonb_array_elements(:'g'::jsonb->'milestones') e) = array['gvouch', 'm1', 'm2'],
  'it has his public, signed work, and only that (not private, pending, or on a private project)');
select t.ok((select e->'project'->>'title' from jsonb_array_elements(:'g'::jsonb->'milestones') e where e->>'id' = 'm1') = 'Liquid engine test stand', 'with its project');
select t.ok((select e->>'reviewer_name' = 'Maya Patel' and e->>'community_name' = 'Rocketry Club' and e->>'community_kind' = 'club' from jsonb_array_elements(:'g'::jsonb->'milestones') e where e->>'id' = 'm1'),
  'who signed it, and for which club');
select t.ok((select e->>'vouched_by' from jsonb_array_elements(:'g'::jsonb->'milestones') e where e->>'id' = 'gvouch') like '% · utexas.edu', 'a voucher with the domain they signed from');
select t.ok(position('secret-review-note' in :'g') = 0 and position('Private but signed' in :'g') = 0 and position('Waiting for the club' in :'g') = 0,
  'no review notes, private or unsigned work');
reset role;

-- ---------- Revoking a signature takes it off the graph ----------
select t.as_('maya'); set local role authenticated;
select public.revoke_milestone('m1', 'The thrust data was from a different motor.');
reset role;
set local role anon;
select t.ok(not exists (select 1 from jsonb_array_elements(public.public_proof_graph(:'tok')->'milestones') e where e->>'id' = 'm1'), 'revoked work leaves the graph');
reset role;

-- ---------- Making a project private takes its work off ----------
update public.projects set private = true where id = 'p2';
set local role anon;
select t.ok(jsonb_array_length(public.public_proof_graph(:'tok')->'milestones') = 0, 'a private project''s work leaves the graph');
reset role;

-- ---------- Stop sharing ----------
select t.as_('ben'); set local role authenticated;
select t.ok(public.share_proof_graph(false) is null, 'stopping sharing');
reset role;
set local role anon;
select t.ok(public.public_proof_graph(:'tok') is null, 'takes the link down');
select t.ok(not has_function_privilege('anon', 'public.share_proof_graph(boolean)', 'execute'), 'signed out, nobody can share');
reset role;
select t.as_('ben'); set local role authenticated;
select t.ok(public.share_proof_graph(true) <> :'tok', 'sharing again makes a new link, so the old one stays dead');
reset role;

select 'proof-graph: all passed' as passed;
rollback;
