-- Which tool drafted a milestone a signer is asked about: "Torch" from the app, or a connected AI
-- tool's name (mcp-milestones.sql sets via). The signing page tells the signer, so they sign the work,
-- not the prose. Nothing else of the milestone is returned; vouch_preview already holds the rest.
-- To undo: drop function public.vouch_via(text); drop function public.mark_drafted_with_torch(text, text);
create or replace function public.vouch_via(p_token_hash text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(m.via, '')
  from public.milestone_vouches v join public.milestones m on m.id = v.milestone_id
  where p_token_hash ~ '^[0-9a-f]{64}$' and v.token_hash = p_token_hash
$$;
revoke execute on function public.vouch_via(text) from public;
grant execute on function public.vouch_via(text) to anon, authenticated;

-- Marking a post or milestone as drafted with Torch. The via column has no insert grant (mcp-writes.sql),
-- so the app marks its own row right after saving it, through this: the caller's own row, just made,
-- not already marked by a tool. The member confirmed the card, so the claim is theirs to make.
create or replace function public.mark_drafted_with_torch(p_kind text, p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_kind = 'post' then
    update public.posts set via = 'Torch' where id::text = p_id and author_id = auth.uid() and via is null and created_at > now() - interval '5 minutes';
  elsif p_kind = 'milestone' then
    update public.milestones set via = 'Torch' where id::text = p_id and owner_id = auth.uid() and via is null and created_at > now() - interval '5 minutes';
  end if;
end $$;
revoke execute on function public.mark_drafted_with_torch(text, text) from anon, public;
grant execute on function public.mark_drafted_with_torch(text, text) to authenticated;
