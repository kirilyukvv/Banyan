"use client";

import { useFamilyColors } from "./FamilyColors";
import { fullName, lifespan, maidenOf, useT } from "@/lib/i18n";
import type { Person } from "@/lib/types";

/**
 * A person as a row of a list to choose from: the family's color, the full
 * name with the patronymic, the maiden name and the years. Goes inside a
 * `ComboboxItem` with `className="items-start py-1.5"`.
 */
export function PersonOption({ person }: { person: Person }) {
  const t = useT();
  const familyOf = useFamilyColors();
  const family = familyOf(person);
  const maiden = maidenOf(person);
  return (
    <>
      {family !== undefined ? (
        // The family's color; the surname beside it says the same.
        <span
          data-family={family}
          aria-hidden="true"
          className="mt-1.5 size-2.5 shrink-0 rounded-full bg-family"
        />
      ) : (
        <span aria-hidden="true" className="size-2.5 shrink-0" />
      )}
      <span className="min-w-0 flex-1">
        {fullName(person) || t.unnamed}
        {maiden && (
          <span className="text-muted-foreground">
            {" "}
            ({t.nee} {maiden})
          </span>
        )}
      </span>
      <span className="shrink-0 pt-0.5 text-xs text-muted-foreground tabular-nums">
        {lifespan(person)}
      </span>
    </>
  );
}
