-- Edit a milestone before it's signed (Josh, 2026-12-31: "it should be easy to edit projects and all that").
-- The owner can change the words, the detail and the day while nobody has signed it: draft, logged or
-- pending. Once it's signed, what the signer saw stays as it was; revoked and disputed ones stay too.
-- A pending ask keeps waiting with the new words (the signer answers to what's there when they open it).
-- To undo: drop function public.edit_milestone(text, text, text, date);
create or replace function public.edit_milestone(p_id text, p_title text, p_detail text, p_achieved_on date) returns void
language plpgsql security definer set search_path = public as $$
declare m public.milestones%rowtype;
begin
  if auth.uid() is null then raise exception 'Log in again.' using errcode = '42501'; end if;
  select * into m from public.milestones where id = p_id for update;
  if m.id is null or m.owner_id <> auth.uid() then raise exception 'Only the owner can edit this.' using errcode = '42501'; end if;
  if m.status not in ('draft', 'logged', 'pending') then raise exception 'A signed milestone stays as the signer saw it.' using errcode = 'P0001'; end if;
  if length(trim(p_title)) < 3 or length(p_title) > 140 then raise exception 'Say what was done, in 3 to 140 characters.' using errcode = 'P0001'; end if;
  if length(coalesce(p_detail, '')) > 600 then raise exception 'Keep the detail under 600 characters.' using errcode = 'P0001'; end if;
  if p_achieved_on is null or p_achieved_on > current_date + 1 then raise exception 'The day can''t be in the future.' using errcode = 'P0001'; end if;
  update public.milestones set title = trim(p_title), detail = coalesce(trim(p_detail), ''), achieved_on = p_achieved_on where id = p_id;
end $$;
revoke execute on function public.edit_milestone(text, text, text, date) from anon, public;
grant execute on function public.edit_milestone(text, text, text, date) to authenticated;
