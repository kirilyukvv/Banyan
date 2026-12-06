-- Photos: a profile picture for each person and a gallery of their photos.
-- The files live in the private storage bucket `photos`, under
-- `<tree id>/<person id>/<file>`, so that access follows the tree's roles.

alter table people add column avatar_path text;

create table photos (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references trees (id) on delete cascade,
  person_id uuid not null references people (id) on delete cascade,
  path text not null unique,
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now()
);
create index on photos (person_id);
create index on photos (tree_id);

alter table photos enable row level security;
create policy photos_select on photos for select to authenticated
  using (has_tree_role(tree_id, 'viewer'));
create policy photos_insert on photos for insert to authenticated
  with check (has_tree_role(tree_id, 'editor'));
create policy photos_delete on photos for delete to authenticated
  using (has_tree_role(tree_id, 'editor'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

-- The first folder of a file's path is the tree it belongs to.
create policy tree_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and has_tree_role(((storage.foldername(name))[1])::uuid, 'viewer'));
create policy tree_photos_add on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and has_tree_role(((storage.foldername(name))[1])::uuid, 'editor'));
create policy tree_photos_remove on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and has_tree_role(((storage.foldername(name))[1])::uuid, 'editor'));
