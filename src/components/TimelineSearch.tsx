"use client";

import { SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { PersonOption } from "./PersonOption";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { InputGroupAddon } from "@/components/ui/input-group";
import { fullName, useLocale, useT } from "@/lib/i18n";
import { searchPeople } from "@/lib/search";
import type { Person } from "@/lib/types";

/**
 * The search field over the timeline: it suggests people as their name is
 * typed, in either script, and keeps the chosen name until it is cleared.
 */
export function TimelineSearch({
  people,
  value,
  onChoose,
  onClear,
}: {
  people: Person[];
  /** The id of the person chosen in the field, if any. */
  value: string | null;
  onChoose: (id: string) => void;
  onClear: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const byId = useMemo(
    () => new Map(people.map((p) => [p.id, p])),
    [people],
  );
  const label = (id: string) => {
    const p = byId.get(id);
    return p ? fullName(p) || t.unnamed : "";
  };
  // While the field still shows the chosen name, the list shows everyone.
  const typed = value && query === label(value) ? "" : query;
  const found = useMemo(
    () => searchPeople(people, typed, locale).map((p) => p.id),
    [people, typed, locale],
  );

  return (
    <Combobox<string>
      items={people.map((p) => p.id)}
      filteredItems={found}
      value={value}
      onValueChange={(id) => (id ? onChoose(id) : onClear())}
      onInputValueChange={setQuery}
      itemToStringLabel={label}
      autoHighlight
    >
      <ComboboxInput
        placeholder={t.findPerson}
        aria-label={t.findPerson}
        showTrigger={false}
        showClear
        clearLabel={t.clearSearch}
        className="w-full bg-background sm:w-72"
      >
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxEmpty>{t.nothingFound}</ComboboxEmpty>
        <ComboboxList>
          {(id: string) => {
            const p = byId.get(id);
            if (!p) return null;
            return (
              <ComboboxItem key={id} value={id} className="items-start py-1.5">
                <PersonOption person={p} />
              </ComboboxItem>
            );
          }}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
