-- The color of each family (surname) in a tree: an index into the design
-- system's family palette. Given out automatically and changeable by editors.
create table family_colors (
  tree_id uuid not null references trees (id) on delete cascade,
  family text not null check (family <> ''),
  color smallint not null check (color between 0 and 7),
  primary key (tree_id, family)
);

alter table family_colors enable row level security;

create policy family_colors_select on family_colors for select to authenticated
  using (has_tree_role(tree_id, 'viewer'));
create policy family_colors_insert on family_colors for insert to authenticated
  with check (has_tree_role(tree_id, 'editor'));
create policy family_colors_update on family_colors for update to authenticated
  using (has_tree_role(tree_id, 'editor')) with check (has_tree_role(tree_id, 'editor'));
create policy family_colors_delete on family_colors for delete to authenticated
  using (has_tree_role(tree_id, 'editor'));
