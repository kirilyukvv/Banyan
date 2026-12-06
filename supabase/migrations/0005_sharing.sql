-- Sharing: the owner of a tree sees who has access, by email.

-- tree_members holds only user ids, and the addresses live in auth.users,
-- which nobody may read directly. This returns them for one tree, and only
-- to an owner of that tree.
create function tree_member_list(tree uuid)
returns table (user_id uuid, email text, role member_role, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select m.user_id, u.email::text, m.role, m.created_at
  from tree_members m
  join auth.users u on u.id = m.user_id
  where m.tree_id = tree and has_tree_role(tree, 'owner')
  order by m.created_at;
$$;
revoke execute on function tree_member_list(uuid) from public, anon;
grant execute on function tree_member_list(uuid) to authenticated;

-- An owner may change a member to viewer or editor, but not hand out or take
-- away ownership: a tree always keeps the owner it has.
drop policy members_update on tree_members;
create policy members_update on tree_members for update to authenticated
  using (has_tree_role(tree_id, 'owner') and role <> 'owner')
  with check (has_tree_role(tree_id, 'owner') and role <> 'owner');

-- Owners can remove anyone but an owner; members can remove themselves,
-- unless they are the owner.
drop policy members_delete on tree_members;
create policy members_delete on tree_members for delete to authenticated
  using (
    role <> 'owner'
    and (has_tree_role(tree_id, 'owner') or user_id = auth.uid())
  );
