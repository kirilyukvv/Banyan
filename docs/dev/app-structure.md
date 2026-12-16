# App structure

Banyan is a Next.js app built as static files (`output: "export"` in
`next.config.ts`) and published on GitHub Pages. A push to `main` runs
`.github/workflows/pages.yml`, which builds the site and publishes it. The
browser works with Supabase directly.

## Modules of `src/lib`

Pure logic lives in `src/lib` and is tested without a browser. Files that tests
import use relative imports with the `.ts` extension and no path aliases, so
that `node --experimental-strip-types` can run them.

| Module | What it does |
| --- | --- |
| `types.ts` | The types of the tree: people, links, couples, facts (`Assertion`), sources, origin |
| `dates.ts` | A date as its source records it (Old Style, "before", a range) |
| `reliability.ts` | The status scale, a person's overall mark, the rules a status must obey, whether two values agree |
| `help.ts` | The list of hints, and the names and short texts of the seven statuses |
| `checks.ts` | The mistakes, gaps and suggestions of the People tab |
| `birthdays.ts` | The Birthdays tab: next birthdays, Old Style days moved to New Style, who counts as living |
| `layout.ts` | A tree turned into timeline rows; estimating years from relatives |
| `facts.ts` | Helpers of the card and the form: how a version got in, the history of a fact |
| `import.ts` | Reading GEDCOM, CSV and JSON |
| `research-import.ts` | Reading and checking a research package |
| `import-merge.ts` | Matching a file's people with the tree; the ten kinds of change |
| `import-report.ts` | The report of an applied import |
| `export.ts` | The JSON export |
| `names.ts`, `families.ts` | Guesses for names; family colours |
| `docs.ts`, `markdown.ts` | The map of the documentation and its Markdown reader |
| `i18n.tsx` | English and Russian text and the language switcher |
| `supabase/` | The client, reading trees in pages, the calls of database functions, row mapping |

## Components

`src/components/ui` holds the design system's components. Screens are built from
them (`App.tsx`, `TreeWorkspace.tsx`, `PersonPanel.tsx`, `PersonForm.tsx`,
`PeopleList.tsx`, `TimelineChart.tsx`, `ImportDialog.tsx`, `UserMenu.tsx`).
`HelpHint.tsx` is the hint with a "Learn more" link; `StatusMark.tsx` draws a
status. The documentation pages are drawn by `src/components/docs/`.

## Routes

| Route | What it is |
| --- | --- |
| `/` | The app |
| `/privacy/` | The privacy policy |
| `/design-system/` | A live reference of tokens and components |
| `/docs/`, `/docs/<page>/`, `/docs/dev/<page>/` | This documentation |

Every route is a static page. The documentation pages come from
`generateStaticParams` over the lists in `src/lib/docs.ts`; a path that is not in
the list is a 404 (`dynamicParams = false`).

## Tests

`npm test` runs `tests/run.mjs`, which runs every `tests/*.test.mjs` in its own
Node process with `--experimental-strip-types`. The tests are plain `assert`
scripts. `npm run lint` and `npx tsc --noEmit` complete the checks.

| Test | Holds |
| --- | --- |
| `migrations.test.mjs` | Every table, column and function in a migration is in these pages |
| `docs.test.mjs` | Hints resolve to a page and an anchor; user pages exist in both languages; links resolve |
| `help.test.mjs`, `reliability.test.mjs`, `checks.test.mjs` | Statuses, hints, checks |
| `import*.test.mjs`, `research-import.test.mjs`, `export.test.mjs` | The file formats and the merge |

## Design system

Read `DESIGN.md` before changing the interface. Build screens from
`src/components/ui` and the tokens in `src/app/globals.css`; never write a raw
colour in a component. After a change, look at `/design-system` and at the
screen in light and dark, and at phone width.

## Database

Migrations are in `supabase/migrations/`; the schema is described in
[Data model](data-model.md) and the functions in [Functions](functions.md). A
migration is never applied by hand to a shared project without its documentation
change.
