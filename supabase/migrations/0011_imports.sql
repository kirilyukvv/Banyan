-- Reliability, stage 3: import with matching, its history and its undo.
--
-- A file of any format (research package, GEDCOM, CSV, JSON) is read and matched
-- in the browser; apply_import writes the result in one transaction, and
-- revert_import takes it back. The shape of the arguments is described in
-- docs/dev/functions.md. All these functions run with the rights of the caller,
-- so row-level security applies: only editors and owners get through.

create table if not exists imports (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references trees (id) on delete cascade,
  format text not null check (format in ('research', 'gedcom', 'csv', 'json')),
  file_name text check (length(file_name) <= 500),
  -- The research case of a research package; empty for the other formats.
  case_id text,
  case_title text,
  -- When the export that the research started from was made.
  base_exported_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  author_name text,
  created_at timestamptz not null default now(),
  -- Counters, the report of the import, and after an undo what it did.
  summary jsonb not null default '{}'::jsonb,
  reverted_at timestamptz,
  reverted_by uuid references auth.users (id) on delete set null,
  reverted_name text,
  unique (id, tree_id)
);
create index if not exists imports_tree on imports (tree_id, created_at desc);

-- What the person decided about a conflict or a match, so that the same
-- question is not asked again while the value in the file stays the same.
create table if not exists import_decisions (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references trees (id) on delete cascade,
  import_id uuid references imports (id) on delete cascade,
  -- Research package: case_id and ref, no person_id. Other formats: person_id,
  -- no case_id and ref.
  case_id text,
  ref text,
  person_id uuid,
  field text not null,
  -- A hash of the value in the file, made by the app.
  value_hash text not null,
  decision text not null check (decision in ('keep', 'accept', 'skip', 'same', 'new', 'remove')),
  created_at timestamptz not null default now(),
  foreign key (person_id, tree_id) references people (id, tree_id) on delete cascade
);
create unique index if not exists import_decisions_key on import_decisions (
  tree_id, (coalesce(case_id, '')), (coalesce(ref, '')),
  (coalesce(person_id::text, '')), field, value_hash
);
create index if not exists import_decisions_import on import_decisions (import_id);
create index if not exists import_decisions_person on import_decisions (person_id) where person_id is not null;

alter table imports enable row level security;
alter table import_decisions enable row level security;

-- Viewers see neither imports nor their decisions.
drop policy if exists imports_select on imports;
create policy imports_select on imports for select to authenticated
  using (has_tree_role(tree_id, 'editor'));
drop policy if exists imports_insert on imports;
create policy imports_insert on imports for insert to authenticated
  with check (has_tree_role(tree_id, 'editor'));
drop policy if exists imports_update on imports;
create policy imports_update on imports for update to authenticated
  using (has_tree_role(tree_id, 'editor')) with check (has_tree_role(tree_id, 'editor'));

drop policy if exists import_decisions_select on import_decisions;
create policy import_decisions_select on import_decisions for select to authenticated
  using (has_tree_role(tree_id, 'editor'));
drop policy if exists import_decisions_insert on import_decisions;
create policy import_decisions_insert on import_decisions for insert to authenticated
  with check (has_tree_role(tree_id, 'editor'));
drop policy if exists import_decisions_update on import_decisions;
create policy import_decisions_update on import_decisions for update to authenticated
  using (has_tree_role(tree_id, 'editor')) with check (has_tree_role(tree_id, 'editor'));
drop policy if exists import_decisions_delete on import_decisions;
create policy import_decisions_delete on import_decisions for delete to authenticated
  using (has_tree_role(tree_id, 'editor'));

drop trigger if exists imports_stamp on imports;
create trigger imports_stamp before insert on imports
  for each row execute function stamp_author();

-- An editor may write to `imports` directly (the policies above), so the
-- columns that say who did what are fixed here: the author never changes, a new
-- row starts neither reverted nor with a report, and the report and the undo
-- stamp are written only by apply_import and revert_import (they switch
-- banyan.import_rpc on for the statement).
create or replace function imports_guard() returns trigger
language plpgsql set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.reverted_at := null;
    new.reverted_by := null;
    new.reverted_name := null;
    new.summary := '{}'::jsonb;
    return new;
  end if;
  new.tree_id := old.tree_id;
  new.format := old.format;
  new.file_name := old.file_name;
  new.case_id := old.case_id;
  new.case_title := old.case_title;
  new.base_exported_at := old.base_exported_at;
  new.created_by := old.created_by;
  new.author_name := old.author_name;
  new.created_at := old.created_at;
  if current_setting('banyan.import_rpc', true) is distinct from 'on' then
    new.summary := old.summary;
    new.reverted_at := old.reverted_at;
    new.reverted_by := old.reverted_by;
    new.reverted_name := old.reverted_name;
  end if;
  return new;
end;
$$;
drop trigger if exists imports_guard on imports;
create trigger imports_guard before insert or update on imports
  for each row execute function imports_guard();

-- The origin columns added in 0009 and 0010 now have a table to point at.
alter table people drop constraint if exists people_origin_import_fkey;
alter table people add constraint people_origin_import_fkey
  foreign key (origin_import) references imports (id) on delete set null;
alter table parent_links drop constraint if exists parent_links_origin_import_fkey;
alter table parent_links add constraint parent_links_origin_import_fkey
  foreign key (origin_import) references imports (id) on delete set null;
alter table partnerships drop constraint if exists partnerships_origin_import_fkey;
alter table partnerships add constraint partnerships_origin_import_fkey
  foreign key (origin_import) references imports (id) on delete set null;
alter table assertions drop constraint if exists assertions_origin_import_fkey;
alter table assertions add constraint assertions_origin_import_fkey
  foreign key (origin_import) references imports (id) on delete set null;
alter table sources drop constraint if exists sources_origin_import_fkey;
alter table sources add constraint sources_origin_import_fkey
  foreign key (origin_import) references imports (id) on delete set null;
alter table change_log drop constraint if exists change_log_import_id_fkey;
alter table change_log add constraint change_log_import_id_fkey
  foreign key (import_id) references imports (id) on delete set null;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- The accepted version of a fact. When it has none but the main table holds a
-- value, a plain accepted version of that value is made (author unknown: the
-- app reads it from the change log), so that replacing the value keeps it as a
-- version. Returns null when the fact is empty. subj_kind is 'person',
-- 'parent_link' or 'partnership'.
create or replace function ensure_assertion(tree uuid, subj_kind text, subject uuid, fld text)
returns uuid
language plpgsql set search_path = public
as $$
declare
  aid uuid;
  cur jsonb;
  prev_keep text := coalesce(current_setting('banyan.keep_author', true), 'off');
begin
  select a.id into aid from assertions a
  where a.is_accepted and a.field = fld
    and case subj_kind
      when 'person' then a.person_id
      when 'parent_link' then a.parent_link_id
      else a.partnership_id end = subject
  limit 1;
  if found then
    return aid;
  end if;
  cur := fact_current(subj_kind, subject, fld);
  if cur is null then
    return null;
  end if;
  perform set_config('banyan.keep_author', 'on', true);
  insert into assertions (tree_id, person_id, parent_link_id, partnership_id, field, value,
                          status, is_accepted)
  values (tree,
          case when subj_kind = 'person' then subject end,
          case when subj_kind = 'parent_link' then subject end,
          case when subj_kind = 'partnership' then subject end,
          fld, cur, 'unassessed', true)
  returning id into aid;
  perform set_config('banyan.keep_author', prev_keep, true);
  return aid;
end;
$$;

-- Creates a source, or finds the one it stands for. s is a source object as
-- described in docs/dev/functions.md. With `match` the existing source is used
-- as it is. In a research case a source whose ref was already imported is
-- updated in place instead of being made again. Returns {"id", "created"}.
create or replace function save_source(tree uuid, s jsonb, case_id text, match uuid default null)
returns jsonb
language plpgsql set search_path = public
as $$
declare
  sid uuid := match;
  existing uuid;
  informant uuid := nullif(s ->> 'informantUser', '')::uuid;
begin
  if sid is not null then
    if not exists (select 1 from sources x where x.id = sid and x.tree_id = tree) then
      raise exception 'unknown source %', sid;
    end if;
    return jsonb_build_object('id', sid, 'created', false);
  end if;
  if case_id is not null and nullif(s ->> 'ref', '') is not null then
    select x.id into existing from sources x
    where x.tree_id = tree and x.origin_case = case_id and x.origin_ref = s ->> 'ref'
    order by x.created_at limit 1;
  end if;
  if existing is not null then
    update sources x set
      title = coalesce(nullif(btrim(s ->> 'title'), ''), x.title),
      kind = coalesce((s ->> 'kind')::source_kind, x.kind),
      citation = coalesce(s ->> 'citation', x.citation),
      url = coalesce(s ->> 'url', x.url),
      accessed_on = coalesce((s ->> 'accessedOn')::date, x.accessed_on),
      originality = coalesce((s ->> 'originality')::source_originality, x.originality),
      chain = coalesce(s ->> 'chain', x.chain),
      note = coalesce(s ->> 'note', x.note)
    where x.id = existing;
    return jsonb_build_object('id', existing, 'created', false);
  end if;
  insert into sources (tree_id, title, kind, citation, url, accessed_on, originality, chain,
                       note, informant_user, informant_name, origin_case, origin_ref)
  values (tree, btrim(s ->> 'title'),
          coalesce((s ->> 'kind')::source_kind, 'archive'),
          s ->> 'citation', s ->> 'url', (s ->> 'accessedOn')::date,
          (s ->> 'originality')::source_originality, s ->> 'chain', s ->> 'note',
          informant, s ->> 'informantName',
          case when nullif(s ->> 'ref', '') is not null then case_id end,
          nullif(s ->> 'ref', ''))
  returning id into sid;
  return jsonb_build_object('id', sid, 'created', true);
end;
$$;

-- Links a version to sources. items is an array of
-- {"source": <ref in src_ids> | "sourceId": uuid, "role", "directness", "quote"}.
-- replace_mode: 'none' adds to the links the version has, 'case' first removes
-- those to sources of this research case, 'all' removes every one. Returns the
-- number of links written.
create or replace function attach_sources(
  assertion uuid, tree uuid, items jsonb, src_ids jsonb, case_id text, replace_mode text
) returns int
language plpgsql set search_path = public
as $$
declare
  it jsonb;
  sid uuid;
  keep uuid[] := '{}';
  n int := 0;
begin
  -- Which sources the list names; an unknown one is an error.
  for it in select e from jsonb_array_elements(coalesce(items, '[]'::jsonb)) e loop
    sid := coalesce(nullif(it ->> 'sourceId', '')::uuid,
                    nullif(src_ids ->> (it ->> 'source'), '')::uuid);
    if sid is null then
      raise exception 'unknown source %', coalesce(it ->> 'source', it ->> 'sourceId');
    end if;
    keep := keep || sid;
  end loop;
  -- Links to other sources go; links that stay are not touched.
  if replace_mode = 'all' then
    delete from assertion_sources x
    where x.assertion_id = assertion and x.source_id <> all (keep);
  elsif replace_mode = 'case' and case_id is not null then
    delete from assertion_sources x
    using sources s
    where x.assertion_id = assertion and s.id = x.source_id and s.origin_case = case_id
      and x.source_id <> all (keep);
  end if;
  for it in select e from jsonb_array_elements(coalesce(items, '[]'::jsonb)) e loop
    sid := coalesce(nullif(it ->> 'sourceId', '')::uuid,
                    nullif(src_ids ->> (it ->> 'source'), '')::uuid);
    insert into assertion_sources (tree_id, assertion_id, source_id, role, directness, quote)
    values (tree, assertion, sid,
            coalesce((it ->> 'role')::source_role, 'supports'),
            (it ->> 'directness')::source_directness, it ->> 'quote')
    on conflict (assertion_id, source_id) do update
      set role = excluded.role, directness = excluded.directness, quote = excluded.quote;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Writes one fact of an import package. f is an entry of facts[] (see
-- docs/dev/functions.md); subj_kind and subject say what it is about. Returns
-- what was done: accepted, version, hypothesis (kept as a version), merged,
-- updated, missing (an update with nothing to update) or skipped.
create or replace function import_fact(
  tree uuid, case_id text, f jsonb, subj_kind text, subject uuid, src_ids jsonb, living_ok boolean
) returns text
language plpgsql set search_path = public
as $$
declare
  fld text := f ->> 'field';
  act text := coalesce(nullif(f ->> 'action', ''), 'accept');
  st assertion_status := coalesce(nullif(f ->> 'status', ''), 'unassessed')::assertion_status;
  val jsonb := fact_canonical(f ->> 'field', f -> 'value');
  ref text := nullif(f ->> 'ref', '');
  items jsonb := coalesce(f -> 'sources', '[]'::jsonb);
  target uuid := nullif(f ->> 'assertion', '')::uuid;
  acc assertions;
  ex assertions;
  cur jsonb;
  aid uuid;
  hypothesis boolean := false;
  bare boolean;
begin
  if act = 'skip' then
    return 'skipped';
  end if;
  if act not in ('accept', 'version', 'merge', 'update') then
    raise exception 'unknown fact action %', act;
  end if;
  -- An import never makes a hypothesis about a value the accepted one.
  if act = 'accept' and st = 'hypothesis' and fld <> 'link' then
    act := 'version';
    hypothesis := true;
  end if;
  if act in ('accept', 'version') and val is null and fld <> 'link' then
    return 'skipped';
  end if;
  if act = 'accept' and subj_kind = 'person' and not living_ok
     and exists (select 1 from people p
                 where p.id = subject and p.is_living
                   and p.origin_import is distinct from
                       nullif(current_setting('banyan.import_id', true), '')::uuid) then
    raise exception 'a change to a living person needs confirmation (person %)', subject;
  end if;

  -- The fact as the tree has it.
  if fld <> 'other' then
    select a.* into acc from assertions a
    where a.is_accepted and a.field = fld
      and case subj_kind
        when 'person' then a.person_id
        when 'parent_link' then a.parent_link_id
        else a.partnership_id end = subject
    limit 1;
  end if;
  -- A version this research case made before is found again, not made twice.
  if ref is not null and case_id is not null then
    select a.* into ex from assertions a
    where a.tree_id = tree and a.origin_case = case_id and a.origin_ref = ref
      and a.field = fld
      and case subj_kind
        when 'person' then a.person_id
        when 'parent_link' then a.parent_link_id
        else a.partnership_id end = subject
      and fact_canonical(fld, a.value) is not distinct from val
    order by a.created_at desc limit 1;
  end if;

  if act = 'accept' and acc.id is not null
     and fact_canonical(fld, acc.value) is not distinct from val then
    act := 'merge';
    target := acc.id;
  elsif act = 'accept' and fld = 'other' and ex.id is not null then
    -- A free-form entry of an earlier import of this case: the same one.
    act := 'merge';
    target := ex.id;
  end if;

  if act in ('merge', 'update') then
    if act = 'update' and target is null and ref is not null and case_id is not null then
      select a.id into target from assertions a
      where a.tree_id = tree and a.origin_case = case_id and a.origin_ref = ref
        and a.field = fld
        and case subj_kind
          when 'person' then a.person_id
          when 'parent_link' then a.parent_link_id
          else a.partnership_id end = subject
      order by a.created_at desc limit 1;
    end if;
    if act = 'merge' and target is null then
      target := ensure_assertion(tree, subj_kind, subject, fld);
    end if;
    if target is null then
      return 'missing';
    end if;
    if not exists (select 1 from assertions a where a.id = target and a.tree_id = tree) then
      raise exception 'unknown version %', target;
    end if;
    update assertions a set
      status = case when f ->> 'status' is not null then st else a.status end,
      confidence = coalesce((f ->> 'confidence')::assertion_confidence, a.confidence),
      rationale = coalesce(f ->> 'rationale', a.rationale),
      as_written = coalesce(f ->> 'asWritten', a.as_written)
    where a.id = target;
    perform attach_sources(target, tree, items, src_ids, case_id,
                           case when act = 'update' then 'case' else 'none' end);
    return case when act = 'update' then 'updated' else 'merged' end;
  end if;

  if act = 'version' then
    if ex.id is not null then
      update assertions a set status = st,
        confidence = coalesce((f ->> 'confidence')::assertion_confidence, a.confidence),
        rationale = coalesce(f ->> 'rationale', a.rationale),
        as_written = coalesce(f ->> 'asWritten', a.as_written)
      where a.id = ex.id;
      perform attach_sources(ex.id, tree, items, src_ids, case_id, 'case');
      return case when hypothesis then 'hypothesis' else 'version' end;
    end if;
    insert into assertions (tree_id, person_id, parent_link_id, partnership_id, field, value,
                            as_written, status, confidence, rationale, is_accepted,
                            origin_case, origin_ref)
    values (tree,
            case when subj_kind = 'person' then subject end,
            case when subj_kind = 'parent_link' then subject end,
            case when subj_kind = 'partnership' then subject end,
            fld, val, f ->> 'asWritten', st, (f ->> 'confidence')::assertion_confidence,
            f ->> 'rationale', false, case when ref is not null then case_id end, ref)
    returning id into aid;
    perform attach_sources(aid, tree, items, src_ids, case_id, 'none');
    return case when hypothesis then 'hypothesis' else 'version' end;
  end if;

  -- accept: the value of the file becomes the accepted one.
  cur := case when fld = 'other' then null else fact_current(subj_kind, subject, fld) end;
  if acc.id is null and cur is not null and cur is distinct from val then
    -- The value the tree had stays as a version.
    acc.id := ensure_assertion(tree, subj_kind, subject, fld);
  end if;
  if ex.id is not null and not ex.is_accepted then
    update assertions a set is_accepted = true, status = st,
      confidence = coalesce((f ->> 'confidence')::assertion_confidence, a.confidence),
      rationale = coalesce(f ->> 'rationale', a.rationale),
      as_written = coalesce(f ->> 'asWritten', a.as_written)
    where a.id = ex.id;
    perform attach_sources(ex.id, tree, items, src_ids, case_id, 'case');
    return 'accepted';
  end if;
  bare := st = 'unassessed' and jsonb_array_length(items) = 0 and fld <> 'other'
          and nullif(f ->> 'rationale', '') is null and f ->> 'confidence' is null
          and f ->> 'asWritten' is null;
  if bare and acc.id is null then
    -- Nothing to assess and nothing to keep: a missing version means "unassessed".
    perform fact_set(subj_kind, subject, fld, val);
    return 'accepted';
  end if;
  insert into assertions (tree_id, person_id, parent_link_id, partnership_id, field, value,
                          as_written, status, confidence, rationale, is_accepted,
                          origin_case, origin_ref)
  values (tree,
          case when subj_kind = 'person' then subject end,
          case when subj_kind = 'parent_link' then subject end,
          case when subj_kind = 'partnership' then subject end,
          fld, val, f ->> 'asWritten', st, (f ->> 'confidence')::assertion_confidence,
          f ->> 'rationale', true, case when ref is not null then case_id end, ref)
  returning id into aid;
  perform attach_sources(aid, tree, items, src_ids, case_id, 'none');
  return 'accepted';
end;
$$;

-- ---------------------------------------------------------------------------
-- apply_import
-- ---------------------------------------------------------------------------

create or replace function apply_import(tree uuid, package jsonb, decisions jsonb default '[]'::jsonb)
returns jsonb
language plpgsql set search_path = public
as $$
declare
  fmt text := package ->> 'format';
  case_id text := nullif(package #>> '{case,id}', '');
  imp uuid;
  people_ids jsonb;
  matched uuid[];
  src_ids jsonb := '{}'::jsonb;
  link_ids jsonb := '{}'::jsonb;   -- ref of a link entry that a fact names -> "kind:id"
  wanted_links text[];
  confirm jsonb;
  e jsonb;
  l jsonb;
  s jsonb;
  d jsonb;
  r jsonb;
  pid uuid;
  cid uuid;
  other_id uuid;
  subj_kind text;
  subject uuid;
  living_ok boolean;
  outcome text;
  act text;
  lid uuid;
  existing uuid;
  aid uuid;
  assessed boolean;
  st assertion_status;
  n int;
  c_people_created int := 0;
  c_people_matched int := 0;
  c_people_set int := 0;
  c_sources_created int := 0;
  c_sources_matched int := 0;
  c_links_created int := 0;
  c_links_merged int := 0;
  c_links_skipped int := 0;
  c_accepted int := 0;
  c_versions int := 0;
  c_hypotheses int := 0;
  c_merged int := 0;
  c_updated int := 0;
  c_missing int := 0;
  c_skipped int := 0;
  c_removed int := 0;
  c_decisions int := 0;
  counters jsonb;
begin
  if not has_tree_role(tree, 'editor') then
    raise exception 'insufficient privilege: only editors and owners can import'
      using errcode = '42501';
  end if;
  if package is null or jsonb_typeof(package) <> 'object' then
    raise exception 'package must be a JSON object';
  end if;
  if fmt is null or fmt not in ('research', 'gedcom', 'csv', 'json') then
    raise exception 'unknown import format %', fmt;
  end if;
  if fmt = 'research' and case_id is null then
    raise exception 'a research package needs case.id';
  end if;
  if fmt <> 'research' then
    case_id := null;
  end if;
  if jsonb_array_length(coalesce(package -> 'people', '[]'::jsonb)) > 5000 then
    raise exception 'at most 5000 people in one import';
  end if;
  if jsonb_array_length(coalesce(package -> 'sources', '[]'::jsonb)) > 5000
     or jsonb_array_length(coalesce(package -> 'links', '[]'::jsonb)) > 50000
     or jsonb_array_length(coalesce(package -> 'facts', '[]'::jsonb)) > 100000 then
    raise exception 'the package is too large';
  end if;
  if jsonb_array_length(coalesce(package -> 'people', '[]'::jsonb)) <> (
       select count(distinct p.e ->> 'ref')
       from jsonb_array_elements(coalesce(package -> 'people', '[]'::jsonb)) p (e)
       where nullif(p.e ->> 'ref', '') is not null) then
    raise exception 'every person needs a ref, and refs must be unique';
  end if;

  insert into imports (tree_id, format, file_name, case_id, case_title, base_exported_at)
  values (tree, fmt, package ->> 'fileName', case_id, package #>> '{case,title}',
          (package ->> 'baseExportedAt')::timestamptz)
  returning id into imp;
  -- From here on every record and every log row made carries this import.
  perform set_config('banyan.import_id', imp::text, true);

  -- People: match, or the origin of an earlier import of the same case, or new.
  select coalesce(jsonb_object_agg(x.ref, x.id), '{}'::jsonb) into people_ids
  from (
    select p.e ->> 'ref' as ref,
           coalesce(
             nullif(p.e ->> 'match', '')::uuid,
             (select q.id from people q
               where case_id is not null and q.tree_id = tree
                 and q.origin_case = case_id and q.origin_ref = p.e ->> 'ref'
               order by q.created_at limit 1),
             gen_random_uuid()) as id
    from jsonb_array_elements(coalesce(package -> 'people', '[]'::jsonb)) p (e)
  ) x;
  -- A match must be a person of this tree: the app asks for ids, it never sends them.
  select coalesce(array_agg(distinct (p.e ->> 'match')::uuid), '{}') into matched
  from jsonb_array_elements(coalesce(package -> 'people', '[]'::jsonb)) p (e)
  where nullif(p.e ->> 'match', '') is not null;
  if (select count(*) from people q where q.tree_id = tree and q.id = any (matched))
     <> coalesce(array_length(matched, 1), 0) then
    raise exception 'unknown person: a match is not in this tree';
  end if;
  select coalesce(jsonb_object_agg(p.e ->> 'ref', coalesce((p.e ->> 'confirmLiving')::boolean, false)),
                  '{}'::jsonb) into confirm
  from jsonb_array_elements(coalesce(package -> 'people', '[]'::jsonb)) p (e);

  insert into people (
    id, tree_id, given_name, patronymic, surname, maiden_name, gender, is_living, notes,
    birth_date, birth_precision, birth_date_original, birth_place,
    death_date, death_precision, death_date_original, death_place,
    residence_place, residence_lat, residence_lng, origin_import, origin_case, origin_ref)
  select (people_ids ->> (p.e ->> 'ref'))::uuid, tree,
         coalesce(btrim(p.e #>> '{create,givenName}'), ''),
         nullif(btrim(p.e #>> '{create,patronymic}'), ''),
         coalesce(btrim(p.e #>> '{create,surname}'), ''),
         nullif(btrim(p.e #>> '{create,maidenName}'), ''),
         coalesce((p.e #>> '{create,gender}')::gender, 'unknown'),
         coalesce((p.e #>> '{create,living}')::boolean, false),
         nullif(btrim(p.e #>> '{create,notes}'), ''),
         fuzzy_date(p.e #> '{create,birth}'), fuzzy_precision(p.e #> '{create,birth}'),
         fuzzy_original(p.e #> '{create,birth}'),
         nullif(btrim(p.e #>> '{create,birthPlace}'), ''),
         case when coalesce((p.e #>> '{create,living}')::boolean, false) then null
              else fuzzy_date(p.e #> '{create,death}') end,
         case when coalesce((p.e #>> '{create,living}')::boolean, false) then null
              else fuzzy_precision(p.e #> '{create,death}') end,
         case when coalesce((p.e #>> '{create,living}')::boolean, false) then null
              else fuzzy_original(p.e #> '{create,death}') end,
         nullif(btrim(p.e #>> '{create,deathPlace}'), ''),
         nullif(p.e #>> '{create,residence,name}', ''),
         case when nullif(p.e #>> '{create,residence,name}', '') is not null
              then (p.e #>> '{create,residence,lat}')::float8 end,
         case when nullif(p.e #>> '{create,residence,name}', '') is not null
              then (p.e #>> '{create,residence,lng}')::float8 end,
         imp, case_id, p.e ->> 'ref'
  from jsonb_array_elements(coalesce(package -> 'people', '[]'::jsonb)) p (e)
  where not exists (select 1 from people q where q.id = (people_ids ->> (p.e ->> 'ref'))::uuid);
  get diagnostics c_people_created = row_count;
  c_people_matched := jsonb_array_length(coalesce(package -> 'people', '[]'::jsonb)) - c_people_created;

  -- Changes to the person row itself: only by the person's decision.
  for e in select p.e from jsonb_array_elements(coalesce(package -> 'people', '[]'::jsonb)) p (e)
           where p.e ? 'set' and jsonb_typeof(p.e -> 'set') = 'object' loop
    pid := (people_ids ->> (e ->> 'ref'))::uuid;
    if exists (select 1 from people q where q.id = pid and q.origin_import = imp) then
      continue;
    end if;
    if exists (select 1 from people q where q.id = pid and q.is_living)
       and not coalesce((e ->> 'confirmLiving')::boolean, false) then
      raise exception 'a change to a living person needs confirmation (person %)', e ->> 'ref';
    end if;
    update people q set
      is_living = coalesce((e #>> '{set,living}')::boolean, q.is_living),
      gender = coalesce((e #>> '{set,gender}')::gender, q.gender)
    where q.id = pid and q.tree_id = tree;
    c_people_set := c_people_set + 1;
  end loop;

  -- Sources.
  for s in select x.e from jsonb_array_elements(coalesce(package -> 'sources', '[]'::jsonb)) x (e) loop
    if nullif(s ->> 'ref', '') is null then
      raise exception 'every source needs a ref';
    end if;
    r := save_source(tree, s, case_id, nullif(s ->> 'match', '')::uuid);
    src_ids := jsonb_set(src_ids, array[s ->> 'ref'], to_jsonb(r ->> 'id'));
    if (r ->> 'created')::boolean then
      c_sources_created := c_sources_created + 1;
    else
      c_sources_matched := c_sources_matched + 1;
    end if;
  end loop;

  -- Links. Facts about a partnership may name its entry by ref.
  select coalesce(array_agg(distinct f.e ->> 'link'), '{}') into wanted_links
  from jsonb_array_elements(coalesce(package -> 'facts', '[]'::jsonb)) f (e)
  where f.e ? 'link';
  for l in select x.e from jsonb_array_elements(coalesce(package -> 'links', '[]'::jsonb)) x (e) loop
    act := coalesce(nullif(l ->> 'action', ''), 'add');
    if act not in ('add', 'merge', 'update', 'skip') then
      raise exception 'unknown link action %', act;
    end if;
    if act = 'skip' then
      c_links_skipped := c_links_skipped + 1;
      continue;
    end if;
    st := coalesce(nullif(l ->> 'status', ''), 'unassessed')::assertion_status;
    assessed := st <> 'unassessed' or jsonb_array_length(coalesce(l -> 'sources', '[]'::jsonb)) > 0
                or nullif(l ->> 'rationale', '') is not null or l ->> 'confidence' is not null;
    if l ->> 'type' = 'parent' then
      subj_kind := 'parent_link';
      pid := (people_ids ->> (l ->> 'child'))::uuid;
      cid := (people_ids ->> (l ->> 'parent'))::uuid;
      if pid is null or cid is null then
        raise exception 'link %: unknown person', coalesce(l ->> 'ref', '');
      end if;
      select x.id into lid from parent_links x where x.child_id = pid and x.parent_id = cid;
      if lid is null then
        insert into parent_links (tree_id, child_id, parent_id, kind, origin_import, origin_case, origin_ref)
        values (tree, pid, cid, coalesce((l ->> 'kind')::parent_kind, 'biological'),
                imp, case_id, nullif(l ->> 'ref', ''))
        returning id into lid;
        c_links_created := c_links_created + 1;
        if assessed then
          insert into assertions (tree_id, parent_link_id, field, value, status, confidence,
                                  rationale, is_accepted, origin_case, origin_ref)
          values (tree, lid, 'link',
                  jsonb_build_object('kind', coalesce(l ->> 'kind', 'biological')), st,
                  (l ->> 'confidence')::assertion_confidence, l ->> 'rationale', true,
                  case_id, nullif(l ->> 'ref', ''))
          returning id into aid;
          perform attach_sources(aid, tree, l -> 'sources', src_ids, case_id, 'none');
        end if;
      else
        -- The link is there already; only what the file says about it is added.
        if assessed then
          aid := ensure_assertion(tree, subj_kind, lid, 'link');
          update assertions a set
            status = case when l ->> 'status' is not null then st else a.status end,
            confidence = coalesce((l ->> 'confidence')::assertion_confidence, a.confidence),
            rationale = coalesce(l ->> 'rationale', a.rationale)
          where a.id = aid;
          perform attach_sources(aid, tree, l -> 'sources', src_ids, case_id,
                                 case when act = 'update' then 'case' else 'none' end);
        end if;
        c_links_merged := c_links_merged + 1;
      end if;
    elsif l ->> 'type' = 'partnership' then
      subj_kind := 'partnership';
      lid := nullif(l ->> 'partnership', '')::uuid;
      if lid is null and case_id is not null and nullif(l ->> 'ref', '') is not null then
        select x.id into lid from partnerships x
        where x.tree_id = tree and x.origin_case = case_id and x.origin_ref = l ->> 'ref'
        order by x.id limit 1;
      end if;
      if lid is not null and not exists (select 1 from partnerships x where x.id = lid and x.tree_id = tree) then
        raise exception 'unknown partnership %', lid;
      end if;
      if lid is null then
        pid := (people_ids ->> (l ->> 'a'))::uuid;
        cid := (people_ids ->> (l ->> 'b'))::uuid;
        if pid is null or cid is null then
          raise exception 'link %: unknown person', coalesce(l ->> 'ref', '');
        end if;
        insert into partnerships (tree_id, person_a, person_b, kind, start_date, start_precision,
                                  start_date_original, end_date, end_precision, end_date_original,
                                  ended, place, origin_import, origin_case, origin_ref)
        values (tree, pid, cid, coalesce((l ->> 'kind')::partnership_kind, 'married'),
                fuzzy_date(l -> 'start'), fuzzy_precision(l -> 'start'), fuzzy_original(l -> 'start'),
                fuzzy_date(l -> 'end'), fuzzy_precision(l -> 'end'), fuzzy_original(l -> 'end'),
                coalesce((l ->> 'ended')::boolean, false) or fuzzy_date(l -> 'end') is not null,
                nullif(btrim(l ->> 'place'), ''), imp, case_id, nullif(l ->> 'ref', ''))
        returning id into lid;
        c_links_created := c_links_created + 1;
        if assessed then
          insert into assertions (tree_id, partnership_id, field, value, status, confidence,
                                  rationale, is_accepted, origin_case, origin_ref)
          values (tree, lid, 'link',
                  jsonb_build_object('kind', coalesce(l ->> 'kind', 'married')), st,
                  (l ->> 'confidence')::assertion_confidence, l ->> 'rationale', true,
                  case_id, nullif(l ->> 'ref', ''))
          returning id into aid;
          perform attach_sources(aid, tree, l -> 'sources', src_ids, case_id, 'none');
        end if;
      else
        if assessed then
          aid := ensure_assertion(tree, subj_kind, lid, 'link');
          update assertions a set
            status = case when l ->> 'status' is not null then st else a.status end,
            confidence = coalesce((l ->> 'confidence')::assertion_confidence, a.confidence),
            rationale = coalesce(l ->> 'rationale', a.rationale)
          where a.id = aid;
          perform attach_sources(aid, tree, l -> 'sources', src_ids, case_id,
                                 case when act = 'update' then 'case' else 'none' end);
        end if;
        c_links_merged := c_links_merged + 1;
      end if;
    else
      raise exception 'unknown link type %', l ->> 'type';
    end if;
    if nullif(l ->> 'ref', '') = any (wanted_links) then
      link_ids := jsonb_set(link_ids, array[l ->> 'ref'], to_jsonb(subj_kind || ':' || lid::text));
    end if;
  end loop;

  -- Facts.
  for e in select x.e from jsonb_array_elements(coalesce(package -> 'facts', '[]'::jsonb)) x (e) loop
    -- A fact the person left out may name a person or link that is not written.
    if coalesce(nullif(e ->> 'action', ''), 'accept') = 'skip' then
      c_skipped := c_skipped + 1;
      continue;
    end if;
    living_ok := coalesce((e ->> 'confirmLiving')::boolean, false);
    if e ? 'person' then
      subj_kind := 'person';
      subject := (people_ids ->> (e ->> 'person'))::uuid;
      living_ok := living_ok or coalesce((confirm ->> (e ->> 'person'))::boolean, false);
    elsif e ? 'partnership' then
      subj_kind := 'partnership';
      subject := (e ->> 'partnership')::uuid;
    elsif e ? 'parentLink' then
      subj_kind := 'parent_link';
      subject := (e ->> 'parentLink')::uuid;
    elsif e ? 'link' then
      subj_kind := split_part(link_ids ->> (e ->> 'link'), ':', 1);
      subject := nullif(split_part(link_ids ->> (e ->> 'link'), ':', 2), '')::uuid;
    else
      raise exception 'a fact needs person, partnership, parentLink or link';
    end if;
    if subject is null then
      raise exception 'fact %: unknown subject', coalesce(e ->> 'ref', e ->> 'field');
    end if;
    if subj_kind = 'person' then
      perform 1 from people q where q.id = subject and q.tree_id = tree;
    elsif subj_kind = 'partnership' then
      perform 1 from partnerships q where q.id = subject and q.tree_id = tree;
    else
      perform 1 from parent_links q where q.id = subject and q.tree_id = tree;
    end if;
    if not found then
      raise exception 'fact %: subject is not in this tree', coalesce(e ->> 'ref', e ->> 'field');
    end if;
    outcome := import_fact(tree, case_id, e, subj_kind, subject, src_ids, living_ok);
    case outcome
      when 'accepted' then c_accepted := c_accepted + 1;
      when 'version' then c_versions := c_versions + 1;
      when 'hypothesis' then c_hypotheses := c_hypotheses + 1;
      when 'merged' then c_merged := c_merged + 1;
      when 'updated' then c_updated := c_updated + 1;
      when 'missing' then c_missing := c_missing + 1;
      else c_skipped := c_skipped + 1;
    end case;
  end loop;

  -- Versions that the research dropped: only import-made, not accepted ones.
  if jsonb_typeof(package -> 'removeVersions') = 'array' then
    delete from assertions a
    where a.tree_id = tree and not a.is_accepted and a.origin_import is not null
      and a.id::text in (select jsonb_array_elements_text(package -> 'removeVersions'));
    get diagnostics c_removed = row_count;
  end if;

  -- Decisions are remembered, the latest for a question replacing the earlier.
  for d in select x.e from jsonb_array_elements(coalesce(decisions, '[]'::jsonb)) x (e) loop
    delete from import_decisions x
    where x.tree_id = tree
      and coalesce(x.case_id, '') = coalesce(d ->> 'caseId', '')
      and coalesce(x.ref, '') = coalesce(d ->> 'ref', '')
      and coalesce(x.person_id::text, '') = coalesce(d ->> 'personId', '')
      and x.field = d ->> 'field' and x.value_hash = d ->> 'valueHash';
    insert into import_decisions (tree_id, import_id, case_id, ref, person_id, field, value_hash, decision)
    values (tree, imp, nullif(d ->> 'caseId', ''), nullif(d ->> 'ref', ''),
            nullif(d ->> 'personId', '')::uuid, d ->> 'field', d ->> 'valueHash', d ->> 'decision');
    c_decisions := c_decisions + 1;
  end loop;

  counters := jsonb_build_object(
    'peopleCreated', c_people_created, 'peopleMatched', c_people_matched,
    'peopleChanged', c_people_set,
    'sourcesCreated', c_sources_created, 'sourcesMatched', c_sources_matched,
    'linksCreated', c_links_created, 'linksMerged', c_links_merged, 'linksSkipped', c_links_skipped,
    'factsAccepted', c_accepted, 'versionsAdded', c_versions, 'hypothesesKept', c_hypotheses,
    'factsMerged', c_merged, 'factsUpdated', c_updated, 'factsMissing', c_missing,
    'factsSkipped', c_skipped, 'versionsRemoved', c_removed, 'decisionsSaved', c_decisions);
  perform set_config('banyan.import_rpc', 'on', true);
  update imports i set summary = jsonb_build_object(
    'counters', counters, 'report', coalesce(package -> 'report', 'null'::jsonb))
  where i.id = imp;
  perform set_config('banyan.import_rpc', 'off', true);
  perform set_config('banyan.import_id', '', true);

  return jsonb_build_object(
    'importId', imp,
    'counters', counters,
    'refs', jsonb_build_object(
      'people', people_ids,
      'sources', src_ids,
      'links', coalesce((
        select jsonb_object_agg(z.ref, z.id) from (
          select x.origin_ref as ref, x.id from parent_links x
            where x.origin_import = imp and x.origin_ref is not null
          union all
          select x.origin_ref, x.id from partnerships x
            where x.origin_import = imp and x.origin_ref is not null) z), '{}'::jsonb),
      'facts', coalesce((
        select jsonb_object_agg(a.origin_ref, a.id) from assertions a
        where a.origin_import = imp and a.origin_ref is not null and a.field <> 'link'),
        '{}'::jsonb)));
end;
$$;
revoke execute on function apply_import(uuid, jsonb, jsonb) from public, anon;
grant execute on function apply_import(uuid, jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- accept_assertion, set_assertion
-- ---------------------------------------------------------------------------

-- Makes a version the accepted one of its fact and writes its value into the
-- main table. The value the tree had stays as a version. Returns
-- {"id", "previous" (the version that was accepted, or null), "kept" (true when
-- the old value had no version and one was made)}.
create or replace function accept_assertion(assertion_id uuid) returns jsonb
language plpgsql set search_path = public
as $$
declare
  a assertions;
  subj_kind text;
  subject uuid;
  prev uuid;
  kept boolean := false;
begin
  select x.* into a from assertions x where x.id = assertion_id;
  if not found then
    raise exception 'version not found';
  end if;
  if not has_tree_role(a.tree_id, 'editor') then
    raise exception 'insufficient privilege' using errcode = '42501';
  end if;
  if a.is_accepted then
    return jsonb_build_object('id', a.id, 'previous', null, 'kept', false);
  end if;
  if a.field <> 'other' then
    subj_kind := case when a.person_id is not null then 'person'
                      when a.parent_link_id is not null then 'parent_link'
                      else 'partnership' end;
    subject := coalesce(a.person_id, a.parent_link_id, a.partnership_id);
    select x.id into prev from assertions x
    where x.is_accepted and x.field = a.field
      and x.person_id is not distinct from a.person_id
      and x.parent_link_id is not distinct from a.parent_link_id
      and x.partnership_id is not distinct from a.partnership_id;
    if prev is null then
      prev := ensure_assertion(a.tree_id, subj_kind, subject, a.field);
      kept := prev is not null;
    end if;
  end if;
  update assertions x set is_accepted = true where x.id = a.id;
  return jsonb_build_object('id', a.id, 'previous', prev, 'kept', kept);
end;
$$;
revoke execute on function accept_assertion(uuid) from public, anon;
grant execute on function accept_assertion(uuid) to authenticated;

-- Creates a version of a fact or changes one, with its status and sources, as
-- the form of a person does. See docs/dev/functions.md for the arguments.
-- Returns {"id", "sourceIds", "kept"}.
create or replace function set_assertion(
  tree uuid,
  subject jsonb,
  fact_field text,
  fact_value jsonb,
  fact_status assertion_status default 'unassessed',
  fact_confidence assertion_confidence default null,
  fact_rationale text default null,
  fact_as_written text default null,
  fact_sources jsonb default null,
  make_accepted boolean default null,
  version_id uuid default null
) returns jsonb
language plpgsql set search_path = public
as $$
declare
  subj_kind text;
  subj_id uuid;
  val jsonb := fact_canonical(fact_field, fact_value);
  cur jsonb;
  a assertions;
  aid uuid;
  kept uuid;
  it jsonb;
  items jsonb := '[]'::jsonb;
  r jsonb;
  new_ids jsonb := '[]'::jsonb;
  promote boolean;
begin
  if not has_tree_role(tree, 'editor') then
    raise exception 'insufficient privilege' using errcode = '42501';
  end if;
  if subject ? 'person' then
    subj_kind := 'person'; subj_id := (subject ->> 'person')::uuid;
    perform 1 from people x where x.id = subj_id and x.tree_id = tree;
  elsif subject ? 'parentLink' then
    subj_kind := 'parent_link'; subj_id := (subject ->> 'parentLink')::uuid;
    perform 1 from parent_links x where x.id = subj_id and x.tree_id = tree;
  elsif subject ? 'partnership' then
    subj_kind := 'partnership'; subj_id := (subject ->> 'partnership')::uuid;
    perform 1 from partnerships x where x.id = subj_id and x.tree_id = tree;
  else
    raise exception 'subject must have person, parentLink or partnership';
  end if;
  if not found then
    raise exception 'the subject is not in this tree';
  end if;
  if fact_field = 'other' and (jsonb_typeof(val) is distinct from 'object'
                               or nullif(btrim(val ->> 'title'), '') is null) then
    raise exception 'a free-form entry needs a title';
  end if;

  -- New sources named in the list are made first.
  if fact_sources is not null then
    for it in select x.e from jsonb_array_elements(fact_sources) x (e) loop
      if it ? 'source' and jsonb_typeof(it -> 'source') = 'object' then
        r := save_source(tree, it -> 'source', null, null);
        new_ids := new_ids || to_jsonb(r ->> 'id');
        it := (it - 'source') || jsonb_build_object('sourceId', r ->> 'id');
      end if;
      items := items || it;
    end loop;
  end if;

  if version_id is null then
    promote := coalesce(make_accepted, true);
    if promote and fact_field <> 'other' then
      cur := fact_current(subj_kind, subj_id, fact_field);
      -- Replacing a value that has no version yet keeps it as one.
      if cur is not null and cur is distinct from val then
        kept := ensure_assertion(tree, subj_kind, subj_id, fact_field);
      end if;
    end if;
    insert into assertions (tree_id, person_id, parent_link_id, partnership_id, field, value,
                            as_written, status, confidence, rationale, is_accepted)
    values (tree,
            case when subj_kind = 'person' then subj_id end,
            case when subj_kind = 'parent_link' then subj_id end,
            case when subj_kind = 'partnership' then subj_id end,
            fact_field, val, fact_as_written, fact_status, fact_confidence,
            fact_rationale, promote)
    returning id into aid;
  else
    select x.* into a from assertions x where x.id = version_id and x.tree_id = tree;
    if not found then
      raise exception 'version not found';
    end if;
    aid := a.id;
    if make_accepted is false and a.is_accepted then
      raise exception 'accept another version instead of un-accepting this one';
    end if;
    promote := coalesce(make_accepted, false) and not a.is_accepted;
    if promote and a.field <> 'other' then
      kept := ensure_assertion(tree, subj_kind, subj_id, a.field);
    end if;
    update assertions x set
      value = val, as_written = fact_as_written, status = fact_status,
      confidence = fact_confidence, rationale = fact_rationale,
      is_accepted = x.is_accepted or promote
    where x.id = aid;
  end if;
  if fact_sources is not null then
    perform attach_sources(aid, tree, items, '{}'::jsonb, null, 'all');
  end if;
  return jsonb_build_object('id', aid, 'sourceIds', new_ids, 'kept', kept is not null);
end;
$$;
revoke execute on function set_assertion(uuid, jsonb, text, jsonb, assertion_status,
  assertion_confidence, text, text, jsonb, boolean, uuid) from public, anon;
grant execute on function set_assertion(uuid, jsonb, text, jsonb, assertion_status,
  assertion_confidence, text, text, jsonb, boolean, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- revert_import
-- ---------------------------------------------------------------------------

-- The two functions below work on the temporary table banyan_revert that
-- revert_import fills: one row per record the import touched, with what the
-- import did first and last and whether the record changed afterwards.

-- Puts records back as they were before the import changed them (first action
-- "update"). only_accepted limits the assertions to those that were (true) or
-- were not (false) accepted before: demotions go first, so that no two versions
-- of a fact are accepted together. Returns the number of records restored; a
-- record that cannot be put back goes to `failed`. Returns {"n", "failed"}.
create or replace function revert_restore(tbl text, only_accepted boolean)
returns jsonb
language plpgsql set search_path = public
as $$
declare
  cols text;
  n int;
  r record;
  restored int := 0;
  failed jsonb := '[]'::jsonb;
  filter text := case when only_accepted is null then ''
    else format(' and coalesce((r.first_old ->> %L)::boolean, false) = %L', 'is_accepted', only_accepted) end;
begin
  select string_agg(format('%I = j.%I', c.column_name, c.column_name), ', ' order by c.ordinal_position)
  into cols
  from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = tbl and c.column_name not in ('id', 'tree_id');
  begin
    execute format(
      'update %I t set %s from banyan_revert r, jsonb_populate_record(null::%I, r.first_old) j '
      'where r.table_name = %L and r.first_action = ''update'' and not r.changed_after '
      'and t.id = r.rid%s', tbl, cols, tbl, tbl, filter);
    get diagnostics n = row_count;
    return jsonb_build_object('n', n, 'failed', failed);
  exception when others then
    null;
  end;
  -- One of them failed: go on one by one and say which.
  for r in execute format(
    'select r.rid, r.first_old from banyan_revert r where r.table_name = %L '
    'and r.first_action = ''update'' and not r.changed_after%s', tbl, filter)
  loop
    begin
      execute format(
        'update %I t set %s from jsonb_populate_record(null::%I, $1) j where t.id = $2',
        tbl, cols, tbl) using r.first_old, r.rid;
      restored := restored + 1;
    exception when others then
      failed := failed || jsonb_build_object('table', tbl, 'id', r.rid, 'reason', 'error', 'message', sqlerrm);
    end;
  end loop;
  return jsonb_build_object('n', restored, 'failed', failed);
end;
$$;

-- Puts back records the import deleted (first action "delete"). Returns {"n", "failed"}.
create or replace function revert_reinsert(tbl text)
returns jsonb
language plpgsql set search_path = public
as $$
declare
  n int;
  r record;
  restored int := 0;
  failed jsonb := '[]'::jsonb;
begin
  begin
    execute format(
      'insert into %I select j.* from banyan_revert r, jsonb_populate_record(null::%I, r.first_old) j '
      'where r.table_name = %L and r.first_action = ''delete'' and r.last_action = ''delete'' '
      'and not r.changed_after on conflict do nothing', tbl, tbl, tbl);
    get diagnostics n = row_count;
    return jsonb_build_object('n', n, 'failed', failed);
  exception when others then
    null;
  end;
  for r in execute format(
    'select r.rid, r.first_old from banyan_revert r where r.table_name = %L '
    'and r.first_action = ''delete'' and r.last_action = ''delete'' and not r.changed_after', tbl)
  loop
    begin
      execute format('insert into %I select * from jsonb_populate_record(null::%I, $1) on conflict do nothing',
                     tbl, tbl) using r.first_old;
      restored := restored + 1;
    exception when others then
      failed := failed || jsonb_build_object('table', tbl, 'id', r.rid, 'reason', 'error', 'message', sqlerrm);
    end;
  end loop;
  return jsonb_build_object('n', restored, 'failed', failed);
end;
$$;

-- Takes an import back. Rows the import created are deleted, rows it changed
-- are restored from the change log, rows it deleted are put back. A row
-- changed after the import is left alone and listed in "skipped", as is a row
-- that others now depend on. The undo is itself in the log and in imports
-- (reverted_at). Returns {"importId", "counters", "skipped"}: counters say, per
-- table, how many rows were "deleted", "restored" and "reinserted".
create or replace function revert_import(import_id uuid) returns jsonb
language plpgsql set search_path = public
as $$
declare
  imp imports;
  t text;
  n int;
  res jsonb;
  skipped jsonb := '[]'::jsonb;
  counters jsonb := '{}'::jsonb;
  mine text;
begin
  select i.* into imp from imports i where i.id = import_id for update;
  if not found then
    raise exception 'import not found';
  end if;
  if not has_tree_role(imp.tree_id, 'editor') then
    raise exception 'insufficient privilege' using errcode = '42501';
  end if;
  if imp.reverted_at is not null then
    raise exception 'import already reverted';
  end if;
  -- The triggers that keep versions and columns equal stand aside: the log
  -- gives both back as they were. Authors are kept as they were too.
  perform set_config('banyan.sync_off', 'on', true);
  perform set_config('banyan.keep_author', 'on', true);
  perform set_config('banyan.import_id', '', true);

  -- What the import did to each record, and whether anything changed it later.
  drop table if exists pg_temp.banyan_revert;
  create temp table banyan_revert on commit drop as
  select k.table_name, k.rid, f.action as first_action, l.action as last_action,
         f.old_row as first_old, k.last_id,
         exists (
           select 1 from change_log c
           where c.tree_id = imp.tree_id and c.table_name = k.table_name
             and c.row_id = k.rid
             and c.id > k.last_id and c.import_id is distinct from imp.id) as changed_after
  from (
    select x.table_name, x.row_id as rid,
           min(x.id) as first_id, max(x.id) as last_id
    from change_log x
    where x.import_id = imp.id and x.tree_id = imp.tree_id
    group by 1, 2
  ) k
  join change_log f on f.id = k.first_id
  join change_log l on l.id = k.last_id
  where k.rid is not null;
  execute 'create index on banyan_revert (table_name, first_action)';

  execute 'select coalesce(jsonb_agg(jsonb_build_object(''table'', r.table_name, ''id'', r.rid, '
          '''reason'', ''changed_after'')), ''[]''::jsonb) from banyan_revert r where r.changed_after'
    into skipped;

  -- 1. Records the import made go, the ones that depend on others first. One
  --    that something else now depends on stays, and is said so.
  foreach t in array array['assertion_sources', 'assertions', 'parent_links', 'partnerships',
                           'people', 'sources'] loop
    execute format(
      'delete from %I x using banyan_revert r where r.table_name = %L and r.first_action = ''insert'' '
      'and r.last_action <> ''delete'' and not r.changed_after and x.id = r.rid and %s',
      t, t,
      case t
        when 'assertions' then 'not exists (select 1 from assertion_sources y where y.assertion_id = x.id)'
        when 'parent_links' then 'not exists (select 1 from assertions y where y.parent_link_id = x.id)'
        when 'partnerships' then 'not exists (select 1 from assertions y where y.partnership_id = x.id)'
        when 'sources' then 'not exists (select 1 from assertion_sources y where y.source_id = x.id)'
        when 'people' then
          'not exists (select 1 from parent_links y where y.child_id = x.id or y.parent_id = x.id) '
          'and not exists (select 1 from partnerships y where y.person_a = x.id or y.person_b = x.id) '
          'and not exists (select 1 from assertions y where y.person_id = x.id) '
          'and not exists (select 1 from photos y where y.person_id = x.id)'
        else 'true' end);
    get diagnostics n = row_count;
    if n > 0 then
      counters := counters || jsonb_build_object(t,
        coalesce(counters -> t, '{}'::jsonb) || jsonb_build_object('deleted', n));
    end if;
    execute format(
      'select coalesce(jsonb_agg(jsonb_build_object(''table'', %L, ''id'', r.rid, ''reason'', ''has_dependents'')), ''[]''::jsonb) '
      'from banyan_revert r join %I x on x.id = r.rid where r.table_name = %L and r.first_action = ''insert'' '
      'and r.last_action <> ''delete'' and not r.changed_after', t, t, t) into mine;
    skipped := skipped || mine::jsonb;
  end loop;

  -- 2. Records the import changed are put back, then the ones it deleted.
  foreach t in array array['people', 'sources', 'parent_links', 'partnerships', 'assertions',
                           'assertion_sources'] loop
    n := 0;
    if t = 'assertions' then
      res := revert_restore(t, false);
      n := (res ->> 'n')::int;
      skipped := skipped || (res -> 'failed');
      res := revert_restore(t, true);
    else
      res := revert_restore(t, null);
    end if;
    n := n + (res ->> 'n')::int;
    skipped := skipped || (res -> 'failed');
    if n > 0 then
      counters := counters || jsonb_build_object(t,
        coalesce(counters -> t, '{}'::jsonb) || jsonb_build_object('restored', n));
    end if;
    res := revert_reinsert(t);
    skipped := skipped || (res -> 'failed');
    if (res ->> 'n')::int > 0 then
      counters := counters || jsonb_build_object(t,
        coalesce(counters -> t, '{}'::jsonb) || jsonb_build_object('reinserted', (res ->> 'n')::int));
    end if;
  end loop;

  delete from import_decisions d where d.import_id = imp.id;
  perform set_config('banyan.sync_off', 'off', true);
  perform set_config('banyan.keep_author', 'off', true);
  perform set_config('banyan.import_rpc', 'on', true);
  update imports i set
    reverted_at = now(),
    reverted_by = auth.uid(),
    reverted_name = (select m.display_name from tree_members m
                      where m.tree_id = imp.tree_id and m.user_id = auth.uid()),
    summary = i.summary || jsonb_build_object('revert',
      jsonb_build_object('counters', counters, 'skipped', skipped))
  where i.id = imp.id;
  perform set_config('banyan.import_rpc', 'off', true);
  return jsonb_build_object('importId', imp.id, 'counters', counters, 'skipped', skipped);
end;
$$;
revoke execute on function revert_import(uuid) from public, anon;
grant execute on function revert_import(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Helpers are not an entry point
-- ---------------------------------------------------------------------------

-- The functions above that the app does not call directly run with the rights of
-- whoever calls apply_import and friends, so signed-in users keep the right to
-- run them; anonymous callers and PUBLIC do not.
revoke execute on function ensure_assertion(uuid, text, uuid, text) from public, anon;
grant execute on function ensure_assertion(uuid, text, uuid, text) to authenticated;
revoke execute on function save_source(uuid, jsonb, text, uuid) from public, anon;
grant execute on function save_source(uuid, jsonb, text, uuid) to authenticated;
revoke execute on function attach_sources(uuid, uuid, jsonb, jsonb, text, text) from public, anon;
grant execute on function attach_sources(uuid, uuid, jsonb, jsonb, text, text) to authenticated;
revoke execute on function import_fact(uuid, text, jsonb, text, uuid, jsonb, boolean) from public, anon;
grant execute on function import_fact(uuid, text, jsonb, text, uuid, jsonb, boolean) to authenticated;
revoke execute on function revert_restore(text, boolean) from public, anon;
grant execute on function revert_restore(text, boolean) to authenticated;
revoke execute on function revert_reinsert(text) from public, anon;
grant execute on function revert_reinsert(text) to authenticated;
