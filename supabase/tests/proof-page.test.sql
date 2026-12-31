-- Tests for supabase/proof-page.sql: the member alone decides which Torch answers go on a signed result's
-- public page; unclear, company-asked and confidential ones never can; and the signer's facts count public work only.
-- Runs in one transaction; rolls back.
\set QUIET on
begin;

select id as maya from auth.users where email = 'maya@forge.test' \gset
select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select set_config('t.maya', :'maya', false), set_config('t.ben', :'ben', false), set_config('t.josh', :'josh', false);

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', case when who = '' then '' else current_setting('t.' || who) end, true); end $$;
create function t.refused(call text, state text, what text) returns void language plpgsql as $$
begin
  execute call;
  raise exception using errcode = 'ZZ001', message = 'allowed'; -- its own code, so it can't pass for the refusal
exception when others then
  if sqlstate = state then raise notice 'ok: %', what; else raise exception 'FAILED: % (got %: %)', what, sqlstate, sqlerrm; end if;
end $$;
grant usage on schema t to authenticated, anon, service_role;
grant execute on all functions in schema t to authenticated, anon, service_role;

-- Ben's own signed results (seed.sql): m1 public, m3 private. An interview about each, plus a few that must never show.
create function t.interview(k text, mid text, confidential boolean, res text) returns uuid language plpgsql as $$
declare i uuid;
begin
  insert into public.interviews (origin, owner_id, title, field, described_only, state, result, reported_at)
    values ('self_started', current_setting('t.ben')::uuid, 'Interview ' || k, 'mechanical', confidential, 'reported', res, now()) returning id into i;
  insert into public.interview_artifacts (interview_id, kind, milestone_id, body) values (i, 'milestone', mid, 'PRIVATE FILE ' || k);
  insert into public.interview_turns (interview_id, seq, speaker, kind, body) values
    (i, 1, 'torch', 'intro', 'Hi'), (i, 2, 'torch', 'question', 'Q-clear'), (i, 3, 'person', 'answer', 'A-clear ' || k),
    (i, 4, 'torch', 'question', 'Q-unclear'), (i, 5, 'person', 'answer', 'A-UNCLEAR ' || k),
    (i, 6, 'torch', 'question', 'Q-dropped'), (i, 7, 'person', 'answer', 'A-DROPPED ' || k),
    (i, 8, 'torch', 'question', 'Q-both'), (i, 9, 'person', 'answer', 'A-BOTH ' || k);
  insert into public.interview_findings (interview_id, kind, claim, turn_seqs, kept) values
    (i, 'finding', 'Clear.', '[2, 3]', true), (i, 'doubt', 'Unclear.', '[5]', true), (i, 'finding', 'Dropped.', '[7]', false),
    (i, 'finding', 'Half.', '[9]', true), (i, 'doubt', 'Half unclear.', '[9]', true);
  perform set_config('t.' || k, i::text, false);
  return i;
end $$;
select t.interview('one', 'm1', false, 'partly_confirmed'), t.interview('hid', 'm3', false, 'holds_up'),
       t.interview('conf', 'm1', true, 'holds_up'), t.interview('bad', 'm1', false, 'not_confirmed'), t.interview('two', 'm1', false, 'holds_up');

select t.as_(''); set local role anon;
select t.ok(public.public_verify('m1') -> 'explained' = 'null'::jsonb, 'nothing shows until the member picks it');
select t.refused($$select public.show_on_proof(current_setting('t.one')::uuid, '{3}')$$, '42501', 'signed out can''t show answers');
select t.refused($$select * from public.showable_answers(current_setting('t.one')::uuid)$$, '42501', 'or read them');
select t.refused($$select * from public.signer_facts('m3')$$, '42501', 'or ask about a private result''s signer');
select t.refused($$select * from public.proof_answers$$, '42501', 'or read the table');
reset role;

select t.as_('maya'); set local role authenticated;
select t.refused($$select public.show_on_proof(current_setting('t.one')::uuid, '{3}')$$, '42501', 'another member can''t show them');
select t.ok(public.proof_choices(current_setting('t.one')::uuid) is null, 'or see the choices');
reset role;

select t.as_('ben'); set local role authenticated;
select t.ok(jsonb_array_length(public.proof_choices(current_setting('t.one')::uuid) -> 'answers') = 1
  and public.proof_choices(current_setting('t.one')::uuid) #>> '{answers,0,q}' = 'Q-clear', 'the only choice is the answer that was clear, with its question');
select t.refused($$select public.show_on_proof(current_setting('t.one')::uuid, '{3,5}')$$, 'P0001', 'an unclear answer is refused');
select t.refused($$select public.show_on_proof(current_setting('t.one')::uuid, '{7}')$$, 'P0001', 'and one whose finding was dropped');
select t.refused($$select public.show_on_proof(current_setting('t.one')::uuid, '{9}')$$, 'P0001', 'and one a doubt cites too');
select t.refused($$select public.show_on_proof(current_setting('t.one')::uuid, '{2}')$$, 'P0001', 'and Torch''s own words');
select t.refused($$select public.show_on_proof(current_setting('t.conf')::uuid, '{3}')$$, 'P0001', 'confidential work never shows');
select t.refused($$select public.show_on_proof(current_setting('t.bad')::uuid, '{3}')$$, 'P0001', 'nor an interview that wasn''t clear');
select t.refused($$select public.show_on_proof(current_setting('t.hid')::uuid, '{3}')$$, 'P0001', 'nor one about a private result');
select t.ok(public.show_on_proof(current_setting('t.one')::uuid, '{3,3}') = 'm1', 'their own clear answer shows');
reset role;

select t.as_(''); set local role anon;
select t.ok(public.public_verify('m1') #>> '{explained,answers,0,a}' = 'A-clear one' and jsonb_array_length(public.public_verify('m1') #> '{explained,answers}') = 1, 'the page has the question and the answer');
select t.ok(public.public_verify('m1')::text !~ 'UNCLEAR|DROPPED|BOTH|PRIVATE FILE|partly|doubt', 'and no hint of the rest');
reset role;

select t.as_('ben'); set local role authenticated;
select t.ok((public.proof_choices(current_setting('t.two')::uuid) ->> 'replaces')::boolean, 'a second interview says it replaces the first');
select public.show_on_proof(current_setting('t.two')::uuid, '{3}');
select t.ok(public.public_verify('m1') #>> '{explained,answers,0,a}' = 'A-clear two', 'and does');
select t.ok(public.show_on_proof(current_setting('t.one')::uuid, '{}') is null and public.public_verify('m1') -> 'explained' <> 'null'::jsonb, 'taking off one that isn''t on changes nothing');
reset role;

-- It follows the result and the interview: judged again, made private, revoked or deleted, the answers go.
update public.interviews set result = 'not_confirmed' where id = current_setting('t.two')::uuid;
select t.ok(public.public_verify('m1') -> 'explained' = 'null'::jsonb, 'judged again as unclear, they stop showing');
update public.interviews set result = 'holds_up' where id = current_setting('t.two')::uuid;
set local session_replication_role = replica;
update public.milestones set private = true where id = 'm1';
select t.ok(public.public_verify('m1') is null, 'a private result has no page');
update public.milestones set private = false, status = 'revoked', revoked_reason = 'x' where id = 'm1';
select t.ok(public.public_verify('m1') -> 'explained' = 'null'::jsonb and public.public_verify('m1') -> 'signer_facts' = 'null'::jsonb, 'a revoked one shows neither answers nor facts');
update public.milestones set status = 'verified', revoked_reason = '' where id = 'm1';
set local session_replication_role = origin;
select t.as_('ben'); set local role authenticated;
select public.delete_my_interview(current_setting('t.two')::uuid);
select t.ok(public.public_verify('m1') -> 'explained' = 'null'::jsonb, 'deleting the interview takes them off');
reset role;

-- A company's interview, even one kept in the member's account.
insert into public.organizations (id, type, name, domain, verification_status) values ('pp-acme', 'company', 'Proof Test Company', 'acme-pp.test', 'verified');
insert into public.roles (org_id, title, field, skills) values ('pp-acme', 'Engineer', 'mechanical', '["CAD"]') returning id as role \gset
update public.interviews set origin = 'invited', org_id = 'pp-acme', role_id = :'role'::uuid, email = 'ben@forge.test', candidate_id = :'ben'::uuid, owner_id = null where id = current_setting('t.one')::uuid;
select t.as_('ben'); set local role authenticated;
select t.refused($$select public.show_on_proof(current_setting('t.one')::uuid, '{3}')$$, '42501', 'a company''s interview never goes public');
reset role;

-- ---------- The signer ----------
set local session_replication_role = replica;
insert into public.projects (id, owner_id, title, summary, private) values ('pp-ben', :'ben', 'His', 'x', false);
insert into public.milestones (id, project_id, owner_id, title, status, reviewer_id, reviewer_name, reviewed_at, private) values
  ('pp-0', 'pp-ben', :'ben', 'Signed by Maya', 'verified', :'maya', 'Maya', now(), false);
set local session_replication_role = origin;
select t.ok(public.signer_facts('pp-0') ->> 'address' is null and (public.signer_facts('pp-0') ->> 'swapped')::boolean = false, 'a club officer: no address, nobody swapped');
select (public.signer_facts('pp-0') ->> 'people')::int as before \gset
set local session_replication_role = replica;
insert into public.projects (id, owner_id, title, summary, private) values ('pp-open', :'josh', 'Open', 'x', false), ('pp-shut', :'maya', 'Shut', 'x', true), ('pp-maya', :'maya', 'Hers', 'x', false);
insert into public.milestones (id, project_id, owner_id, title, status, reviewer_id, reviewer_name, reviewed_at, private) values
  ('pp-1', 'pp-open', :'josh', 'Signed by Maya', 'verified', :'maya', 'Maya', now(), false);
select t.ok((public.signer_facts('pp-0') ->> 'people')::int = :before + 1, 'another person''s public work counts');
update public.milestones set private = true where id = 'pp-1';
select t.ok((public.signer_facts('pp-0') ->> 'people')::int = :before, 'private work never does');
insert into public.milestones (id, project_id, owner_id, title, status, reviewer_id, reviewer_name, reviewed_at, private) values
  ('pp-2', 'pp-shut', :'maya', 'Ben signed this, in private', 'verified', :'ben', 'Ben', now(), false);
select t.ok(not (public.signer_facts('pp-0') ->> 'swapped')::boolean, 'a swap on a private project stays private');
insert into public.milestones (id, project_id, owner_id, title, status, reviewer_name, vouched_by, reviewed_at, private) values
  ('pp-3', 'pp-maya', :'maya', 'Ben signed this by email', 'verified', 'Ben', 'Ben · gmail.com (personal email)', now(), false);
insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash, state, voucher_name, answered_at)
  values ('pp-3', :'maya', 'Ben@Forge.test', 'other', repeat('e', 64), 'vouched', 'Ben', now());
select t.ok((public.signer_facts('pp-0') ->> 'swapped')::boolean and (public.signer_facts('pp-3') ->> 'swapped')::boolean, 'two people who signed each other''s public work: both pages say so, however they signed');
select t.ok(public.signer_facts('pp-3') ->> 'address' = 'personal' and public.public_verify('pp-3')::text !~* 'ben@forge', 'the address''s kind, never the address');
set local session_replication_role = origin;

-- ---------- Photos and videos ----------
set local session_replication_role = replica;
insert into public.milestones (id, project_id, owner_id, title, evidence, status, reviewer_id, reviewer_name, reviewed_at, private, evidence_items) values
  ('pp-pic', 'pp-ben', :'ben', 'Filmed', 'https://x.supabase.co/storage/v1/object/public/media/' || :'ben' || '/setup.webp', 'verified', :'maya', 'Maya', now(), false,
   jsonb_build_array(jsonb_build_object('type', 'video', 'path', :'ben' || '/run.mp4', 'poster', :'ben' || '/run.webp', 'public', true),
                     jsonb_build_object('type', 'video', 'path', :'ben' || '/two.mp4', 'poster', :'maya' || '/hers.webp', 'public', true),
                     jsonb_build_object('type', 'video', 'path', :'ben' || '/signer-only.mp4'), jsonb_build_object('type', 'file', 'path', :'ben' || '/a.pdf'))),
  ('pp-wait', 'pp-ben', :'ben', 'Not signed yet', '', 'pending', null, '', null, false, jsonb_build_array(jsonb_build_object('type', 'image', 'path', :'ben' || '/wait.png')));
set local session_replication_role = origin;
select public.public_verify('pp-pic') as pic \gset
select t.ok(:'pic'::jsonb->'evidence' = jsonb_build_array(jsonb_build_object('type', 'video', 'path', :'ben' || '/run.mp4', 'poster', :'ben' || '/run.webp'), jsonb_build_object('type', 'video', 'path', :'ben' || '/two.mp4')),
  'a video shows with its cover; a cover from someone else''s folder doesn''t');
select t.ok((:'pic'::jsonb->>'kept_private')::int = 2 and position('signer-only' in :'pic') = 0, 'a file, and a video added for the signer only, are counted and never shown');
select t.ok(public.media_is_signed(:'ben' || '/run.mp4') and public.media_is_signed(:'ben' || '/run.webp') and public.media_is_signed(:'ben' || '/setup.webp'), 'a video, its cover and a setup photo on signed work are locked');
select t.ok(not public.media_is_signed(:'ben' || '/wait.png') and not public.media_is_signed(:'ben' || '/other.png') and not public.media_is_signed('/run.mp4') and not public.media_is_signed(:'maya' || '/run.mp4'), 'anything not on signed work isn''t');

rollback;
\echo 'proof-page tests: all passed'
