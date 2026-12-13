"use client";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CheckStep } from "./import/CheckStep";
import { DecideStep } from "./import/DecideStep";
import { counterList, useImportText } from "./import/format";
import { MatchingStep } from "./import/MatchingStep";
import { PreviewStep } from "./import/PreviewStep";
import { DownloadReportButton, ReportView } from "./import/ReportView";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { fill } from "@/lib/i18n";
import { decodeText } from "@/lib/import";
import {
  blockers,
  buildPreview,
  canApply,
  type Change,
  matchPeople,
  pendingMatches,
  toApplyPayload,
  type Decisions,
  type MatchChoices,
} from "@/lib/import-merge";
import {
  reportExtras,
  reportOfPreview,
  type ReportData,
} from "@/lib/import-report";
import { readImportFile } from "@/lib/research-import";
import type { ImportPackage, PackageError } from "@/lib/research-import";
import {
  applyImport,
  type ApplyPackage,
  type ApplyResult,
  type ImportDecision,
} from "@/lib/supabase/data";
import type { Place, TreeData } from "@/lib/types";
import { cn } from "@/lib/utils";

type Step = 1 | 2 | 3 | 4 | 5;

/** Lets the page paint (a spinner, a message) before heavy work starts. */
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function Stepper({ step }: { step: Step }) {
  const { t } = useImportText();
  const names = [
    t.impStepCheck,
    t.impStepMatch,
    t.impStepPreview,
    t.impStepDecide,
    t.impStepApply,
  ];
  return (
    <>
      <p className="text-sm font-medium sm:hidden" aria-live="polite">
        {fill(t.impStepOf, { n: String(step), name: names[step - 1] })}
      </p>
      <ol className="hidden items-center gap-1 text-sm sm:flex">
        {names.map((name, i) => {
          const n = i + 1;
          const current = n === step;
          return (
            <li
              key={name}
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded-4xl px-2 py-0.5",
                current
                  ? "bg-secondary font-medium text-secondary-foreground"
                  : "text-muted-foreground",
              )}
            >
              <span className="tabular-nums">{n}</span>
              {name}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** The body is mounted afresh each time the import opens, so it starts clean. */
function ImportFlow({
  treeId,
  treeName,
  tree,
  onApplied,
  onClose,
  onBusy,
}: {
  treeId: string;
  treeName: string;
  tree: TreeData;
  onApplied: () => void | Promise<void>;
  onClose: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const x = useImportText();
  const t = x.t;
  // The tree as it was when the import opened: the comparison does not move
  // under the person, even when the tree is reloaded after the apply.
  const [snapshot] = useState(tree);

  const [step, setStep] = useState<Step>(1);
  const [reading, setReading] = useState(false);
  const [fileName, setFileName] = useState<string>();
  const [pkg, setPkg] = useState<ImportPackage>();
  const [error, setError] = useState<PackageError>();
  const [choices, setChoices] = useState<MatchChoices>({});
  const [decisions, setDecisions] = useState<Decisions>({});
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string>();
  const [done, setDone] = useState<{
    report: ReportData;
    result: ApplyResult;
  }>();
  const main = useRef<HTMLDivElement>(null);

  useEffect(() => {
    main.current?.scrollTo({ top: 0 });
    main.current?.focus({ preventScroll: true });
  }, [step]);

  const matches = useMemo(
    () => (pkg ? matchPeople(pkg, snapshot, choices) : []),
    [pkg, snapshot, choices],
  );
  const preview = useMemo(
    () =>
      pkg && step >= 3 && !done
        ? buildPreview(pkg, snapshot, matches, decisions)
        : null,
    [pkg, snapshot, matches, decisions, step, done],
  );
  const pending = pendingMatches(matches).length;

  const readFile = async (file: File | undefined) => {
    setPkg(undefined);
    setError(undefined);
    setChoices({});
    setDecisions({});
    setFileName(file?.name);
    if (!file) return;
    setReading(true);
    await tick();
    try {
      const text = decodeText(new Uint8Array(await file.arrayBuffer()));
      await tick();
      const result = readImportFile(file.name, text, {
        openTreeId: treeId,
        openTreePeople: snapshot.people.map((p) => ({
          id: p.id,
          living: p.living,
        })),
      });
      if (result.ok) setPkg(result.package);
      else setError(result.error);
    } catch {
      setError("unreadable");
    }
    setReading(false);
  };

  const apply = async () => {
    if (!pkg || !preview || !canApply(preview)) return;
    setApplying(true);
    onBusy(true);
    setApplyError(undefined);
    try {
      const text = (c: Change, side: "tree" | "pkg") =>
        x.side(side === "tree" ? c.tree : c.pkg) || undefined;
      const payload = toApplyPayload(
        pkg,
        preview,
        decisions,
        reportExtras(preview, text),
      );
      const result = await applyImport(
        treeId,
        payload.package as ApplyPackage,
        payload.decisions as ImportDecision[],
      );
      const report = reportOfPreview(
        preview,
        {
          format: pkg.format,
          fileName: pkg.fileName,
          caseTitle: pkg.case?.title,
          createdAt: new Date().toISOString(),
        },
        text,
      );
      setDone({ report, result });
      setStep(5);
      try {
        await onApplied();
      } catch {
        // The import is written; the tree reloads on the next visit.
      }
    } catch (e) {
      setApplyError((e as Error).message);
    } finally {
      setApplying(false);
      onBusy(false);
    }
  };

  const open = preview ? blockers(preview).undecided : 0;
  const canContinue =
    step === 1
      ? Boolean(pkg) && !reading
      : step === 2
        ? pending === 0
        : step === 3
          ? Boolean(preview) && !preview!.noChanges
          : false;

  let footerNote = "";
  if (step === 2 && pending > 0) {
    footerNote = fill(t.impMatchPending, { n: String(pending) });
  } else if (step === 4 && open > 0) {
    footerNote = fill(t.impLeftToDecide, { n: String(open) });
  }

  return (
    <>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-2">
        <DialogTitle className="font-heading text-base font-semibold">
          {fill(t.impTitle, { tree: treeName })}
        </DialogTitle>
        <div className="min-w-0 flex-1">
          <Stepper step={step} />
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.impClose}
          disabled={applying}
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </header>
      <DialogDescription className="sr-only">
        {t.impCloseNote}
      </DialogDescription>

      <div
        ref={main}
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto p-4 outline-none"
      >
        {step === 1 && (
          <CheckStep
            treeName={treeName}
            reading={reading}
            fileName={fileName}
            error={error}
            pkg={pkg}
            onFile={(f) => void readFile(f)}
          />
        )}
        {step === 2 && pkg && (
          <MatchingStep
            matches={matches}
            tree={snapshot}
            choices={choices}
            onChoices={setChoices}
          />
        )}
        {step === 3 && preview && (
          <PreviewStep
            preview={preview}
            places={decisions.places ?? {}}
            onPlace={(ref: string, place: Place | undefined) => {
              const places = { ...decisions.places };
              if (place) places[ref] = place;
              else delete places[ref];
              setDecisions({ ...decisions, places });
            }}
          />
        )}
        {step === 4 && preview && (
          <div className="flex flex-col gap-4">
            {applyError && (
              <Alert variant="destructive" className="mx-auto max-w-4xl">
                <CircleAlertIcon />
                <AlertTitle>{t.impApplyFailed}</AlertTitle>
                <AlertDescription>
                  {fill(t.impApplyFailedText, { message: applyError })}
                </AlertDescription>
              </Alert>
            )}
            <DecideStep
              preview={preview}
              decisions={decisions}
              onDecisions={setDecisions}
            />
          </div>
        )}
        {step === 5 && done && (
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
            <Alert role="status">
              <CircleCheckIcon />
              <AlertTitle>{t.impApplied}</AlertTitle>
              <AlertDescription>
                <p>
                  {counterList(done.result.counters, t) || t.impAppliedNothing}
                </p>
                <p>{t.impUndoHint}</p>
              </AlertDescription>
            </Alert>
            <h2 className="font-heading text-lg font-semibold">
              {t.impReportTitle}
            </h2>
            <ReportView data={done.report} />
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t px-4 py-2">
        {step > 1 && step < 5 && (
          <Button
            variant="outline"
            disabled={applying}
            onClick={() => setStep((step - 1) as Step)}
          >
            <ArrowLeftIcon data-icon="inline-start" />
            {t.impBack}
          </Button>
        )}
        <p
          role="status"
          className="min-w-0 flex-1 text-sm text-muted-foreground"
        >
          {footerNote}
          {step === 3 && preview?.noChanges ? t.impNothingWritten : ""}
        </p>
        {step === 5 && done && <DownloadReportButton data={done.report} />}
        {(step === 5 || (step === 3 && preview?.noChanges)) && (
          <Button onClick={onClose}>{t.impDone}</Button>
        )}
        {step < 4 && !(step === 3 && preview?.noChanges) && (
          <Button
            disabled={!canContinue}
            onClick={() => setStep((step + 1) as Step)}
          >
            {t.impNext}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        )}
        {step === 4 && (
          <Button
            disabled={!preview || !canApply(preview) || applying}
            onClick={() => void apply()}
          >
            {applying && <Spinner data-icon="inline-start" />}
            {applying ? t.impApplying : t.impApply}
          </Button>
        )}
      </footer>
    </>
  );
}

/**
 * The import: five steps (check, match people, preview, decide, apply) over the
 * whole screen. The file is read in the browser and nothing is written to the
 * tree before Apply; closing at any step leaves the tree as it was.
 */
export function ImportDialog({
  open,
  onOpenChange,
  treeId,
  treeName,
  tree,
  onApplied,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  treeId: string;
  treeName: string;
  tree: TreeData;
  /** Called once the import is written, to reload the tree. */
  onApplied: () => void | Promise<void>;
}) {
  // While the database writes, the import cannot be closed.
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && busy) return;
        onOpenChange(next);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 sm:max-w-none"
      >
        {open && (
          <ImportFlow
            treeId={treeId}
            treeName={treeName}
            tree={tree}
            onApplied={onApplied}
            onClose={() => onOpenChange(false)}
            onBusy={setBusy}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
