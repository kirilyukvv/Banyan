# File formats

Banyan reads and writes files in these formats. The reading is done in the
browser; nothing is sent to the database before the person presses "Apply".

| Format | Direction | Where it is described |
| --- | --- | --- |
| GEDCOM, CSV and JSON | Import | [Import: GEDCOM, CSV and JSON](import-files.md) (`docs/IMPORT.md`) |
| Research package (`banyan-research`) | Import | [Research package and import model](research-package.md) (`docs/RESEARCH-IMPORT.md`) |
| JSON | Export | Below, and the section "JSON exported from Banyan" of the research package page |

Code: `src/lib/import.ts` reads GEDCOM, CSV and JSON; `src/lib/research-import.ts`
reads and checks the package; `src/lib/import-merge.ts` matches the people of a
file with the tree and lists the changes; `src/lib/export.ts` writes the export.
Sample files are in `public/samples/`.

## The five steps

A file of any format is brought to the shape of a package, matched with the
tree, shown as a preview, and applied in one transaction by the database
function `apply_import` (see [functions](functions.md)). The package shape that
function takes is described there.

## The export

The export is a JSON file with the real ids of people. It holds:

| Key | Content |
| --- | --- |
| `meta` | Format, version, id and name of the tree, date of the export |
| `people[]` | The people, with `id` and `updatedAt` |
| `partnerships[]` | The couples, with `id` |
| `parentLinks[]` | The parent and child links |
| Statuses, versions, sources, other facts | The versions of each fact with status, confidence, reasoning and the sources that support or contradict them |
| Origin | The research and record a version came from, when it was imported |
| Author and method | The name of the member who entered a version and how (by hand, file import, research import). Names only: no email addresses |

The export is read back by the import by the usual rules. Keys Banyan does not
know are skipped, and `tests/export.test.mjs` pins that. Photos are not part of
the export.

## Changing a format

A change to a format changes this page, the page of the format, the sample file
in `public/samples/` and its tests in the same commit.
