"use client";

import { ChevronDownIcon, CircleCheckIcon } from "lucide-react";
import { useState } from "react";
import { HelpHint } from "@/components/HelpHint";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ChangeRow } from "./ChangeRow";
import { useImportText, valueText } from "./format";
import {
  applyToAll,
  BULK_KINDS,
  bulkTargets,
  type Change,
  type ChangeKind,
  type Decision,
  type Decisions,
  type Preview,
} from "@/lib/import-merge";
import { importKindHintKey } from "@/lib/help";
import { fill } from "@/lib/i18n";
import type { Dict } from "@/lib/i18n";

const PAGE = 50;

/** The kinds that are decided here, in the order they are shown. */
const DECIDED: ChangeKind[] = [
  "valueConflict",
  "linkConflict",
  "livingPerson",
  "refinement",
  "deletedPerson",
  "newLink",
  "newFact",
];

/**
 * The changes the person decides: conflicts, refinements, changes to a living
 * person, a person gone from the tree, and a hypothesis (which is added only
 * if it is chosen).
 */
export function decisionChanges(preview: Preview): Change[] {
  return preview.changes.filter(
    (c) =>
      c.options.length > 1 &&
      (c.kind === "valueConflict" ||
        c.kind === "linkConflict" ||
        c.kind === "livingPerson" ||
        c.kind === "refinement" ||
        c.kind === "deletedPerson" ||
        ((c.kind === "newLink" || c.kind === "newFact") && c.flags.hypothesis)),
  );
}

function decisionName(kind: ChangeKind, d: Decision, t: Dict): string {
  const adds =
    kind === "newLink" || kind === "newFact" || kind === "deletedPerson";
  if (d === "keep") return t.impKeepMine;
  if (d === "accept") return adds ? t.impAdd : t.impAcceptFile;
  if (d === "skip") return adds ? t.impDontAdd : t.impSkip;
  return t.impRemoveVersion;
}

function KindSection({
  kind,
  changes,
  preview,
  decisions,
  onDecisions,
}: {
  kind: ChangeKind;
  changes: Change[];
  preview: Preview;
  decisions: Decisions;
  onDecisions: (next: Decisions) => void;
}) {
  const x = useImportText();
  const t = x.t;
  const [shown, setShown] = useState(PAGE);
  const [confirm, setConfirm] = useState<{
    decision: Decision;
    count: number;
  } | null>(null);
  const bulk = BULK_KINDS.includes(kind);
  const options = (["keep", "accept", "skip"] as Decision[]).filter(
    (d) => bulkTargets(preview, kind, d).length > 0,
  );
  const open = changes.filter((c) => c.decision === null).length;
  const visible = changes.slice(0, shown);

  const decide = (key: string, d: Decision) =>
    onDecisions({
      ...decisions,
      changes: { ...decisions.changes, [key]: d },
    });

  return (
    <section className="flex flex-col gap-2" aria-label={x.kind(kind)}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h3 className="font-heading text-base font-semibold">
          {x.kind(kind)}{" "}
          <span className="text-sm font-normal text-muted-foreground tabular-nums">
            ({changes.length})
          </span>
        </h3>
        <HelpHint hintKey={importKindHintKey(kind)} />
        {open > 0 && (
          <span className="text-xs font-medium text-destructive">
            {fill(t.impLeftToDecide, { n: String(open) })}
          </span>
        )}
        {bulk && options.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline" size="sm" className="ml-auto" />
              }
            >
              {t.impApplyAll}
              <ChevronDownIcon data-icon="inline-end" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {options.map((d) => (
                <DropdownMenuItem
                  key={d}
                  onClick={() =>
                    setConfirm({
                      decision: d,
                      count: bulkTargets(preview, kind, d).length,
                    })
                  }
                >
                  {decisionName(kind, d, t)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {visible.map((c) => (
          <ChangeRow key={c.key} change={c} onDecide={decide} />
        ))}
      </ul>
      {changes.length > visible.length && (
        <Button
          variant="outline"
          className="self-start"
          onClick={() => setShown(shown + PAGE)}
        >
          {fill(t.impShowMore, { n: String(changes.length - visible.length) })}
        </Button>
      )}
      <Dialog
        open={confirm !== null}
        onOpenChange={(o) => {
          if (!o) setConfirm(null);
        }}
      >
        <DialogContent>
          {confirm && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {fill(t.impApplyAllTitle, { kind: x.kind(kind) })}
                </DialogTitle>
                <DialogDescription>
                  {fill(t.impApplyAllText, {
                    decision: decisionName(kind, confirm.decision, t),
                    n: String(confirm.count),
                    kind: x.kind(kind),
                  })}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setConfirm(null)}>
                  {t.cancel}
                </Button>
                <Button
                  onClick={() => {
                    const r = applyToAll(
                      preview,
                      kind,
                      confirm.decision,
                      decisions.changes ?? {},
                    );
                    onDecisions({ ...decisions, changes: r.changes });
                    setConfirm(null);
                  }}
                >
                  {fill(t.impApplyAllConfirm, { n: String(confirm.count) })}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

/**
 * Step 4: every difference that is not obvious is decided here. Apply stays
 * unavailable until none is open (the footer says how many are).
 */
export function DecideStep({
  preview,
  decisions,
  onDecisions,
}: {
  preview: Preview;
  decisions: Decisions;
  onDecisions: (next: Decisions) => void;
}) {
  const x = useImportText();
  const t = x.t;
  const all = decisionChanges(preview);
  const removed = preview.removedFromPackage;
  const dups = preview.duplicateSources;
  const nothing = all.length === 0 && removed.length === 0 && dups.length === 0;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div>
        <div className="flex items-center gap-1">
          <h2 className="font-heading text-lg font-semibold">
            {t.impDecideTitle}
          </h2>
          <HelpHint hintKey="import.conflicts" />
        </div>
        <p className="text-sm text-muted-foreground">{t.impDecideIntro}</p>
      </div>
      {nothing && (
        <Alert role="status">
          <CircleCheckIcon />
          <AlertDescription>{t.impNothingToDecide}</AlertDescription>
        </Alert>
      )}
      {DECIDED.map((kind) => {
        const changes = all.filter((c) => c.kind === kind);
        if (changes.length === 0) return null;
        return (
          <KindSection
            key={kind}
            kind={kind}
            changes={changes}
            preview={preview}
            decisions={decisions}
            onDecisions={onDecisions}
          />
        );
      })}

      {removed.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="font-heading text-base font-semibold">
            {t.impRemovedTitle}
          </h3>
          <p className="text-sm text-muted-foreground">{t.impRemovedIntro}</p>
          <ul className="flex flex-col gap-2">
            {removed.map((r) => (
              <li
                key={r.key}
                className="flex flex-col gap-2 rounded-lg border bg-card p-3 text-card-foreground"
              >
                <p className="text-sm">
                  <span className="font-medium">
                    {r.personName ? `${r.personName}: ` : ""}
                    {x.field(r.field)}
                  </span>
                  {" — "}
                  {valueText(r.value, t)}
                </p>
                <ToggleGroup
                  aria-label={fill(t.impDecideFor, { name: r.personName })}
                  variant="outline"
                  size="sm"
                  spacing={0}
                  className="w-full sm:w-fit"
                  value={[r.decision]}
                  onValueChange={(v) => {
                    const d = v[0] as Decision | undefined;
                    if (d)
                      onDecisions({
                        ...decisions,
                        changes: { ...decisions.changes, [r.key]: d },
                      });
                  }}
                >
                  <ToggleGroupItem value="keep" className="flex-1 sm:flex-none">
                    {t.impKeepVersion}
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="remove"
                    className="flex-1 sm:flex-none"
                  >
                    {t.impRemoveVersion}
                  </ToggleGroupItem>
                </ToggleGroup>
              </li>
            ))}
          </ul>
        </section>
      )}

      {dups.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="font-heading text-base font-semibold">
            {t.impDuplicateTitle}
          </h3>
          <p className="text-sm text-muted-foreground">{t.impDuplicateIntro}</p>
          <ul className="flex flex-col gap-2">
            {dups.map((d) => (
              <li
                key={d.ref}
                className="flex flex-col gap-2 rounded-lg border bg-card p-3 text-card-foreground"
              >
                <p className="text-sm font-medium break-words">{d.title}</p>
                <ToggleGroup
                  aria-label={fill(t.impDecideFor, { name: d.title })}
                  variant="outline"
                  size="sm"
                  spacing={0}
                  className="w-full sm:w-fit"
                  value={[d.decision]}
                  onValueChange={(v) => {
                    const choice = v[0] as "same" | "new" | undefined;
                    if (choice)
                      onDecisions({
                        ...decisions,
                        sources: { ...decisions.sources, [d.ref]: choice },
                      });
                  }}
                >
                  <ToggleGroupItem value="same" className="flex-1 sm:flex-none">
                    {t.impSameSource}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="new" className="flex-1 sm:flex-none">
                    {t.impNewSource}
                  </ToggleGroupItem>
                </ToggleGroup>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
