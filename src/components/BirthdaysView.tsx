"use client";

import { CakeIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useFamilyColor } from "./FamilyColors";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Item, ItemContent, ItemTitle } from "@/components/ui/item";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  type Birthday,
  type BirthdayFilter,
  birthdays,
  byMonth,
  isDeceased,
} from "@/lib/birthdays";
import { fill, lifespan, shortName, useLocale, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Person } from "@/lib/types";

/** How many days ahead "Coming up" looks. */
const SOON_DAYS = 30;

/**
 * The Birthdays tab: the birthdays of the next month, then the year month by
 * month from the current one. "Living" hides people who have died.
 */
export function BirthdaysView({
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
  const [filter, setFilter] = useState<BirthdayFilter>("living");
  // The day is read once per render of the tree; the tab is not left open
  // across midnight often enough to need a timer.
  const today = useMemo(() => new Date(), []);
  const { list, undated } = useMemo(
    () => birthdays(people, today, filter),
    [people, today, filter],
  );
  const months = useMemo(() => byMonth(list, today), [list, today]);
  const soon = list.filter((b) => b.daysUntil <= SOON_DAYS);
  const livingCount = people.filter((p) => !isDeceased(p)).length;
  const monthName = (month: number) => {
    const name = new Intl.DateTimeFormat(locale, { month: "long" }).format(
      new Date(2000, month - 1, 1),
    );
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  };
  // "17 Dec" or "17 дек.": the year 2000 lets 29 February through.
  const dayName = (month: number, day: number) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(
      new Date(2000, month - 1, day),
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 @container">
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        <ToggleGroup
          aria-label={t.birthdaysFilter}
          variant="outline"
          size="sm"
          value={[filter]}
          onValueChange={(value) => {
            if (value[0]) setFilter(value[0] as BirthdayFilter);
          }}
        >
          <ToggleGroupItem value="all">
            {t.birthdaysAll}
            <Badge variant="secondary">{people.length}</Badge>
          </ToggleGroupItem>
          <ToggleGroupItem value="living">
            {t.birthdaysLiving}
            <Badge variant="secondary">{livingCount}</Badge>
          </ToggleGroupItem>
        </ToggleGroup>
        {undated > 0 && (
          <span className="text-xs text-muted-foreground">
            {fill(t.birthdaysUndated, { n: String(undated) })}
          </span>
        )}
      </div>

      {list.length === 0 ? (
        <Empty className="max-w-xl flex-none border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CakeIcon />
            </EmptyMedia>
            <EmptyTitle>{t.birthdaysNone}</EmptyTitle>
            <EmptyDescription>{t.birthdaysNoneHint}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <section className="flex max-w-xl flex-col gap-2">
            <h2 className="font-heading text-lg font-semibold tracking-tight">
              {t.birthdaysSoon}
            </h2>
            {soon.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.birthdaysSoonNone}
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {soon.map((b) => (
                  <li key={b.person.id}>
                    <BirthdayRow
                      birthday={b}
                      label={dayName(b.month, b.day)}
                      current={selectedId === b.person.id}
                      onSelect={onSelect}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="font-heading text-lg font-semibold tracking-tight">
              {t.birthdaysYear}
            </h2>
            <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
              {months.map(({ month, birthdays: inMonth }) => (
                <Card key={month} size="sm" data-month={month}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between gap-2">
                      {monthName(month)}
                      {inMonth.length > 0 && (
                        <Badge variant="secondary">{inMonth.length}</Badge>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {inMonth.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {t.birthdaysMonthNone}
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-1.5">
                        {inMonth.map((b) => (
                          <li key={b.person.id}>
                            <BirthdayRow
                              birthday={b}
                              label={String(b.day)}
                              current={selectedId === b.person.id}
                              onSelect={onSelect}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

/** One birthday: the day, the name, and the age they turn or the years they lived. */
function BirthdayRow({
  birthday: b,
  label,
  current,
  onSelect,
}: {
  birthday: Birthday;
  /** The day, written as the list needs it. */
  label: string;
  current: boolean;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  const family = useFamilyColor(b.person);
  const when =
    b.daysUntil === 0
      ? t.birthdaysToday
      : b.daysUntil === 1
        ? t.birthdaysTomorrow
        : null;
  return (
    <Item
      variant="outline"
      size="sm"
      render={<button type="button" />}
      onClick={() => onSelect(b.person.id)}
      aria-current={current || undefined}
      data-person={b.person.id}
      className={cn(
        "cursor-pointer bg-card text-left hover:bg-muted",
        current && "border-primary",
        b.deceased && "text-muted-foreground",
      )}
    >
      <span className="w-16 shrink-0 text-xs font-medium whitespace-nowrap tabular-nums">
        {b.approx ? "~" : ""}
        {label}
      </span>
      {family !== undefined && (
        <span
          data-family={family}
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full bg-family"
        />
      )}
      {b.person.avatarUrl && (
        <Avatar size="sm">
          <AvatarImage src={b.person.avatarUrl} alt="" />
        </Avatar>
      )}
      <ItemContent>
        <ItemTitle className="block w-auto">
          {shortName(b.person) || t.unnamed}
          {b.oldStyle && (
            <span className="font-normal text-muted-foreground">
              {" "}
              ({t.birthdaysOldStyle})
            </span>
          )}
        </ItemTitle>
      </ItemContent>
      {when && <Badge>{when}</Badge>}
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {b.deceased
          ? `† ${lifespan(b.person)}`
          : b.turns !== undefined
            ? fill(t.birthdaysTurns, { n: String(b.turns) })
            : ""}
      </span>
    </Item>
  );
}
