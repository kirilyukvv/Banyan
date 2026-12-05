"use client";

import { Item, ItemContent, ItemTitle } from "@/components/ui/item";
import { fullName, lifespan, shortName, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Person } from "@/lib/types";

/** One person as a pressable row: the name, then the years they lived. */
export function PersonItem({
  person,
  detailed = false,
  current = false,
  onSelect,
}: {
  person: Person;
  /** Show the patronymic and the maiden name too. */
  detailed?: boolean;
  /** Mark the row as the person whose card is open. */
  current?: boolean;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  return (
    <Item
      variant="outline"
      size="sm"
      render={<button type="button" />}
      onClick={() => onSelect(person.id)}
      aria-current={current || undefined}
      className={cn(
        "cursor-pointer bg-card text-left hover:bg-muted",
        current && "border-primary",
      )}
    >
      <ItemContent>
        <ItemTitle className="block w-auto">
          {detailed ? fullName(person) : shortName(person)}
          {detailed && person.maidenName && (
            <span className="font-normal text-muted-foreground">
              {" "}
              ({t.nee} {person.maidenName})
            </span>
          )}
        </ItemTitle>
      </ItemContent>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {lifespan(person, t)}
      </span>
    </Item>
  );
}
