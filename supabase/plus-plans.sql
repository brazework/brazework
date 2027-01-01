-- Step 142, 2026-12-31. What a Plus plan needs to be managed: when it renews or ends, whether a payment failed, and Stripe's
-- customer, so the member can open their receipts, change a card or cancel. Only the Stripe webhook writes it (service key).
-- A failed payment keeps Plus for a week while Stripe tries again. Safe to run again.

alter table public.member_plans add column if not exists customer_ref text not null default '';
alter table public.member_plans add column if not exists ends_at timestamptz;      -- set when they've canceled: Plus until then
alter table public.member_plans add column if not exists grace_until timestamptz;  -- set when a payment failed: Plus until then
alter table public.member_plans add column if not exists price_cents integer;
alter table public.member_plans add column if not exists every text;               -- 'month' or 'year'
alter table public.member_plans drop constraint if exists member_plans_refs_ok;
alter table public.member_plans add constraint member_plans_refs_ok check (char_length(customer_ref) <= 200 and (every is null or every in ('month', 'year')) and (price_cents is null or price_cents between 0 and 1000000));
alter table public.member_plans drop constraint if exists member_plans_status_check;
alter table public.member_plans add constraint member_plans_status_check check (status in ('active', 'past_due', 'canceled'));
create index if not exists member_plans_customer on public.member_plans (customer_ref) where customer_ref <> '';

create or replace function public.has_plus() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.member_plans where user_id = auth.uid() and (
    -- Two days past the renewal date covers a payment Stripe is still taking.
    (status = 'active' and (current_period_end is null or current_period_end + interval '2 days' > now()) and (ends_at is null or ends_at > now()))
    or (status = 'past_due' and grace_until > now())))
$$;
revoke execute on function public.has_plus() from public, anon;
grant execute on function public.has_plus() to authenticated;
create or replace function public.plus_plans_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
revoke execute on function public.plus_plans_ready() from public, anon;
grant execute on function public.plus_plans_ready() to authenticated;
