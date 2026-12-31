-- Step 134: your lineup. Run after career.sql. Additive and safe to run again.
--
-- Openings a member lines up to go for together (web/src/lib/outside.ts), from companies' own public job boards or
-- from Brazework, and which they've applied to. The posting's words are kept, so the list still reads after it closes.
-- It's the member's alone: nobody else can read it, no company learns they're on it, and nothing here applies for anyone.

create table if not exists public.opening_lineup (
  uid uuid not null references public.profiles (id) on delete cascade,
  ref text not null check (ref ~ '^(gh:[a-z0-9]{2,40}:[0-9]{3,20}|way:[a-z0-9-]{2,40})$'),
  item jsonb not null check (jsonb_typeof(item) = 'object' and pg_column_size(item) <= 6000),
  state text not null default 'lined' check (state in ('lined', 'applied')),
  added_at timestamptz not null default now(),
  primary key (uid, ref)
);
alter table public.opening_lineup enable row level security;
revoke all on public.opening_lineup from anon, authenticated;
grant select on public.opening_lineup to authenticated;
drop policy if exists "your lineup" on public.opening_lineup;
create policy "your lineup" on public.opening_lineup for select to authenticated using (uid = auth.uid());
drop policy if exists "members only" on public.opening_lineup;
create policy "members only" on public.opening_lineup as restrictive for select to authenticated using ((select public.is_member()));

create or replace function public.line_up(p_ref text, p_item jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.is_member() then raise exception 'Sign in first.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('lineup:' || me, 0));
  if exists (select 1 from public.opening_lineup where uid = me and ref = p_ref) then return; end if;
  if (select count(*) from public.opening_lineup where uid = me) >= 12 then raise exception 'That''s 12 lined up. Take one off to add another.' using errcode = 'P0001'; end if;
  insert into public.opening_lineup (uid, ref, item) values (me, p_ref, p_item);
end $$;
create or replace function public.leave_lineup(p_ref text) returns void
language sql security definer set search_path = public as $$ delete from public.opening_lineup where uid = auth.uid() and ref = p_ref $$;
create or replace function public.mark_applied(p_ref text, p_applied boolean) returns void
language sql security definer set search_path = public as $$ update public.opening_lineup set state = case when p_applied then 'applied' else 'lined' end where uid = auth.uid() and ref = p_ref $$;
create or replace function public.lineup_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
revoke execute on function public.line_up(text, jsonb), public.leave_lineup(text), public.mark_applied(text, boolean) from public, anon;
grant execute on function public.line_up(text, jsonb), public.leave_lineup(text), public.mark_applied(text, boolean), public.lineup_ready() to authenticated;
