"use client";

import { PlusIcon, XIcon } from "lucide-react";
import { useId, useState } from "react";
import { HelpHint } from "@/components/HelpHint";
import { StatusMark } from "@/components/StatusMark";
import { SourceForm } from "@/components/SourceForm";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CitationDraft } from "@/lib/facts";
import { ALL_STATUSES } from "@/lib/reliability";
import { statusHintKey, statusName } from "@/lib/help";
import { fill, useLocale, useT } from "@/lib/i18n";
import type { Assertion, Confidence, Source, Status } from "@/lib/types";

/**
 * What the form changed about the assessment of one fact. Anything left
 * undefined is as it was.
 */
export type FactDraft = {
  status?: Status;
  /** null clears the confidence. */
  confidence?: Confidence | null;
  rationale?: string;
  citations: CitationDraft[];
};

export const EMPTY_DRAFT: FactDraft = { citations: [] };

export function isTouched(d: FactDraft): boolean {
  return (
    d.status !== undefined ||
    d.confidence !== undefined ||
    d.rationale !== undefined ||
    d.citations.length > 0
  );
}

/**
 * The status the form shows and saves: the one chosen, else "unassessed" for
 * a value that was changed, else the one the version has.
 */
export function effectiveStatus(
  draft: FactDraft,
  accepted: Assertion | undefined,
  valueChanged: boolean,
): Status {
  return draft.status ?? (valueChanged ? "unassessed" : accepted?.status ?? "unassessed");
}

/** The confidence the form shows and saves; null for none. */
export function effectiveConfidence(
  draft: FactDraft,
  accepted: Assertion | undefined,
  valueChanged: boolean,
): Confidence | null {
  if (draft.confidence !== undefined) return draft.confidence;
  return valueChanged ? null : (accepted?.confidence ?? null);
}

/** The rationale the form shows and saves. */
export function effectiveRationale(
  draft: FactDraft,
  accepted: Assertion | undefined,
  valueChanged: boolean,
): string {
  if (draft.rationale !== undefined) return draft.rationale;
  return valueChanged ? "" : (accepted?.rationale ?? "");
}

const NONE = "none";

/**
 * The status, sources and reasoning of one fact inside the person form: a
 * status select (default "No source"), "Add source", the sources attached,
 * and, behind "More", the confidence and the rationale.
 */
export function FactBlock({
  label,
  accepted,
  valueChanged,
  draft,
  onChange,
  sources,
  members,
  me,
  makeRef,
  defaultKind,
  error,
}: {
  /** The field's name, for labels and the screen reader. */
  label: string;
  /** The accepted version the field has now. */
  accepted?: Assertion;
  /** The value was edited: a new version will be made. */
  valueChanged: boolean;
  draft: FactDraft;
  onChange: (next: FactDraft) => void;
  sources: Source[];
  members: Record<string, string>;
  me?: { id: string; name: string };
  /** Gives the id of the next source made in the form: "new:<n>". */
  makeRef: () => string;
  defaultKind?: "family";
  error?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const id = useId();
  const [adding, setAdding] = useState(false);
  const [more, setMore] = useState(false);
  const [ref, setRef] = useState("");
  const status = effectiveStatus(draft, accepted, valueChanged);
  const kept = valueChanged ? undefined : accepted;
  const byId = new Map(sources.map((s) => [s.id, s]));
  const items = ALL_STATUSES.map((s) => ({
    value: s,
    label: statusName(s, locale),
  }));
  const confidence = effectiveConfidence(draft, accepted, valueChanged);
  const rationale = effectiveRationale(draft, accepted, valueChanged);
  const warns =
    valueChanged &&
    accepted !== undefined &&
    (accepted.sources.length > 0 ||
      accepted.status !== "unassessed" ||
      Boolean(accepted.rationale));

  return (
    <div
      role="group"
      aria-label={fill(t.factFormGroup, { field: label })}
      className="flex flex-col gap-2 rounded-md border border-dashed bg-muted/30 p-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusMark status={status} size="sm" />
        <Select
          items={items}
          value={status}
          onValueChange={(v) => onChange({ ...draft, status: (v ?? status) as Status })}
        >
          <SelectTrigger
            size="sm"
            className="min-w-40"
            aria-label={fill(t.factStatusOf, { field: label })}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <HelpHint hintKey={statusHintKey(status)} />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setRef(makeRef());
            setAdding(true);
          }}
        >
          <PlusIcon data-icon="inline-start" />
          {t.factAddSource}
        </Button>
      </div>

      {(kept?.sources.length ?? 0) + draft.citations.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {kept?.sources.map((l) => {
            const s = byId.get(l.sourceId);
            return (
              s && (
                <li key={l.sourceId} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 break-words">
                    {s.title}
                    <span className="text-xs text-muted-foreground">
                      {" · "}
                      {l.role === "supports"
                        ? t.sourceRoleSupports
                        : t.sourceRoleContradicts}
                    </span>
                  </span>
                </li>
              )
            );
          })}
          {draft.citations.map((c) => (
            <li key={c.ref + c.title} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 break-words">
                {c.title}
                <span className="text-xs text-muted-foreground">
                  {" · "}
                  {c.role === "supports"
                    ? t.sourceRoleSupports
                    : t.sourceRoleContradicts}
                </span>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={fill(t.factRemoveSource, { title: c.title })}
                onClick={() =>
                  onChange({
                    ...draft,
                    citations: draft.citations.filter((x) => x !== c),
                  })
                }
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {warns && (
        <Alert role="note">
          <AlertDescription>{t.factEditWarning}</AlertDescription>
        </Alert>
      )}
      {error && <FieldError>{error}</FieldError>}

      <Button
        type="button"
        variant="link"
        size="xs"
        className="h-auto w-fit p-0"
        aria-expanded={more}
        onClick={() => setMore(!more)}
      >
        {more ? t.factLess : t.factMore}
      </Button>
      {more && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor={`${id}-conf`}>{t.factConfidenceLabel}</FieldLabel>
            <Select
              items={[
                { value: NONE, label: t.sourceNotStated },
                { value: "low", label: t.confidence_low },
                { value: "medium", label: t.confidence_medium },
                { value: "high", label: t.confidence_high },
              ]}
              value={confidence ?? NONE}
              onValueChange={(v) =>
                onChange({
                  ...draft,
                  confidence: !v || v === NONE ? null : (v as Confidence),
                })
              }
            >
              <SelectTrigger id={`${id}-conf`} size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {[
                    [NONE, t.sourceNotStated],
                    ["low", t.confidence_low],
                    ["medium", t.confidence_medium],
                    ["high", t.confidence_high],
                  ].map(([value, text]) => (
                    <SelectItem key={value} value={value}>
                      {text}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor={`${id}-why`}>{t.factRationaleLabel}</FieldLabel>
            <Textarea
              id={`${id}-why`}
              value={rationale}
              onChange={(e) => onChange({ ...draft, rationale: e.target.value })}
            />
          </div>
        </div>
      )}

      <SourceForm
        open={adding}
        onOpenChange={setAdding}
        sources={sources}
        members={members}
        me={me}
        nextRef={ref}
        defaultKind={defaultKind ?? (status === "family-testimony" ? "family" : undefined)}
        onAdd={(c) => onChange({ ...draft, citations: [...draft.citations, c] })}
      />
    </div>
  );
}
