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
import { useFamilyColors } from "./FamilyColors";
import { PersonItem } from "./PersonItem";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  displayName,
  fill,
  formatDate,
  fullName,
  maidenOf,
  useLocale,
  useT,
} from "@/lib/i18n";
import { cn } from "@/lib/utils";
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
  const familyOf = useFamilyColors();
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

  /** What to fix for one person, with the button that opens them. */
  const fixes = (p: Person) => {
    const found = issuesOf(p.id);
    if (found.length === 0) return null;
    return (
      <div className="flex items-start gap-2">
        <ul className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          {found.map((issue, i) => (
            <li
              key={i}
              data-issue={issue.code}
              className="flex items-start gap-2 [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0"
            >
              {LEVEL_ICON[issue.level]}
              <span className="sr-only">{levelName[issue.level]}:</span>
              <span>{fill(t[`issue_${issue.code}`], issue.values ?? {})}</span>
            </li>
          ))}
        </ul>
        {onEdit && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEdit(p.id)}
            aria-label={fill(t.fixPersonNamed, { name: displayName(p, t) })}
          >
            <PencilIcon data-icon="inline-start" />
            {t.fixPerson}
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 @container">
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
        <>
          {/* A narrow screen gets a list, a wide one a table. */}
          <ul className="flex flex-col gap-1.5 @3xl:hidden">
            {shown.map((p) => (
              <li key={p.id}>
                <PersonItem
                  person={p}
                  detailed
                  current={selectedId === p.id}
                  onSelect={onSelect}
                />
                {issuesOf(p.id).length > 0 && (
                  <div className="py-1.5 pr-1 pl-3">{fixes(p)}</div>
                )}
              </li>
            ))}
          </ul>
          <div className="hidden rounded-lg border bg-card @3xl:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t.columnName}</TableHead>
                  <TableHead>{t.born}</TableHead>
                  <TableHead>{t.died}</TableHead>
                  <TableHead>{t.columnCity}</TableHead>
                  <TableHead className="w-2/5">{t.columnFix}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((p) => {
                  const family = familyOf(p);
                  return (
                    <TableRow
                      key={p.id}
                      data-person={p.id}
                      data-state={selectedId === p.id ? "selected" : undefined}
                      onClick={() => onSelect(p.id)}
                      className="cursor-pointer align-top"
                    >
                      <TableCell className="whitespace-normal">
                        <span className="flex items-baseline gap-2">
                          <span
                            data-family={family}
                            aria-hidden="true"
                            className={cn(
                              "size-2.5 shrink-0 rounded-full",
                              family !== undefined && "bg-family",
                            )}
                          />
                          {p.avatarUrl && (
                            <Avatar size="sm" className="self-center">
                              <AvatarImage src={p.avatarUrl} alt="" />
                            </Avatar>
                          )}
                          <span>
                            <button
                              type="button"
                              aria-current={selectedId === p.id || undefined}
                              className="cursor-pointer rounded-sm text-left font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                            >
                              {fullName(p) || t.unnamed}
                            </button>
                            {maidenOf(p) && (
                              <span className="text-muted-foreground">
                                {" "}
                                ({t.nee} {maidenOf(p)})
                              </span>
                            )}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {p.birth ? formatDate(p.birth, t) : "—"}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {p.death ? formatDate(p.death, t) : "—"}
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        {p.residence?.name ?? "—"}
                      </TableCell>
                      <TableCell
                        className="whitespace-normal"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {fixes(p)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
