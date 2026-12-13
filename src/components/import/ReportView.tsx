"use client";

import { DownloadIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useImportText } from "./format";
import {
  outcomeTotals,
  renderReport,
  type ReportData,
  type ReportItem,
  type ReportLabels,
  type ReportOutcome,
} from "@/lib/import-report";
import { fill } from "@/lib/i18n";

/** The words of the report, from the interface language. */
export function useReportLabels(): ReportLabels {
  const x = useImportText();
  const t = x.t;
  return {
    title: t.impReportTitle,
    file: t.impReportFile,
    research: t.impReportResearch,
    author: t.impReportAuthor,
    date: t.impReportDate,
    format: t.impReportFormat,
    people: t.importPeople,
    peopleLine: t.impPeopleLine,
    unchanged: t.impReportUnchanged,
    dropped: t.impDropped,
    sections: {
      added: t.impReportAdded,
      updated: t.impReportUpdated,
      kept: t.impReportKept,
      skipped: t.impReportSkipped,
      candidates: t.impReportCandidates,
      warnings: t.impWarningsTitle,
    },
    none: t.impReportNone,
    kind: x.kind,
    field: x.field,
    reason: {
      choice: t.impReasonChoice,
      default: t.impReasonDefault,
      deleted: t.impReasonDeleted,
    },
    skippedPerson: {
      candidate: t.impReasonCandidate,
      deleted: t.impReasonDeleted,
      choice: t.impReasonChoice,
    },
    warning: (code, n) =>
      fill(
        {
          corroboratedOneChain: t.impWarnOneChain,
          statusWithoutSources: t.impWarnNoSources,
          baseTreeMismatch: t.impWarnOtherTree,
          livingPerson: t.impWarnLiving,
          existingWithoutId: t.impWarnNoId,
        }[code] ?? code,
        { n: String(n) },
      ),
    inTree: t.impInTree,
    inFile: t.impInFile,
    truncated: (n) => fill(t.impReportTruncated, { n: String(n) }),
    versionsRemoved: (n) => fill(t.impReportVersionsRemoved, { n: String(n) }),
  };
}

/** Saves text as a file, in the browser. */
export function downloadText(fileName: string, text: string): void {
  // A byte order mark keeps Russian text readable in editors that guess.
  const blob = new Blob(["﻿", text], { type: "text/plain;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(link.href);
}

/** The name of the downloaded report. */
export function reportFileName(data: ReportData): string {
  const base = (data.fileName ?? "import").replace(/\.[^.]+$/, "");
  return `${base}-report.txt`;
}

export function DownloadReportButton({
  data,
  variant = "outline",
}: {
  data: ReportData;
  variant?: "outline" | "default";
}) {
  const t = useImportText().t;
  const labels = useReportLabels();
  return (
    <Button
      variant={variant}
      onClick={() =>
        downloadText(reportFileName(data), renderReport(data, labels))
      }
    >
      <DownloadIcon data-icon="inline-start" />
      {t.impDownloadReport}
    </Button>
  );
}

const PAGE = 100;

function Section({ title, items }: { title: string; items: ReportItem[] }) {
  const x = useImportText();
  const t = x.t;
  const [shown, setShown] = useState(PAGE);
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="font-heading text-base font-semibold">
        {title}{" "}
        <span className="text-sm font-normal text-muted-foreground tabular-nums">
          ({items.length})
        </span>
      </h3>
      <ul className="flex flex-col gap-1 text-sm">
        {items.slice(0, shown).map((i, n) => (
          <li key={n} className="break-words">
            <span className="font-medium">{i.p}</span>
            {i.f && i.f !== "person" ? `, ${x.field(i.f)}` : ""}
            <span className="text-muted-foreground">
              {" "}
              — {x.kind(i.k)}
              {i.a ? `; ${t.impInTree}: ${i.a}` : ""}
              {i.b ? `; ${t.impInFile}: ${i.b}` : ""}
              {i.o === "skipped" && i.r
                ? ` [${{ choice: t.impReasonChoice, default: t.impReasonDefault, deleted: t.impReasonDeleted }[i.r]}]`
                : ""}
            </span>
          </li>
        ))}
      </ul>
      {items.length > shown && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => setShown(shown + PAGE)}
        >
          {fill(t.impShowMore, { n: String(items.length - shown) })}
        </Button>
      )}
    </section>
  );
}

/** What an import added, updated and skipped, and why. */
export function ReportView({ data }: { data: ReportData }) {
  const t = useImportText().t;
  const totals = outcomeTotals(data.items);
  const by = (o: ReportOutcome) => data.items.filter((i) => i.o === o);
  const candidates = data.skippedPeople.filter((s) => s.reason === "candidate");
  const others = data.skippedPeople.filter((s) => s.reason !== "candidate");
  const { facts, links } = data.droppedRecords;

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            ["added", t.impReportAdded],
            ["updated", t.impReportUpdated],
            ["kept", t.impReportKept],
            ["skipped", t.impReportSkipped],
          ] as const
        ).map(([o, label]) => (
          <li
            key={o}
            className="rounded-lg border bg-card p-2 text-card-foreground"
          >
            <span className="block text-lg leading-none font-semibold tabular-nums">
              {totals[o]}
            </span>
            <span className="text-xs text-muted-foreground">{label}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground tabular-nums">
        {fill(t.impPeopleLine, {
          matched: String(data.people.matched),
          created: String(data.people.created),
          skipped: String(data.people.skipped),
        })}
        {" · "}
        {fill(t.impReportUnchangedN, { n: String(data.unchanged) })}
        {(facts > 0 || links > 0) &&
          ` · ${fill(t.impDropped, { facts: String(facts), links: String(links) })}`}
      </p>
      {data.itemsTruncated > 0 && (
        <p className="text-xs text-muted-foreground">
          {fill(t.impReportTruncated, { n: String(data.itemsTruncated) })}
        </p>
      )}
      <Section title={t.impReportAdded} items={by("added")} />
      <Section title={t.impReportUpdated} items={by("updated")} />
      <Section title={t.impReportKept} items={by("kept")} />
      <Section title={t.impReportSkipped} items={by("skipped")} />
      <section className="flex flex-col gap-1.5">
        <h3 className="font-heading text-base font-semibold">
          {t.impReportCandidates}{" "}
          <span className="text-sm font-normal text-muted-foreground tabular-nums">
            ({candidates.length})
          </span>
        </h3>
        {candidates.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.impReportNone}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {candidates.map((s) => (
              <li key={s.ref} className="break-words">
                {s.name}
              </li>
            ))}
          </ul>
        )}
      </section>
      {others.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h3 className="font-heading text-base font-semibold">
            {t.impReportSkippedPeople}{" "}
            <span className="text-sm font-normal text-muted-foreground tabular-nums">
              ({others.length})
            </span>
          </h3>
          <ul className="flex flex-col gap-1 text-sm">
            {others.map((s) => (
              <li key={s.ref} className="break-words">
                {s.name}
                <span className="text-muted-foreground">
                  {" "}
                  [
                  {s.reason === "deleted"
                    ? t.impReasonDeleted
                    : t.impReasonChoice}
                  ]
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
