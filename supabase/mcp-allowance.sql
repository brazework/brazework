-- One allowance for Torch and the tools a member connects (Settings → Your tools, /api/mcp).
-- Run after ember-credits.sql and mcp-writes.sql. Additive: nothing existing changes.
-- To undo: drop function public.mcp_take(text); drop function public.torch_allowance(); drop function public.mcp_allowance_ready();
--
-- What a connected tool adds to the member's record (a post, a milestone, a draft, an action card)
-- takes one unit from the same daily count Torch uses (copilot_usage): 15 a day free, 50 on Plus,
-- so the pricing page's one number is the whole story. Reading is free. The token names the member,
-- so this runs without a session, as every other mcp_* function does.
begin;

create or replace function public.mcp_take(p_hash text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  member uuid;
  usage_day date := (now() at time zone 'UTC')::date;
  daily integer;
  spent integer;
begin
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then return -1; end if;
  select t.user_id into member from public.api_tokens t where t.token_hash = p_hash and t.revoked_at is null;
  if member is null then return -1; end if;
  -- As public.has_plus(), for this member rather than the signed-in one.
  daily := case when exists (select 1 from public.member_plans p where p.user_id = member and (
      (p.status = 'active' and (p.current_period_end is null or p.current_period_end + interval '2 days' > now()) and (p.ends_at is null or p.ends_at > now()))
      or (p.status = 'past_due' and p.grace_until > now()))) then 50 else 15 end;
  insert into public.copilot_usage as u (user_id, day, uses) values (member, usage_day, 1)
  on conflict (user_id, day) do update set uses = u.uses + 1 where u.uses + 1 <= daily
  returning u.uses into spent;
  if spent is null then return -1; end if;
  return daily - spent;
end $$;
revoke execute on function public.mcp_take(text) from public;
grant execute on function public.mcp_take(text) to anon, authenticated;

-- Today's count for the signed-in member, for Settings → Your tools and the Torch page.
create or replace function public.torch_allowance() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'used', coalesce((select u.uses from public.copilot_usage u where u.user_id = auth.uid() and u.day = (now() at time zone 'UTC')::date), 0),
    'daily', case when public.has_plus() then 50 else 15 end)
$$;
revoke execute on function public.torch_allowance() from public, anon;
grant execute on function public.torch_allowance() to authenticated;

create or replace function public.mcp_allowance_ready() returns boolean language sql stable set search_path = '' as $$ select true $$;
revoke execute on function public.mcp_allowance_ready() from public, anon;
grant execute on function public.mcp_allowance_ready() to authenticated;

commit;
