# Research package and import model

Banyan imports one file in one of four formats: a research package, GEDCOM, CSV
or JSON. Every file passes the same five steps (check, match people, preview,
resolve conflicts, apply); nothing is written to the tree before the last one.
This page describes what a file carries. The reading of GEDCOM, CSV and plain
JSON is in [IMPORT.md](IMPORT.md). The code is `src/lib/research-import.ts`,
and the two must stay in step.

All examples are fictional. A sample package is
`public/samples/banyan-research-sample.json`.

## Research package

A JSON file with `"format": "banyan-research"`. Banyan does not read the
registers of the research (person, claims, relationship, artifact registers); a
converter on the research side builds the package from them.

| Part | Contents | Required |
| --- | --- | --- |
| `format`, `version` | `"banyan-research"`, `1` | Yes |
| `case` | `id` (stable id of the research), `title`, `generatedAt` | Yes (`id`) |
| `base` | `treeId` and `exportedAt` of the export the research started from | No |
| `people[]` | the people the package speaks of | Yes |
| `sources[]` | documents, records, publications, family testimony | No |
| `facts[]` | values of fields, with status and sources | No |
| `links[]` | parent links and partnerships | No |

Unknown keys, at any level, are ignored.

### `people[]`

| Key | Contents |
| --- | --- |
| `ref` | Id inside the package. Required, unique. Facts and links refer to it. |
| `banyanId` | Id of the person in the tree (the `id` of a Banyan JSON export). |
| `kind` | `existing`, `new` or `candidate`. Left out: `existing` with a `banyanId`, else `new`. `existing` without a `banyanId` is read as `new` (a warning). |
| `name` | "Surname Given Patronymic" as one text, or an object `{givenName, patronymic, surname, maidenName}`. |
| `givenName`, `patronymic`, `surname`, `maidenName` | The parts; they win over `name`. |
| `gender` | `female`, `male`, `other`, `unknown`. |
| `living` | true or false. Left out: derived by the rule of IMPORT.md from the person's birth and death facts. |
| `updatedAt`, `notes` | Optional. |

A `candidate` is a person from a source whose identity with a person of the tree
is not established; by default they are not written, only listed in the report.

### `sources[]`

`ref` (required, unique), `title`, `kind` (`archive`, `database`,
`publication`, `reference`, `family`; default `archive`), `citation`, `url`,
`accessedOn` (`YYYY-MM-DD`), `originality` (`original`, `image`, `extract`,
`index`, `transcript`, `retelling`), `chain`, `note`, `informantName`.

`chain` is the independence group. Copies, extracts, indexes and retellings of
one record share a chain; two sources with different chains (or no chain) are
independent.

### `facts[]`

| Key | Contents |
| --- | --- |
| `ref` | Required, unique. Together with `case.id` it identifies the record for repeated imports. |
| `person` | `ref` of a person. |
| `field` | `name`, `birth.date`, `birth.place`, `death.date`, `death.place`, `residence`, `other`. |
| `value` | By field, see below. |
| `original` | For a date: the source's record in GEDCOM's wording, for example `@#DJULIAN@ 18 FEB 1895`. It may also sit inside the `value` object. |
| `asWritten` | The value as the source writes it. |
| `status` | One of the seven codes: `corroborated`, `single-source`, `family-testimony`, `unassessed`, `hypothesis`, `unresolved`, `contradicted`. `strongly-corroborated` is read as `corroborated`. Left out: `unassessed`. Anything else: `unassessed` and a counter. |
| `confidence` | `low`, `medium`, `high`. |
| `rationale` | Text. |
| `supports[]`, `contradicts[]` | Source `ref`s, or objects `{source, quote, directness}` (`direct` or `indirect`). |
| `baseValue` | The tree's value when the research began; same form as `value`. |

Values:

- `birth.date`, `death.date`: any date of IMPORT.md (`1895`, `1895-02`,
  `18.02.1895`, `~1895`, `около 1895`), an object
  `{year, month, day, approx, original}`, or a GEDCOM date text (`BET 1890 AND
  1895`, `@#DJULIAN@ 12 MAR 1890`), which keeps its wording in `original`.
- `birth.place`, `death.place`: text.
- `residence`: the name of the city. Banyan looks it up in its city search at
  the preview and asks to confirm; a place that is not found stays a version and
  is not drawn on the map. An object `{name, lat, lng}` needs no lookup.
- `name`: text or object as in `people[]`.
- `other`: text, or `{title, text, date, place}`.

### `links[]`

| Key | Contents |
| --- | --- |
| `ref` | Required, unique. |
| `type` | `parent` or `partnership`. |
| `parent`, `child` | For `parent`: `ref`s of the people. (`participants: [parent, child]` also works.) |
| `a`, `b` | For `partnership`: `ref`s. (`participants: [a, b]` also works.) |
| `kind` | `biological` (default), `adoptive`, `step`; or `married` (default), `partners`. |
| `start`, `end`, `ended` | Partnerships: dates as above; `ended` true for a divorce. |
| `status`, `confidence`, `rationale` | As for facts. |
| `sources[]` | Source `ref`s or `{source, quote, directness}`; `contradicts[]` likewise. |

## Step 1: what the check does

| Finding | Result |
| --- | --- |
| Not JSON; wrong `format`; `version` not 1; no `case.id`; no people; more than 5000 people | The file is rejected: `unreadable`, `wrongFormat`, `wrongVersion`, `noCase`, `noPeople`, `tooMany`. |
| A fact or link names a person that is not in the package | Skipped; counter `unknownPersonRefs`. |
| A fact or link names a source that is not in the package | Skipped; counter `unknownSourceRefs`. |
| A date that cannot be read | The value is left out (a fact with it is dropped; a link keeps its other data); counter `badDates`. |
| A `ref` that repeats; a wrong `field`, `kind` or an empty value | Skipped; counters `duplicateRefs`, `invalidRecords`. |
| `corroborated` with sources of one chain only | Warning `corroboratedOneChain`; kept as written. |
| A status above `unassessed` with no supporting source | Warning `statusWithoutSources`; kept as written. |
| `base.treeId` differs from the open tree | Warning `baseTreeMismatch`; `trustBanyanIds` is false and `banyanId`s are only hints. |
| Facts about an existing person who is living | Warning `livingPerson` with the facts; each is confirmed separately. Uses the open tree's people when given, else the package's `living`. |

## The normalized package

All formats become `ImportPackage` (`src/lib/research-import.ts`):
`{format, fileName, case?, base?, treeName?, trustBanyanIds, people[], sources[],
facts[], links[], findings: {counters, warnings}}`.

- `parseResearchPackage(text, fileName?, options?)` reads a research package and
  returns `{ok: true, package}` or `{ok: false, error}`.
- `fromImportData(data, {format, fileName, warnings?})` brings the output of
  `parseImport` (GEDCOM, CSV, plain JSON) to the same shape: all people `new`,
  no `banyanId`, every value a fact with status `unassessed`, no sources.
- `readImportFile(fileName, text, options?)` is the one entry point: it detects a
  research package, a Banyan JSON export (has `meta`) or any other file.
- `options`: `currentYear`, `openTreeId`, `openTreePeople: {id, living}[]`.

A person has `kind` (`existing`, `new`, `candidate`), `banyanId?`, name parts,
`gender`, `living`, `livingStated`, `updatedAt?`. A fact has `person`, `field`,
`value` (date, text, `NameValue` or `OtherEntry` by field), `status`, `sources[]`
(`{source, role, directness?, quote?}`), `baseValue?`, `needsGeocoding?`,
`place?`, and for exports `accepted?`, `authorName?`, `createdAt?`. A link is a
parent link (`parent`, `child`, `kind`) or a partnership (`a`, `b`, `kind`,
`start?`, `end?`, `ended?`); both have `status`, `sources[]` and `banyanId?`.
In a non-research file, the name of each person is also a `name` fact, so that
the merge compares names the same way for every format.

## JSON exported from Banyan

The export keeps the shape of IMPORT.md and adds the following. The importer
recognizes an export by `meta.format` starting with `banyan` (the exporter
writes `"banyan-tree"`); without `meta` a JSON is a plain one and its ids are
only ids inside the file.

```json
{
  "meta": {
    "format": "banyan-tree",
    "version": 1,
    "treeId": "…",
    "treeName": "Орловы",
    "exportedAt": "2027-03-01T09:00:00Z"
  },
  "people": [
    { "id": "…", "updatedAt": "2027-02-01T00:00:00Z", "deathPlace": "…", "…": "as before" }
  ],
  "parents": [ { "child": "…", "parent": "…", "kind": "biological" } ],
  "partnerships": [ { "id": "…", "a": "…", "b": "…", "…": "as before" } ],
  "sources": [
    { "id": "…", "title": "…", "kind": "archive", "citation": "…", "url": "…",
      "accessedOn": "2027-02-10", "originality": "original", "chain": "…",
      "note": "…", "authorName": "Мария О.", "createdAt": "…" }
  ],
  "assertions": [
    { "id": "…",
      "subject": { "person": "…" },
      "field": "birth",
      "value": { "year": 1895, "month": 2, "day": 18, "original": "…" },
      "asWritten": "…", "status": "single-source", "confidence": "high",
      "rationale": "…", "accepted": true,
      "sources": [ { "sourceId": "…", "role": "supports",
                     "directness": "direct", "quote": "…" } ],
      "authorName": "Мария О.", "createdAt": "…" }
  ]
}
```

- This is the `Assertion` and `Source` of `src/lib/types.ts` as JSON; give names
  (`authorName`), never e-mail addresses or user ids. `origin` and unknown keys
  are ignored.
- `subject` is `{person}`, `{link: {childId, parentId}}` or `{partnership}`
  (the pair's id). `field` is one of the `AssertionField` names:
  `givenName`, `patronymic`, `surname`, `maidenName`, `birth`, `birthPlace`,
  `death`, `deathPlace`, `residence`, `other`, `link`. `start` and `end`
  versions of a pair are not read.
- People are `existing` and matched by `id` (`banyanId`) when the `treeId`
  equals the open tree's; otherwise `trustBanyanIds` is false and matching goes by
  similarity. `meta.exportedAt` is the date for the mark "the tree changed after
  the export".
- The accepted version of a field sets the status, sources and rationale of the
  fact made from the person's column. The four name parts make one `name` fact,
  as strong as the weakest part, with all their sources. A version that is not
  accepted becomes a fact with `accepted: false`. A `link` version sets the
  status of the parent link or the pair.
- Versions of unknown people and sources that are not in `sources[]` are skipped.

## Repeated import

Records the import makes keep `origin = {caseId, ref}`; a new package of the
same research is matched to them by that pair (`case.id`, `ref`). The merge does
this, not the reader; the reader only keeps `ref`s stable and unique.
