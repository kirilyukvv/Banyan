"use client";

import { UserPlusIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { PersonOption } from "./PersonOption";
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { fullName, useLocale, useT } from "@/lib/i18n";
import { searchPeople } from "@/lib/search";
import type { Person } from "@/lib/types";

/**
 * The "Who" field of a new relative: a new person, or someone already in the
 * tree, found by typing any word of their name in either script. The new
 * person is always in the list, whatever is typed.
 */
export function RelativePicker({
  id,
  people,
  newValue,
  value,
  onChange,
}: {
  /** The id of the input, for its label. */
  id: string;
  /** The people who may be chosen. */
  people: Person[];
  /** The value that stands for a new person. */
  newValue: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const byId = useMemo(
    () => new Map(people.map((p) => [p.id, p])),
    [people],
  );
  const label = (v: string) => {
    // A new person leaves the field empty, with its name as the placeholder.
    if (v === newValue) return "";
    const p = byId.get(v);
    return p ? fullName(p) || t.unnamed : "";
  };
  // While the field still shows the chosen name, the list shows everyone.
  const typed = query === label(value) ? "" : query;
  // The new person leads the full list; once a name is typed, the best
  // match leads, so Enter takes it, and the new person follows the matches.
  const found = useMemo(() => {
    const ids = searchPeople(people, typed, locale).map((p) => p.id);
    return typed.trim() ? [...ids, newValue] : [newValue, ...ids];
  }, [newValue, people, typed, locale]);

  return (
    <Combobox<string>
      items={[newValue, ...people.map((p) => p.id)]}
      filteredItems={found}
      value={value}
      onValueChange={(v) => onChange(v ?? newValue)}
      onInputValueChange={setQuery}
      itemToStringLabel={label}
      autoHighlight
    >
      <ComboboxInput
        id={id}
        placeholder={t.newPersonOption}
        className="w-full"
        // A click into the field selects the name, so typing replaces it.
        onFocus={(e) => e.currentTarget.select()}
      />
      <ComboboxContent>
        <ComboboxList>
          {(v: string) => {
            if (v === newValue) {
              return (
                <ComboboxItem key={v} value={v} className="py-1.5">
                  <UserPlusIcon
                    aria-hidden="true"
                    className="text-muted-foreground"
                  />
                  {t.newPersonOption}
                </ComboboxItem>
              );
            }
            const p = byId.get(v);
            if (!p) return null;
            return (
              <ComboboxItem key={v} value={v} className="items-start py-1.5">
                <PersonOption person={p} />
              </ComboboxItem>
            );
          }}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
