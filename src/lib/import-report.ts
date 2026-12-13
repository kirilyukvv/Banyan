import type {
  Change,
  ChangeKind,
  Decision,
  Preview,
  SkippedPerson,
} from "./import-merge.ts";
import { CHANGE_KINDS } from "./import-merge.ts";
import type { PackageWarning } from "./research-import.ts";

/**
 * The report of an import: what was added, updated and skipped, and why.
 * Built from the preview when the import is applied (and stored with it in
 * `imports.summary.report`), read back from the stored form for the import
 * history, and written out as a text file. Pure functions, no DOM; tests
 * import this file directly, so imports carry ".ts".
 */

/** The most records listed one by one; the counters always cover all. */
export const MAX_REPORT_ITEMS = 2000;

export type ReportOutcome = "added" | "updated" | "kept" | "skipped";

/** One record of the report, in the short form that is stored. */
export type ReportItem = {
  /** Kind of change. */
  k: ChangeKind;
  /** Person, or the two people of a partnership. */
  p: string;
  /** Field, as `Change.field`. */
  f: string;
  o: ReportOutcome;
  /** The value in the tree and in the file, as text. */
  a?: string;
  b?: string;
  /** Why it was skipped: "choice" (the person chose), "default" or "deleted". */
  r?: "choice" | "default" | "deleted";
};

export type ReportWarning = { code: string; n: number };

export type ReportData = {
  format?: string;
  fileName?: string;
  caseTitle?: string;
  createdAt?: string;
  author?: string;
  counters: Partial<Record<ChangeKind, number>>;
  unchanged: number;
  people: { matched: number; created: number; skipped: number };
  skippedPeople: SkippedPerson[];
  droppedRecords: { facts: number; links: number };
  warnings: ReportWarning[];
  items: ReportItem[];
  itemsTruncated: number;
  /** Versions of an earlier import removed at the person's request. */
  versionsRemoved: number;
};

const ADDING: ChangeKind[] = ["newPerson", "newLink", "newFact"];

/** What became of a change, from the decision taken on it. */
export function outcomeOf(
  change: Pick<Change, "kind" | "decision">,
): ReportOutcome {
  const d: Decision | null = change.decision;
  if (d === "accept") return ADDING.includes(change.kind) ? "added" : "updated";
  if (d === "keep") return "kept";
  return "skipped";
}

function skipReason(change: Change): ReportItem["r"] {
  if (change.kind === "deletedPerson") return "deleted";
  return change.defaultDecision === "skip" ? "default" : "choice";
}

/** Number of records a warning is about. */
export function warningCount(w: PackageWarning): number {
  return "refs" in w ? w.refs.length : 1;
}

/**
 * The records of a preview, ready to store. `text` writes the value of one
 * side of a change as a short text; the caller knows the language.
 */
export function reportItems(
  preview: Preview,
  text: (change: Change, side: "tree" | "pkg") => string | undefined,
): { items: ReportItem[]; itemsTruncated: number } {
  const items: ReportItem[] = [];
  let total = 0;
  for (const c of preview.changes) {
    // A match changes nothing in the tree; the counter says how many.
    if (c.kind === "match") continue;
    total++;
    if (items.length >= MAX_REPORT_ITEMS) continue;
    const outcome = outcomeOf(c);
    const a = text(c, "tree");
    const b = text(c, "pkg");
    items.push({
      k: c.kind,
      p: c.personName,
      f: c.field,
      o: outcome,
      ...(a ? { a } : {}),
      ...(b ? { b } : {}),
      ...(outcome === "skipped" ? { r: skipReason(c) } : {}),
    });
  }
  return { items, itemsTruncated: total - items.length };
}

/** The part of the report that `toApplyPayload` takes as `extraReport`. */
export function reportExtras(
  preview: Preview,
  text: (change: Change, side: "tree" | "pkg") => string | undefined,
): Record<string, unknown> {
  const { items, itemsTruncated } = reportItems(preview, text);
  return {
    items,
    itemsTruncated,
    versionsRemoved: preview.removedFromPackage.filter(
      (r) => r.decision === "remove",
    ).length,
  };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const num = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) ? v : 0;

/**
 * Reads a stored report (`imports.summary.report`) defensively: an import
 * made by an older version, or by another tool, may lack any part of it.
 */
export function readStoredReport(
  stored: unknown,
  meta: Pick<
    ReportData,
    "format" | "fileName" | "caseTitle" | "createdAt" | "author"
  > = {},
): ReportData {
  const r = isObject(stored) ? stored : {};
  const counters: ReportData["counters"] = {};
  if (isObject(r.counters)) {
    for (const k of CHANGE_KINDS) {
      const n = num(r.counters[k]);
      if (n > 0) counters[k] = n;
    }
  }
  const people = isObject(r.people) ? r.people : {};
  const dropped = isObject(r.droppedRecords) ? r.droppedRecords : {};
  const skippedPeople: SkippedPerson[] = [];
  if (Array.isArray(r.skippedPeople)) {
    for (const s of r.skippedPeople) {
      if (!isObject(s) || typeof s.name !== "string") continue;
      const reason =
        s.reason === "candidate" || s.reason === "deleted"
          ? s.reason
          : "choice";
      skippedPeople.push({
        ref: typeof s.ref === "string" ? s.ref : "",
        name: s.name,
        reason,
      });
    }
  }
  const warnings: ReportWarning[] = [];
  if (Array.isArray(r.warnings)) {
    for (const w of r.warnings) {
      if (!isObject(w) || typeof w.code !== "string") continue;
      warnings.push({
        code: w.code,
        n: Array.isArray(w.refs) ? w.refs.length : 1,
      });
    }
  }
  const items: ReportItem[] = [];
  if (Array.isArray(r.items)) {
    for (const i of r.items) {
      if (!isObject(i)) continue;
      if (!CHANGE_KINDS.includes(i.k as ChangeKind)) continue;
      const o = i.o;
      if (o !== "added" && o !== "updated" && o !== "kept" && o !== "skipped") {
        continue;
      }
      items.push({
        k: i.k as ChangeKind,
        p: typeof i.p === "string" ? i.p : "",
        f: typeof i.f === "string" ? i.f : "",
        o,
        ...(typeof i.a === "string" ? { a: i.a } : {}),
        ...(typeof i.b === "string" ? { b: i.b } : {}),
        ...(i.r === "choice" || i.r === "default" || i.r === "deleted"
          ? { r: i.r }
          : {}),
      });
    }
  }
  return {
    ...meta,
    counters,
    unchanged: num(r.unchanged),
    people: {
      matched: num(people.matched),
      created: num(people.created),
      skipped: num(people.skipped),
    },
    skippedPeople,
    droppedRecords: { facts: num(dropped.facts), links: num(dropped.links) },
    warnings,
    items,
    itemsTruncated: num(r.itemsTruncated),
    versionsRemoved: num(r.versionsRemoved),
  };
}

/** The same report, from a preview that has just been applied. */
export function reportOfPreview(
  preview: Preview,
  meta: Parameters<typeof readStoredReport>[1],
  text: (change: Change, side: "tree" | "pkg") => string | undefined,
): ReportData {
  const { items, itemsTruncated } = reportItems(preview, text);
  const counters: ReportData["counters"] = {};
  for (const k of CHANGE_KINDS) {
    if (preview.counters[k] > 0) counters[k] = preview.counters[k];
  }
  return {
    ...meta,
    counters,
    unchanged: preview.unchanged,
    people: {
      matched: preview.people.matched,
      created: preview.people.created,
      skipped: preview.people.skipped,
    },
    skippedPeople: preview.skippedPeople,
    droppedRecords: preview.droppedRecords,
    warnings: preview.warnings.map((w) => ({
      code: w.code,
      n: warningCount(w),
    })),
    items,
    itemsTruncated,
    versionsRemoved: preview.removedFromPackage.filter(
      (r) => r.decision === "remove",
    ).length,
  };
}

/** Totals by outcome, for the summary line of the report. */
export function outcomeTotals(
  items: ReportItem[],
): Record<ReportOutcome, number> {
  const out: Record<ReportOutcome, number> = {
    added: 0,
    updated: 0,
    kept: 0,
    skipped: 0,
  };
  for (const i of items) out[i.o]++;
  return out;
}

/** The words of the text report, in the language of the person. */
export type ReportLabels = {
  title: string;
  file: string;
  research: string;
  author: string;
  date: string;
  format: string;
  people: string;
  peopleLine: string;
  unchanged: string;
  dropped: string;
  sections: Record<ReportOutcome | "candidates" | "warnings", string>;
  none: string;
  kind: (kind: ChangeKind) => string;
  field: (field: string) => string;
  /** Why a record was skipped. */
  reason: Record<NonNullable<ReportItem["r"]>, string>;
  skippedPerson: Record<SkippedPerson["reason"], string>;
  warning: (code: string, n: number) => string;
  inTree: string;
  inFile: string;
  truncated: (n: number) => string;
  versionsRemoved: (n: number) => string;
};

function line(item: ReportItem, L: ReportLabels): string {
  const parts = [`${L.kind(item.k)}: ${item.p}`];
  if (item.f && item.f !== "person") parts.push(L.field(item.f));
  let text = `- ${parts.join(", ")}`;
  const values: string[] = [];
  if (item.a) values.push(`${L.inTree}: ${item.a}`);
  if (item.b) values.push(`${L.inFile}: ${item.b}`);
  if (values.length) text += ` (${values.join("; ")})`;
  if (item.o === "skipped" && item.r) text += ` [${L.reason[item.r]}]`;
  return text;
}

/** The report as plain text for download. */
export function renderReport(data: ReportData, L: ReportLabels): string {
  const out: string[] = [L.title, ""];
  const head: [string, string | undefined][] = [
    [L.file, data.fileName],
    [L.format, data.format],
    [L.research, data.caseTitle],
    [L.author, data.author],
    [L.date, data.createdAt],
  ];
  for (const [k, v] of head) if (v) out.push(`${k}: ${v}`);
  out.push("");
  out.push(
    L.peopleLine
      .replace("{matched}", String(data.people.matched))
      .replace("{created}", String(data.people.created))
      .replace("{skipped}", String(data.people.skipped)),
  );
  out.push(`${L.unchanged}: ${data.unchanged}`);
  const { facts, links } = data.droppedRecords;
  if (facts || links) {
    out.push(
      L.dropped
        .replace("{facts}", String(facts))
        .replace("{links}", String(links)),
    );
  }
  if (data.versionsRemoved) out.push(L.versionsRemoved(data.versionsRemoved));
  out.push("");

  const sections: ReportOutcome[] = ["added", "updated", "kept", "skipped"];
  for (const o of sections) {
    const rows = data.items.filter((i) => i.o === o);
    out.push(`## ${L.sections[o]} (${rows.length})`);
    if (rows.length === 0) out.push(L.none);
    for (const r of rows) out.push(line(r, L));
    out.push("");
  }
  if (data.itemsTruncated > 0) {
    out.push(L.truncated(data.itemsTruncated), "");
  }

  const candidates = data.skippedPeople.filter((s) => s.reason === "candidate");
  out.push(`## ${L.sections.candidates} (${candidates.length})`);
  if (candidates.length === 0) out.push(L.none);
  for (const s of candidates) out.push(`- ${s.name}`);
  out.push("");

  const others = data.skippedPeople.filter((s) => s.reason !== "candidate");
  if (others.length) {
    out.push(`## ${L.sections.skipped}: ${L.people} (${others.length})`);
    for (const s of others)
      out.push(`- ${s.name} [${L.skippedPerson[s.reason]}]`);
    out.push("");
  }
  if (data.warnings.length) {
    out.push(`## ${L.sections.warnings}`);
    for (const w of data.warnings) out.push(`- ${L.warning(w.code, w.n)}`);
    out.push("");
  }
  return out.join("\n");
}
