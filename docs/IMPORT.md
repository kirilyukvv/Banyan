# Importing data

Banyan can bring people, links and facts into a tree from a file. Open the tree
menu beside the app name and choose **Import data**, or use **Import from a
file** on an empty tree. Banyan reads the file in the browser; nothing is
written to the tree until the last step.

Four kinds of file are accepted:

| File | Extension | Use it when |
| --- | --- | --- |
| Research package | `.json` | A research produced results for the tree. See [RESEARCH-IMPORT.md](RESEARCH-IMPORT.md). |
| GEDCOM | `.ged` | You are moving a tree from another genealogy program or site. |
| CSV | `.csv` | You keep the family in a spreadsheet, or want to type it up in one. |
| JSON | `.json` | You are producing the file with a script, or importing an export of Banyan. |

A sample of each is in `public/samples/` and can be downloaded from the import
dialog. This page describes the reading of GEDCOM, CSV and plain JSON; what
happens to the people after they are read is the same for all four formats and
is described next.

## What happens to a file

Every file goes through the same five steps:

1. **Check.** The file is read. A file that cannot be read, or has more than
   5,000 people, is refused with the reason. Records that point nowhere and
   dates that cannot be read are counted.
2. **Match people.** Each person of the file is matched to a person of the tree
   (below).
3. **Preview.** A full-screen list shows what would change, person by person:
   what the tree has, what the file has, the status and sources of each side.
4. **Decide.** Every difference between the file and the tree that is not
   obvious is yours to decide. **Apply** stays unavailable while one is open.
   The import can be closed at any step; the tree stays as it was.
5. **Apply.** The changes are written in one transaction, all or nothing, with
   a record in the import history. The whole import can be undone from there.

### How people are matched

| File | People are matched | The file carries |
| --- | --- | --- |
| Research package | By `banyanId`; new people of the package are checked for likeness | Values, statuses, sources, hypotheses |
| JSON exported from Banyan | By id, when a person with that id is in the open tree; the others by likeness | Values, statuses, sources |
| GEDCOM, CSV, JSON without ids of the tree | By likeness only | Values, with the status "Without source" |

Matching by likeness works the same for every format:

- **What counts as alike:** the same name (case and the difference between
  "ё" and "е" do not matter), a birth year within two years, a shared parent,
  child or partner that is matched already.
- **Banyan proposes an answer for each person.** "This is him" when there is
  exactly one alike person and, besides the name, the birth year or an already
  matched relative agrees. "New person" when there is nobody alike. In every
  other case there is no proposal and you choose.
- **The proposals are shown as a list before the preview.** You confirm the list
  in one action and can change any row first. Nobody is merged and nobody is
  added without that confirmation.
- **A confirmed match refines the others:** the parents, children and partners
  of a matched person are looked for among that person's relatives in the tree.
- **In an empty tree** there is nobody to match: everyone in the file is new,
  and the preview shows only additions.
- **Choosing "New person" for every row** adds the file next to what is already
  in the tree, as the import used to.
- A person with an id of the tree that is not in the tree (deleted, or the file
  was made for another tree) is shown as a deleted person and is skipped unless
  you add them as new. A file made for another tree gets a warning and every
  person is matched through your confirmation.

### What changes

After matching, each difference is one of ten kinds. Four need no question: a
**match** (the same value, the file adds a status or sources), a **new person**,
a **new link** and a **new fact** (the field is empty in the tree: it is filled;
a hypothesis is kept as a version and the field stays empty). A **refinement**
(the file's value is compatible and more exact, for example "about 1895" and
18.02.1895) is accepted by default and the old value stays as a version. A
**status only** change updates the status or sources of a record that an earlier
import of the same research brought in. The others wait for you:

| Kind | When |
| --- | --- |
| Value conflict | The values are incompatible: other exact years, other months or days, other place, other name. |
| Link conflict | A third biological parent; a link that makes a person their own ancestor; a couple that exists with other dates. |
| Living person | The file changes a fact of a person marked as living, or the mark itself. Each is confirmed on its own. |
| Deleted person | The id of the file is not in the tree. Skipped by default. |

For a conflict you can **keep mine** (the tree's value stays accepted, the
file's is stored as a version), **take from the file** (it becomes accepted, the
tree's value stays as a version) or **skip** (nothing is written, and the choice
is remembered). Refinements and conflicts also have **apply to all of this
kind**, which shows how many facts it touches and asks to confirm.

Rules that hold for every format:

- The import never deletes people, links or versions.
- A value in the tree is not replaced by one with a weaker status without a
  separate warning.
- A hypothesis is never taken as the accepted value.
- The file's answer is remembered: for a research package by research, record
  and value; for the other formats by person of the tree, field and value. The
  same question is not asked again until the value in the file changes. A
  "skip" of a new value, a new link or a refinement is remembered too, so the
  next import does not add what you declined.
- A value you changed by hand after an import is not lost: importing the
  research again shows it as a conflict marked "changed after import".
- A conflict is marked "the tree changed after the export" when the tree's value
  differs from the one the research started from.
- Loading the same file twice gives no copies. After you confirm the matches the
  preview says that nothing changes.

### Compatible values

| Fact | Refinement | Conflict |
| --- | --- | --- |
| Date | Year and month, or a full date of the same year; "about 1895" and an exact date within two years | Different exact years, different months or days |
| Place | The tree's name is wholly part of the file's name | Any other difference |
| Name | An empty part is filled; a difference of "ё", case or spaces is the same name | Another non-empty part |

## Rules for every format

- **Nothing is written before the last step.** Matching and the preview only
  read. If saving fails partway, nothing of the import is in the tree.
- **Size.** At most 5,000 people in one file. A file of 5,000 people against a
  tree of 5,000 opens its list of matches in a few seconds.
- **Encoding.** UTF-8. A CSV saved by Excel in Windows-1251 (the usual result
  of "CSV (comma delimited)" on a Russian system) is recognized as well, and so
  is UTF-16 with a byte-order mark.
- **Ids.** Each person has an id that only has to be unique inside the file.
  Links between people refer to these ids. Banyan gives everyone a new id of
  its own when it saves them.
- **Living.** If the file does not say whether a person is living, they count
  as living only when they have no death date and were born at most 110 years
  ago. A person with no birth date and no death date counts as not living.

### Dates

CSV and JSON take the same date forms:

| Written as | Meaning |
| --- | --- |
| `1922` | The year alone |
| `1922-03` or `03.1922` | Month and year |
| `1922-03-14` or `14.03.1922` | A full date |
| `~1895`, `about 1895`, `около 1895`, `1895?` | An approximate date. The mark works with any of the forms above: `~03.1922`, `about 14.03.1922`. |

Years run from 1000 to the current year. A date Banyan cannot understand is
left empty, and the dialog says how many there were.

## CSV

One person per row. The first row names the columns. Columns can be in any
order, any of them except a name can be left out, and extra columns are
ignored. The separator can be a comma, a semicolon or a tab.

| Column | Contents |
| --- | --- |
| `id` | The person's id in this file. Needed for anyone that another row links to. |
| `given_name` | Given name. This column or `surname` must be present. |
| `patronymic` | Patronymic. |
| `surname` | Current surname. |
| `maiden_name` | Surname at birth, if it changed. |
| `gender` | `female`, `male`, `other`; also `f`, `m`, `ж`, `м`. Empty means not specified. |
| `birth` | Birth date, in one of the forms above. |
| `birth_place` | Birth place. |
| `death` | Death date. |
| `living` | `yes` or `no`; also `true`, `false`, `1`, `0`, `да`, `нет`. Empty lets Banyan decide by the rule above. |
| `notes` | Free text. |
| `father_id` | The `id` of one parent. |
| `mother_id` | The `id` of the other parent. |
| `partner_ids` | The `id` of each partner, separated by `;`. Add `:` and a year for when they got together: `2:1920`. Listing the couple on one of the two rows is enough. |

Russian column names work too: `ид`, `имя`, `отчество`, `фамилия`,
`девичья фамилия`, `пол`, `дата рождения`, `место рождения`, `дата смерти`,
`жив`, `заметки`, `отец`, `мать`, `супруги`.

```csv
id,given_name,patronymic,surname,maiden_name,gender,birth,death,father_id,mother_id,partner_ids
1,Ivan,Petrovich,Orlov,,male,~1895,1943,,,2:1920
2,Maria,Stepanovna,Orlova,Belova,female,1899,1978,,,
3,Nikolai,Ivanovich,Orlov,,male,14.03.1922,1995,1,2,
```

Parents added this way are saved as biological parents. A cell that contains
the separator or a line break has to be in double quotes, which spreadsheet
programs do on their own.

## JSON

One object with three lists. Only `people` is required. **Export data** in the
account menu saves a tree as this kind of file, so an export can be imported
again, into the same tree (people are matched by id and the preview says nothing
changes) or another one (people are matched by likeness, as above). An export
also carries `meta`, statuses, versions and sources; unknown keys are ignored.

```json
{
  "people": [
    {
      "id": "ivan",
      "givenName": "Ivan",
      "patronymic": "Petrovich",
      "surname": "Orlov",
      "maidenName": "",
      "gender": "male",
      "birth": "~1895",
      "birthPlace": "Tver Governorate",
      "death": "1943",
      "living": false,
      "notes": ""
    }
  ],
  "parents": [
    { "child": "nikolai", "parent": "ivan", "kind": "biological" }
  ],
  "partnerships": [
    { "a": "ivan", "b": "maria", "kind": "married", "start": "1920", "end": "" }
  ]
}
```

| Field | Type | Contents |
| --- | --- | --- |
| `people[].id` | text | The person's id in this file. |
| `people[].givenName`, `patronymic`, `surname`, `maidenName` | text | Names. All optional. |
| `people[].gender` | text | `female`, `male`, `other` or `unknown`. |
| `people[].birth`, `death` | text | A date in one of the forms above. An object such as `{ "year": 1922, "month": 3, "day": 14, "approx": false }` works too. The object may carry `"original"`: the date as its source records it, in GEDCOM's wording (see [GEDCOM](#gedcom)), for example `{ "year": 1890, "month": 3, "day": 12, "original": "@#DJULIAN@ 12 MAR 1890" }`. An export writes it, so that nothing is lost on the way back; a record that does not agree with the date beside it is ignored. |
| `people[].birthPlace`, `notes` | text | Optional. |
| `people[].residence` | object | Optional city of residence: `{ "name": "Almaty, Kazakhstan", "lat": 43.25, "lng": 76.93 }`. |
| `people[].living` | true or false | Optional; left out, Banyan decides by the rule above. |
| `parents[].child`, `parent` | text | Ids of the child and of one parent. A child with two parents has two entries. |
| `parents[].kind` | text | `biological` (the default), `adoptive` or `step`. |
| `partnerships[].a`, `b` | text | Ids of the two partners. |
| `partnerships[].kind` | text | `married` (the default) or `partners`. |
| `partnerships[].start`, `end` | text | Optional dates, in the same forms as a birth date. |
| `partnerships[].ended` | true/false | `true` for a divorce or separation. A partnership with an `end` date counts as ended too. |

## GEDCOM

GEDCOM is the file that genealogy programs exchange. Ancestry, MyHeritage,
FamilySearch, Gramps and most others can export one. The import was
written for versions 5.5 and 5.5.1. Banyan takes these parts of the file and ignores the rest:

| GEDCOM | Becomes |
| --- | --- |
| `INDI` | A person. |
| `NAME Given /Surname/`, `GIVN`, `SURN` | Given name and surname. A second word of the given name that ends like a patronymic (`-ovich`, `-ovna`, `-ович`, `-овна` and the like) becomes the patronymic. |
| `_MARNM` | The married surname. It becomes the surname, and the surname from `NAME` becomes the maiden name. |
| `SEX` | Gender: `M`, `F`, `X`; anything else is not specified. |
| `BIRT` with `DATE` and `PLAC` | Birth date and place. |
| `DEAT` with `DATE` | Death date. A `DEAT` with no date still marks the person as not living. |
| `NOTE`, with `CONT` and `CONC` | Notes. |
| `FAM` with `HUSB`, `WIFE`, `CHIL` | A partnership between the two partners, and a parent link from each of them to each child. |
| `MARR` with `DATE` | The partnership is a marriage, starting on that date. Without `MARR` the two are saved as partners. |
| `DIV` with `DATE` | The end of the partnership. |
| `FAMC` with `PEDI adopted` or `foster` | The child's links to that family are adoptive. |

GEDCOM dates such as `14 MAR 1922`, `MAR 1922` and `1922` are read as they
are, and `ABT 1895` as an approximate date.

A date that says more keeps its record. Banyan stores the first date of the
record for the timeline, approximate unless the record gives exactly one date,
and beside it the record as the file has it. The person card and the People
table write it out in words:

| GEDCOM | Date on the timeline | Shown as |
| --- | --- | --- |
| `@#DJULIAN@ 12 MAR 1890` | 12.03.1890 | 12.03.1890 O.S. (24.03.1890 New Style) |
| `BET 1890 AND 1895` | about 1890 | between 1890 and 1895 |
| `BEF 1900`, `AFT 1900` | about 1900 | before 1900, after 1900 |
| `FROM 1890 TO 1895` | about 1890 | from 1890 to 1895 |
| `EST 1895`, `CAL 1895` | about 1895 | about 1895 |
| `INT 1890 (as told)` | about 1890 | about 1890 (as told) |

A date in the Julian calendar (Old Style) keeps its numbers: Banyan does not
move it to the Gregorian calendar, it only shows the New Style day beside it.
GEDCOM 7's spelling, `JULIAN 12 MAR 1890`, is read the same way. Changing such
a date in the form to something its record does not say drops the record.

A date in another calendar (`@#DHEBREW@`, `@#DFRENCH R@`) and a date that is
only a phrase are left empty and counted in the dialog.

Not imported: photos and other media, the sources and citations that GEDCOM may carry, events other than
birth, death, marriage and divorce, and places other than the birth place.
