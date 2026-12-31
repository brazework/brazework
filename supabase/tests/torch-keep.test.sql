-- Tests for supabase/torch-keep.sql: a candidate keeps their card by a confirmed address or by the emailed
-- link, once and for one account; they never get the brief, and the company keeps it when they leave.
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

insert into public.organizations (id, type, name, domain, verification_status) values ('tk-acme', 'company', 'Keep Test Company', 'acme-tk.test', 'verified');
insert into public.organization_admins (org_id, uid) values ('tk-acme', :'maya');

select t.as_('maya'); set local role authenticated;
select public.create_role('tk-acme', 'Test Engineer', 'electrical', '["Test fixtures"]') as r1 \gset
select public.send_role_invite(:'r1'::uuid, 'Ben@Forge.test') as i1 \gset
select public.send_role_invite(:'r1'::uuid, 'other@example.com') as i2 \gset
select public.send_role_invite(:'r1'::uuid, 'josh@forge.test') as i3 \gset
select set_config('t.i1', :'i1', false), set_config('t.i2', :'i2', false);
reset role;
set local role service_role;
select public.arm_interview(:'i1'::uuid, repeat('a', 64)), public.arm_interview(:'i2'::uuid, repeat('b', 64)), public.arm_interview(:'i3'::uuid, repeat('c', 64));
reset role;

select t.as_('ben'); set local role authenticated;
select t.ok(public.claim_my_cards() = 0 and public.claim_card(repeat('a', 64)) is null, 'nothing to keep before the card is made');
reset role;

update public.interviews set state = 'submitted', title = 'Fixture board', submitted_at = now() where id in (:'i1'::uuid, :'i2'::uuid, :'i3'::uuid);
set local role service_role;
select public.record_interview_result(x, 'partly_confirmed', '{"summary": "SECRET", "brief": {"questions": [{"ask": "SECRET one?", "kind": "problem"}, {"ask": "SECRET two?", "kind": "measure"}]}}', '{"headline": "Fixture board"}')
  from unnest(array[:'i1'::uuid, :'i2'::uuid, :'i3'::uuid]) x;
reset role;

update auth.users set email_confirmed_at = null where id = :'josh'::uuid;
select t.as_('josh'); set local role authenticated;
select t.ok(public.claim_my_cards() = 0 and (select count(*) = 0 from public.my_interviews() where company = 'Keep Test Company'), 'an address nobody confirmed gets nothing');
reset role;

select t.as_('ben'); set local role authenticated;
select t.refused($$select public.share_my_receipt(current_setting('t.i1')::uuid, 'hire@globex.com', repeat('d', 64))$$, 'P0001', 'not theirs to share yet');
select t.ok(public.claim_my_cards() = 1, 'a confirmed address brings the card in, whatever its capitals');
select t.ok(public.claim_my_cards() = 0, 'once');
select t.ok((select count(*) = 1 from public.my_interviews() where company = 'Keep Test Company' and origin = 'invited'), 'it''s in their list with the company''s name');
select t.ok(public.my_interview(:'i1'::uuid)::text not like '%SECRET%' and public.my_interview(:'i1'::uuid) ->> 'company' = 'Keep Test Company', 'their copy never carries the brief');
select t.refused($$select public.org_interview(current_setting('t.i1')::uuid)$$, '42501', 'and they can''t open the company''s');
select t.refused($$select public.brief_marks(current_setting('t.i1')::uuid)$$, '42501', 'or its marks');
select t.refused($$select public.delete_my_interview(current_setting('t.i1')::uuid)$$, '42501', 'or delete the company''s brief');
select t.ok(public.claim_card(repeat('b', 64)) = :'i2'::uuid, 'the emailed link works for another address');
select public.share_my_receipt(:'i1'::uuid, 'hire@globex.com', repeat('d', 64)) as s1 \gset
select t.ok(jsonb_array_length(public.my_interview(:'i1'::uuid) -> 'shares') = 1, 'they can send the card on');
reset role;

-- A card lists only what was explained clearly: a company it's sent to can't fetch the result or a count, and
-- the company that asked still has everything. With nothing explained clearly there's no card.
update public.interview_receipts set body = body || '{"result": "partly_confirmed", "result_label": "Partly explained", "explained": {"yes": 2, "of": 3}, "confirmed": ["They sized the board."]}' where interview_id = :'i1'::uuid;
select t.as_('ben'); set local role authenticated;
select public.share_my_receipt(:'i1'::uuid, 'lead@acme-tk.test', repeat('e', 64)) as s2 \gset
reset role;
select t.as_('maya'); set local role authenticated;
select t.ok((select count(*) = 1 and bool_and(result is null and receipt::text like '%sized the board%' and receipt::text !~* 'partly|"yes"') from public.org_shared_receipts('tk-acme')), 'a company that gets the card can''t fetch what was unclear');
select t.ok(public.org_interview(:'i1'::uuid)::text like '%partly_confirmed%' and public.org_interview(:'i1'::uuid)::text like '%SECRET one%', 'the company that asked still has the whole brief');
reset role;
update public.interviews set result = 'not_confirmed' where id = :'i1'::uuid;
select t.as_('ben'); set local role authenticated;
select t.refused($$select public.share_my_receipt(current_setting('t.i1')::uuid, 'hire@globex.com', repeat('f', 64))$$, 'P0001', 'nothing clear means no card to send');
reset role;
update public.interviews set candidate_id = null where id = :'i1'::uuid;
select t.as_('ben'); set local role authenticated;
select t.ok(public.claim_my_cards() = 0 and public.claim_card(repeat('a', 64)) is null, 'and none to keep');
reset role;
select t.as_('maya'); set local role authenticated;
select t.ok((select count(*) = 0 from public.org_shared_receipts('tk-acme')), 'one sent earlier leaves the other company''s list');
reset role;
update public.interviews set result = 'partly_confirmed', candidate_id = :'ben'::uuid where id = :'i1'::uuid;
update public.receipt_shares set revoked_at = now() where id = :'s2'::uuid;

select t.as_('maya'); set local role authenticated;
select t.ok(public.claim_card(repeat('b', 64)) is null and public.my_interview(:'i2'::uuid) is null, 'one account per card');
select t.ok(public.org_interview(:'i1'::uuid)::text not like '%candidate%', 'the company isn''t told they have an account');
select t.refused($$select public.leave_card(current_setting('t.i1')::uuid)$$, '42501', 'nobody else can take it out');
reset role;

select t.as_('ben'); set local role authenticated;
select public.leave_card(:'i1'::uuid);
select t.ok(public.my_interview(:'i1'::uuid) is null and public.claim_my_cards() = 0, 'taken out, it stays out');
reset role;
select t.ok((select revoked_at is not null from public.receipt_shares where id = :'s1'::uuid), 'and links they made go off');
select t.as_('maya'); set local role authenticated;
select t.ok((public.org_interview(:'i1'::uuid) -> 'report' -> 'brief') is not null, 'the company still has its brief');
reset role;
select t.as_(''); set local role anon;
select t.refused($$select public.claim_card(repeat('a', 64))$$, '42501', 'signed out, nothing');
select t.ok(public.torch_keep_ready(), 'the flag answers signed out');
reset role;

rollback;
\echo 'torch-keep tests: all passed'
