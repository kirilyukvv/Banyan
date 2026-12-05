-- Banyan: initial schema.
-- Run in the Supabase SQL editor, or with `supabase db push`.

create type member_role as enum ('viewer', 'editor', 'owner');
create type gender as enum ('female', 'male', 'other', 'unknown');
create type parent_kind as enum ('biological', 'adoptive', 'step');
create type partnership_kind as enum ('married', 'partners');
-- How much of a stored date is actually known. For 'year' and 'about' the
-- month and day are placeholders (January 1st).
create type date_precision as enum ('exact', 'month', 'year', 'about');

create table trees (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now()
);

create table tree_members (
  tree_id uuid not null references trees (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role member_role not null,
  created_at timestamptz not null default now(),
  primary key (tree_id, user_id)
);
create index on tree_members (user_id);

create table people (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references trees (id) on delete cascade,
  given_name text not null default '',
  patronymic text,
  surname text not null default '',
  maiden_name text,
  gender gender not null default 'unknown',
  birth_date date,
  birth_precision date_precision,
  birth_place text,
  death_date date,
  death_precision date_precision,
  death_place text,
  is_living boolean not null default false,
  photo_path text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tree_id),
  check ((birth_date is null) = (birth_precision is null)),
  check ((death_date is null) = (death_precision is null)),
  check (not (is_living and death_date is not null))
);
create index on people (tree_id);

-- The composite foreign keys keep both ends of a link inside the same tree.
create table parent_links (
  tree_id uuid not null references trees (id) on delete cascade,
  child_id uuid not null,
  parent_id uuid not null,
  kind parent_kind not null default 'biological',
  primary key (child_id, parent_id),
  foreign key (child_id, tree_id) references people (id, tree_id) on delete cascade,
  foreign key (parent_id, tree_id) references people (id, tree_id) on delete cascade,
  check (child_id <> parent_id)
);
create index on parent_links (tree_id);
create index on parent_links (parent_id);

create table partnerships (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references trees (id) on delete cascade,
  person_a uuid not null,
  person_b uuid not null,
  kind partnership_kind not null default 'married',
  start_date date,
  start_precision date_precision,
  end_date date,
  end_precision date_precision,
  place text,
  foreign key (person_a, tree_id) references people (id, tree_id) on delete cascade,
  foreign key (person_b, tree_id) references people (id, tree_id) on delete cascade,
  check (person_a <> person_b),
  check ((start_date is null) = (start_precision is null)),
  check ((end_date is null) = (end_precision is null))
);
create index on partnerships (tree_id);

create table invites (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references trees (id) on delete cascade,
  role member_role not null default 'editor' check (role <> 'owner'),
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days'
);

create table change_log (
  id bigint generated always as identity primary key,
  tree_id uuid not null references trees (id) on delete cascade,
  user_id uuid,
  table_name text not null,
  action text not null,
  old_row jsonb,
  new_row jsonb,
  changed_at timestamptz not null default now()
);
create index on change_log (tree_id, changed_at desc);

-- ---------------------------------------------------------------------------
-- Functions and triggers
-- ---------------------------------------------------------------------------

-- True when the signed-in user has at least `min_role` in the tree.
-- Security definer so that policies on tree_members can call it without
-- recursing into themselves.
create function has_tree_role(tree uuid, min_role member_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from tree_members m
    where m.tree_id = tree and m.user_id = auth.uid() and m.role >= min_role
  );
$$;

create function add_tree_owner() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into tree_members (tree_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;
create trigger trees_add_owner after insert on trees
  for each row execute function add_tree_owner();

create function touch_updated_at() returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger people_touch before update on people
  for each row execute function touch_updated_at();

create function log_change() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  tree uuid := coalesce(new.tree_id, old.tree_id);
begin
  -- When a whole tree is being deleted its rows cascade; nothing to log to.
  if not exists (select 1 from trees where id = tree) then
    return null;
  end if;
  insert into change_log (tree_id, user_id, table_name, action, old_row, new_row)
  values (
    tree, auth.uid(), tg_table_name, lower(tg_op),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return null;
end;
$$;
create trigger people_log after insert or update or delete on people
  for each row execute function log_change();
create trigger parent_links_log after insert or update or delete on parent_links
  for each row execute function log_change();
create trigger partnerships_log after insert or update or delete on partnerships
  for each row execute function log_change();

-- Called by a signed-in user who opened an invite link. Never lowers a role
-- the user already has.
create function accept_invite(invite_token text) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  inv invites;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  select * into inv from invites
  where token = invite_token and expires_at > now();
  if not found then
    raise exception 'invite not found or expired';
  end if;
  insert into tree_members (tree_id, user_id, role)
  values (inv.tree_id, auth.uid(), inv.role)
  on conflict (tree_id, user_id) do update
    set role = greatest(tree_members.role, excluded.role);
  return inv.tree_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row-level security: viewers read, editors write, owners manage access.
-- ---------------------------------------------------------------------------

alter table trees enable row level security;
alter table tree_members enable row level security;
alter table people enable row level security;
alter table parent_links enable row level security;
alter table partnerships enable row level security;
alter table invites enable row level security;
alter table change_log enable row level security;

create policy trees_select on trees for select to authenticated
  using (created_by = auth.uid() or has_tree_role(id, 'viewer'));
create policy trees_insert on trees for insert to authenticated
  with check (created_by = auth.uid());
create policy trees_update on trees for update to authenticated
  using (has_tree_role(id, 'owner')) with check (has_tree_role(id, 'owner'));
create policy trees_delete on trees for delete to authenticated
  using (has_tree_role(id, 'owner'));

create policy members_select on tree_members for select to authenticated
  using (has_tree_role(tree_id, 'viewer'));
create policy members_update on tree_members for update to authenticated
  using (has_tree_role(tree_id, 'owner')) with check (has_tree_role(tree_id, 'owner'));
-- Owners can remove anyone; members can remove themselves.
create policy members_delete on tree_members for delete to authenticated
  using (has_tree_role(tree_id, 'owner') or user_id = auth.uid());

create policy people_select on people for select to authenticated
  using (has_tree_role(tree_id, 'viewer'));
create policy people_insert on people for insert to authenticated
  with check (has_tree_role(tree_id, 'editor'));
create policy people_update on people for update to authenticated
  using (has_tree_role(tree_id, 'editor')) with check (has_tree_role(tree_id, 'editor'));
create policy people_delete on people for delete to authenticated
  using (has_tree_role(tree_id, 'editor'));

create policy parent_links_select on parent_links for select to authenticated
  using (has_tree_role(tree_id, 'viewer'));
create policy parent_links_insert on parent_links for insert to authenticated
  with check (has_tree_role(tree_id, 'editor'));
create policy parent_links_update on parent_links for update to authenticated
  using (has_tree_role(tree_id, 'editor')) with check (has_tree_role(tree_id, 'editor'));
create policy parent_links_delete on parent_links for delete to authenticated
  using (has_tree_role(tree_id, 'editor'));

create policy partnerships_select on partnerships for select to authenticated
  using (has_tree_role(tree_id, 'viewer'));
create policy partnerships_insert on partnerships for insert to authenticated
  with check (has_tree_role(tree_id, 'editor'));
create policy partnerships_update on partnerships for update to authenticated
  using (has_tree_role(tree_id, 'editor')) with check (has_tree_role(tree_id, 'editor'));
create policy partnerships_delete on partnerships for delete to authenticated
  using (has_tree_role(tree_id, 'editor'));

create policy invites_select on invites for select to authenticated
  using (has_tree_role(tree_id, 'owner'));
create policy invites_insert on invites for insert to authenticated
  with check (has_tree_role(tree_id, 'owner') and created_by = auth.uid());
create policy invites_delete on invites for delete to authenticated
  using (has_tree_role(tree_id, 'owner'));

-- Written only by the log_change trigger.
create policy change_log_select on change_log for select to authenticated
  using (has_tree_role(tree_id, 'viewer'));
