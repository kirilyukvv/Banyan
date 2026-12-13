-- Reliability, stage 2: sources, and the link between a version and its sources.
-- Same access rules as people: viewers read, editors write. Author fields are
-- stamped by the database (stamp_author, see 0009).

do $$ begin
  create type source_kind as enum ('archive', 'database', 'publication', 'reference', 'family');
exception when duplicate_object then null; end $$;
do $$ begin
  create type source_originality as enum (
    'original', 'image', 'extract', 'index', 'transcript', 'retelling'
  );
exception when duplicate_object then null; end $$;
do $$ begin
  create type source_role as enum ('supports', 'contradicts');
exception when duplicate_object then null; end $$;
do $$ begin
  create type source_directness as enum ('direct', 'indirect');
exception when duplicate_object then null; end $$;

create table if not exists sources (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references trees (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 500),
  kind source_kind not null default 'archive',
  -- Archive, fonds, inventory, file, sheet, or a record number in a database.
  citation text check (length(citation) <= 2000),
  url text check (length(url) <= 2000),
  accessed_on date,
  originality source_originality,
  -- Independence group: copies of one record share it.
  chain text check (length(chain) <= 200),
  -- A note on reliability and legibility.
  note text check (length(note) <= 10000),
  -- For family testimony: who told it. A member of the tree, or a name for a
  -- relative who does not use Banyan. Both empty means "the author".
  informant_user uuid references auth.users (id) on delete set null,
  informant_name text check (length(informant_name) <= 200),
  origin_import uuid,
  origin_case text,
  origin_ref text,
  created_by uuid references auth.users (id) on delete set null,
  author_name text,
  created_at timestamptz not null default now(),
  unique (id, tree_id),
  check (kind = 'family' or (informant_user is null and informant_name is null))
);
create index if not exists sources_tree on sources (tree_id);
create index if not exists sources_origin on sources (tree_id, origin_case, origin_ref)
  where origin_ref is not null;

create table if not exists assertion_sources (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references trees (id) on delete cascade,
  assertion_id uuid not null,
  source_id uuid not null,
  role source_role not null default 'supports',
  directness source_directness,
  -- The words as the source writes them.
  quote text check (length(quote) <= 5000),
  unique (assertion_id, source_id),
  foreign key (assertion_id, tree_id) references assertions (id, tree_id) on delete cascade,
  foreign key (source_id, tree_id) references sources (id, tree_id) on delete cascade
);
create index if not exists assertion_sources_source on assertion_sources (source_id);
create index if not exists assertion_sources_tree on assertion_sources (tree_id);

-- A source of family testimony names who told it; unless the author says
-- otherwise, that is the author.
create or replace function sources_default_informant() returns trigger
language plpgsql set search_path = public
as $$
begin
  if new.kind = 'family' and new.informant_user is null
     and nullif(btrim(coalesce(new.informant_name, '')), '') is null then
    new.informant_user := new.created_by;
    new.informant_name := new.author_name;
  end if;
  return new;
end;
$$;

create or replace function sources_prepare() returns trigger
language plpgsql set search_path = public
as $$
begin
  new.tree_id := old.tree_id;
  new.created_by := old.created_by;
  new.author_name := old.author_name;
  new.created_at := old.created_at;
  new.origin_import := old.origin_import;
  new.origin_case := old.origin_case;
  new.origin_ref := old.origin_ref;
  return new;
end;
$$;

drop trigger if exists sources_a_stamp on sources;
create trigger sources_a_stamp before insert on sources
  for each row execute function stamp_author();
drop trigger if exists sources_b_origin on sources;
create trigger sources_b_origin before insert on sources
  for each row execute function stamp_origin();
drop trigger if exists sources_c_informant on sources;
create trigger sources_c_informant before insert on sources
  for each row execute function sources_default_informant();
drop trigger if exists sources_prepare on sources;
create trigger sources_prepare before update on sources
  for each row execute function sources_prepare();
drop trigger if exists sources_z_unchanged on sources;
create trigger sources_z_unchanged before update on sources
  for each row execute function suppress_redundant_updates_trigger();
drop trigger if exists assertion_sources_z_unchanged on assertion_sources;
create trigger assertion_sources_z_unchanged before update on assertion_sources
  for each row execute function suppress_redundant_updates_trigger();
drop trigger if exists sources_log on sources;
create trigger sources_log after insert or update or delete on sources
  for each row execute function log_change();
drop trigger if exists assertion_sources_log on assertion_sources;
create trigger assertion_sources_log after insert or update or delete on assertion_sources
  for each row execute function log_change();

alter table sources enable row level security;
alter table assertion_sources enable row level security;

drop policy if exists sources_select on sources;
create policy sources_select on sources for select to authenticated
  using (has_tree_role(tree_id, 'viewer'));
drop policy if exists sources_insert on sources;
create policy sources_insert on sources for insert to authenticated
  with check (has_tree_role(tree_id, 'editor'));
drop policy if exists sources_update on sources;
create policy sources_update on sources for update to authenticated
  using (has_tree_role(tree_id, 'editor')) with check (has_tree_role(tree_id, 'editor'));
drop policy if exists sources_delete on sources;
create policy sources_delete on sources for delete to authenticated
  using (has_tree_role(tree_id, 'editor'));

drop policy if exists assertion_sources_select on assertion_sources;
create policy assertion_sources_select on assertion_sources for select to authenticated
  using (has_tree_role(tree_id, 'viewer'));
drop policy if exists assertion_sources_insert on assertion_sources;
create policy assertion_sources_insert on assertion_sources for insert to authenticated
  with check (has_tree_role(tree_id, 'editor'));
drop policy if exists assertion_sources_update on assertion_sources;
create policy assertion_sources_update on assertion_sources for update to authenticated
  using (has_tree_role(tree_id, 'editor')) with check (has_tree_role(tree_id, 'editor'));
drop policy if exists assertion_sources_delete on assertion_sources;
create policy assertion_sources_delete on assertion_sources for delete to authenticated
  using (has_tree_role(tree_id, 'editor'));
