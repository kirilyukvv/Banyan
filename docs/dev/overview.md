# Developer documentation

This part of the documentation is for people who work on Banyan. It is written
in English, like `README.md` and the comments in the code. The part for the
people who use Banyan is on the other pages of [/docs/](/docs/), in English and
Russian.

Banyan has no server of its own. The browser, a static Next.js site, talks to a
Supabase project (Postgres, sign-in, file storage) directly. So the rules that
must hold for every client are kept in the database: row-level security,
constraints, triggers and functions.

## Pages

| Page | What is in it |
| --- | --- |
| [Data model](data-model.md) | Tables, columns, relations and enums; the schema of the database |
| [Database functions and access rules](functions.md) | Postgres functions, triggers, and the access rules per role |
| [File formats](file-formats.md) | GEDCOM, CSV and JSON, the research package and the export, with links to the two format files |
| [Import: GEDCOM, CSV and JSON](import-files.md) | `docs/IMPORT.md`: the formats and the import rules |
| [Research package and import model](research-package.md) | `docs/RESEARCH-IMPORT.md`: the package and how it is read |
| [App structure](app-structure.md) | The modules of `src/lib`, the build, the tests, the design system |

## How the documentation stays current

A change to a migration, a database function, a status or a file format goes in
the same commit as the change to these pages. Two tests hold the line:

- `tests/migrations.test.mjs` compares the tables, columns and functions in
  `supabase/migrations/` with [Data model](data-model.md) and
  [Functions](functions.md). One that is not described fails the test.
- `tests/docs.test.mjs` checks that every hint in `src/lib/help.ts` points at an
  existing page and anchor, that every user page exists in English and Russian,
  and that the links between pages resolve.

The pages are Markdown files in the repository and are built into the site at
build time, so the documentation always matches the version that is served.

## Where the files are

| Part | Files |
| --- | --- |
| User pages | `docs/user/en/<page>.md` and `docs/user/ru/<page>.md` |
| Developer pages | `docs/dev/*.md`, `docs/IMPORT.md`, `docs/RESEARCH-IMPORT.md` |
| The site | `src/app/docs/`, `src/components/docs/`, `src/lib/docs.ts`, `src/lib/markdown.ts` |
| Hints in the interface | `src/lib/help.ts` and `src/components/HelpHint.tsx` |

## Writing a page

- A page starts with one `# Title`. Its text in the navigation is that title.
- A heading takes its anchor from its text, GitHub style. To fix the anchor, end
  the heading with `{#anchor}`: the user pages do so in both languages, so that a
  link to `#corroborated` works in English and in Russian.
- Links between pages are written as relative file names (`statuses.md#hypothesis`);
  a link to a page of the other part is written as a path (`/docs/dev/functions/`).
  A link to a file that is not a page is shown as plain text.
- Tables, lists, code blocks, quotes, `code`, **bold** and *italic* are read;
  HTML is not.
- Examples contain no data of real families.
- The pages `statuses` and `import` hold the anchors that the hints link to
  (`src/lib/help.ts` lists them); renaming one means changing both together.
