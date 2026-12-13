"use client";

import { CheckCheckIcon, UsersIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { HelpHint } from "@/components/HelpHint";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  confirmSuggestions,
  type MatchChoice,
  type MatchChoices,
  type PersonMatch,
} from "@/lib/import-merge";
import { fill, fullName, lifespan, useT } from "@/lib/i18n";
import type { Dict } from "@/lib/i18n";
import type { Person } from "@/lib/types";

const PAGE = 100;

const NEW = "new";
const SKIP = "skip";
const same = (id: string) => `same:${id}`;

function encode(choice: MatchChoice | undefined): string | null {
  if (!choice) return null;
  if (choice.choice === "same") return same(choice.personId);
  return choice.choice === "new" ? NEW : SKIP;
}

function decode(value: string): MatchChoice {
  if (value === NEW) return { choice: "new" };
  if (value === SKIP) return { choice: "skip" };
  return { choice: "same", personId: value.slice("same:".length) };
}

/** What the row currently says: the answer, the outcome, or the proposal. */
function effective(
  m: PersonMatch,
  choices: MatchChoices,
): MatchChoice | undefined {
  const given = choices[m.ref];
  if (given) return given;
  const r = m.resolution;
  if (r?.kind === "matched") return { choice: "same", personId: r.personId };
  if (r?.kind === "new") return { choice: "new" };
  if (r?.kind === "skip") return { choice: "skip" };
  return undefined;
}

/**
 * "New person" for every row that is not matched by id: the file is added
 * beside what is there. An earlier answer is replaced; candidates stay out,
 * since a candidate is added only by an explicit choice of its own.
 */
function everyoneNew(
  matches: PersonMatch[],
  current: MatchChoices,
): MatchChoices {
  const out: MatchChoices = { ...current };
  for (const m of matches) {
    const r = m.resolution;
    if (r?.kind === "matched" && r.how !== "choice") continue;
    if (m.kind === "candidate" && !current[m.ref]) continue;
    out[m.ref] = { choice: "new" };
  }
  return out;
}

function reasonText(reasons: string[], t: Dict): string {
  const names: Record<string, string> = {
    name: t.impReasonName,
    birth: t.impReasonBirth,
    relative: t.impReasonRelative,
    id: t.impReasonId,
  };
  return reasons.map((r) => names[r] ?? r).join(", ");
}

function MatchRow({
  match,
  choices,
  byId,
  onChoose,
}: {
  match: PersonMatch;
  choices: MatchChoices;
  byId: Map<string, Person>;
  onChoose: (ref: string, choice: MatchChoice) => void;
}) {
  const t = useT();
  const given = effective(match, choices);
  const proposed = !given && match.suggestion;
  const shown = encode(given ?? match.suggestion);

  const items = [
    ...match.candidates.map((c) => {
      const p = byId.get(c.personId);
      return {
        value: same(c.personId),
        label: fill(t.impThisIsHimNamed, {
          name: p ? `${fullName(p)} (${lifespan(p)})` : c.personId,
        }),
      };
    }),
    { value: NEW, label: t.impNewPerson },
    { value: SKIP, label: t.impSkipPerson },
  ];
  // A person matched to someone who is not among the candidates (an earlier
  // answer, or an id) still shows by name.
  if (
    shown &&
    !items.some((i) => i.value === shown) &&
    shown.startsWith("same:")
  ) {
    const p = byId.get(shown.slice(5));
    items.unshift({
      value: shown,
      label: fill(t.impThisIsHimNamed, {
        name: p ? `${fullName(p)} (${lifespan(p)})` : shown.slice(5),
      }),
    });
  }

  const unanswered = match.resolution === null && !given;
  return (
    <li className="flex flex-col gap-2 rounded-lg border bg-card p-3 text-card-foreground">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-sm font-medium break-words">
          {match.name || t.unnamed}
        </span>
        {match.birthYear !== undefined && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {fill(t.impBornYear, { year: String(match.birthYear) })}
          </span>
        )}
        {match.kind === "candidate" && (
          <Badge variant="outline">{t.impCandidate}</Badge>
        )}
        {proposed && <Badge variant="secondary">{t.impProposed}</Badge>}
        {unanswered && !proposed && (
          <Badge variant="destructive">{t.impNoProposal}</Badge>
        )}
      </div>
      {match.candidates.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
          {match.candidates.map((c) => {
            const p = byId.get(c.personId);
            return (
              <li key={c.personId} className="break-words">
                {p ? `${fullName(p)} (${lifespan(p)})` : c.personId}
                {" — "}
                {reasonText(c.reasons, t)}
              </li>
            );
          })}
        </ul>
      )}
      {match.kind === "candidate" && (
        <p className="text-xs text-muted-foreground">{t.impCandidateNote}</p>
      )}
      {match.removed && (
        <p className="text-xs text-muted-foreground">{t.impRemovedNote}</p>
      )}
      {match.duplicateTarget && (
        <p className="text-xs text-muted-foreground">{t.impDuplicateTarget}</p>
      )}
      <Select
        items={items}
        value={shown}
        onValueChange={(v) => {
          if (v) onChoose(match.ref, decode(v));
        }}
      >
        <SelectTrigger
          size="sm"
          className="w-full sm:max-w-md"
          aria-label={fill(t.impAnswerFor, { name: match.name || t.unnamed })}
        >
          <SelectValue placeholder={t.impChoose} />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {items.map((i) => (
              <SelectItem key={i.value} value={i.value}>
                {i.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </li>
  );
}

/**
 * Step 2: who in the file is who in the tree. Proposals are confirmed with one
 * action and every row can be changed. Nobody is merged or added before that.
 */
export function MatchingStep({
  matches,
  tree,
  choices,
  onChoices,
}: {
  matches: PersonMatch[];
  tree: { people: Person[] };
  choices: MatchChoices;
  onChoices: (next: MatchChoices) => void;
}) {
  const t = useT();
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const onlyOpenId = "import-only-open";
  const byId = useMemo(
    () => new Map(tree.people.map((p) => [p.id, p])),
    [tree.people],
  );

  const rows = useMemo(
    () =>
      matches.filter((m) => {
        if (m.resolution === null) return true;
        if (choices[m.ref]) return true;
        return (
          m.candidates.length > 0 ||
          m.kind === "candidate" ||
          m.removed ||
          Boolean(m.duplicateTarget)
        );
      }),
    [matches, choices],
  );
  const open = matches.filter((m) => m.resolution === null);
  const proposals = open.filter((m) => m.suggestion).length;
  const auto = matches.filter(
    (m) => m.resolution?.kind === "matched" && !choices[m.ref],
  ).length;
  const list = onlyOpen ? rows.filter((m) => m.resolution === null) : rows;
  const visible = list.slice(0, shown);
  const emptyTree = tree.people.length === 0;

  if (emptyTree) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-2">
        <h2 className="font-heading text-lg font-semibold">
          {t.impMatchTitle}
        </h2>
        <p className="text-sm text-muted-foreground">{t.impMatchEmptyTree}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
      <div className="flex items-center gap-1">
        <h2 className="font-heading text-lg font-semibold">
          {t.impMatchTitle}
        </h2>
        <HelpHint hintKey="import.matching" />
      </div>
      <p className="text-sm text-muted-foreground">{t.impMatchIntro}</p>
      {auto > 0 && (
        <p className="text-sm text-muted-foreground">
          {fill(t.impMatchAuto, { n: String(auto) })}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={proposals === 0}
          onClick={() => onChoices(confirmSuggestions(matches, choices))}
        >
          <CheckCheckIcon data-icon="inline-start" />
          {fill(t.impConfirmProposals, { n: String(proposals) })}
        </Button>
        <Button
          variant="outline"
          onClick={() => onChoices(everyoneNew(matches, choices))}
        >
          <UsersIcon data-icon="inline-start" />
          {t.impAllNew}
        </Button>
        <Field orientation="horizontal" className="w-auto">
          <Checkbox
            id={onlyOpenId}
            checked={onlyOpen}
            onCheckedChange={(v) => {
              setOnlyOpen(Boolean(v));
              setShown(PAGE);
            }}
          />
          <FieldLabel htmlFor={onlyOpenId}>{t.impOnlyOpen}</FieldLabel>
        </Field>
      </div>
      <p
        role="status"
        className={
          open.length > 0
            ? "text-sm font-medium"
            : "text-sm text-muted-foreground"
        }
      >
        {open.length > 0
          ? fill(t.impMatchPending, { n: String(open.length) })
          : t.impMatchDone}
      </p>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.impMatchNone}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((m) => (
            <MatchRow
              key={m.ref}
              match={m}
              choices={choices}
              byId={byId}
              onChoose={(ref, choice) =>
                onChoices({ ...choices, [ref]: choice })
              }
            />
          ))}
        </ul>
      )}
      {list.length > visible.length && (
        <Button
          variant="outline"
          className="self-start"
          onClick={() => setShown(shown + PAGE)}
        >
          {fill(t.impShowMore, { n: String(list.length - visible.length) })}
        </Button>
      )}
    </div>
  );
}
