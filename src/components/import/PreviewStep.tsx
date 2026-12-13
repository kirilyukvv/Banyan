"use client";

import { CircleCheckIcon, TriangleAlertIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { HelpHint } from "@/components/HelpHint";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ChangeRow } from "./ChangeRow";
import { useImportText } from "./format";
import {
  CHANGE_KINDS,
  type Change,
  type ChangeKind,
  type Preview,
} from "@/lib/import-merge";
import { importKindHintKey } from "@/lib/help";
import { fill } from "@/lib/i18n";
import type { Place } from "@/lib/types";
import { cn } from "@/lib/utils";

const PAGE = 50;

/** The changes of the preview, grouped by the person they are about. */
export function groupByPerson(
  changes: Change[],
): { ref: string; name: string; changes: Change[] }[] {
  const groups = new Map<
    string,
    { ref: string; name: string; changes: Change[] }
  >();
  for (const c of changes) {
    const g = groups.get(c.personRef);
    if (g) g.changes.push(c);
    else
      groups.set(c.personRef, {
        ref: c.personRef,
        name: c.personName,
        changes: [c],
      });
  }
  return [...groups.values()];
}

/**
 * Step 3: the whole screen shows what would change. Counters by kind (they
 * filter the list) and, per person, what the tree has and what the file has.
 * Residences that came as a name only are looked up and confirmed here.
 */
export function PreviewStep({
  preview,
  places,
  onPlace,
}: {
  preview: Preview;
  places: Record<string, Place>;
  onPlace: (ref: string, place: Place | undefined) => void;
}) {
  const x = useImportText();
  const t = x.t;
  const [kind, setKind] = useState<ChangeKind | null>(null);
  const [shown, setShown] = useState(PAGE);

  const groups = useMemo(
    () =>
      groupByPerson(
        kind ? preview.changes.filter((c) => c.kind === kind) : preview.changes,
      ),
    [preview.changes, kind],
  );
  const visible = groups.slice(0, shown);
  const needPlace = preview.changes.filter((c) => c.flags.needsPlace);
  const { facts, links } = preview.droppedRecords;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div>
        <h2 className="font-heading text-lg font-semibold">
          {t.impPreviewTitle}
        </h2>
        <p className="text-sm text-muted-foreground">{t.impPreviewIntro}</p>
      </div>

      {preview.treeMismatch &&
        preview.warnings.some((w) => w.code === "baseTreeMismatch") && (
          <Alert role="note">
            <TriangleAlertIcon />
            <AlertDescription>{t.impWarnOtherTree}</AlertDescription>
          </Alert>
        )}

      {preview.noChanges ? (
        <Alert role="status">
          <CircleCheckIcon />
          <AlertDescription>
            <p className="font-medium">{t.impNoChanges}</p>
            <p>{t.impNoChangesNote}</p>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <section aria-label={t.impCountersTitle}>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {CHANGE_KINDS.map((k) => {
                const n = preview.counters[k];
                const on = kind === k;
                return (
                  <li
                    key={k}
                    className={cn(
                      "flex items-start justify-between gap-1 rounded-lg border bg-card p-2 text-card-foreground",
                      on && "border-primary ring-1 ring-primary",
                      n === 0 && "text-muted-foreground",
                    )}
                  >
                    <button
                      type="button"
                      disabled={n === 0}
                      aria-pressed={on}
                      onClick={() => {
                        setKind(on ? null : k);
                        setShown(PAGE);
                      }}
                      className="flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default"
                    >
                      <span className="text-lg leading-none font-semibold tabular-nums">
                        {n}
                      </span>
                      <span className="text-xs break-words">{x.kind(k)}</span>
                    </button>
                    <HelpHint hintKey={importKindHintKey(k)} />
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              {fill(t.impPeopleLine, {
                matched: String(preview.people.matched),
                created: String(preview.people.created),
                skipped: String(preview.people.skipped),
              })}
              {" · "}
              {fill(t.impUnchanged, { n: String(preview.unchanged) })}
              {(facts > 0 || links > 0) && (
                <>
                  {" · "}
                  {fill(t.impDropped, {
                    facts: String(facts),
                    links: String(links),
                  })}
                </>
              )}
            </p>
          </section>

          {needPlace.length > 0 && (
            <Alert role="note">
              <TriangleAlertIcon />
              <AlertDescription>
                <p className="font-medium">
                  {fill(t.impPlaceTitle, { n: String(needPlace.length) })}
                </p>
              </AlertDescription>
            </Alert>
          )}

          {kind && (
            <div className="flex items-center gap-2 text-sm">
              <span>{fill(t.impFilterShowing, { kind: x.kind(kind) })}</span>
              <Button variant="link" size="sm" onClick={() => setKind(null)}>
                {t.impFilterClear}
              </Button>
            </div>
          )}

          <ul className="flex flex-col gap-4">
            {visible.map((g) => (
              <li key={g.ref} className="flex flex-col gap-2">
                <h3 className="font-heading text-base font-semibold break-words">
                  {g.name || t.unnamed}
                </h3>
                <ul className="flex flex-col gap-2">
                  {g.changes.map((c) => (
                    <ChangeRow
                      key={c.key}
                      change={c}
                      places={places}
                      onPlace={onPlace}
                    />
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {groups.length > visible.length && (
            <Button
              variant="outline"
              className="self-start"
              onClick={() => setShown(shown + PAGE)}
            >
              {fill(t.impShowMore, {
                n: String(groups.length - visible.length),
              })}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
