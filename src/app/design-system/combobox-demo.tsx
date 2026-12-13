"use client";

import { SearchIcon } from "lucide-react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { InputGroupAddon } from "@/components/ui/input-group";

const NAMES = ["Ivan Orlov", "Maria Orlova", "Anna Sokolova"];

/** A combobox as the timeline search uses it: typed to filter, then cleared. */
export function ComboboxDemo() {
  return (
    <Combobox items={NAMES} autoHighlight>
      <ComboboxInput
        placeholder="Find a person"
        aria-label="Find a person"
        showTrigger={false}
        showClear
        clearLabel="Clear the search"
        className="w-full"
      >
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxEmpty>No one found</ComboboxEmpty>
        <ComboboxList>
          {(name: string) => (
            <ComboboxItem key={name} value={name}>
              {name}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
