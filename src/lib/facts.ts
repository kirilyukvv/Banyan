// Pure helpers behind the person card and the person form: how a version got
// into the tree, what the form hands to `set_assertion`, the history of a fact
// read from `change_log`. Tests import this file directly, so imports carry
// ".ts" and no path aliases are used.
import { validateStatus, type StatusProblem } from "./reliability.ts";
import type {
  AssertionTarget,
  SetAssertionInput,
  SourceCitation,
  SourceInput,
} from "./supabase/data.ts";
import type {
  AssertionField,
  AssertionSource,
  AssertionValue,
  Confidence,
  EntryMethod,
  Origin,
  Source,
  SourceKind,
  SourceRole,
  Status,
} from "./types.ts";

/** How a version got into the tree, from its `origin`. */
export function entryMethod(origin?: Origin): EntryMethod {
  if (origin?.caseId) return "package";
  if (origin?.importId) return "file";
  return "manual";
}

/** Links of sources lead outside; only web addresses are made clickable. */
export function isHttpUrl(text: string): boolean {
  try {
    const url = new URL(text.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// What the form hands over
// ---------------------------------------------------------------------------

/** A source cited from the form: one of the tree, or one made on the way. */
export type CitationDraft = {
  /** Id of a source of the tree, or "new:<n>" for one made on the way. */
  ref: string;
  /** Present for a new source. */
  source?: SourceInput;
  title: string;
  kind: SourceKind;
  role: SourceRole;
  directness?: "direct" | "indirect";
  quote?: string;
};

export const isNewRef = (ref: string) => ref.startsWith("new:");

/** The sources of the tree plus those of the drafts, for checking a status. */
export function sourcesWithDrafts(
  base: Source[] | undefined,
  drafts: CitationDraft[],
): Source[] {
  const made: Source[] = drafts
    .filter((d) => d.source)
    .map((d) => ({
      id: d.ref,
      title: d.title,
      kind: d.kind,
      chain: d.source?.chain,
    }));
  return [...(base ?? []), ...made];
}

/** The links of a version to sources: those it has, plus the drafts. */
export function linksWithDrafts(
  existing: AssertionSource[],
  drafts: CitationDraft[],
): AssertionSource[] {
  return [
    ...existing,
    ...drafts.map((d) => ({
      sourceId: d.ref,
      role: d.role,
      directness: d.directness,
      quote: d.quote,
    })),
  ];
}

/** The first rule the chosen status breaks with these sources, or null. */
export function statusProblem(
  status: Status,
  existing: AssertionSource[],
  drafts: CitationDraft[],
  base: Source[] | undefined,
): StatusProblem | null {
  return validateStatus(
    status,
    linksWithDrafts(existing, drafts),
    sourcesWithDrafts(base, drafts),
  );
}

/** The form of one source, as `set_assertion` takes it. */
export function citationOf(d: CitationDraft): SourceCitation {
  const link = {
    role: d.role,
    ...(d.directness ? { directness: d.directness } : {}),
    ...(d.quote?.trim() ? { quote: d.quote.trim() } : {}),
  };
  return d.source
    ? { source: d.source, ...link }
    : { sourceId: d.ref, ...link };
}

/** What a form changes about one fact. */
export type FactChange = {
  field: AssertionField;
  /** The canonical value: a string, a FuzzyDate, a Place, an OtherEntry. */
  value: AssertionValue;
  status: Status;
  confidence?: Confidence | null;
  rationale?: string | null;
  /** Set to change this version in place instead of making a new one. */
  versionId?: string;
  /**
   * With `versionId`: all links the version should have after the change (the
   * old ones and the new ones). Without: only the new ones.
   */
  sources: SourceCitation[];
};

/**
 * The arguments of `setAssertion` for one change. Apply the changes of a form
 * before saving the person's own columns: a changed value is written into the
 * main table by the database, and the old one stays as a version.
 */
export function changeInput(
  treeId: string,
  subject: AssertionTarget,
  change: FactChange,
): SetAssertionInput {
  return {
    treeId,
    subject,
    field: change.field,
    value: change.value,
    status: change.status,
    confidence: change.confidence ?? null,
    rationale: change.rationale?.trim() || null,
    sources: change.versionId || change.sources.length ? change.sources : undefined,
    versionId: change.versionId,
    accepted: true,
  };
}

/** A source link as `set_assertion` takes it, for a link the version has. */
export function linkCitation(link: AssertionSource): SourceCitation {
  return {
    sourceId: link.sourceId,
    role: link.role,
    ...(link.directness ? { directness: link.directness } : {}),
    ...(link.quote ? { quote: link.quote } : {}),
  };
}

/**
 * A string that is equal for two equal values of a fact: texts are trimmed,
 * dates are compared by what they say (the source's own wording is left out).
 */
export function factValueKey(value: AssertionValue | undefined): string {
  if (value == null) return "";
  if (typeof value === "string") return value.trim();
  if ("year" in value)
    return `d:${value.year}-${value.month ?? 0}-${value.day ?? 0}${value.approx ? "~" : ""}`;
  if ("lat" in value) return `p:${value.name.trim()}|${value.lat}|${value.lng}`;
  return `o:${JSON.stringify(value)}`;
}

/**
 * Whether the form has something to say about a fact besides its value: a
 * status other than "unassessed", sources, a rationale or a confidence.
 */
export function hasAssessment(f: {
  status: Status;
  citations: number;
  rationale?: string;
  confidence?: Confidence;
}): boolean {
  return (
    f.status !== "unassessed" ||
    f.citations > 0 ||
    Boolean(f.rationale?.trim()) ||
    Boolean(f.confidence)
  );
}

// ---------------------------------------------------------------------------
// Checking a source form
// ---------------------------------------------------------------------------

export type SourceFormErrors = {
  title?: "required";
  url?: "invalid";
  accessedOn?: "invalid" | "future";
  informantName?: "required";
};

/** What is wrong with a source as typed; an empty object when nothing is. */
export function checkSourceForm(
  input: {
    title: string;
    kind: SourceKind;
    url?: string;
    accessedOn?: string;
    /** For family testimony typed as a name: the name. */
    informantName?: string;
    informantIsName?: boolean;
  },
  today = new Date(),
): SourceFormErrors {
  const errors: SourceFormErrors = {};
  if (!input.title.trim()) errors.title = "required";
  if (input.url?.trim() && !isHttpUrl(input.url)) errors.url = "invalid";
  const day = input.accessedOn?.trim();
  if (day) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
    if (
      !m ||
      !d ||
      d.getMonth() !== Number(m[2]) - 1 ||
      d.getDate() !== Number(m[3])
    )
      errors.accessedOn = "invalid";
    else if (d.getTime() > today.getTime()) errors.accessedOn = "future";
  }
  if (input.kind === "family" && input.informantIsName && !input.informantName?.trim())
    errors.informantName = "required";
  return errors;
}

// ---------------------------------------------------------------------------
// History, from change_log
// ---------------------------------------------------------------------------

/** A row of the log whose history is wanted. */
export type HistoryRef = {
  table: "people" | "parent_links" | "partnerships" | "assertions";
  id: string;
};

/** One row of `change_log`, as the app reads it. */
export type HistoryEntry = {
  id: number;
  table: string;
  rowId: string;
  action: "insert" | "update" | "delete";
  changedAt: string;
  userId?: string;
  userName?: string;
  importId?: string;
  oldRow?: Record<string, unknown>;
  newRow?: Record<string, unknown>;
};

/** The columns of `people` that hold each field. */
const PERSON_COLUMNS: Partial<Record<AssertionField, string[]>> = {
  givenName: ["given_name"],
  patronymic: ["patronymic"],
  surname: ["surname"],
  maidenName: ["maiden_name"],
  birth: ["birth_date", "birth_precision", "birth_date_original"],
  birthPlace: ["birth_place"],
  death: ["death_date", "death_precision", "death_date_original"],
  deathPlace: ["death_place"],
  residence: ["residence_place", "residence_lat", "residence_lng"],
};

export type LoggedAuthor = {
  userId?: string;
  userName?: string;
  importId?: string;
  at: string;
};

/**
 * Who set the value a fact has now, for a value that has no author of its
 * own: the last change of the row that touched the fact's columns, or the
 * insert of the row. `entries` are the log of that row.
 */
export function authorFromLog(
  entries: HistoryEntry[],
  field: AssertionField,
): LoggedAuthor | undefined {
  const columns = PERSON_COLUMNS[field];
  const sorted = [...entries].sort((a, b) => b.id - a.id);
  const hit = sorted.find((e) => {
    if (e.action === "insert") return true;
    if (e.action !== "update" || !columns) return false;
    return columns.some((c) => e.oldRow?.[c] !== e.newRow?.[c]);
  });
  if (!hit || (!hit.userId && !hit.userName)) return undefined;
  return {
    userId: hit.userId,
    userName: hit.userName,
    importId: hit.importId,
    at: hit.changedAt,
  };
}

export type ChangeKind =
  | "created"
  | "accepted"
  | "status"
  | "value"
  | "edited"
  | "deleted";

export type ChangeLine = {
  kind: ChangeKind;
  at: string;
  userId?: string;
  userName?: string;
  /** The import that made the change; empty for a change by hand. */
  importId?: string;
  /** The status after the change, for "created" and "status". */
  status?: Status;
};

const sameJson = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The log of versions as lines to show, newest first. */
export function historyLines(
  entries: HistoryEntry[],
  versionIds: string[],
): ChangeLine[] {
  const wanted = new Set(versionIds);
  const lines: ChangeLine[] = [];
  for (const e of [...entries].sort((a, b) => b.id - a.id)) {
    if (e.table !== "assertions" || !wanted.has(e.rowId)) continue;
    const base = {
      at: e.changedAt,
      userId: e.userId,
      userName: e.userName,
      importId: e.importId,
    };
    const after = e.newRow ?? {};
    const before = e.oldRow ?? {};
    if (e.action === "insert") {
      lines.push({ ...base, kind: "created", status: after.status as Status });
    } else if (e.action === "delete") {
      lines.push({ ...base, kind: "deleted" });
    } else if (before.is_accepted !== after.is_accepted) {
      lines.push({
        ...base,
        kind: after.is_accepted ? "accepted" : "edited",
      });
    } else if (before.status !== after.status) {
      lines.push({ ...base, kind: "status", status: after.status as Status });
    } else if (!sameJson(before.value, after.value)) {
      lines.push({ ...base, kind: "value" });
    } else {
      lines.push({ ...base, kind: "edited" });
    }
  }
  return lines;
}
