"use client";

import { useId } from "react";
import { CityField } from "@/components/CityField";
import { HelpHint } from "@/components/HelpHint";
import { StatusMark } from "@/components/StatusMark";
import { Badge } from "@/components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useImportText } from "./format";
import type { Change, Decision, Side } from "@/lib/import-merge";
import { importKindHintKey } from "@/lib/help";
import { fill } from "@/lib/i18n";
import type { Place } from "@/lib/types";

/** One side of a change: the value, its status, its sources. */
function SideView({
  title,
  side,
  empty,
  fallback,
}: {
  title: string;
  side: Side | undefined;
  empty: string;
  /** Shown for a side that exists but has no value of its own (a link). */
  fallback?: string;
}) {
  const x = useImportText();
  const text = x.side(side) || (side ? (fallback ?? "") : "");
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </h4>
      {side && text ? (
        <>
          <p className="text-sm font-medium break-words">{text}</p>
          {side.asWritten && side.asWritten !== text && (
            <p className="text-xs text-muted-foreground break-words">
              {fill(x.t.impAsWritten, { text: side.asWritten })}
            </p>
          )}
          <StatusMark status={side.status} size="sm" showLabel />
          {side.sources.length > 0 ? (
            <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
              {side.sources.map((s, i) => (
                <li key={i} className="break-words">
                  {s.title}
                  {s.citation ? `, ${s.citation}` : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">{x.t.impNoSources}</p>
          )}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}

/** The labels of the buttons that decide a change. */
function decisionLabel(
  change: Change,
  d: Decision,
  t: ReturnType<typeof useImportText>["t"],
) {
  const adds =
    change.kind === "newPerson" ||
    change.kind === "newLink" ||
    change.kind === "newFact" ||
    change.kind === "deletedPerson";
  if (d === "keep") return t.impKeepMine;
  if (d === "accept") return adds ? t.impAdd : t.impAcceptFile;
  if (d === "skip") return adds ? t.impDontAdd : t.impSkip;
  return t.impRemoveVersion;
}

function DecisionControl({
  change,
  onDecide,
}: {
  change: Change;
  onDecide: (key: string, decision: Decision) => void;
}) {
  const x = useImportText();
  const id = useId();
  const label = `${x.field(change.field)}: ${change.personName}`;
  return (
    <div className="flex flex-col gap-1.5">
      <ToggleGroup
        aria-label={fill(x.t.impDecideFor, { name: label })}
        variant="outline"
        size="sm"
        spacing={0}
        className="w-full sm:w-fit"
        value={change.decision ? [change.decision] : []}
        onValueChange={(value) => {
          // Pressing the chosen one again changes nothing.
          const next = value[0] as Decision | undefined;
          if (next) onDecide(change.key, next);
        }}
      >
        {change.options.map((d) => (
          <ToggleGroupItem
            key={d}
            value={d}
            className="flex-1 sm:flex-none"
            aria-describedby={
              change.recommended === d ? `${id}-rec` : undefined
            }
          >
            {decisionLabel(change, d, x.t)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {change.recommended && (
        <p id={`${id}-rec`} className="text-xs text-muted-foreground">
          {fill(x.t.impRecommended, {
            side: change.recommended === "keep" ? x.t.impInTree : x.t.impInFile,
          })}
        </p>
      )}
      {change.decision === null && (
        <p className="text-xs font-medium text-destructive">{x.t.impChoose}</p>
      )}
    </div>
  );
}

/**
 * One change of the preview: what the tree has, what the file has, the status
 * and sources of each, the kind with its hint. With `onDecide` it also shows
 * the buttons that decide it.
 */
export function ChangeRow({
  change,
  onDecide,
  places,
  onPlace,
}: {
  change: Change;
  onDecide?: (key: string, decision: Decision) => void;
  places?: Record<string, Place>;
  onPlace?: (ref: string, place: Place | undefined) => void;
}) {
  const x = useImportText();
  const t = x.t;
  const f = change.flags;
  const notes: string[] = [];
  if (f.treeChangedAfterExport) notes.push(t.impFlagTreeChanged);
  if (f.editedAfterImport) notes.push(t.impFlagEditedAfterImport);
  if (f.weakerStatus) notes.push(t.impFlagWeaker);
  if (f.hypothesis) notes.push(t.impFlagHypothesis);
  if (f.living) notes.push(t.impFlagLiving);
  if (f.remembered) notes.push(t.impFlagRemembered);
  if (f.reason) {
    notes.push(
      {
        thirdParent: t.impReasonThirdParent,
        cycle: t.impReasonCycle,
        selfParent: t.impReasonSelfParent,
        partnershipDates: t.impReasonPartnershipDates,
      }[f.reason],
    );
  }
  const relation = x.relation(change);
  const ref = change.recordRef;
  const place = ref ? places?.[ref] : undefined;

  return (
    <li className="flex flex-col gap-2 rounded-lg border bg-card p-3 text-card-foreground">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-sm font-medium">
          {x.field(change.field)}
          {relation ? `: ${relation}` : ""}
        </span>
        <Badge
          variant={
            change.kind === "valueConflict" || change.kind === "linkConflict"
              ? "destructive"
              : "secondary"
          }
        >
          {x.kind(change.kind)}
        </Badge>
        <HelpHint hintKey={importKindHintKey(change.kind)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SideView title={t.impInTree} side={change.tree} empty={t.impNoValue} />
        <SideView
          title={t.impInFile}
          side={change.pkg}
          empty={t.impNoValue}
          fallback={relation}
        />
      </div>
      {notes.length > 0 && (
        <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      {f.needsPlace && ref && onPlace && (
        <div className="flex flex-col gap-1.5 rounded-md border border-dashed bg-muted/30 p-2">
          <p className="text-xs text-muted-foreground">{t.impPlaceIntro}</p>
          <CityField value={place} onChange={(p) => onPlace(ref, p)} />
        </div>
      )}
      {onDecide && change.options.length > 1 && (
        <DecisionControl change={change} onDecide={onDecide} />
      )}
    </li>
  );
}
