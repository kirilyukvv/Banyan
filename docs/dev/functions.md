# Database functions and triggers

Banyan has no server of its own, so what must pass whole or not at all runs as a
Postgres function called from the browser (`supabase.rpc(name, args)`). Tables
are described in [data-model.md](data-model.md). **A migration that adds or
changes a function changes this page in the same commit**; `tests/migrations.test.mjs`
fails when a function in a migration is not described here under a heading with
its name in backticks.

Unless said otherwise functions run with the rights of the caller
(`security invoker`): row-level security applies, so a viewer's call is turned
down by the database. `security definer` is used where a function must read
something nobody may read directly (`auth.users`), and is said below.

The names of the arguments are the keys of the object that `rpc` takes:
`supabase.rpc("apply_import", { tree, package, decisions })`.

## Entry points (called by the app)

### `apply_import`

`apply_import(tree uuid, package jsonb, decisions jsonb default '[]') returns jsonb`

Writes an import in one transaction: either all of it or nothing. The browser has
read the file, matched the people against the tree, shown the preview and
collected the person's decisions; this function writes the outcome. Editors and
owners only (`insufficient_privilege` otherwise). The function does not look for
conflicts: each entry says what to do (`action`), the app having decided.

#### The package

```json
{
  "format": "research",              // required: research | gedcom | csv | json
  "fileName": "orlovy.json",
  "case": { "id": "orlovy-2027", "title": "Orlovy" },   // required for research; ignored for the others
  "baseExportedAt": "2027-03-01T00:00:00Z",
  "people": [ ... ], "sources": [ ... ], "links": [ ... ], "facts": [ ... ],
  "removeVersions": [ "<assertion id>", ... ],
  "report": { ... }                  // anything; kept in imports.summary.report
}
```

At most 5,000 people, 5,000 sources, 50,000 links and 100,000 facts. Everything
is optional except `format`. Unknown keys are ignored. Refs are strings that
are unique among the people of the package (the ids of the file); the refs of
sources, links and facts are the ids in the file too.

**`people[]`**

```json
{ "ref": "p1",                              // required, unique
  "match": "<people.id>",                   // the person of the tree this is; absent = a new person
  "confirmLiving": true,                    // see below
  "set": { "living": false, "gender": "male" },   // only for a matched person, only by the person's decision
  "create": {                               // a new person, whole
    "givenName": "Ivan", "patronymic": "Petrovich", "surname": "Orlov", "maidenName": "...",
    "gender": "male",                       // female | male | other | unknown
    "living": false, "notes": "...",
    "birth": { "year": 1895, "month": 2, "day": 18, "approx": false, "original": "..." },
    "death": { "year": 1951 },              // ignored when living
    "birthPlace": "Kalinin", "deathPlace": "Kalinin",
    "residence": { "name": "Tver", "lat": 56.86, "lng": 35.9 }
  } }
```

- A person with `match` must be in this tree, or the import fails (`unknown person`).
- A person without `match` is created from `create` (all fields optional) and
  carries the origin (`import`, `case`, `ref`). In a research case, if a person with
  this `case` and `ref` already exists (an earlier import of the same case),
  that person is used instead and nothing is created: a second import does not
  make copies.
- A change to a matched person who is living (`is_living`) needs
  `confirmLiving: true` on the person or on the fact; otherwise the import fails
  (`a change to a living person needs confirmation`).
- `set` changes the flag `living` or `gender` of a matched person. The app sends
  it only after the person decided so.
- Facts of a person made by `create` are not repeated in `facts` unless they
  carry a status, sources or a rationale.

**`sources[]`**

```json
{ "ref": "s1", "match": "<sources.id>",    // match: reuse a source of the tree as it is
  "title": "Metrical book 1895", "kind": "archive",   // archive | database | publication | reference | family
  "citation": "F.1 op.2 d.3", "url": "https://...", "accessedOn": "2027-03-01",
  "originality": "image",   // original | image | extract | index | transcript | retelling
  "chain": "A", "note": "...",
  "informantUser": "<user id>", "informantName": "Aunt Olga" }   // family sources only
```

A source needs a `ref`. In a research case a source whose `ref` was imported
before is updated in place, not made again. Sources of different cases are never
merged.

**`links[]`**

```json
{ "ref": "l1", "type": "parent", "child": "p3", "parent": "p1", "kind": "biological",
  "action": "add",                       // add (default) | merge | update | skip
  "status": "single-source", "confidence": "high", "rationale": "...",
  "sources": [ { "source": "s1", "role": "supports", "directness": "direct", "quote": "..." } ] }

{ "ref": "l3", "type": "partnership", "a": "p1", "b": "p2", "kind": "married",
  "start": { "year": 1918 }, "end": { "year": 1940 }, "ended": true, "place": "Tver",
  "partnership": "<partnerships.id>",    // an existing partnership to merge into
  "action": "add", "status": "...", "sources": [ ... ] }
```

- `child`, `parent`, `a`, `b` are refs of `people[]`.
- A parent link that exists already is not made a second time: with a status or
  sources they are added to the accepted version of the link (`merge`), and
  `update` replaces the links to sources of this research case first.
- A partnership is made unless `partnership` names one, or (in a research case)
  one with the same `case` and `ref` exists.
- With a `status`, `sources`, `rationale` or `confidence` a new link gets an
  accepted version of `link` with them. A hypothesis is a link with `status`
  `hypothesis`.
- `skip` does nothing and is counted.
- The `ref` of a link may be named by a fact (`link`, below), for the dates of a partnership.

**`facts[]`**

```json
{ "ref": "f1",
  "person": "p1",                        // what it is about: one of person | partnership | parentLink | link
  // "partnership": "<id>", "parentLink": "<parent_links.id>", "link": "<ref of an entry of links[]>"
  "field": "birth",                      // see assertions.field in data-model.md
  "value": { "year": 1895, "month": 2, "day": 18 },    // the canonical shape of the field
  "asWritten": "18.02.1895 O.S.",
  "status": "single-source", "confidence": "high", "rationale": "...",
  "sources": [ { "source": "s1", "quote": "..." } ],   // a ref of sources[], or "sourceId": "<sources.id>"
  "action": "accept",                    // accept (default) | version | merge | update | skip
  "assertion": "<assertions.id>",        // target of merge or update; found by itself when absent
  "confirmLiving": false }
```

What `action` does:

| Action | Meaning |
| --- | --- |
| `accept` | The value becomes the accepted one and is written into the main table. The value the tree had stays as a version (kept even when it had none). With no status, no sources, no rationale and nothing to keep, only the column is written. If the accepted version already has this value, it is a `merge`. A `hypothesis` is never accepted by an import: it is kept as a version (counted in `hypothesesKept`). |
| `version` | The value is stored as a version that is not accepted; the column is untouched. ("Keep mine", and hypotheses.) |
| `merge` | The value matches. The status, confidence, rationale and sources given are added to the accepted version (made from the column when it has none). What is absent stays. |
| `update` | A record of an earlier import of this research case changed only in status or sources: the version with this `case` and `ref` gets them, and its links to sources of this case are replaced. |
| `skip` | Nothing; counted. |

`accept` and `version` of a version that this case made before (same `case`,
`ref`, field and value) find that version instead of making another, and a
free-form entry (`other`) of the same `ref` is the same entry, so a repeated
import adds nothing. A fact with an empty `value` is skipped. An `update`
with nothing to update is counted as `factsMissing`.

**`removeVersions`** deletes versions that were made by an import and are not
accepted ("the record is gone from the package; remove the version").

#### The decisions

```json
[ { "caseId": "orlovy-2027", "ref": "f2", "field": "birth", "valueHash": "ab12", "decision": "keep" },
  { "personId": "<people.id>", "field": "birthPlace", "valueHash": "cd34", "decision": "accept" } ]
```

`decision` is `keep`, `accept`, `skip`, `same`, `new` or `remove`. A research
package gives `caseId` and `ref`; the other formats give `personId`. `valueHash`
is made by the app and only compared by it. A decision for the same question
replaces the earlier one. The function stores them and does not act on them.

#### The result

```json
{ "importId": "<imports.id>",
  "counters": { "peopleCreated": 0, "peopleMatched": 0, "peopleChanged": 0,
    "sourcesCreated": 0, "sourcesMatched": 0,
    "linksCreated": 0, "linksMerged": 0, "linksSkipped": 0,
    "factsAccepted": 0, "versionsAdded": 0, "hypothesesKept": 0,
    "factsMerged": 0, "factsUpdated": 0, "factsMissing": 0, "factsSkipped": 0,
    "versionsRemoved": 0, "decisionsSaved": 0 },
  "refs": { "people": { "p1": "<id>" }, "sources": { "s1": "<id>" },
            "links": { "l1": "<id>" }, "facts": { "f1": "<id>" } } }
```

`refs.people` and `refs.sources` hold every ref of the package. `refs.links` and
`refs.facts` hold the records that this import made (ids of `parent_links` or
`partnerships`, and of versions). The same object is stored in `imports.summary`
(counters and the `report` of the package). Every row the import writes carries
`origin_import`, and every `change_log` row of it carries `import_id`.

Errors (the whole import is rolled back): unknown format, a person without a
ref, duplicate refs, a match outside the tree, an unknown ref in a link or fact,
an unknown source, a living person not confirmed, any constraint of the tables
(for example a date that does not exist, or a death date of a living person).

Performance: a package of 5,000 new people with 5,000 links takes about 1.5
seconds; each fact on an existing person about 1 millisecond. Supabase gives the
`authenticated` role a short statement timeout (8 seconds by default); a very
large import may need it raised for that role.

### `revert_import`

`revert_import(import_id uuid) returns jsonb`

Takes an import back, whole. Editors and owners only; an import can be undone
once (`reverted_at`). There is no time limit.

- Rows the import **created** (people, links, partnerships, versions, sources,
  links to sources) are deleted.
- Rows it **changed** are put back as the `change_log` recorded them (the
  `old_row` of its first change), including `updated_at`.
- Rows it **deleted** are put back.
- A row that **changed after the import** (any later row of `change_log` for it
  that does not belong to the import) is not touched. A row that other rows, made
  later, depend on (for example a person who got a new link) is not deleted.
  Both are listed in `skipped`.
- The decisions recorded by the import are removed. The undo sets
  `imports.reverted_at`, `reverted_by`, `reverted_name` and writes its own rows
  into `change_log`, without `import_id`. Authors of restored rows stay as they were.

Result: `{"importId", "counters": {"people": {"deleted": 3, "restored": 1,
"reinserted": 0}, ...}, "skipped": [{"table", "id", "reason": "changed_after" |
"has_dependents" | "error", "message"?}]}`. About 2 seconds for an import of
10,000 rows.

### `accept_assertion`

`accept_assertion(assertion_id uuid) returns jsonb`

Makes a version the accepted one of its fact and writes its value into the main
table (the "make accepted" button). The version that was accepted stays as a
version; a value that had no version is kept as one first. Editors and owners
only. Returns `{"id", "previous": <id of the version that was accepted, or null>,
"kept": <true when a version was made for the old value>}`. Accepting a
version that is accepted already does nothing.

### `set_assertion`

```
set_assertion(
  tree uuid, subject jsonb, fact_field text, fact_value jsonb,
  fact_status assertion_status default 'unassessed', fact_confidence assertion_confidence default null,
  fact_rationale text default null, fact_as_written text default null,
  fact_sources jsonb default null, make_accepted boolean default null, version_id uuid default null
) returns jsonb
```

Creates or changes a version with its status and sources, as the form of a person
does. Editors and owners only.

- `subject`: `{"person": id}`, `{"parentLink": parent_links.id}` or
  `{"partnership": id}`. It must be in the tree.
- `fact_field`, `fact_value`: see `assertions.field` and the shapes of `value`
  in data-model.md. A free-form entry (`other`) needs a `title`.
- `fact_sources`: `null` leaves the links of the version as they are (a new
  version has none); an array replaces them all. An item is
  `{"sourceId": uuid, "role", "directness", "quote"}` for a source of the tree, or
  `{"source": {title, kind, citation, url, accessedOn, originality, chain, note,
  informantUser, informantName}, "role", ...}` to make the source first.
- Without `version_id` a new version is made. `make_accepted` null or true makes
  it the accepted one: the value is written into the main table and the value the
  tree had stays as a version (kept when it has none). `false` stores a version
  that is not accepted.
- With `version_id` that version is changed: value, status, confidence, rationale
  and `as_written` are all replaced by what is given (null clears them).
  `make_accepted` true also makes it accepted; false on an accepted version is an
  error (accept another one instead).
- The author and the time are stamped by the database, not taken from the call.

Returns `{"id": <version id>, "sourceIds": [<ids of sources made>], "kept": bool}`.

### `set_member_name`

`set_member_name(tree uuid, new_name text) returns text` (security definer)

A member changes their own name in a tree: 1 to 80 characters after trimming.
Nobody can change anybody else's name; a direct `update` of
`tree_members.display_name` is refused by the trigger `tree_members_guard_name`.
Names already written into versions, sources, imports and the log do not change.
Returns the name as saved.

### `tree_member_names`

`tree_member_names(tree uuid) returns table (user_id uuid, display_name text, role member_role)`

The members of a tree by name and role, for every member (viewer and up). Unlike
`tree_member_list` it has no email addresses, and it is what the app uses to
show authors.

### `tree_member_list`

`tree_member_list(tree uuid) returns table (user_id, email, role, created_at)` (security definer)

The members of a tree with their email addresses, for the owner of the tree
only (it returns nothing to anyone else). Emails live in `auth.users`, which
nobody may read directly.

### `accept_invite`

`accept_invite(invite_token text) returns uuid` (security definer)

A signed-in user who opened an invite link becomes a member of its tree with the
role of the invite, never a lower role than they already have. The new member
gets their default name (`tree_members_default_name`). Returns the tree id.

### `has_tree_role`

`has_tree_role(tree uuid, min_role member_role) returns boolean` (security definer)

True when the signed-in user has at least `min_role` in the tree. Used by every
policy. A definer, so that the policies of `tree_members` can call it without
recursing into themselves.

## Helpers called by the functions above

Not meant to be called by the app; they run with the rights of the caller.

### `ensure_assertion`

`ensure_assertion(tree uuid, subj_kind text, subject uuid, fld text) returns uuid`

The accepted version of a fact. When the fact has none but the main table holds
a value, an accepted version "unassessed" of that value is made, without an
author (the app reads it from `change_log`), so that a replaced value stays as a
version. Returns null when the fact is empty. `subj_kind` is `person`,
`parent_link` or `partnership`.

### `save_source`

`save_source(tree uuid, s jsonb, case_id text, match uuid default null) returns jsonb`

Makes a source from the object `s` of a package (keys as in `sources[]`), or
finds it: with `match` that source is used as it is; in a research case a source
with the same `ref` is updated. Returns `{"id", "created"}`.

### `attach_sources`

`attach_sources(assertion uuid, tree uuid, items jsonb, src_ids jsonb, case_id text, replace_mode text) returns int`

Links a version to sources. `items` is an array of `{"source": ref, "sourceId",
"role", "directness", "quote"}`; `src_ids` maps refs to source ids. `replace_mode`:
`none` adds, `case` first removes the links to sources of this research case that
are not in the list, `all` removes every link that is not in the list. Links
that stay are not rewritten. Returns the number of links.

### `import_fact`

`import_fact(tree uuid, case_id text, f jsonb, subj_kind text, subject uuid, src_ids jsonb, living_ok boolean) returns text`

Writes one entry of `facts[]` (rules in `apply_import`). Returns what happened:
`accepted`, `version`, `hypothesis`, `merged`, `updated`, `missing` or `skipped`.

### `revert_restore`

`revert_restore(tbl text, only_accepted boolean) returns jsonb`

Used by `revert_import` on its temporary table `banyan_revert`: puts back the
rows of `tbl` that the import changed. `only_accepted` limits versions to those
that were not (false) or were (true) accepted before, so that two versions of a
fact are never accepted together. Returns `{"n", "failed"}`; a row that cannot be
put back is listed in `failed`.

### `revert_reinsert`

`revert_reinsert(tbl text) returns jsonb`

Puts back rows of `tbl` that the import deleted. Returns `{"n", "failed"}`.

## Values of facts

Pure functions that turn the value of a fact into columns and back. The shapes
are in data-model.md (table `assertions`).

### `fuzzy_date`

`fuzzy_date(v jsonb) returns date`: the date column of a date value; month and day
that are not known are 1. Null when there is no year.

### `fuzzy_precision`

`fuzzy_precision(v jsonb) returns date_precision`: the precision column of a date
value (`exact`, `month`, `year`, or `about_exact`, `about_month`, `about` when
`approx`).

### `fuzzy_original`

`fuzzy_original(v jsonb) returns text`: the `original` of a date value, as the
source records it.

### `to_fuzzy`

`to_fuzzy(d date, p date_precision, o text) returns jsonb`: the three date
columns back into one date value; null when there is no date.

### `fact_canonical`

`fact_canonical(field text, v jsonb) returns jsonb`: a value in its one canonical
form (dates through the columns, strings trimmed, empty as null), so that two
values can be compared.

### `person_fact`

`person_fact(p people, field text) returns jsonb`: the value of a fact of a
person, read from the columns of the row.

### `parent_link_fact`

`parent_link_fact(l parent_links, field text) returns jsonb`: the same for a
parent link (`link`: its kind).

### `partnership_fact`

`partnership_fact(p partnerships, field text) returns jsonb`: the same for a
partnership (`link`, `start`, `end`).

### `fact_current`

`fact_current(kind text, subject uuid, field text) returns jsonb`: the value a
fact has now in the main table. `kind` is `person`, `parent_link` or `partnership`.

### `fact_set`

`fact_set(kind text, subject uuid, field text, val jsonb) returns void`: writes a
value into the column(s) of a fact; does nothing when they hold it already (this
ends the loop between the triggers). An end date of a partnership also sets
`ended`.

## Trigger functions

Each is attached by a trigger of the name given or of the table.

### `add_tree_owner`

After insert on `trees` (`trees_add_owner`): the creator becomes the owner
(security definer).

### `touch_updated_at`

Before update on `people` (`people_touch`): sets `updated_at`, except while
`revert_import` puts rows back.

### `log_change`

After insert, update and delete on `people`, `parent_links`, `partnerships`,
`assertions`, `sources` and `assertion_sources` (`<table>_log`): writes
`change_log` with the user, the user's name in the tree, the import in progress
(the setting `banyan.import_id`, set by `apply_import`) and the id of the row
(security definer). Nothing is logged while a whole tree is deleted.

### `default_member_name`

`default_member_name(uid uuid) returns text` (security definer, not callable by
the app): the name of the Google account, else the part of the email before the
"@", else `Member`. Used for the backfill of `tree_members.display_name` and by
`tree_members_default_name`.

### `tree_members_default_name`

Before insert on `tree_members`: fills `display_name` when empty (security
definer).

### `tree_members_guard_name`

Before update on `tree_members`: refuses a change of `display_name` that does not
come from `set_member_name`.

### `stamp_author`

Before insert on `assertions`, `sources` and `imports`: sets `created_by`,
`author_name` and `created_at` from the signed-in user and the clock, whatever
the request said. Skipped while the setting `banyan.keep_author` is `on`, which
only `ensure_assertion` and `revert_import` switch on, to keep an author or none.
Updates cannot change them either (`assertions_prepare`, `sources_prepare`).

### `stamp_origin`

Before insert on `assertions` and `sources`: a record made while an import runs
gets that import in `origin_import`.

### `assertions_prepare`

Before insert or update on `assertions` (`assertions_c_prepare`): on update
keeps the subject, field, author, time and origin as they were; when the version
is accepted, makes the other accepted versions of the fact not accepted.

### `assertions_apply`

After insert or update on `assertions` (`assertions_apply`): writes the value of
an accepted version into the main table with `fact_set`. Not for `other`.

### `sync_fact`

`sync_fact(tree uuid, kind text, subject uuid, fld text, cur jsonb) returns void`:
the rule that keeps an accepted version equal to a column changed directly; see
"Keeping versions and columns equal" in data-model.md.

### `people_sync`

After update on `people` (`people_sync`): calls `sync_fact` for each fact whose
column changed.

### `parent_links_sync`

After update on `parent_links` (`parent_links_sync`): the same for the kind of a link.

### `partnerships_sync`

After update on `partnerships` (`partnerships_sync`): the same for kind, start and end.

### `imports_guard`

Before insert or update on `imports`: the author, format, file, case and time
never change; a new row starts not reverted and without a report; the report
(`summary`) and the undo stamp (`reverted_*`) change only while `apply_import` or
`revert_import` runs, so an editor cannot forge an author or hide an import.

### `sources_default_informant`

Before insert on `sources` (`sources_c_informant`): a source of family testimony
with nobody named gets the author as the informant.

### `sources_prepare`

Before update on `sources`: keeps the tree, author, time and origin as they were.

## Triggers without a function of their own

`assertions_z_unchanged`, `sources_z_unchanged` and `assertion_sources_z_unchanged`
use Postgres' `suppress_redundant_updates_trigger`: an update that changes
nothing writes nothing (no log row), which lets a repeated import leave no
trace.

## Settings used by the functions

Transaction-local settings, set with `set_config(name, value, true)`. A client
cannot set them: PostgREST does not expose `set_config`.

| Setting | Set by | Meaning |
| --- | --- | --- |
| `banyan.import_id` | `apply_import` | The import in progress; stamped into `change_log` and `origin_import`. |
| `banyan.sync_off` | `revert_import` | `on`: the triggers that keep versions and columns equal stand aside. |
| `banyan.keep_author` | `ensure_assertion`, `revert_import` | `on`: `stamp_author` and `touch_updated_at` leave the row as given. |
| `banyan.import_rpc` | `apply_import`, `revert_import` | `on` while they write `summary` or `reverted_*` of `imports`. |
| `banyan.member_name_rpc` | `set_member_name` | `on` while the name is being changed. |
