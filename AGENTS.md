<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Design system

Read `DESIGN.md` before writing or changing interface code. Build screens from the components in `src/components/ui` and the tokens in `src/app/globals.css`; never write a raw color in a component. After a change, check `/design-system` and the screen you touched in light and dark.

## Documentation

The documentation is part of the product: pages for users in `docs/user/{en,ru}/`, pages for developers in `docs/dev/`, `docs/IMPORT.md` and `docs/RESEARCH-IMPORT.md`; the site builds them into `/docs/` (see `docs/dev/overview.md`).

A change to a migration, a database function, a status or a file format ships with the docs change in the same commit: `docs/dev/data-model.md` and `docs/dev/functions.md` for the database, `docs/user/` (both languages) for statuses, checks and import kinds, and the file format pages for formats. `npm test` fails when a table or function in `supabase/migrations/` is not described (`tests/migrations.test.mjs`) and when a hint in `src/lib/help.ts` has no page or anchor (`tests/docs.test.mjs`).
