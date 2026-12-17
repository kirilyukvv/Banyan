# Banyan

A web app for collecting a family tree and exploring it on a timeline. It is
built for desktop first and also works on a phone.

## Status

You can create an account, sign in, create a family tree, and add, edit and
delete people and the links between them (parents, partners, children and
siblings). The data is saved in Supabase. The sign-in screen also opens a
read-only sample family.

People can also be imported from a GEDCOM, CSV or JSON file; `docs/IMPORT.md`
describes the three formats. A tree can be exported as a JSON file in the
same format. Trees, import, export, language and theme are all in the menu
under the person icon.

Each person can have a city of residence, found by name in the form. The Map
tab shows those cities on a plain world map of country outlines (Mercator, like the usual web maps); it can be
dragged but does not zoom, and cities too close to draw apart share one dot.

The Birthdays tab lists the birthdays of the next 30 days, then the year month
by month from the current one. "Actual" (the default) hides people who have
died; "Everyone" shows them too, with the years they lived. A birthday needs a
day and a month of birth; an Old Style date is shown on its New Style day.

When a relative is added from someone's card, the form starts with what the
link implies: the family name (in its male or female form), a Russian
patronymic from the father's name, and for a partner the gender and city.

Each surname is a family with its own color on the timeline and in lists.
Colors are given out automatically, stay the same from then on, and can be
changed from the card of anyone in the family.

Each person can have photos. One of them, cropped to a circle, is the profile
photo shown on the timeline bar, on the card and in lists. Photos are shrunk in
the browser before upload and kept in a private Supabase Storage bucket that
only people with access to the tree can read. An export does not include them.

A date can be marked approximate whether it is a year, a month or a full date.
In the date field, zeros stand for an unknown day or month: `00.00.1950`.

A date imported from GEDCOM keeps what its source says beyond the date itself:
the Julian calendar (Old Style), "before", "after", a range. The card shows it
in words, such as "12.03.1890 O.S. (24.03.1890 New Style)" or "between 1890
and 1895", and an export gives the record back unchanged.

Not built yet: change history.

## Documentation

The site has its own documentation at `/docs/` (static pages, no sign-in):
one part for the people who use Banyan, in English and Russian, and one for
developers, in English. It opens from the account menu, in a new tab, and the
hints in the interface link into it. The pages are Markdown in the repository
and are built with the site:

- `docs/user/{en,ru}/`: the user pages (the tree, statuses, sources, authorship,
  import, export and research, data checks, access and privacy).
- `docs/dev/`: the data model, the database functions, file formats and the
  structure of the app. `docs/IMPORT.md` and `docs/RESEARCH-IMPORT.md` are
  shown as pages too.
- `src/app/docs/`, `src/components/docs/`, `src/lib/docs.ts` and
  `src/lib/markdown.ts`: the section itself.
- `src/lib/help.ts`: every hint, with the page and anchor it links to.

A change to a migration, a database function, a status or a file format ships
with the change to these pages in the same commit; `npm test` checks the
database against the pages and the hints against their anchors.

## Run locally

```bash
cp .env.example .env.local
npm install
npm run dev
```

Then open http://localhost:3000.

## Deploying

The site is static files on GitHub Pages at
https://kirilyukvv.github.io/Banyan/. A push to `main` runs
`.github/workflows/pages.yml`, which builds the site and publishes it. The app
has no server of its own: the browser talks to Supabase directly.

In Supabase, Authentication → URL Configuration must have the Pages address as
the Site URL, or sign-up confirmation emails link to the wrong place.

## Design system

The interface is built from shadcn components on Base UI, themed with the
"Nature" preset from [shadcn.io](https://www.shadcn.io/ui).

- `DESIGN.md`: the rules. Colors, type, spacing, which component to use when.
- `src/app/globals.css`: the design tokens, for light and dark.
- `src/components/ui/`: the components, as files this project owns.
- http://localhost:3000/design-system: a live reference that draws every token
  and component in the current theme.

Add a component with `npx shadcn@latest add <name>`.

## Layout

- `src/lib/types.ts`: people, parent links and partnerships.
- `src/lib/dates.ts`: a date as its source records it (Old Style, "before", a range), kept beside the date and written out in words.
- `src/components/ShareDialog.tsx`, `src/lib/invite.ts`: sharing a tree. The owner makes an invite link (view or edit, valid 14 days); whoever opens it and signs in joins the tree.
- `src/lib/events.ts`: the world events drawn behind the timeline; add or remove them there.
- `src/lib/checks.ts`: the mistakes, gaps and suggestions listed on the People tab.
- `src/lib/layout.ts`: turns a tree into timeline rows and estimates missing
  birth years from relatives.
- `src/lib/i18n.tsx`: English and Russian text and the language switcher.
- `src/lib/supabase/data.ts`: reading and saving trees, people and links.
- `src/components/App.tsx`: sign-in state, the tree menu and saving changes.
- `src/components/PersonForm.tsx`: the form for adding and editing a person.
- `src/lib/names.ts`: the guesses for a new relative's names; `npm test` checks it.
- `src/components/UserMenu.tsx`: the app's one menu, under the person icon.
- `src/lib/export.ts`: a tree as a JSON file.
- `src/lib/families.ts`: which family a surname belongs to and how colors are
  given out; `npm test` checks it.
- `src/lib/import.ts`: reading GEDCOM, CSV and JSON files; `npm test` checks it.
- `src/components/TimelineChart.tsx`: the pan-and-zoom timeline chart.
- `src/components/MapView.tsx`: the Map tab, loaded when it is first opened.
- `src/components/BirthdaysView.tsx`, `src/lib/birthdays.ts`: the Birthdays tab; `npm test` checks the dates.
- `src/lib/geocode.ts`: city search through the Open-Meteo geocoding service.
- `supabase/migrations/`: database tables, functions and access rules
  (viewer, editor and owner roles per tree); described in `docs/dev/`.
- `src/app/docs/`: the documentation pages, built from `docs/`.

## Stack

Next.js, TypeScript, Tailwind CSS, shadcn components on Base UI, and Supabase
(Postgres, sign-in, file storage).
