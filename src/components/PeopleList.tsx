"use client";

import { useState } from "react";
import { fullName, lifespan, useLocale, useT } from "@/lib/i18n";
import type { Person } from "@/lib/types";

export function PeopleList({
  people,
  selectedId,
  onSelect,
}: {
  people: Person[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const q = query.trim().toLocaleLowerCase(locale);
  const shown = people
    .filter((p) =>
      [fullName(p), p.maidenName ?? ""]
        .join(" ")
        .toLocaleLowerCase(locale)
        .includes(q),
    )
    .sort(
      (a, b) =>
        a.surname.localeCompare(b.surname, locale) ||
        a.givenName.localeCompare(b.givenName, locale),
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t.search}
        aria-label={t.search}
        className="w-full max-w-xl rounded-md border border-line bg-panel px-3 py-2 outline-none focus:border-accent"
      />
      {shown.length === 0 ? (
        <p className="text-sm text-muted">{t.nothingFound}</p>
      ) : (
        <ul className="flex max-w-xl flex-col gap-1.5">
          {shown.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onSelect(p.id)}
                aria-current={selectedId === p.id}
                className={`flex w-full items-baseline justify-between gap-3 rounded-md border bg-panel px-3 py-2.5 text-left hover:border-accent ${
                  selectedId === p.id ? "border-accent" : "border-line"
                }`}
              >
                <span>
                  {fullName(p)}
                  {p.maidenName && (
                    <span className="text-muted">
                      {" "}
                      ({t.nee} {p.maidenName})
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-muted">
                  {lifespan(p, t)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
