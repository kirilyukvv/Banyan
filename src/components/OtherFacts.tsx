"use client";

import { PencilIcon, PlusIcon } from "lucide-react";
import { useId, useRef, useState } from "react";
import {
  EMPTY_DRAFT,
  FactBlock,
  type FactDraft,
  effectiveConfidence,
  effectiveRationale,
  effectiveStatus,
} from "./FactFields";
import { DateFields, dateText, parseDate } from "./PersonForm";
import { FactMark, type RationaleContext } from "./Rationale";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  type FactChange,
  citationOf,
  linkCitation,
  statusProblem,
} from "@/lib/facts";
import { fill, formatDate, useT } from "@/lib/i18n";
import { acceptedAssertions } from "@/lib/reliability";
import type { Assertion, OtherEntry, Person } from "@/lib/types";

const asEntry = (a: Assertion): OtherEntry | null =>
  a.value && typeof a.value === "object" && "title" in a.value ? a.value : null;

/**
 * The "Other facts" block of the card: free entries about a person (service,
 * work, address, burial) with text, a date and a place. Each has a status
 * mark. An editor adds and changes them; a viewer only reads.
 */
export function OtherFacts({
  person,
  ctx,
  me,
  onSave,
}: {
  person: Person;
  ctx: RationaleContext;
  me?: { id: string; name: string };
  /** Saves the entry; left out for someone who cannot edit. Resolves to success. */
  onSave?: (personId: string, changes: FactChange[]) => Promise<boolean>;
}) {
  const t = useT();
  const entries = acceptedAssertions(
    ctx.tree,
    { person: person.id },
    "other",
  ).filter((a) => asEntry(a));
  // `undefined` is closed, `null` is a new entry.
  const [editing, setEditing] = useState<Assertion | null | undefined>(
    undefined,
  );
  if (entries.length === 0 && !onSave) return null;

  return (
    <section>
      <h3 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {t.otherFacts}
      </h3>
      {entries.length === 0 && (
        <p className="mb-2 text-sm text-muted-foreground">
          {t.otherFactsEmpty}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {entries.map((a) => {
          const e = asEntry(a)!;
          return (
            <li key={a.id} className="flex flex-col gap-0.5 rounded-md border p-2">
              <div className="flex items-start gap-1">
                <span className="min-w-0 flex-1 text-sm font-medium break-words">
                  {e.title}
                </span>
                {onSave && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={fill(t.otherFactEdit, { title: e.title })}
                    onClick={() => setEditing(a)}
                  >
                    <PencilIcon />
                  </Button>
                )}
              </div>
              {e.text && (
                <p className="text-sm whitespace-pre-wrap">{e.text}</p>
              )}
              {(e.date || e.place) && (
                <p className="text-sm text-muted-foreground">
                  {[e.date ? formatDate(e.date, t) : undefined, e.place]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
              <FactMark
                ctx={ctx}
                subject={{ person: person.id }}
                field="other"
                assertion={a}
                label={e.title}
                className="-ml-1 w-fit"
              />
            </li>
          );
        })}
      </ul>
      {onSave && (
        <Button
          variant="outline"
          size="sm"
          className="mt-2"
          onClick={() => setEditing(null)}
        >
          <PlusIcon data-icon="inline-start" />
          {t.otherFactAdd}
        </Button>
      )}
      {onSave && (
        <Dialog
          open={editing !== undefined}
          onOpenChange={(open) => !open && setEditing(undefined)}
        >
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
            {editing !== undefined && (
              <EntryForm
                key={editing?.id ?? "new"}
                person={person}
                ctx={ctx}
                me={me}
                entry={editing}
                onSave={onSave}
                onClose={() => setEditing(undefined)}
              />
            )}
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}

function EntryForm({
  person,
  ctx,
  me,
  entry,
  onSave,
  onClose,
}: {
  person: Person;
  ctx: RationaleContext;
  me?: { id: string; name: string };
  entry: Assertion | null;
  onSave: (personId: string, changes: FactChange[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const t = useT();
  const id = useId();
  const current = entry ? asEntry(entry) : null;
  const [title, setTitle] = useState(current?.title ?? "");
  const [text, setText] = useState(current?.text ?? "");
  const [date, setDate] = useState(dateText(current?.date));
  const [place, setPlace] = useState(current?.place ?? "");
  const [draft, setDraft] = useState<FactDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const refs = useRef(0);

  const submit = async (event: React.FormEvent) => {
    // A dialog's events reach the React tree around it; keep this one here.
    event.preventDefault();
    event.stopPropagation();
    const found: Record<string, string> = {};
    if (!title.trim()) found.title = t.otherFactErrorTitle;
    const parsed = parseDate(date, t);
    if (parsed.error) found.date = parsed.error;
    const status = effectiveStatus(draft, entry ?? undefined, false);
    const kept = entry?.sources ?? [];
    const problem = statusProblem(status, kept, draft.citations, ctx.tree.sources);
    if (problem) {
      found.status = {
        noSource: t.factError_noSource,
        oneChain: t.factError_oneChain,
        noFamilySource: t.factError_noFamilySource,
      }[problem];
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const value: OtherEntry = {
      title: title.trim(),
      ...(text.trim() ? { text: text.trim() } : {}),
      ...(parsed.date ? { date: parsed.date } : {}),
      ...(place.trim() ? { place: place.trim() } : {}),
    };
    const links = draft.citations.map(citationOf);
    const confidence = effectiveConfidence(draft, entry ?? undefined, false);
    const rationale = effectiveRationale(draft, entry ?? undefined, false);
    const change: FactChange = {
      field: "other",
      value,
      status,
      confidence,
      rationale: rationale.trim() || null,
      ...(entry
        ? {
            versionId: entry.id,
            sources: [...kept.map(linkCitation), ...links],
          }
        : { sources: links }),
    };
    setBusy(true);
    const ok = await onSave(person.id, [change]);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>
          {entry ? t.otherFactEditTitle : t.otherFactAddTitle}
        </DialogTitle>
        <DialogDescription>{t.otherFactIntro}</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field data-invalid={errors.title ? true : undefined}>
          <FieldLabel htmlFor={`${id}-title`}>{t.otherFactTitle}</FieldLabel>
          <Input
            id={`${id}-title`}
            value={title}
            autoComplete="off"
            aria-invalid={errors.title ? true : undefined}
            onChange={(e) => setTitle(e.target.value)}
          />
          {errors.title ? (
            <FieldError>{errors.title}</FieldError>
          ) : (
            <FieldDescription>{t.otherFactTitleHint}</FieldDescription>
          )}
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-text`}>{t.otherFactText}</FieldLabel>
          <Textarea
            id={`${id}-text`}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <DateFields
          label={t.otherFactDate}
          value={date}
          onChange={setDate}
          error={errors.date}
        />
        <Field>
          <FieldLabel htmlFor={`${id}-place`}>{t.otherFactPlace}</FieldLabel>
          <Input
            id={`${id}-place`}
            value={place}
            autoComplete="off"
            onChange={(e) => setPlace(e.target.value)}
          />
        </Field>
        <FactBlock
          label={title.trim() || t.otherFactTitle}
          accepted={entry ?? undefined}
          valueChanged={false}
          draft={draft}
          onChange={setDraft}
          sources={ctx.tree.sources ?? []}
          members={ctx.tree.memberNames ?? {}}
          me={me}
          makeRef={() => `new:${++refs.current}`}
          error={errors.status}
        />
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t.cancel}
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          {busy ? t.saving : t.save}
        </Button>
      </DialogFooter>
    </form>
  );
}
