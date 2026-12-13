-- Reliability, stage 1: a status for every fact, who entered it, and how.
--
-- A "fact" is one value of a person (birth date, death place, a name part...),
-- one parent link, or one partnership (the link itself, its start, its end).
-- Each fact may have versions in `assertions`; exactly one is accepted, and the
-- accepted value always equals the value in the main table (`people`,
-- `parent_links`, `partnerships`). A fact with no row here is "unassessed":
-- existing trees need no data migration.
--
-- Described in docs/dev/data-model.md and docs/dev/functions.md; keep them in
-- step with this file (tests/migrations.test.mjs checks that every table and
-- function is described).

do $$ begin
  -- Strongest to weakest on the scale, then the two marks that need attention.
  create type assertion_status as enum (
    'corroborated', 'single-source', 'family-testimony', 'unassessed',
    'hypothesis', 'unresolved', 'contradicted'
  );
exception when duplicate_object then null; end $$;
do $$ begin
  create type assertion_confidence as enum ('low', 'medium', 'high');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Member names: who is who, without ever showing an email address
-- ---------------------------------------------------------------------------

alter table tree_members add column if not exists display_name text;

-- The name a member starts with: the name of the Google account, or the part of
-- the email before the "@".
create or replace function default_member_name(uid uuid) returns text
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select coalesce(
       nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
       nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
       nullif(btrim(split_part(u.email::text, '@', 1)), '')
     ) from auth.users u where u.id = uid),
    'Member'
  );
$$;
revoke execute on function default_member_name(uuid) from public, anon, authenticated;

update tree_members m set display_name = left(default_member_name(m.user_id), 80)
where m.display_name is null or btrim(m.display_name) = '';
alter table tree_members alter column display_name set not null;
alter table tree_members drop constraint if exists tree_members_display_name_check;
alter table tree_members add constraint tree_members_display_name_check
  check (length(btrim(display_name)) between 1 and 80);

-- New members (the owner of a new tree, someone who accepted an invite) get the
-- default name unless they already have one.
create or replace function tree_members_default_name() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.display_name is null or btrim(new.display_name) = '' then
    new.display_name := left(default_member_name(new.user_id), 80);
  end if;
  return new;
end;
$$;
drop trigger if exists tree_members_default_name on tree_members;
create trigger tree_members_default_name before insert on tree_members
  for each row execute function tree_members_default_name();

-- The name can be changed only through set_member_name, and only by its owner:
-- the update policy lets an owner touch other members' rows.
create or replace function tree_members_guard_name() returns trigger
language plpgsql set search_path = public
as $$
begin
  if new.display_name is distinct from old.display_name
     and current_setting('banyan.member_name_rpc', true) is distinct from 'on' then
    raise exception 'display_name can only be changed with set_member_name';
  end if;
  return new;
end;
$$;
drop trigger if exists tree_members_guard_name on tree_members;
create trigger tree_members_guard_name before update on tree_members
  for each row execute function tree_members_guard_name();

-- A member changes only their own name in a tree. Security definer because the
-- update policy of tree_members does not let members edit their own row.
create or replace function set_member_name(tree uuid, new_name text) returns text
language plpgsql security definer set search_path = public
as $$
declare
  clean text := btrim(coalesce(new_name, ''));
  changed int;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if length(clean) not between 1 and 80 then
    raise exception 'name must be 1 to 80 characters';
  end if;
  perform set_config('banyan.member_name_rpc', 'on', true);
  update tree_members m set display_name = clean
  where m.tree_id = tree and m.user_id = auth.uid();
  get diagnostics changed = row_count;
  perform set_config('banyan.member_name_rpc', 'off', true);
  if changed = 0 then
    raise exception 'not a member of this tree';
  end if;
  return clean;
end;
$$;
revoke execute on function set_member_name(uuid, text) from public, anon;
grant execute on function set_member_name(uuid, text) to authenticated;

-- Names of the members of a tree, for every member. Unlike tree_member_list
-- (owners only) it carries no email addresses.
create or replace function tree_member_names(tree uuid)
returns table (user_id uuid, display_name text, role member_role)
language sql stable set search_path = public
as $$
  select m.user_id, m.display_name, m.role
  from tree_members m
  where m.tree_id = tree and has_tree_role(tree, 'viewer')
  order by m.created_at;
$$;
revoke execute on function tree_member_names(uuid) from public, anon;
grant execute on function tree_member_names(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Stable ids and origin on the main tables
-- ---------------------------------------------------------------------------

-- A version refers to a parent link, so the link needs an id of its own.
alter table parent_links add column if not exists id uuid not null default gen_random_uuid();
do $$ begin
  alter table parent_links add constraint parent_links_id_key unique (id);
exception when duplicate_table or duplicate_object then null; end $$;
do $$ begin
  alter table parent_links add constraint parent_links_id_tree_key unique (id, tree_id);
exception when duplicate_table or duplicate_object then null; end $$;
do $$ begin
  alter table partnerships add constraint partnerships_id_tree_key unique (id, tree_id);
exception when duplicate_table or duplicate_object then null; end $$;

-- Where an import-made record came from; all null for hand-entered ones.
-- origin_import points at `imports` (added with that table in 0011).
alter table people
  add column if not exists origin_import uuid,
  add column if not exists origin_case text,
  add column if not exists origin_ref text;
alter table parent_links
  add column if not exists origin_import uuid,
  add column if not exists origin_case text,
  add column if not exists origin_ref text;
alter table partnerships
  add column if not exists origin_import uuid,
  add column if not exists origin_case text,
  add column if not exists origin_ref text;
-- Deleting a person looks up their partnerships; these two were missing.
create index if not exists partnerships_person_a on partnerships (person_a);
create index if not exists partnerships_person_b on partnerships (person_b);
create index if not exists people_origin on people (tree_id, origin_case, origin_ref)
  where origin_ref is not null;
create index if not exists parent_links_origin on parent_links (tree_id, origin_case, origin_ref)
  where origin_ref is not null;
create index if not exists partnerships_origin on partnerships (tree_id, origin_case, origin_ref)
  where origin_ref is not null;

-- ---------------------------------------------------------------------------
-- Versions of facts
-- ---------------------------------------------------------------------------

create table if not exists assertions (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references trees (id) on delete cascade,
  -- Exactly one of the three says what the fact is about.
  person_id uuid,
  parent_link_id uuid,
  partnership_id uuid,
  -- Same names as AssertionField in src/lib/types.ts.
  field text not null,
  -- The value in the canonical shape of the field (see docs/dev/data-model.md);
  -- null means "empty".
  value jsonb,
  -- The date or place in the words of the source.
  as_written text,
  status assertion_status not null default 'unassessed',
  confidence assertion_confidence,
  rationale text,
  is_accepted boolean not null default false,
  origin_import uuid,
  origin_case text,
  origin_ref text,
  -- Stamped by the database from the signed-in user, never taken from the
  -- request (see stamp_author).
  created_by uuid references auth.users (id) on delete set null,
  author_name text,
  created_at timestamptz not null default now(),
  unique (id, tree_id),
  foreign key (person_id, tree_id) references people (id, tree_id) on delete cascade,
  foreign key (parent_link_id, tree_id) references parent_links (id, tree_id) on delete cascade,
  foreign key (partnership_id, tree_id) references partnerships (id, tree_id) on delete cascade,
  check (num_nonnulls(person_id, parent_link_id, partnership_id) = 1),
  check (
    (person_id is not null and field in (
      'givenName', 'patronymic', 'surname', 'maidenName', 'birth', 'birthPlace',
      'death', 'deathPlace', 'residence', 'other'))
    or (parent_link_id is not null and field = 'link')
    or (partnership_id is not null and field in ('link', 'start', 'end'))
  ),
  check (length(as_written) <= 1000),
  check (length(rationale) <= 10000)
);
create index if not exists assertions_tree on assertions (tree_id);
create index if not exists assertions_person on assertions (person_id) where person_id is not null;
create index if not exists assertions_parent_link on assertions (parent_link_id)
  where parent_link_id is not null;
create index if not exists assertions_partnership on assertions (partnership_id)
  where partnership_id is not null;
create index if not exists assertions_origin on assertions (tree_id, origin_case, origin_ref)
  where origin_ref is not null;
-- One accepted version per fact. Free-form entries ("other") are separate
-- facts each, so any number of them may be accepted.
create unique index if not exists assertions_one_accepted_person
  on assertions (person_id, field)
  where is_accepted and person_id is not null and field <> 'other';
create unique index if not exists assertions_one_accepted_parent_link
  on assertions (parent_link_id, field)
  where is_accepted and parent_link_id is not null;
create unique index if not exists assertions_one_accepted_partnership
  on assertions (partnership_id, field)
  where is_accepted and partnership_id is not null;

alter table assertions enable row level security;
drop policy if exists assertions_select on assertions;
create policy assertions_select on assertions for select to authenticated
  using (has_tree_role(tree_id, 'viewer'));
drop policy if exists assertions_insert on assertions;
create policy assertions_insert on assertions for insert to authenticated
  with check (has_tree_role(tree_id, 'editor'));
drop policy if exists assertions_update on assertions;
create policy assertions_update on assertions for update to authenticated
  using (has_tree_role(tree_id, 'editor')) with check (has_tree_role(tree_id, 'editor'));
drop policy if exists assertions_delete on assertions;
create policy assertions_delete on assertions for delete to authenticated
  using (has_tree_role(tree_id, 'editor'));

-- ---------------------------------------------------------------------------
-- Change log: the name of the author and the import a change belongs to
-- ---------------------------------------------------------------------------

-- row_id is the id of the changed row, kept in a column of its own so that the
-- history of one row can be found (and fast, even under row-level security,
-- which does not let an index look inside jsonb).
alter table change_log
  add column if not exists import_id uuid,
  add column if not exists user_name text,
  add column if not exists row_id uuid;
update change_log
set row_id = (coalesce(new_row, old_row) ->> 'id')::uuid
where row_id is null and coalesce(new_row, old_row) ->> 'id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
create index if not exists change_log_import on change_log (import_id) where import_id is not null;
create index if not exists change_log_row on change_log (tree_id, table_name, row_id)
  where row_id is not null;

-- The import that is running in this transaction is named by the setting
-- banyan.import_id (set by apply_import); the log carries it, and so can the
-- revert find what the import changed.
create or replace function log_change() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  tree uuid := coalesce(new.tree_id, old.tree_id);
begin
  -- When a whole tree is being deleted its rows cascade; nothing to log to.
  if not exists (select 1 from trees where id = tree) then
    return null;
  end if;
  insert into change_log (tree_id, user_id, user_name, import_id, table_name, row_id, action, old_row, new_row)
  values (
    tree,
    auth.uid(),
    (select m.display_name from tree_members m
      where m.tree_id = tree and m.user_id = auth.uid()),
    nullif(current_setting('banyan.import_id', true), '')::uuid,
    tg_table_name,
    (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end ->> 'id')::uuid,
    lower(tg_op),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return null;
end;
$$;
drop trigger if exists assertions_log on assertions;
create trigger assertions_log after insert or update or delete on assertions
  for each row execute function log_change();

-- Putting a row back as it was (revert_import) puts back its time of change too.
create or replace function touch_updated_at() returns trigger
language plpgsql
as $$
begin
  if current_setting('banyan.keep_author', true) is distinct from 'on' then
    new.updated_at := now();
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Author stamps: the database says who entered a record, not the browser
-- ---------------------------------------------------------------------------

-- Used on assertions, sources and imports. Overwrites whatever the request
-- carried. The setting banyan.keep_author is switched on by the functions that
-- put back a record as it was (revert_import) or keep a value that has no known
-- author; they bring their own values.
create or replace function stamp_author() returns trigger
language plpgsql set search_path = public
as $$
begin
  if current_setting('banyan.keep_author', true) = 'on' then
    return new;
  end if;
  new.created_by := auth.uid();
  new.author_name := (
    select m.display_name from tree_members m
    where m.tree_id = new.tree_id and m.user_id = auth.uid()
  );
  new.created_at := now();
  return new;
end;
$$;

-- A record made while an import runs belongs to that import.
create or replace function stamp_origin() returns trigger
language plpgsql set search_path = public
as $$
begin
  if new.origin_import is null then
    new.origin_import := nullif(current_setting('banyan.import_id', true), '')::uuid;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Values: how a fact's value is written, and how it maps onto the columns
-- ---------------------------------------------------------------------------
-- Canonical shapes (the same as FuzzyDate, Place and OtherEntry in
-- src/lib/types.ts):
--   givenName, patronymic, surname, maidenName, birthPlace, deathPlace: a JSON
--     string; null when empty
--   birth, death, start, end: {"year", "month"?, "day"?, "approx"?, "original"?}
--   residence: {"name", "lat", "lng"}
--   link: {"kind": "biological" | "adoptive" | "step" | "married" | "partners"}
--   other: {"title", "text"?, "date"?, "place"?}, kept as it is

create or replace function fuzzy_date(v jsonb) returns date
language sql immutable
as $$
  select case
    when v is null or jsonb_typeof(v) <> 'object' or v ->> 'year' is null then null
    else make_date(
      (v ->> 'year')::int,
      coalesce((v ->> 'month')::int, 1),
      case when v ->> 'month' is not null and v ->> 'day' is not null
        then (v ->> 'day')::int else 1 end
    )
  end;
$$;

create or replace function fuzzy_precision(v jsonb) returns date_precision
language sql immutable
as $$
  select case
    when v is null or jsonb_typeof(v) <> 'object' or v ->> 'year' is null then null
    when v ->> 'month' is not null and v ->> 'day' is not null then
      case when coalesce((v ->> 'approx')::boolean, false)
        then 'about_exact' else 'exact' end
    when v ->> 'month' is not null then
      case when coalesce((v ->> 'approx')::boolean, false)
        then 'about_month' else 'month' end
    else
      case when coalesce((v ->> 'approx')::boolean, false)
        then 'about' else 'year' end
  end::date_precision;
$$;

create or replace function fuzzy_original(v jsonb) returns text
language sql immutable
as $$
  select case
    when v is null or jsonb_typeof(v) <> 'object' or v ->> 'year' is null then null
    else nullif(v ->> 'original', '')
  end;
$$;

-- The three date columns back into one value.
create or replace function to_fuzzy(d date, p date_precision, o text) returns jsonb
language sql immutable
as $$
  select case when d is null then null else jsonb_strip_nulls(jsonb_build_object(
    'year', extract(year from d)::int,
    'month', case when p in ('month', 'about_month', 'exact', 'about_exact')
      then extract(month from d)::int end,
    'day', case when p in ('exact', 'about_exact') then extract(day from d)::int end,
    'approx', case when p in ('about', 'about_month', 'about_exact') then true end,
    'original', o
  )) end;
$$;

-- A value in its one canonical form, so that two values can be compared.
create or replace function fact_canonical(field text, v jsonb) returns jsonb
language sql immutable
as $$
  select case
    when v is null or v = 'null'::jsonb then null
    when field in ('birth', 'death', 'start', 'end') then
      to_fuzzy(fuzzy_date(v), fuzzy_precision(v), fuzzy_original(v))
    when field in ('givenName', 'patronymic', 'surname', 'maidenName', 'birthPlace', 'deathPlace') then
      to_jsonb(nullif(btrim(v #>> '{}'), ''))
    when field = 'residence' then
      case when nullif(v ->> 'name', '') is null then null
        else jsonb_build_object('name', v ->> 'name',
          'lat', (v ->> 'lat')::float8, 'lng', (v ->> 'lng')::float8) end
    when field = 'link' then
      case when v ->> 'kind' is null then null
        else jsonb_build_object('kind', v ->> 'kind') end
    else v
  end;
$$;

-- The current value of a fact, read from the columns of a row.
create or replace function person_fact(p people, field text) returns jsonb
language sql immutable
as $$
  select case field
    when 'givenName' then to_jsonb(nullif(p.given_name, ''))
    when 'patronymic' then to_jsonb(nullif(p.patronymic, ''))
    when 'surname' then to_jsonb(nullif(p.surname, ''))
    when 'maidenName' then to_jsonb(nullif(p.maiden_name, ''))
    when 'birth' then to_fuzzy(p.birth_date, p.birth_precision, p.birth_date_original)
    when 'death' then to_fuzzy(p.death_date, p.death_precision, p.death_date_original)
    when 'birthPlace' then to_jsonb(nullif(p.birth_place, ''))
    when 'deathPlace' then to_jsonb(nullif(p.death_place, ''))
    when 'residence' then case when p.residence_place is null then null
      else jsonb_build_object('name', p.residence_place,
        'lat', p.residence_lat, 'lng', p.residence_lng) end
  end;
$$;

create or replace function parent_link_fact(l parent_links, field text) returns jsonb
language sql immutable
as $$
  select case field when 'link' then jsonb_build_object('kind', l.kind) end;
$$;

create or replace function partnership_fact(p partnerships, field text) returns jsonb
language sql immutable
as $$
  select case field
    when 'link' then jsonb_build_object('kind', p.kind)
    when 'start' then to_fuzzy(p.start_date, p.start_precision, p.start_date_original)
    when 'end' then to_fuzzy(p.end_date, p.end_precision, p.end_date_original)
  end;
$$;

-- The same by id. kind is 'person', 'parent_link' or 'partnership'. Runs with
-- the rights of the caller. Free-form entries have no column: null.
create or replace function fact_current(kind text, subject uuid, field text) returns jsonb
language plpgsql stable set search_path = public
as $$
declare
  p people;
  l parent_links;
  s partnerships;
begin
  if kind = 'person' then
    select * into p from people x where x.id = subject;
    return fact_canonical(field, person_fact(p, field));
  elsif kind = 'parent_link' then
    select * into l from parent_links x where x.id = subject;
    return fact_canonical(field, parent_link_fact(l, field));
  elsif kind = 'partnership' then
    select * into s from partnerships x where x.id = subject;
    return fact_canonical(field, partnership_fact(s, field));
  end if;
  raise exception 'unknown subject kind %', kind;
end;
$$;

-- Writes a value into the column(s) of the fact. Does nothing when the column
-- already holds it, which is what ends the loop between the triggers.
create or replace function fact_set(kind text, subject uuid, field text, val jsonb) returns void
language plpgsql set search_path = public
as $$
declare
  cv jsonb := fact_canonical(field, val);
begin
  if field = 'other' then
    return;
  end if;
  if cv is not distinct from fact_current(kind, subject, field) then
    return;
  end if;
  if kind = 'person' then
    case field
      when 'givenName' then update people set given_name = coalesce(cv #>> '{}', '') where id = subject;
      when 'surname' then update people set surname = coalesce(cv #>> '{}', '') where id = subject;
      when 'patronymic' then update people set patronymic = cv #>> '{}' where id = subject;
      when 'maidenName' then update people set maiden_name = cv #>> '{}' where id = subject;
      when 'birthPlace' then update people set birth_place = cv #>> '{}' where id = subject;
      when 'deathPlace' then update people set death_place = cv #>> '{}' where id = subject;
      when 'birth' then update people set birth_date = fuzzy_date(cv),
        birth_precision = fuzzy_precision(cv), birth_date_original = fuzzy_original(cv)
        where id = subject;
      when 'death' then update people set death_date = fuzzy_date(cv),
        death_precision = fuzzy_precision(cv), death_date_original = fuzzy_original(cv)
        where id = subject;
      when 'residence' then update people set
        residence_place = cv ->> 'name', residence_lat = (cv ->> 'lat')::float8,
        residence_lng = (cv ->> 'lng')::float8
        where id = subject;
      else raise exception 'no such person field: %', field;
    end case;
  elsif kind = 'parent_link' then
    if field = 'link' and cv is not null then
      update parent_links set kind = (cv ->> 'kind')::parent_kind where id = subject;
    end if;
  elsif kind = 'partnership' then
    case field
      when 'link' then
        if cv is not null then
          update partnerships set kind = (cv ->> 'kind')::partnership_kind where id = subject;
        end if;
      when 'start' then update partnerships set start_date = fuzzy_date(cv),
        start_precision = fuzzy_precision(cv), start_date_original = fuzzy_original(cv)
        where id = subject;
      -- A partnership that has an end date is over.
      when 'end' then update partnerships set end_date = fuzzy_date(cv),
        end_precision = fuzzy_precision(cv), end_date_original = fuzzy_original(cv),
        ended = ended or cv is not null
        where id = subject;
      else raise exception 'no such partnership field: %', field;
    end case;
  else
    raise exception 'unknown subject kind %', kind;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers on assertions
-- ---------------------------------------------------------------------------

-- Before a version is written: stamp it, keep the fixed columns fixed, and make
-- it the only accepted one of its fact.
create or replace function assertions_prepare() returns trigger
language plpgsql set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    -- What a version is about, who wrote it and when never change.
    new.tree_id := old.tree_id;
    new.person_id := old.person_id;
    new.parent_link_id := old.parent_link_id;
    new.partnership_id := old.partnership_id;
    new.field := old.field;
    new.created_by := old.created_by;
    new.author_name := old.author_name;
    new.created_at := old.created_at;
    new.origin_import := old.origin_import;
    new.origin_case := old.origin_case;
    new.origin_ref := old.origin_ref;
  end if;
  if new.is_accepted and new.field <> 'other'
     and current_setting('banyan.sync_off', true) is distinct from 'on' then
    update assertions a set is_accepted = false
    where a.id <> new.id and a.is_accepted and a.field = new.field
      and a.person_id is not distinct from new.person_id
      and a.parent_link_id is not distinct from new.parent_link_id
      and a.partnership_id is not distinct from new.partnership_id;
  end if;
  return new;
end;
$$;
drop trigger if exists assertions_a_stamp on assertions;
create trigger assertions_a_stamp before insert on assertions
  for each row execute function stamp_author();
drop trigger if exists assertions_b_origin on assertions;
create trigger assertions_b_origin before insert on assertions
  for each row execute function stamp_origin();
drop trigger if exists assertions_c_prepare on assertions;
create trigger assertions_c_prepare before insert or update on assertions
  for each row execute function assertions_prepare();
-- An update that changes nothing writes nothing: no log row, no later trigger.
-- This is what lets an import run twice without leaving a trace.
drop trigger if exists assertions_z_unchanged on assertions;
create trigger assertions_z_unchanged before update on assertions
  for each row execute function suppress_redundant_updates_trigger();

-- After an accepted version is written: its value goes into the main table.
create or replace function assertions_apply() returns trigger
language plpgsql set search_path = public
as $$
begin
  if not new.is_accepted or new.field = 'other'
     or current_setting('banyan.sync_off', true) = 'on' then
    return null;
  end if;
  if tg_op = 'UPDATE' and old.is_accepted
     and old.value is not distinct from new.value then
    return null;
  end if;
  if new.person_id is not null then
    perform fact_set('person', new.person_id, new.field, new.value);
  elsif new.parent_link_id is not null then
    perform fact_set('parent_link', new.parent_link_id, new.field, new.value);
  else
    perform fact_set('partnership', new.partnership_id, new.field, new.value);
  end if;
  return null;
end;
$$;
drop trigger if exists assertions_apply on assertions;
create trigger assertions_apply after insert or update on assertions
  for each row execute function assertions_apply();

-- ---------------------------------------------------------------------------
-- Triggers on the main tables: a page that knows nothing of versions
-- ---------------------------------------------------------------------------

-- The row's column was changed directly. If the fact has an accepted version
-- whose value differs, the version must follow: a plain version (unassessed, no
-- source, no rationale) is rewritten in place; any other stays as it was and a
-- new accepted version "unassessed" takes its place. A fact without a version
-- is unassessed already and needs nothing.
create or replace function sync_fact(tree uuid, kind text, subject uuid, fld text, cur jsonb)
returns void
language plpgsql set search_path = public
as $$
declare
  a assertions;
  has_sources boolean := false;
begin
  select x.* into a from assertions x
  where x.is_accepted and x.field = fld
    and case kind
      when 'person' then x.person_id
      when 'parent_link' then x.parent_link_id
      else x.partnership_id end = subject
  limit 1;
  if not found or fact_canonical(fld, a.value) is not distinct from cur then
    return;
  end if;
  -- assertion_sources arrives with the next migration.
  if to_regclass('public.assertion_sources') is not null then
    execute 'select exists (select 1 from assertion_sources where assertion_id = $1)'
      into has_sources using a.id;
  end if;
  if a.status = 'unassessed' and a.rationale is null and not has_sources then
    update assertions set value = cur where id = a.id;
  else
    insert into assertions (tree_id, person_id, parent_link_id, partnership_id, field,
                            value, status, is_accepted)
    values (tree,
            case when kind = 'person' then subject end,
            case when kind = 'parent_link' then subject end,
            case when kind = 'partnership' then subject end,
            fld, cur, 'unassessed', true);
  end if;
end;
$$;

create or replace function people_sync() returns trigger
language plpgsql set search_path = public
as $$
declare
  f text;
begin
  if current_setting('banyan.sync_off', true) = 'on'
     or not exists (select 1 from assertions a where a.person_id = new.id and a.is_accepted) then
    return null;
  end if;
  foreach f in array array['givenName', 'patronymic', 'surname', 'maidenName', 'birth',
                           'birthPlace', 'death', 'deathPlace', 'residence']
  loop
    if person_fact(old, f) is distinct from person_fact(new, f) then
      perform sync_fact(new.tree_id, 'person', new.id, f, fact_canonical(f, person_fact(new, f)));
    end if;
  end loop;
  return null;
end;
$$;
drop trigger if exists people_sync on people;
create trigger people_sync after update on people
  for each row execute function people_sync();

create or replace function parent_links_sync() returns trigger
language plpgsql set search_path = public
as $$
begin
  if current_setting('banyan.sync_off', true) = 'on' then
    return null;
  end if;
  if parent_link_fact(old, 'link') is distinct from parent_link_fact(new, 'link') then
    perform sync_fact(new.tree_id, 'parent_link', new.id, 'link',
                      fact_canonical('link', parent_link_fact(new, 'link')));
  end if;
  return null;
end;
$$;
drop trigger if exists parent_links_sync on parent_links;
create trigger parent_links_sync after update on parent_links
  for each row execute function parent_links_sync();

create or replace function partnerships_sync() returns trigger
language plpgsql set search_path = public
as $$
declare
  f text;
begin
  if current_setting('banyan.sync_off', true) = 'on' then
    return null;
  end if;
  foreach f in array array['link', 'start', 'end'] loop
    if partnership_fact(old, f) is distinct from partnership_fact(new, f) then
      perform sync_fact(new.tree_id, 'partnership', new.id, f,
                        fact_canonical(f, partnership_fact(new, f)));
    end if;
  end loop;
  return null;
end;
$$;
drop trigger if exists partnerships_sync on partnerships;
create trigger partnerships_sync after update on partnerships
  for each row execute function partnerships_sync();
