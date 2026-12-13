"use client";

import { ExternalLinkIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { HelpHint } from "./HelpHint";
import { StatusMark } from "./StatusMark";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  authorFromLog,
  entryMethod,
  historyLines,
  isHttpUrl,
  type HistoryEntry,
  type HistoryRef,
} from "@/lib/facts";
import {
  getHint,
  hintUrl,
  statusDescription,
  statusHintKey,
  statusName,
} from "@/lib/help";
import { type Dict, fill, formatDate, useLocale, useT } from "@/lib/i18n";
import { acceptedAssertion, versionsOf } from "@/lib/reliability";
import { authorLabel, type ImportRecord } from "@/lib/supabase/data";
import type {
  Assertion,
  AssertionField,
  AssertionSource,
  AssertionSubject,
  AssertionValue,
  Locale,
  Source,
  Status,
  TreeData,
} from "@/lib/types";
import { cn } from "@/lib/utils";

/** What the reasoning of a fact needs to know about the tree and the viewer. */
export type RationaleContext = {
  tree: TreeData;
  /** The imports of the tree, by id; only editors can read them. */
  imports?: Map<string, ImportRecord>;
  /** Makes a version the accepted one. Left out for someone who cannot edit. */
  onAccept?: (assertionId: string) => Promise<boolean>;
  /** Reads `change_log` for some rows; left out where there is no database. */
  loadHistory?: (refs: HistoryRef[]) => Promise<HistoryEntry[]>;
};

/** A day for a signature: 12.03.2027 in Russian, 12 Mar 2027 in English. */
export function formatStamp(iso: string | undefined, locale: Locale): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return locale === "ru"
    ? d.toLocaleDateString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

/** A value of a fact in words. */
export function valueText(value: AssertionValue | undefined, t: Dict): string {
  if (value == null || value === "") return t.factEmptyValue;
  if (typeof value === "string") return value;
  if ("year" in value) return formatDate(value, t);
  if ("lat" in value) return value.name;
  if ("title" in value) {
    return [
      value.title,
      value.text,
      value.date ? formatDate(value.date, t) : undefined,
      value.place,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const kind = (value as { kind?: string }).kind;
  if (kind === "biological" || kind === "adoptive" || kind === "step")
    return t[`factKind_${kind}`];
  return kind ?? t.factEmptyValue;
}

export const sourceKindName = (kind: Source["kind"], t: Dict) =>
  t[`sourceKind_${kind}`];

/** Who told a family testimony, by name. */
function informantName(source: Source, t: Dict, names?: Record<string, string>) {
  if (source.informantName) return source.informantName;
  if (source.informantUser) return names?.[source.informantUser] ?? t.factFormerMember;
  return undefined;
}

/**
 * One source with what a reader needs to find it again: title, kind,
 * authenticity, reference, link, and for a link of a version its quote.
 */
export function SourceSummary({
  source,
  link,
  names,
  className,
}: {
  source: Source;
  link?: Pick<AssertionSource, "directness" | "quote">;
  names?: Record<string, string>;
  className?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const told = source.kind === "family" ? informantName(source, t, names) : undefined;
  const meta = [
    sourceKindName(source.kind, t),
    source.originality ? t[`sourceOrig_${source.originality}`] : undefined,
    link?.directness === "direct"
      ? t.sourceDirect
      : link?.directness === "indirect"
        ? t.sourceIndirect
        : undefined,
  ].filter(Boolean);
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5 text-sm", className)}>
      <span className="font-medium break-words">{source.title}</span>
      <span className="text-xs text-muted-foreground">{meta.join(" · ")}</span>
      {told && (
        <span className="text-xs text-muted-foreground">
          {fill(t.sourceToldBy, { name: told })}
        </span>
      )}
      {source.citation && (
        <span className="text-xs break-words">{source.citation}</span>
      )}
      {source.url &&
        (isHttpUrl(source.url) ? (
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit max-w-full items-center gap-1 text-xs break-all text-primary underline-offset-4 hover:underline focus-visible:underline"
          >
            <span>{source.url}</span>
            <ExternalLinkIcon className="size-3 shrink-0" aria-hidden="true" />
          </a>
        ) : (
          <span className="text-xs break-all">{source.url}</span>
        ))}
      {source.accessedOn && (
        <span className="text-xs text-muted-foreground">
          {fill(t.sourceAccessed, {
            date: formatStamp(`${source.accessedOn}T12:00:00`, locale),
          })}
        </span>
      )}
      {link?.quote && (
        <blockquote className="mt-0.5 border-l-2 pl-2 text-xs italic">
          {link.quote}
        </blockquote>
      )}
      {source.note && (
        <span className="text-xs text-muted-foreground">{source.note}</span>
      )}
    </div>
  );
}

/** The row of the log that holds a fact's value, when it has no version. */
function logRef(tree: TreeData, subject: AssertionSubject): HistoryRef | null {
  if ("person" in subject) return { table: "people", id: subject.person };
  if ("partnership" in subject)
    return { table: "partnerships", id: subject.partnership };
  const id = tree.parentLinks.find(
    (l) =>
      l.childId === subject.link.childId && l.parentId === subject.link.parentId,
  )?.id;
  return id ? { table: "parent_links", id } : null;
}

type Signature = { name?: string; at?: string };

function RationaleBody({
  ctx,
  subject,
  field,
  accepted,
}: {
  ctx: RationaleContext;
  subject: AssertionSubject;
  field: AssertionField;
  accepted?: Assertion;
}) {
  const t = useT();
  const locale = useLocale();
  const { tree } = ctx;
  const sources = useMemo(
    () => new Map((tree.sources ?? []).map((s) => [s.id, s])),
    [tree.sources],
  );
  const status: Status = accepted?.status ?? "unassessed";
  const others =
    field === "other"
      ? []
      : versionsOf(tree, subject, field).filter((v) => v.id !== accepted?.id);
  const ref = logRef(tree, subject);
  const versionIds = [accepted?.id, ...others.map((v) => v.id)].filter(
    (id): id is string => Boolean(id),
  );

  const [log, setLog] = useState<HistoryEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const idsKey = versionIds.join(",");
  const refKey = ref ? `${ref.table}:${ref.id}` : "";
  const { loadHistory } = ctx;
  useEffect(() => {
    if (!loadHistory) return;
    let live = true;
    const refs: HistoryRef[] = [
      ...(ref ? [ref] : []),
      ...idsKey
        .split(",")
        .filter(Boolean)
        .map((id) => ({ table: "assertions" as const, id })),
    ];
    if (refs.length === 0) return;
    loadHistory(refs).then(
      (entries) => live && setLog(entries),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
    // `ref` is covered by refKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadHistory, idsKey, refKey]);

  const nameOf = (userId?: string, stamped?: string) =>
    authorLabel(
      { createdBy: userId, authorName: stamped },
      tree.memberNames,
      t.factFormerMember,
    );

  /** Who made a version and when: its own stamp, else the log's. */
  const signature = (a: Assertion | undefined): Signature => {
    const own = a ? nameOf(a.createdBy, a.authorName) : undefined;
    if (own) return { name: own, at: a?.createdAt };
    const rowLog = log?.filter((e) => e.table !== "assertions");
    const logged = rowLog && authorFromLog(rowLog, field);
    if (logged) return { name: nameOf(logged.userId, logged.userName), at: logged.at };
    return { at: a?.createdAt };
  };

  const entered = (a: Assertion | undefined) => {
    const sig = signature(a);
    const values = { name: sig.name ?? "", date: formatStamp(sig.at, locale) };
    if (!sig.name && !sig.at) return t.factEnteredUnknown;
    const method = entryMethod(a?.origin);
    if (method === "manual") {
      return sig.name
        ? fill(t.factEnteredBy, values)
        : fill(t.factEnteredOn, values);
    }
    const record = a?.origin?.importId
      ? ctx.imports?.get(a.origin.importId)
      : undefined;
    if (method === "package") {
      const title = record?.caseTitle ?? a?.origin?.caseId ?? "";
      return fill(t.factImportPackage, { ...values, title });
    }
    return record?.fileName
      ? fill(t.factImportFile, {
          ...values,
          format: record.format.toUpperCase(),
          file: record.fileName,
        })
      : fill(t.factImportFileUnknown, values);
  };

  const links = accepted?.sources ?? [];
  const group = (role: AssertionSource["role"], title: string) => {
    const items = links.filter((l) => l.role === role && sources.has(l.sourceId));
    if (items.length === 0) return null;
    return (
      <section className="flex flex-col gap-1.5">
        <h4 className="text-xs font-medium text-muted-foreground">{title}</h4>
        <ul className="flex flex-col gap-2">
          {items.map((l) => (
            <li key={l.sourceId} className="rounded-md border p-2">
              <SourceSummary
                source={sources.get(l.sourceId)!}
                link={l}
                names={tree.memberNames}
              />
            </li>
          ))}
        </ul>
      </section>
    );
  };

  const hint = getHint(statusHintKey(status));
  const lines = log ? historyLines(log, versionIds).slice(0, 8) : [];
  const lineText = (l: ReturnType<typeof historyLines>[number]) => {
    const what = {
      created: fill(t.factHistCreated, {
        status: l.status ? statusLabel(l.status, locale) : "",
      }),
      accepted: t.factHistAccepted,
      status: fill(t.factHistStatus, {
        status: l.status ? statusLabel(l.status, locale) : "",
      }),
      value: t.factHistValue,
      edited: t.factHistEdited,
      deleted: t.factHistDeleted,
    }[l.kind];
    return `${what} · ${l.importId ? t.factHistByImport : t.factHistByHand}`;
  };

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusMark status={status} showLabel />
          {accepted?.confidence && (
            <span className="text-xs text-muted-foreground">
              {fill(t.factConfidence, {
                level: t[`confidence_${accepted.confidence}`],
              })}
            </span>
          )}
        </div>
        <p className="text-muted-foreground">{statusDescription(status, locale)}</p>
        <a
          href={hintUrl(hint)}
          target="_blank"
          rel="noopener"
          className="w-fit text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:underline"
        >
          {t.helpLearnMore}
        </a>
      </div>

      {accepted?.rationale ? (
        <p className="whitespace-pre-wrap">{accepted.rationale}</p>
      ) : (
        accepted?.sources.length === 0 && (
          <p className="text-muted-foreground">{t.factNoRationale}</p>
        )
      )}

      {group("supports", t.factSupports)}
      {group("contradicts", t.factContradicts)}

      <p className="flex items-center gap-1 text-xs text-muted-foreground">
        {entered(accepted)}
        <HelpHint hintKey="authorship.methods" />
      </p>

      {others.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h4 className="text-xs font-medium text-muted-foreground">
            {t.factOtherVersions}
          </h4>
          <ul className="flex flex-col gap-2">
            {others.map((v) => (
              <li key={v.id} className="flex flex-col gap-1 rounded-md border p-2">
                <span className="break-words">{valueText(v.value, t)}</span>
                <StatusMark status={v.status} showLabel size="sm" />
                <span className="text-xs text-muted-foreground">
                  {entered(v)}
                </span>
                {v.rationale && <span className="text-xs">{v.rationale}</span>}
                {v.sources.length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {fill(t.factSourceCount, { n: String(v.sources.length) })}
                  </span>
                )}
                {ctx.onAccept && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-fit"
                    disabled={busy !== null}
                    onClick={async () => {
                      setBusy(v.id);
                      await ctx.onAccept?.(v.id);
                      setBusy(null);
                    }}
                  >
                    {busy === v.id && <Spinner data-icon="inline-start" />}
                    {t.factMakeAccepted}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {ctx.loadHistory && (
        <section className="flex flex-col gap-1.5">
          <h4 className="text-xs font-medium text-muted-foreground">
            {t.factHistory}
          </h4>
          {failed ? (
            <p className="text-xs text-muted-foreground">{t.factHistoryFailed}</p>
          ) : log === null ? (
            <Spinner className="size-4" />
          ) : lines.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t.factHistoryEmpty}</p>
          ) : (
            <ul className="flex flex-col gap-1 text-xs">
              {lines.map((l, i) => (
                <li key={i}>
                  <span className="tabular-nums text-muted-foreground">
                    {formatStamp(l.at, locale)}
                  </span>{" "}
                  {nameOf(l.userId, l.userName) ?? ""}
                  {": "}
                  {lineText(l)}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

const statusLabel = (status: Status, locale: Locale) =>
  statusName(status, locale).toLowerCase();

/**
 * The status of a fact, drawn with its name; pressing it opens the reasoning:
 * status, confidence, rationale, sources for and against, other versions,
 * who entered it and the history. `assertion` picks one entry of "other";
 * otherwise the accepted version of the fact is shown.
 */
export function FactMark({
  ctx,
  subject,
  field,
  assertion,
  label,
  className,
}: {
  ctx: RationaleContext;
  subject: AssertionSubject;
  field: AssertionField;
  assertion?: Assertion;
  /** What the fact is, for the screen reader: "Born", "Parent link". */
  label: string;
  className?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const accepted = assertion ?? acceptedAssertion(ctx.tree, subject, field);
  const status: Status = accepted?.status ?? "unassessed";
  return (
    <Popover>
      <PopoverTrigger
        aria-label={fill(t.factShowReasoning, {
          field: label,
          status: statusName(status, locale),
        })}
        className={cn(
          "inline-flex min-h-6 shrink-0 cursor-pointer items-center rounded-md px-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
          className,
        )}
      >
        <StatusMark status={status} size="sm" showLabel />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="max-h-[70dvh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto"
      >
        <RationaleBody
          ctx={ctx}
          subject={subject}
          field={field}
          accepted={accepted}
        />
      </PopoverContent>
    </Popover>
  );
}
