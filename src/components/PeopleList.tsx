"use client";

import { SearchIcon, SearchXIcon } from "lucide-react";
import { useState } from "react";
import { PersonItem } from "./PersonItem";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { fullName, useLocale, useT } from "@/lib/i18n";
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
      <InputGroup className="h-9 max-w-xl shrink-0 bg-card">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.search}
          aria-label={t.search}
        />
      </InputGroup>
      {shown.length === 0 ? (
        <Empty className="max-w-xl flex-none border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>{t.nothingFound}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex max-w-xl flex-col gap-1.5">
          {shown.map((p) => (
            <li key={p.id}>
              <PersonItem
                person={p}
                detailed
                current={selectedId === p.id}
                onSelect={onSelect}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
