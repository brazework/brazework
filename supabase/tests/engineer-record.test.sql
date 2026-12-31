-- Tests for supabase/engineer-record.sql (Linear BRA-150): an engineer logs a claim with a private
-- promotion entry, asks a lead at a work address to sign it, the lead signs with the Safe Harbor box
-- from a link without an account, the signature carries a tamper check that breaks when the claim is
-- edited, share links open and close, and a company's search never shows people at that company.
-- Runs in one transaction; rolls back.
\set QUIET on
begin;

select id as ben from auth.users where email = 'ben@forge.test' \gset
select id as maya from auth.users where email = 'maya@forge.test' \gset
select id as josh from auth.users where email = 'josh@forge.test' \gset
select set_config('t.ben', :'ben', false), set_config('t.maya', :'maya', false), set_config('t.josh', :'josh', false);

create schema t;
create function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function t.as_(who text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', case when who = '' then '' else current_setting('t.' || who) end, true); end $$;
create function t.refused(call text, state text, what text) returns void language plpgsql as $$
begin
  execute call;
  raise exception 'FAILED: % (it was allowed)', what;
exception when others then
  if sqlstate = state then raise notice 'ok: %', what; else raise exception 'FAILED: % (got %: %)', what, sqlstate, sqlerrm; end if;
end $$;
grant usage on schema t to authenticated, anon, service_role;
grant execute on all functions in schema t to authenticated, anon, service_role;

-- 1. Ben logs his week: a draft, private, with an encrypted promotion entry only he can read.
select t.as_('ben'); set local role authenticated;
select public.log_week('Bracket redesign for the gimbal mount', 'Cut bracket weight 18% and passed qualification at 1.5x design load.',
  array['FEA', 'SolidWorks', 'Qualification testing'], '[{"label": "Weight", "change": "-18%"}]'::jsonb, 'v1:ciphertext-stand-in') as m1 \gset
select public.log_week('Thermal test campaign', 'Ran a 6-cycle thermal-vac campaign on a flight unit with zero anomalies.',
  array['Thermal testing'], '[]'::jsonb, '') as m2 \gset
select t.ok((select status = 'draft' and private from public.milestones where id = :'m1'), 'a logged week is a private draft');
select t.ok((select count(*) = 1 from public.milestone_private_notes where milestone_id = :'m1'), 'Ben reads his own promotion entry');
select t.refused($$select public.log_week('x', 'See https://git.internal/repo for details on this', '{}', '[]', '')$$, 'P0001', 'a claim with a link is refused');
select t.refused($$select public.log_week('x', 'Changed the retry loop { if (x) retry(); } to back off', '{}', '[]', '')$$, 'P0001', 'a claim with code is refused');
select t.refused($$insert into public.milestone_private_notes (milestone_id, owner_id, notes_enc) values ('nope', auth.uid(), 'x')$$, '42501', 'nobody writes notes directly');
reset role;
select t.as_('maya'); set local role authenticated;
select t.ok((select count(*) = 0 from public.milestone_private_notes where milestone_id = :'m1'), 'Maya can''t read Ben''s promotion entry');
select t.refused(format('select public.save_claim(%L, %L, %L, true)', :'m1', 'Maya rewrites Ben''s claim entirely here', '{}'), '42501', 'only the owner edits a claim');
reset role;

-- 2. Asking: only a work or school address that isn't his.
select t.as_('ben'); set local role authenticated;
select t.refused(format('select public.ask_claim_signature(%L, %L, %L, %L)', :'m1', 'priya.lead@gmail.com', 'manager', repeat('a', 64)), 'P0001', 'Gmail can''t sign');
select t.refused(format('select public.ask_claim_signature(%L, %L, %L, %L)', :'m1', 'ben@forge.test', 'manager', repeat('a', 64)), 'P0001', 'his own address can''t sign');
select t.refused(format('select public.ask_claim_signature(%L, %L, %L, %L)', :'m1', 'ben.cho@northwind-aero.test', 'manager', repeat('a', 64)), 'P0001', 'an address with his name can''t sign');
select t.refused(format('select public.ask_claim_signature(%L, %L, %L, %L)', :'m1', 'bcho2@northwind-aero.test', 'manager', repeat('a', 64)), 'P0001', 'nor his initial and surname');
select public.ask_claim_signature(:'m1', 'priya@northwind-aero.test', 'manager', repeat('a', 64)) as ask1 \gset
select public.ask_claim_signature(:'m2', 'priya@northwind-aero.test', 'manager', repeat('b', 64)) as ask2 \gset
select t.ok((select public.my_work_record()->0->>'status' in ('pending_signature', 'draft')), 'his record lists it');
reset role;
select t.ok((select status = 'pending' from public.milestones where id = :'m1'), 'asking makes it pending');

-- The server arms both asks with links Ben never sees.
set local role service_role;
select t.ok(public.arm_class_ask('vouch', :ask1, repeat('1', 64)), 'the server arms the first ask');
select t.ok(public.arm_class_ask('vouch', :ask2, repeat('2', 64)), 'and the second');
reset role;

-- 3. The signer, signed out: sees the claim, never the title; signs only with the Safe Harbor box.
select t.as_(''); set local role anon;
select t.ok(public.claim_preview(repeat('1', 64))->>'claim' like 'Cut bracket weight 18%', 'the signer sees the claim');
select t.ok(public.claim_preview(repeat('1', 64))::text not like '%gimbal%', 'and never the private title');
select t.ok(public.claim_preview(repeat('9', 64)) is null, 'a made-up link shows nothing');
select t.refused($$select public.sign_claim(repeat('1', 64), 'Priya Shah', 'Engineering Manager', false, null)$$, 'P0001', 'no signature without the Safe Harbor box');
select public.sign_claim(repeat('1', 64), 'Priya Shah', 'Engineering Manager', true, repeat('c', 64)) as signed \gset
select t.ok((:'signed'::jsonb)->>'hash' ~ '^[0-9a-f]{64}$', 'signing returns the tamper-check hash');
select t.refused($$select public.sign_claim(repeat('1', 64), 'Priya Shah', 'Engineering Manager', true, null)$$, 'P0001', 'a link signs once');
-- Ask for changes on the second.
select public.claim_changes(repeat('2', 64), 'Please drop "flight unit"; say "a spacecraft component".');
reset role;
select t.ok((select status = 'verified' from public.milestones where id = :'m1'), 'the claim is signed');
select t.ok((select signer_domain = 'northwind-aero.test' and signer_kind = 'work' and safe_harbor and ip_hash = repeat('c', 64)
            from public.attestations where milestone_id = :'m1' and archived_at is null), 'the attestation names the domain, kind and Safe Harbor');

select t.as_('ben'); set local role authenticated;
select t.ok((select (r->'signer'->>'valid')::boolean from jsonb_array_elements(public.my_work_record()) r where r->>'id' = :'m1'), 'the check holds');
select t.ok((select r->>'status' = 'disputed' and r->>'change_note' like 'Please drop%' from jsonb_array_elements(public.my_work_record()) r where r->>'id' = :'m2'),
  'a request for changes reaches Ben with its note');

-- 4. Sharing a link, before any edit.
select public.create_share_link('Sent to Acme hiring', 30) as slug \gset
select public.create_share_link('Old link', 30) as slug2 \gset
reset role;
select t.as_(''); set local role anon;
select t.ok(public.open_share_link(:'slug')->>'state' = 'active', 'an open link shows the record');
select t.ok(jsonb_array_length(public.open_share_link(:'slug')->'claims') = 1, 'with only the signed claim');
select t.ok((public.open_share_link(:'slug')->'claims'->0->'signer'->>'valid')::boolean, 'and its check, valid');
select t.ok(public.open_share_link('not-a-real-slug')->>'state' = 'inactive', 'a made-up link shows nothing');
reset role;
select t.ok((select view_count >= 3 from public.share_links where slug_hash = encode(sha256(convert_to(:'slug', 'UTF8')), 'hex')), 'views are counted');
select t.ok(exists (select 1 from public.notifications where user_id = :'ben' and kind = 'company_view'), 'Ben is told his link was opened');
update public.share_links set expires_at = now() - interval '1 minute' where slug_hash = encode(sha256(convert_to(:'slug2', 'UTF8')), 'hex');
select t.as_('ben'); set local role authenticated;
select public.revoke_share_link((select (l->>'id')::uuid from jsonb_array_elements(public.my_share_links()) l where l->>'label' = 'Sent to Acme hiring'));
reset role;
select t.as_(''); set local role anon;
select t.ok(public.open_share_link(:'slug')->>'state' = 'inactive', 'a revoked link shows nothing');
select t.ok(public.open_share_link(:'slug2')->>'state' = 'inactive', 'nor an expired one');
reset role;

-- 5. Company search: Maya runs Acme (verified). Only open-to-work, non-stealth people, never Acme's own.
insert into public.organizations (id, type, name, domain, verification_status) values ('org-acme-t', 'company', 'Acme Hiring', 'acme.test', 'verified');
insert into public.organization_admins (org_id, uid) values ('org-acme-t', :'maya');
select t.as_('maya'); set local role authenticated;
select t.ok(not exists (select 1 from jsonb_array_elements(public.employer_search('', '', '', 1)) e where e->>'name' like 'Ben%'), 'stealth engineers aren''t listed');
reset role;
select t.as_('ben'); set local role authenticated;
select public.set_work_profile('engineer', 'northwind-aero.test', true, false);
reset role;
select t.as_('maya'); set local role authenticated;
select t.ok(exists (select 1 from jsonb_array_elements(public.employer_search('fea', '', '', 1)) e where e->>'name' like 'Ben%'), 'an open-to-work engineer is found by a signed skill');
select t.ok(exists (select 1 from jsonb_array_elements(public.employer_search('', 'northwind-aero.test', 'engineer', 1)) e where e->>'name' like 'Ben%'), 'and by the signer''s domain and stage');
select t.ok(not exists (select 1 from jsonb_array_elements(public.employer_search('', '', '', 2)) e where e->>'name' like 'Ben%'), 'a higher signed count filters him out');
reset role;
select t.as_('ben'); set local role authenticated;
select public.set_work_profile('engineer', 'acme.test', true, false);
reset role;
select t.as_('maya'); set local role authenticated;
select t.ok(not exists (select 1 from jsonb_array_elements(public.employer_search('', '', '', 1)) e where e->>'name' like 'Ben%'), 'his current employer never sees him');
reset role;
select t.as_('josh'); set local role authenticated;
select t.refused($$select public.employer_search('', '', '', 1)$$, '42501', 'search is for verified companies only');
reset role;

-- 5b. Sign now, show later: Ben seals his signed claim. Companies see the outline, never the words.
select t.as_('ben'); set local role authenticated;
select public.set_work_profile('engineer', 'northwind-aero.test', true, false);
select public.set_claim_seal(:'m1', true, current_date + 60, 'Confidential structural redesign for flight hardware', false);
select t.refused(format($$select public.set_claim_seal(%L, true, null, 'See https://wiki.internal/halcyon', false)$$, :'m1'), 'P0001', 'an outline with a link is refused');
select t.refused(format($$select public.set_claim_seal(%L, true, current_date - 1, 'Confidential structural redesign', false)$$, :'m1'), 'P0001', 'a release date in the past is refused');
select t.refused(format($$select public.set_claim_seal(%L, true, (current_date + interval '3 years')::date, 'Confidential structural redesign', false)$$, :'m1'), 'P0001', 'a release date more than two years out is refused');
select t.ok((select (e->'seal'->>'on')::boolean from jsonb_array_elements(public.my_work_record()) e where e->>'id' = :'m1'), 'Ben sees his claim as sealed');
reset role;
select t.as_('maya'); set local role authenticated;
select t.refused(format($$select public.set_claim_seal(%L, false, null, '', false)$$, :'m1'), '42501', 'nobody else unseals it');
select t.ok(exists (select 1 from jsonb_array_elements(public.employer_search('fea', '', '', 1)) e where e->>'name' like 'Ben%'), 'a sealed claim still counts by its skills');
select t.ok(not exists (select 1 from jsonb_array_elements(public.employer_search('bracket', '', '', 1)) e where e->>'name' like 'Ben%'), 'but never by its words');
select t.ok(not exists (select 1 from jsonb_array_elements(public.employer_search('', 'northwind-aero.test', '', 1)) e where e->>'name' like 'Ben%'), 'nor by the signer''s company');
reset role;
select t.ok((public.signed_claims_of(:'ben')->0->>'sealed')::boolean, 'the shared record marks it sealed');
select t.ok(public.signed_claims_of(:'ben')->0->>'claim' is null and public.signed_claims_of(:'ben')->0->>'achieved_on' is null, 'without the claim or its exact date');
select t.ok(public.signed_claims_of(:'ben')->0->'signer'->>'domain' is null and public.signed_claims_of(:'ben')->0->'signer'->>'title' = '', 'nor the signer''s company or title');
select t.ok((public.signed_claims_of(:'ben')->0->'signer'->>'valid')::boolean, 'sealing leaves the signature valid');
update public.milestones set release_on = current_date where id = :'m1';
select t.ok(not (public.signed_claims_of(:'ben')->0->>'sealed')::boolean, 'it opens by itself on its release date');
select t.as_('ben'); set local role authenticated;
select public.set_claim_seal(:'m1', true, current_date + 30, 'Controlled program test work', true);
reset role;
select t.ok((select release_on is null and export_controlled from public.milestones where id = :'m1'), 'an export-controlled claim gets no release date');
select t.as_('ben'); set local role authenticated;
select t.refused(format($$select public.set_claim_seal(%L, false, null, '', false)$$, :'m1'), 'P0001', 'and is released only once confirmed cleared');
select public.set_claim_seal(:'m1', false, null, '', false, true);
select t.ok(not (select (e->'seal'->>'on')::boolean from jsonb_array_elements(public.my_work_record()) e where e->>'id' = :'m1'), 'Ben releases it by hand');
select public.set_work_profile('engineer', 'acme.test', true, false);
reset role;

-- 6. Editing a signed claim voids the signature.
select t.as_('ben'); set local role authenticated;
select t.ok(public.save_claim(:'m1', 'Cut bracket weight 20% and passed qualification at 1.5x design load.', array['FEA', 'SolidWorks', 'Qualification testing'], true) = 'invalidated',
  'editing a signed claim voids its signature');
reset role;
select t.ok((select status = 'draft' and vouched_by = '' from public.milestones where id = :'m1'), 'the milestone is unsigned again');
select t.ok((select archived_reason = 'edited' from public.attestations where milestone_id = :'m1'), 'the old attestation is kept, marked edited');
select t.ok(public.attestation_public(:'m1') is null, 'and no badge shows');

-- 7. Your own work settings, read through my_work_profile; the employer domain stays private.
select t.as_('ben'); set local role authenticated;
select t.ok((public.my_work_profile()->>'current_employer_domain') = 'acme.test', 'you read your own work settings');
select t.refused($$select current_employer_domain from public.profiles limit 1$$, '42501', 'no one reads the employer domain off profiles');
reset role;
select t.as_(''); set local role anon;
select t.refused($$select public.my_work_profile()$$, '42501', 'signed out, there is nothing to read');
reset role;

-- 8. The key is nobody's to read.
set local role service_role;
select t.refused($$select key from public.attestation_keys$$, '42501', 'not even the service role reads the key');
reset role;

select 'engineer-record tests: all passed';
rollback;
