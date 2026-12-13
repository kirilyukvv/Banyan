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
import { HelpHint } from "./HelpHint";
import { PersonItem, SummaryMarks } from "./PersonItem";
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { statusName } from "@/lib/help";
import {
  ALL_STATUSES,
  needsAttention,
  summaryHasStatus,
  type PersonSummary,
} from "@/lib/reliability";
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
import type { AssertionField, Person, Status } from "@/lib/types";

const LEVEL_ICON = {
  mistake: <CircleAlertIcon className="text-destructive" />,
  missing: <CircleDashedIcon className="text-muted-foreground" />,
  suggestion: <LightbulbIcon className="text-primary" />,
};

type Filter = "all" | IssueLevel;
/** The reliability filter: everyone, who needs a look, or one status. */
type ReliabilityFilter = "all" | "attention" | Status;

/** Which hint explains a note about a fact. */
const ISSUE_HINTS: Partial<Record<Issue["code"], string>> = {
  contradictedFact: "checks.issue",
  unresolvedFact: "checks.issue",
  hypothesisFact: "checks.issue",
  oneChain: "checks.issue",
  noSource: "checks.issue",
};

export function PeopleList({
  people,
  issues,
  selectedId,
  summaries,
  onSelect,
  onEdit,
}: {
  people: Person[];
  /**
   * The summary status of each person (`personSummaries(tree)`). Left out, or
   * with nothing but "No source", the list has no reliability controls.
   */
  summaries?: Map<string, PersonSummary>;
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
  const [reliable, setReliable] = useState<ReliabilityFilter>("all");
  const summaryOf = (id: string) => summaries?.get(id);
  // A tree where nothing was assessed looks as it always did.
  const assessed = people.some((p) => {
    const s = summaryOf(p.id);
    return s && (s.status !== "unassessed" || needsAttention(s));
  });
  const passes = (p: Person) => {
    const s = summaryOf(p.id);
    if (reliable === "all" || !s) return true;
    return reliable === "attention"
      ? needsAttention(s)
      : summaryHasStatus(s, reliable);
  };
  const countBy = (r: ReliabilityFilter) =>
    people.filter((p) => {
      const s = summaryOf(p.id);
      if (!s) return false;
      return r === "all"
        ? true
        : r === "attention"
          ? needsAttention(s)
          : summaryHasStatus(s, r);
    }).length;
  const fieldName: Record<AssertionField, string> = {
    givenName: t.givenName,
    patronymic: t.patronymic,
    surname: t.surname,
    maidenName: t.maidenName,
    birth: t.born,
    birthPlace: t.birthPlace,
    death: t.died,
    deathPlace: t.deathPlace,
    residence: t.columnCity,
    other: t.otherFacts,
    link: t.factLink,
    start: t.partnershipStarted,
    end: t.partnershipEnded,
  };
  const reliabilityItems = [
    { value: "all", label: t.reliabilityAll },
    { value: "attention", label: `${t.reliabilityAttention} (${countBy("attention")})` },
    ...ALL_STATUSES.map((s) => ({
      value: s,
      label: `${statusName(s, locale)} (${countBy(s)})`,
    })),
  ];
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
    .filter(passes)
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
              <span>
                {ISSUE_HINTS[issue.code] && issue.values?.field
                  ? `${fieldName[issue.values.field as AssertionField] ?? ""}: `
                  : ""}
                {fill(t[`issue_${issue.code}`], issue.values ?? {})}
              </span>
              {ISSUE_HINTS[issue.code] && (
                <HelpHint hintKey={ISSUE_HINTS[issue.code]!} className="-mt-0.5" />
              )}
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
      {assessed && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <label
            htmlFor="reliability-filter"
            className="text-sm text-muted-foreground"
          >
            {t.reliabilityFilter}
          </label>
          <Select
            items={reliabilityItems}
            value={reliable}
            onValueChange={(v) => setReliable((v ?? "all") as ReliabilityFilter)}
          >
            <SelectTrigger id="reliability-filter" size="sm" className="min-w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {reliabilityItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <HelpHint hintKey="status.summary" />
        </div>
      )}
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
                  summary={assessed ? summaryOf(p.id) : undefined}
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
                  {assessed && <TableHead>{t.reliabilityColumn}</TableHead>}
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
                      {assessed && (
                        <TableCell>
                          {summaryOf(p.id) ? (
                            <SummaryMarks summary={summaryOf(p.id)!} always showLabel />
                          ) : null}
                        </TableCell>
                      )}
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
