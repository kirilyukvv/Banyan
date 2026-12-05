"use client";

import {
  CircleAlertIcon,
  CircleDashedIcon,
  LightbulbIcon,
  PencilIcon,
  SearchIcon,
  SearchXIcon,
} from "lucide-react";
import { useState } from "react";
import { PersonItem } from "./PersonItem";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ISSUE_LEVELS, type Issue, type IssueLevel } from "@/lib/checks";
import { displayName, fill, fullName, useLocale, useT } from "@/lib/i18n";
import type { Person } from "@/lib/types";

const LEVEL_ICON = {
  mistake: <CircleAlertIcon className="text-destructive" />,
  missing: <CircleDashedIcon className="text-muted-foreground" />,
  suggestion: <LightbulbIcon className="text-primary" />,
};

type Filter = "all" | IssueLevel;

export function PeopleList({
  people,
  issues,
  selectedId,
  onSelect,
  onEdit,
}: {
  people: Person[];
  /** What is wrong, missing or worth adding, by person id. */
  issues: Map<string, Issue[]>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Opens the person for editing; absent for someone who can only look. */
  onEdit?: (id: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const levelName = {
    mistake: t.issuesMistake,
    missing: t.issuesMissing,
    suggestion: t.issuesSuggestion,
  };
  const issuesOf = (id: string) =>
    (issues.get(id) ?? []).filter(
      (i) => filter === "all" || i.level === filter,
    );
  const count = (level: IssueLevel) =>
    people.filter((p) => issues.get(p.id)?.some((i) => i.level === level))
      .length;
  const q = query.trim().toLocaleLowerCase(locale);
  const shown = people
    .filter((p) => filter === "all" || issuesOf(p.id).length > 0)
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
      <ToggleGroup
        aria-label={t.issuesFilter}
        variant="outline"
        size="sm"
        className="shrink-0 flex-wrap"
        value={[filter]}
        onValueChange={(value) => setFilter((value[0] as Filter) ?? "all")}
      >
        <ToggleGroupItem value="all">{t.issuesAll}</ToggleGroupItem>
        {ISSUE_LEVELS.map((level) => (
          <ToggleGroupItem key={level} value={level}>
            {LEVEL_ICON[level]}
            {levelName[level]}
            <Badge variant="secondary">{count(level)}</Badge>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {shown.length === 0 ? (
        <Empty className="max-w-xl flex-none border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>
              {filter === "all" || q ? t.nothingFound : t.issuesNone}
            </EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex max-w-xl flex-col gap-1.5">
          {shown.map((p) => {
            const found = issuesOf(p.id);
            return (
              <li key={p.id} data-person={p.id}>
                <PersonItem
                  person={p}
                  detailed
                  current={selectedId === p.id}
                  onSelect={onSelect}
                />
                {found.length > 0 && (
                  <div className="flex items-start gap-2 py-1.5 pr-1 pl-3">
                    <ul className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
                      {found.map((issue, i) => (
                        <li
                          key={i}
                          data-issue={issue.code}
                          className="flex items-start gap-2 [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0"
                        >
                          {LEVEL_ICON[issue.level]}
                          <span className="sr-only">
                            {levelName[issue.level]}:
                          </span>
                          <span>
                            {fill(t[`issue_${issue.code}`], issue.values ?? {})}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {onEdit && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onEdit(p.id)}
                        aria-label={fill(t.fixPersonNamed, {
                          name: displayName(p, t),
                        })}
                      >
                        <PencilIcon data-icon="inline-start" />
                        {t.fixPerson}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
