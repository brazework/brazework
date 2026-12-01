-- Step 116: removing a college or department that has classes placed in it (Linear BRA-37).
-- Removing a unit clears its classes' placement (communities.unit_id is "on delete set null"), sending
-- them back to the campus, the same as its clubs. The guard from step 112, which stops a professor
-- from moving their own class, blocked that too, so the removal failed. A placement may now also be
-- cleared when the unit it pointed to no longer exists. Everything else about the guard is unchanged.
-- Additive and safe to re-run.

create or replace function public.communities_unit_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.unit_id is distinct from old.unit_id
     and coalesce(current_setting('brazework.placing', true), '') <> 'on'
     -- The unit was removed: the foreign key is sending the class back to the campus.
     and not (new.unit_id is null and old.unit_id is not null
              and not exists (select 1 from public.school_units where id = old.unit_id)) then
    raise exception 'A school admin places classes in a college or department.' using errcode = '42501';
  end if;
  return new;
end $$;

-- Lets the app check this step has run.
create or replace function public.campus_admins_c_ready() returns boolean language sql stable set search_path = public as $$ select true $$;
grant execute on function public.campus_admins_c_ready() to authenticated;
