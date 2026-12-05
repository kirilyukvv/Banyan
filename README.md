# Banyan

A web app for collecting a family tree and exploring it on a timeline. It is
built for desktop first and also works on a phone.

## Status

Early skeleton. The timeline, people list and person card work against a
built-in sample family. Sign-in and saving to Supabase are not connected yet.

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Layout

- `src/lib/types.ts`: people, parent links and partnerships.
- `src/lib/layout.ts`: turns a tree into timeline rows and estimates missing
  birth years from relatives.
- `src/lib/i18n.tsx`: English and Russian text and the language switcher.
- `src/components/TimelineChart.tsx`: the pan-and-zoom timeline chart.
- `supabase/migrations/0001_init.sql`: database tables and access rules
  (viewer, editor and owner roles per tree).

## Stack

Next.js, TypeScript, Tailwind CSS and Supabase (Postgres, sign-in, file
storage).
