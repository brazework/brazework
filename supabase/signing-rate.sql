-- Signing rate, on the admin page (BRA-114): of the asks to sign a result, what share were signed,
-- how many within 7 days, and how fast, for the last 30 days and the 30 before. Split by who was asked:
-- a person by email, a professor (a class, or a vouch from a professor, TA or PI) or a club.
-- Counts only: no names, emails or titles leave the database (FERPA). Brazework admins only.
-- Additive: one function, and a ready check for the health check and the app.

create or replace function public.admin_signing_rate() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_forge_admin() then raise exception 'Brazework admins only.' using errcode = '42501'; end if;
  with asks as (
    -- Asks by email. A withdrawn ask was closed by the app, not answered (another ask on the result was
    -- answered, a sponsor was removed, the email never went out, the result was made private, or a class
    -- ask was never sent), so it isn't counted for or against anyone.
    select case when v.class_id is not null or v.relationship in ('professor', 'ta', 'pi') then 'professor' else 'person' end as who,
      v.created_at as asked_at,
      case when v.state = 'vouched' then v.answered_at end as signed_at,
      v.state = 'declined' as declined,
      v.state = 'expired' or (v.state = 'asked' and v.expires_at <= now()) as expired
    from public.milestone_vouches v
    where v.state <> 'withdrawn' and v.created_at > now() - interval '60 days'
    union all
    -- Asks to a club (or a class): each time a result was sent for signing, and what the club did with
    -- that ask, up to the next time it was sent. Only "verified" is a signature: when a club needs more
    -- than one officer, each officer's "approved" is a step toward it, not the signature.
    select case when c.type = 'class' then 'professor' else 'club' end,
      e.created_at,
      (select min(x.created_at) from public.verification_events x where x.milestone_id = e.milestone_id and x.action = 'verified'
         and x.created_at >= e.created_at and (nx.at is null or x.created_at < nx.at)),
      exists (select 1 from public.verification_events x where x.milestone_id = e.milestone_id and x.action = 'refused'
         and x.created_at >= e.created_at and (nx.at is null or x.created_at < nx.at)),
      false
    from public.verification_events e
    left join public.communities c on c.id = e.community_id
    cross join lateral (select min(y.created_at) as at from public.verification_events y
      where y.milestone_id = e.milestone_id and y.action = 'submitted' and y.created_at > e.created_at) nx
    where e.action = 'submitted' and e.created_at > now() - interval '60 days'
  ),
  windowed as (
    select case when asked_at > now() - interval '30 days' then 'current' else 'prior' end as win, * from asks
  ),
  grouped as (
    select win, coalesce(who, 'all') as who, jsonb_build_object(
      'asked', count(*),
      'signed', count(signed_at),
      'signed_7d', count(*) filter (where signed_at <= asked_at + interval '7 days'),
      'declined', count(*) filter (where declined and signed_at is null),
      'expired', count(*) filter (where expired and signed_at is null),
      'open', count(*) filter (where signed_at is null and not declined and not expired),
      -- Asks younger than 7 days can't have missed the 7-day mark yet; the rate is over the rest.
      'settled', count(*) filter (where asked_at <= now() - interval '7 days' or signed_at is not null),
      'median_hours', round((percentile_cont(0.5) within group (order by extract(epoch from signed_at - asked_at) / 3600)
                       filter (where signed_at is not null))::numeric, 1)
    ) as stats
    from windowed group by grouping sets ((win, who), (win))
  )
  select jsonb_build_object('days', 30, 'enough', 20)
    || jsonb_build_object('current', coalesce((select jsonb_object_agg(who, stats) from grouped where win = 'current'), '{}'::jsonb))
    || jsonb_build_object('prior', coalesce((select jsonb_object_agg(who, stats) from grouped where win = 'prior'), '{}'::jsonb))
  into r;
  return r;
end $$;
revoke execute on function public.admin_signing_rate() from anon, public;
grant execute on function public.admin_signing_rate() to authenticated;

-- So the health check (and the app) can tell this step has run.
create or replace function public.signing_rate_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.signing_rate_ready() to anon, authenticated;
