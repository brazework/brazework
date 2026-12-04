-- Signatures that may be self-made (Linear BRA-58). Read-only: it changes nothing, and runs in a
-- read-only transaction so it can't. Before step 120 (vouch-links.sql), anyone signed in could call
-- request_vouch() directly with a link of their own and sign their own milestone as the person they
-- named. This lists every signature given by email link with the signs of that, for a person to judge.
-- Bring the list to Josh; change nothing without his yes.
--
-- The strongest check isn't here: an ask the server made was emailed, so a signature whose ask has no
-- email in the email provider's log (Resend → Emails, to that address, near asked_at) wasn't sent by
-- Brazework. Check the flagged rows there.
--
-- A founder pastes this into Supabase → SQL Editor and runs it, as with the other maintenance checks.
-- Run it once when step 120 lands, and again 14 days later: asks still open when it ran were armed
-- (they had been emailed), so one a member made with a link of their own stays signable until it
-- expires, 14 days after it was asked.
-- The result names members and the people who signed for them (FERPA): send it to Josh directly.
-- Never paste it into an issue, a pull request, a commit, a chat or a file.
begin transaction read only;

select v.id as ask,
       v.milestone_id,
       btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')) as member,
       v.voucher_name as signed_by,
       v.relationship,
       split_part(v.email, '@', 2) as signer_domain,
       split_part(u.email, '@', 2) as member_domain,
       v.created_at as asked_at,
       round(extract(epoch from (v.answered_at - v.created_at)) / 60.0, 1) as minutes_to_sign,
       -- The signs: each is a reason to look, none is proof.
       lower(regexp_replace(v.voucher_name, '[^a-zA-Z]', '', 'g')) like '%' || lower(regexp_replace(coalesce(p.first_name, ''), '[^a-zA-Z]', '', 'g')) || '%'
         and coalesce(p.first_name, '') <> '' as name_matches_member,
       split_part(v.email, '@', 2) = split_part(u.email, '@', 2) as same_domain_as_member,
       v.answered_at - v.created_at < interval '10 minutes' as signed_within_10_minutes,
       (select count(*) from public.milestone_vouches w where lower(w.email) = lower(v.email) and w.requested_by = v.requested_by and w.state = 'vouched') as signatures_from_this_address
  from public.milestone_vouches v
  join public.profiles p on p.id = v.requested_by
  left join auth.users u on u.id = v.requested_by
 where v.state = 'vouched' and v.relationship <> 'sponsor'
 order by (lower(regexp_replace(v.voucher_name, '[^a-zA-Z]', '', 'g')) like '%' || lower(regexp_replace(coalesce(p.first_name, ''), '[^a-zA-Z]', '', 'g')) || '%' and coalesce(p.first_name, '') <> '')::int
          + (split_part(v.email, '@', 2) = split_part(u.email, '@', 2))::int
          + (v.answered_at - v.created_at < interval '10 minutes')::int desc,
          v.answered_at desc;

rollback;
