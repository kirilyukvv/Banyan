# Data model

The database is Postgres on Supabase. The schema lives in
`supabase/migrations/` and is the only source of truth for it; this page
describes it for people who work on Banyan. **A migration that adds or changes a
table or a column changes this page in the same commit.** `tests/migrations.test.mjs`
fails when a table or column in a migration is not described here, or a
function is not described in [functions.md](functions.md).

Banyan has no server of its own. The browser talks to Supabase directly, so
everything that must hold is held by the database: row-level security (RLS),
constraints and triggers. Functions are in [functions.md](functions.md).

## Ideas

- **A tree** (`trees`) holds people, links and everything else. Every table
  below has `tree_id`, and every access rule is a rule on `tree_id`.
- **Roles** (`member_role`): `viewer` reads, `editor` writes, `owner` also manages
  access. `has_tree_role(tree, min_role)` answers "does the signed-in user have
  at least this role". Policies are written with it.
- **Facts and versions.** The value that the tree draws stays in the main
  tables (`people`, `parent_links`, `partnerships`). Reliability lives beside it.
  A *fact* is one value of a person (a name part, birth, death, residence, ...),
  one parent link, or one partnership (the link, its start, its end). A fact may
  have *versions* in `assertions`; at most one is accepted. A fact with no
  version is "unassessed" (status "no source"), so trees from before the
  reliability work need no data migration.
- **The accepted version equals the column.** Triggers keep this true in both
  directions (see "Keeping versions and columns equal" below), because a page
  that is already open knows nothing of versions and updates columns directly.
- **Authors are stamped by the database**: `created_by` and `author_name` of a
  version, a source or an import come from the signed-in user, and the browser
  cannot choose them. Members are shown by `tree_members.display_name`; the
  email address of a member is visible only to the owner (`tree_member_list`).
- **Origin.** A record made by an import carries `origin_import` (the row of
  `imports`), `origin_case` (the research case, empty for GEDCOM, CSV, JSON) and
  `origin_ref` (the record's id in the file). All three are empty for records
  entered by hand. How a record was entered has no column of its own: it follows
  from the origin and the import.

## Types

| Type | Values |
| --- | --- |
| `member_role` | `viewer`, `editor`, `owner` (in this order, so `>=` compares roles) |
| `gender` | `female`, `male`, `other`, `unknown` |
| `parent_kind` | `biological`, `adoptive`, `step` |
| `partnership_kind` | `married`, `partners` |
| `date_precision` | `exact`, `month`, `year`, `about`, `about_month`, `about_exact`. For `year` and `about` the month and day stored are January 1st; for `month` and `about_month` the day is 1 |
| `assertion_status` | `corroborated`, `single-source`, `family-testimony`, `unassessed`, `hypothesis`, `unresolved`, `contradicted` (the scale from strongest to weakest, then the two marks of attention) |
| `assertion_confidence` | `low`, `medium`, `high` |
| `source_kind` | `archive`, `database`, `publication`, `reference`, `family` |
| `source_originality` | `original`, `image`, `extract`, `index`, `transcript`, `retelling` |
| `source_role` | `supports`, `contradicts` |
| `source_directness` | `direct`, `indirect` |

## Tables

### `trees`

A family tree.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | uuid | Primary key. |
| `name` | text | Name shown to members; not empty. |
| `created_by` | uuid | The user who made the tree; becomes its owner (trigger `trees_add_owner`). |
| `created_at` | timestamptz | When it was made. |

### `tree_members`

Who has access to a tree, and as what. Primary key `(tree_id, user_id)`.

| Column | Type | Meaning |
| --- | --- | --- |
| `tree_id` | uuid | The tree. |
| `user_id` | uuid | The member (`auth.users`). |
| `role` | member_role | Their role. An owner cannot be made or removed through the API. |
| `created_at` | timestamptz | When they joined. |
| `display_name` | text | The name of the member in this tree, 1 to 80 characters. It starts as the Google account name, or the part of the email before the "@". Changed only by `set_member_name`, and only by the member. Visible to everyone with access to the tree; the email is not. |

### `people`

A person. Primary key `id`; `(id, tree_id)` is unique so that links can keep both
ends inside one tree.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | uuid | Primary key. |
| `tree_id` | uuid | The tree. |
| `given_name` | text | Given name; empty string when unknown. |
| `patronymic` | text | Patronymic. |
| `surname` | text | Surname; empty string when unknown. |
| `maiden_name` | text | Surname at birth. |
| `gender` | gender | Gender. |
| `birth_date` | date | Birth date; unknown parts are January 1st (see `birth_precision`). |
| `birth_precision` | date_precision | How much of `birth_date` is known. Set exactly when `birth_date` is. |
| `birth_date_original` | text | Birth date in the words of its source, in GEDCOM wording ("BET 1890 AND 1895"); up to 255 characters. See `src/lib/dates.ts`. |
| `birth_place` | text | Birthplace as written. |
| `death_date` | date | Death date. Not allowed for a living person. |
| `death_precision` | date_precision | Precision of `death_date`. |
| `death_date_original` | text | Death date as the source records it. |
| `death_place` | text | Place of death as written. |
| `is_living` | boolean | The person is alive. |
| `photo_path` | text | Not used by the app; the profile picture is `avatar_path`. |
| `avatar_path` | text | Storage path of the profile picture (bucket `photos`). |
| `notes` | text | Free notes. Notes, gender and `is_living` have no status. |
| `residence_place` | text | Place of residence, as named. |
| `residence_lat` | double precision | Latitude of the residence; present exactly when the place is. |
| `residence_lng` | double precision | Longitude of the residence. |
| `created_at` | timestamptz | When the row was made. |
| `updated_at` | timestamptz | Last change (`touch_updated_at`). |
| `origin_import` | uuid | The import that created the person, if any. |
| `origin_case` | text | The research case of that import, if any. |
| `origin_ref` | text | The person's id in the file. |

### `parent_links`

A parent and a child. Primary key `(child_id, parent_id)`. A link is a fact of
its own (`assertions.field = 'link'`); a link that is a hypothesis stays a row
here and is drawn with a mark.

| Column | Type | Meaning |
| --- | --- | --- |
| `tree_id` | uuid | The tree; both people must be in it. |
| `child_id` | uuid | The child. |
| `parent_id` | uuid | The parent. |
| `kind` | parent_kind | Biological, adoptive or step. |
| `id` | uuid | Stable id of the link, unique; versions refer to it. Added with the reliability work; filled for old rows. |
| `origin_import` | uuid | The import that created the link, if any. |
| `origin_case` | text | Its research case. |
| `origin_ref` | text | The link's id in the file. |

### `partnerships`

A couple. A partnership is a fact (`link`) and has two more facts, `start` and
`end`.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | uuid | Primary key. |
| `tree_id` | uuid | The tree. |
| `person_a` | uuid | One partner. |
| `person_b` | uuid | The other partner; different from `person_a`. |
| `kind` | partnership_kind | Married or partners. |
| `start_date` | date | When it began. |
| `start_precision` | date_precision | Precision of `start_date`. |
| `start_date_original` | text | The start date in the words of its source. |
| `end_date` | date | When it ended. |
| `end_precision` | date_precision | Precision of `end_date`. |
| `end_date_original` | text | The end date in the words of its source. |
| `ended` | boolean | The partnership is over; an end date alone implies it. |
| `place` | text | A place for the partnership (for example where the wedding was). Not used by the app yet; has no status. |
| `origin_import` | uuid | The import that created it, if any. |
| `origin_case` | text | Its research case. |
| `origin_ref` | text | Its id in the file. |

### `invites`

Links that give access to a tree. Seen and managed by owners only.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | uuid | Primary key. |
| `tree_id` | uuid | The tree. |
| `role` | member_role | Role given on acceptance: viewer or editor. |
| `token` | text | The secret in the link; unique. |
| `created_by` | uuid | The owner who made it. |
| `created_at` | timestamptz | When it was made. |
| `expires_at` | timestamptz | When it stops working (14 days). |

### `change_log`

Every insert, update and delete of `people`, `parent_links`, `partnerships`,
`assertions`, `sources` and `assertion_sources`, written by the trigger function
`log_change`. Nobody writes to it directly. It is the source of the history of a
fact and of the undo of an import. Readable by viewers.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | bigint | Order of events. |
| `tree_id` | uuid | The tree. |
| `user_id` | uuid | Who made the change (null for changes made without a user). |
| `table_name` | text | The table changed. |
| `action` | text | `insert`, `update` or `delete`. |
| `old_row` | jsonb | The row before (update, delete). |
| `new_row` | jsonb | The row after (insert, update). |
| `changed_at` | timestamptz | When. |
| `import_id` | uuid | The import that made the change, when it was made by `apply_import`. |
| `user_name` | text | The name of the user in the tree at that moment; stays after a rename and after access is revoked. Empty in rows made before the reliability work. |
| `row_id` | uuid | `id` of the changed row (a column of its own, because an index cannot look inside jsonb under RLS). |

### `family_colors`

The color of a family (surname) in a tree. Primary key `(tree_id, family)`.

| Column | Type | Meaning |
| --- | --- | --- |
| `tree_id` | uuid | The tree. |
| `family` | text | Family key, see `src/lib/families.ts`. |
| `color` | smallint | Index into the family palette, 0 to 7. |

### `photos`

The gallery of a person; the files are in the private storage bucket `photos`,
under `<tree id>/<person id>/<file>`.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | uuid | Primary key. |
| `tree_id` | uuid | The tree. |
| `person_id` | uuid | The person; deleted with them. |
| `path` | text | Storage path; unique. |
| `created_by` | uuid | Who added it. |
| `created_at` | timestamptz | When. |

### `assertions`

A version of a fact. Exactly one of `person_id`, `parent_link_id`,
`partnership_id` is set. At most one version of a fact is accepted (partial
unique indexes); free-form entries (`other`) are facts each, any number of them
may be accepted. Rules of access: viewers read, editors write.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | uuid | Primary key. |
| `tree_id` | uuid | The tree. |
| `person_id` | uuid | The fact is about this person. |
| `parent_link_id` | uuid | The fact is this parent link (`parent_links.id`). |
| `partnership_id` | uuid | The fact is about this partnership. |
| `field` | text | What the fact is. For a person: `givenName`, `patronymic`, `surname`, `maidenName`, `birth`, `birthPlace`, `death`, `deathPlace`, `residence`, `other`. For a parent link: `link`. For a partnership: `link`, `start`, `end`. Same names as `AssertionField` in `src/lib/types.ts`. |
| `value` | jsonb | The value, in the canonical shape of the field (below). null means empty. |
| `as_written` | text | The date or place in the words of the source. |
| `status` | assertion_status | How well the version is supported. |
| `confidence` | assertion_confidence | Optional confidence. |
| `rationale` | text | Why this status: the reasoning. |
| `is_accepted` | boolean | This is the version the tree draws; its value is in the main table. |
| `origin_import` | uuid | The import that made the version. Filled by the database for anything made while an import runs. |
| `origin_case` | text | The research case of the import. |
| `origin_ref` | text | The record's id in the file or package (`facts[].ref`, or the ref of a link). |
| `created_by` | uuid | Author, stamped from the signed-in user. Null for a version kept from before it had any (the app then reads the author from `change_log`). |
| `author_name` | text | The author's name in the tree at that moment. |
| `created_at` | timestamptz | When the version was made (stamped). |

Canonical shapes of `value` (the same as `FuzzyDate`, `Place`, `OtherEntry` in
`src/lib/types.ts`):

| Field | Shape |
| --- | --- |
| `givenName`, `patronymic`, `surname`, `maidenName`, `birthPlace`, `deathPlace` | JSON string |
| `birth`, `death`, `start`, `end` | `{"year": 1895, "month"?: 2, "day"?: 18, "approx"?: true, "original"?: "@#DJULIAN@ 18 FEB 1895"}` |
| `residence` | `{"name": "Tver", "lat": 56.86, "lng": 35.9}` |
| `link` | `{"kind": "biological"}`; the kind of a parent link or of a partnership |
| `other` | `{"title": "Service", "text"?: "...", "date"?: {FuzzyDate}, "place"?: "..."}`, kept as it is |

### `sources`

A source: a document, a database record, a publication, family testimony.
Viewers read, editors write.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | uuid | Primary key. |
| `tree_id` | uuid | The tree. |
| `title` | text | What the record is, in words; 1 to 500 characters. |
| `kind` | source_kind | Archive document, database record, publication, reference book, family testimony. |
| `citation` | text | Archive, fonds, inventory, file, sheet; or a record number. |
| `url` | text | Address of the page. Banyan neither loads nor checks it. |
| `accessed_on` | date | The day the page was opened. |
| `originality` | source_originality | Original, image of the original, extract, index, transcript, retelling. |
| `chain` | text | Independence group: copies of one record share it. |
| `note` | text | A note on reliability and legibility. |
| `informant_user` | uuid | For family testimony: the member who told it. |
| `informant_name` | text | For family testimony: the name of a relative who does not use Banyan. When both informant columns are empty on insert of a family source, they are the author. Only family sources may have them. |
| `origin_import` | uuid | The import that made the source. |
| `origin_case` | text | Its research case. |
| `origin_ref` | text | Its ref in the package. |
| `created_by` | uuid | Author, stamped. |
| `author_name` | text | Author's name at that moment, stamped. |
| `created_at` | timestamptz | When, stamped. |

### `assertion_sources`

The link of a version to a source. Both must be in the same tree (composite
foreign keys). Unique per `(assertion_id, source_id)`.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | uuid | Primary key. |
| `tree_id` | uuid | The tree. |
| `assertion_id` | uuid | The version. |
| `source_id` | uuid | The source. |
| `role` | source_role | The source supports the version, or contradicts it. |
| `directness` | source_directness | Direct or indirect evidence. |
| `quote` | text | The words as the source writes them. |

### `imports`

One row per import, and the record of its undo. Visible to editors and owners
only. Written by `apply_import` and `revert_import`.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | uuid | Primary key. |
| `tree_id` | uuid | The tree. |
| `format` | text | `research`, `gedcom`, `csv` or `json`. |
| `file_name` | text | Name of the file. |
| `case_id` | text | Research case id (research packages only). |
| `case_title` | text | Research case title. |
| `base_exported_at` | timestamptz | When the export was made that the research started from. |
| `created_by` | uuid | Who imported, stamped. |
| `author_name` | text | Their name at that moment, stamped. |
| `created_at` | timestamptz | When, stamped. |
| `summary` | jsonb | `{"counters": {...}, "report": <what the app sent>}` and, after an undo, `{"revert": {"counters", "skipped"}}`. |
| `reverted_at` | timestamptz | When the import was undone; null while it stands. |
| `reverted_by` | uuid | Who undid it. |
| `reverted_name` | text | Their name at that moment. |

### `import_decisions`

What the person decided about a match or a conflict, so that the same question
is not asked again while the value in the file stays the same. Visible to
editors and owners. A decision is identified by `(case_id, ref, person_id, field,
value_hash)`, nulls counting as empty (a unique index); a later decision
replaces the earlier one. A research package uses `case_id` and `ref`; the other
formats use `person_id`.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | uuid | Primary key. |
| `tree_id` | uuid | The tree. |
| `import_id` | uuid | The import that recorded it; the decisions of an undone import are removed. |
| `case_id` | text | Research case (research packages). |
| `ref` | text | Record in the package (research packages). |
| `person_id` | uuid | Person of the tree (other formats); the decision goes with the person. |
| `field` | text | The fact or link the question was about. |
| `value_hash` | text | Hash of the value in the file, made by the app. |
| `decision` | text | `keep` (keep mine), `accept` (take from the file), `skip`, `same` (same person), `new` (new person), `remove` (remove the version). |
| `created_at` | timestamptz | When. |

## Keeping versions and columns equal

- **A version is accepted** (insert with `is_accepted`, or update to it): the
  `assertions_prepare` trigger makes any other accepted version of the fact
  not accepted, and `assertions_apply` writes the value into the main table.
- **A column is changed directly** (`people`, `parent_links`, `partnerships`
  update): `people_sync`, `parent_links_sync` and `partnerships_sync` look at each
  fact whose column changed. If it has an accepted version with another value,
  a plain version (unassessed, no rationale, no source) is rewritten in place; any
  other version stays as it is and a new accepted version "unassessed" with the
  new value takes its place. A fact with no accepted version is left alone: it
  is unassessed already.
- Both triggers do nothing when the value is already equal, which ends the loop.
  They stand aside when the setting `banyan.sync_off` is `on` (only
  `revert_import` sets it).
- A direct edit of a value that has no version at all does not keep the old
  value. The functions that replace a value on purpose (`set_assertion`,
  `accept_assertion`, `apply_import`) first keep it as a version
  (`ensure_assertion`).

## Access

| Role | Facts, versions, sources | Imports, decisions |
| --- | --- | --- |
| Viewer | read | none |
| Editor | read and write | read, run, undo |
| Owner | read and write | read, run, undo |

The tables of the reliability work follow the rule of `people`: access goes by
`tree_id` through `has_tree_role`. The history of imports and the decisions are
for editors and owners. No policy lets a client write `change_log`.
