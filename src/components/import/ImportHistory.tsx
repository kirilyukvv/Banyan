"use client";

import { CircleAlertIcon, Undo2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { counterList, useImportText } from "./format";
import { DownloadReportButton, ReportView } from "./ReportView";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { fill, fullName } from "@/lib/i18n";
import { readStoredReport } from "@/lib/import-report";
import {
  authorLabel,
  fetchImports,
  revertImport,
  type ImportRecord,
  type RevertResult,
} from "@/lib/supabase/data";
import type { TreeData } from "@/lib/types";

/** A line for a row that the undo left alone: what it is, by the tree's names. */
function describeRow(
  table: string,
  id: string,
  tree: TreeData,
  x: ReturnType<typeof useImportText>,
): string {
  const t = x.t;
  const person = (pid: string) => {
    const p = tree.people.find((q) => q.id === pid);
    return p ? fullName(p) || t.unnamed : "";
  };
  if (table === "people") {
    return `${t.impTablePeople}: ${person(id) || id}`;
  }
  if (table === "assertions") {
    const a = tree.assertions?.find((q) => q.id === id);
    if (a && "person" in a.subject) {
      return `${t.impTableFacts}: ${person(a.subject.person)}, ${x.field(a.field)}`;
    }
    return `${t.impTableFacts}: ${id}`;
  }
  if (table === "parent_links") {
    const l = tree.parentLinks.find((q) => q.id === id);
    return l
      ? `${t.impTableParentLinks}: ${person(l.childId)} / ${person(l.parentId)}`
      : `${t.impTableParentLinks}: ${id}`;
  }
  if (table === "partnerships") {
    const p = tree.partnerships.find((q) => q.id === id);
    return p
      ? `${t.impTablePartnerships}: ${person(p.a)} / ${person(p.b)}`
      : `${t.impTablePartnerships}: ${id}`;
  }
  if (table === "sources") {
    const s = tree.sources?.find((q) => q.id === id);
    return `${t.impTableSources}: ${s?.title ?? id}`;
  }
  return `${table}: ${id}`;
}

function formatName(
  format: ImportRecord["format"],
  t: ReturnType<typeof useImportText>["t"],
) {
  return format === "research"
    ? t.impResearchTab
    : { gedcom: "GEDCOM", csv: "CSV", json: "JSON" }[format];
}

function ImportCard({
  record,
  tree,
  onUndo,
}: {
  record: ImportRecord;
  tree: TreeData;
  onUndo: (record: ImportRecord) => void;
}) {
  const x = useImportText();
  const t = x.t;
  const [showReport, setShowReport] = useState(false);
  const author = authorLabel(record, tree.memberNames, t.factFormerMember);
  const date = new Date(record.createdAt).toLocaleString(x.locale);
  const data = readStoredReport(record.summary.report, {
    format: formatName(record.format, t),
    fileName: record.fileName,
    caseTitle: record.caseTitle,
    createdAt: record.createdAt,
    author,
  });
  const counters = counterList(record.summary.counters, t);
  const undoneBy = authorLabel(
    { createdBy: record.revertedBy, authorName: record.revertedName },
    tree.memberNames,
    t.factFormerMember,
  );

  return (
    <li className="flex flex-col gap-2 rounded-lg border bg-card p-3 text-card-foreground">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <time
          dateTime={record.createdAt}
          className="text-sm font-medium tabular-nums"
        >
          {date}
        </time>
        <Badge variant="secondary">{formatName(record.format, t)}</Badge>
        {record.revertedAt && (
          <Badge variant="outline">{t.impUndoneBadge}</Badge>
        )}
      </div>
      <p className="text-sm break-words">
        {record.fileName ?? t.impNoFileName}
        {record.caseTitle && (
          <span className="text-muted-foreground">
            {" · "}
            {fill(t.impCase, { title: record.caseTitle })}
          </span>
        )}
      </p>
      <p className="text-xs text-muted-foreground">
        {author ? fill(t.impBy, { name: author }) : t.impAuthorUnknown}
      </p>
      {counters && (
        <p className="text-xs text-muted-foreground tabular-nums">{counters}</p>
      )}
      {record.revertedAt && (
        <p className="text-xs text-muted-foreground">
          {fill(t.impUndoneAt, {
            date: new Date(record.revertedAt).toLocaleString(x.locale),
            name: undoneBy ?? t.impAuthorUnknown,
          })}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          aria-expanded={showReport}
          onClick={() => setShowReport(!showReport)}
        >
          {showReport ? t.impHideReport : t.impShowReport}
        </Button>
        <DownloadReportButton data={data} />
        {!record.revertedAt && (
          <Button variant="outline" onClick={() => onUndo(record)}>
            <Undo2Icon data-icon="inline-start" />
            {t.impUndo}
          </Button>
        )}
      </div>
      {showReport && (
        <div className="border-t pt-3">
          {record.summary.report ? (
            <ReportView data={data} />
          ) : (
            <p className="text-sm text-muted-foreground">{t.impNoReport}</p>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * The imports of the tree, newest first: date, format and file, research,
 * author, counters, the report and "Undo import". An undo is itself recorded
 * by the database and shows here on the import it took back.
 */
export function ImportHistory(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  treeId: string;
  tree: TreeData;
  /** Called after an undo, to reload the tree. */
  onChanged: () => void | Promise<void>;
}) {
  // Mounted only while open, so that each opening starts with a fresh list.
  return props.open ? <HistoryBody {...props} /> : null;
}

function HistoryBody({
  onOpenChange,
  treeId,
  tree,
  onChanged,
}: {
  onOpenChange: (open: boolean) => void;
  treeId: string;
  tree: TreeData;
  onChanged: () => void | Promise<void>;
}) {
  const x = useImportText();
  const t = x.t;
  const [records, setRecords] = useState<ImportRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [target, setTarget] = useState<ImportRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [undoError, setUndoError] = useState<string>();
  const [result, setResult] = useState<RevertResult | null>(null);

  // Bumped to read the list again (after an undo, or on retry).
  const [round, setRound] = useState(0);

  useEffect(() => {
    let current = true;
    fetchImports(treeId).then(
      (list) => {
        if (current) setRecords(list);
      },
      () => {
        if (current) setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [treeId, round]);

  const undo = async () => {
    if (!target) return;
    setBusy(true);
    setUndoError(undefined);
    try {
      const r = await revertImport(target.id);
      setResult(r);
      setTarget(null);
      setRound((n) => n + 1);
      await onChanged();
    } catch (e) {
      setUndoError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{t.impHistoryTitle}</DialogTitle>
            <DialogDescription>{t.impHistoryIntro}</DialogDescription>
          </DialogHeader>
          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
            {failed ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>{t.impHistoryFailed}</AlertTitle>
                <AlertDescription>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setFailed(false);
                      setRound((n) => n + 1);
                    }}
                  >
                    {t.retry}
                  </Button>
                </AlertDescription>
              </Alert>
            ) : records === null ? (
              <div className="flex flex-col gap-2" aria-label={t.loading}>
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : records.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.impHistoryEmpty}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {records.map((r) => (
                  <ImportCard
                    key={r.id}
                    record={r}
                    tree={tree}
                    onUndo={(rec) => {
                      setUndoError(undefined);
                      setTarget(rec);
                    }}
                  />
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={target !== null}
        onOpenChange={(o) => {
          if (!o && !busy) setTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.impUndoTitle}</DialogTitle>
            <DialogDescription>{t.impUndoText}</DialogDescription>
          </DialogHeader>
          {target && (
            <p className="text-sm font-medium break-words">
              {target.fileName ?? t.impNoFileName} ·{" "}
              {new Date(target.createdAt).toLocaleString(x.locale)}
            </p>
          )}
          {undoError && (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{undoError}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setTarget(null)}
            >
              {t.cancel}
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => void undo()}
            >
              {busy && <Spinner data-icon="inline-start" />}
              {t.impUndoConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={result !== null}
        onOpenChange={(o) => {
          if (!o) setResult(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.impUndoDone}</DialogTitle>
            <DialogDescription>{t.impUndoRecorded}</DialogDescription>
          </DialogHeader>
          {result && (
            <div className="flex flex-col gap-3">
              {result.skipped.length === 0 ? (
                <p className="text-sm">{t.impUndoAllRestored}</p>
              ) : (
                <section className="flex flex-col gap-1.5">
                  <h3 className="font-heading text-base font-semibold">
                    {fill(t.impLeftUntouched, {
                      n: String(result.skipped.length),
                    })}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {t.impLeftUntouchedNote}
                  </p>
                  <ul className="flex flex-col gap-1 text-sm">
                    {result.skipped.map((s) => (
                      <li key={`${s.table}:${s.id}`} className="break-words">
                        {describeRow(s.table, s.id, tree, x)}
                        <span className="text-muted-foreground">
                          {" — "}
                          {s.reason === "changed_after"
                            ? t.impLeftChanged
                            : s.reason === "has_dependents"
                              ? t.impLeftDependents
                              : fill(t.impLeftError, {
                                  message: s.message ?? "",
                                })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setResult(null)}>{t.impDone}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
