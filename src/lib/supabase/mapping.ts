import { withOriginal } from "../dates.ts";
import type {
  Assertion,
  AssertionField,
  AssertionSource,
  AssertionSubject,
  AssertionValue,
  Confidence,
  FuzzyDate,
  Gender,
  Origin,
  Originality,
  ParentKind,
  ParentLink,
  Partnership,
  Person,
  Source,
  SourceKind,
  SourceRole,
  Status,
} from "../types";

/**
 * Pure mapping between database rows and the types of `lib/types.ts`.
 * No imports from the Supabase client or path aliases, so that tests can load
 * this file on its own.
 */

/** Supabase answers at most this many rows to one request. */
export const PAGE_SIZE = 1000;

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

export type DateColumns = {
  date: string | null;
  precision: string | null;
  /** The date as its source records it; see `lib/dates.ts`. */
  original: string | null;
};

export function toColumns(d: FuzzyDate | undefined): DateColumns {
  if (!d) return { date: null, precision: null, original: null };
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  const exact = Boolean(d.month && d.day);
  // An approximate date keeps as much of itself as was given.
  const precision = exact
    ? d.approx
      ? "about_exact"
      : "exact"
    : d.month
      ? d.approx
        ? "about_month"
        : "month"
      : d.approx
        ? "about"
        : "year";
  // Parts that are not known are stored as the first month or day.
  return {
    date: `${pad(d.year, 4)}-${pad(d.month ?? 1)}-${pad(exact ? d.day! : 1)}`,
    precision,
    original: d.original ?? null,
  };
}

export function fromColumns(
  date: string | null,
  precision: string | null,
  original: string | null,
): FuzzyDate | undefined {
  if (!date) return undefined;
  const [year, month, day] = date.split("-").map(Number);
  const stored = (): FuzzyDate => {
    if (precision === "about") return { year, approx: true };
    if (precision === "about_month") return { year, month, approx: true };
    if (precision === "about_exact") return { year, month, day, approx: true };
    if (precision === "exact") return { year, month, day };
    if (precision === "month") return { year, month };
    return { year };
  };
  // A record is only as good as its agreement with the date: one left behind
  // by a later change of the date is not shown.
  return withOriginal(stored(), original);
}

// ---------------------------------------------------------------------------
// Paging
// ---------------------------------------------------------------------------

/**
 * Reads every row of a query, one page at a time. `fetchPage(from, to)` asks
 * for the inclusive range; the loop ends at the first page that is not full.
 * The query behind it must have a total order (for example by id), or rows
 * may repeat or be missed between pages.
 */
export async function readPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
  }>,
  size = PAGE_SIZE,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await fetchPage(from, from + size - 1);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < size) return rows;
  }
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

type OriginColumns = {
  origin_import?: string | null;
  origin_case?: string | null;
  origin_ref?: string | null;
};

/** Empty for records entered by hand. */
export function originOf(r: OriginColumns): Origin | undefined {
  const origin: Origin = {};
  if (r.origin_import) origin.importId = r.origin_import;
  if (r.origin_case) origin.caseId = r.origin_case;
  if (r.origin_ref) origin.ref = r.origin_ref;
  return Object.keys(origin).length > 0 ? origin : undefined;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export function personFromRow(r: Row): Person {
  return {
    id: r.id,
    givenName: r.given_name,
    patronymic: r.patronymic ?? undefined,
    surname: r.surname,
    maidenName: r.maiden_name ?? undefined,
    gender: r.gender as Gender,
    birth: fromColumns(
      r.birth_date,
      r.birth_precision,
      r.birth_date_original ?? null,
    ),
    death: fromColumns(
      r.death_date,
      r.death_precision,
      r.death_date_original ?? null,
    ),
    birthPlace: r.birth_place ?? undefined,
    deathPlace: r.death_place ?? undefined,
    residence:
      r.residence_place != null &&
      r.residence_lat != null &&
      r.residence_lng != null
        ? {
            name: r.residence_place,
            lat: r.residence_lat,
            lng: r.residence_lng,
          }
        : undefined,
    living: r.is_living,
    notes: r.notes ?? undefined,
    avatar: r.avatar_path ?? undefined,
    updatedAt: r.updated_at ?? undefined,
    origin: originOf(r),
  };
}

export function parentLinkFromRow(r: Row): ParentLink {
  return {
    childId: r.child_id,
    parentId: r.parent_id,
    kind: r.kind as ParentKind,
    id: r.id ?? undefined,
    origin: originOf(r),
  };
}

export function partnershipFromRow(r: Row): Partnership {
  return {
    id: r.id,
    a: r.person_a,
    b: r.person_b,
    kind: r.kind,
    start: fromColumns(
      r.start_date,
      r.start_precision,
      r.start_date_original ?? null,
    ),
    ended: Boolean(r.ended) || r.end_date !== null,
    end: fromColumns(r.end_date, r.end_precision, r.end_date_original ?? null),
    origin: originOf(r),
  };
}

export function sourceFromRow(r: Row): Source {
  return {
    id: r.id,
    title: r.title,
    kind: r.kind as SourceKind,
    citation: r.citation ?? undefined,
    url: r.url ?? undefined,
    accessedOn: r.accessed_on ?? undefined,
    originality: (r.originality ?? undefined) as Originality | undefined,
    chain: r.chain ?? undefined,
    note: r.note ?? undefined,
    informantUser: r.informant_user ?? undefined,
    informantName: r.informant_name ?? undefined,
    origin: originOf(r),
    createdBy: r.created_by ?? undefined,
    authorName: r.author_name ?? undefined,
    createdAt: r.created_at ?? undefined,
  };
}

export function assertionSourceFromRow(r: Row): AssertionSource {
  return {
    sourceId: r.source_id,
    role: r.role as SourceRole,
    directness: r.directness ?? undefined,
    quote: r.quote ?? undefined,
  };
}

/**
 * A version of a fact. Returns null when the row's subject is not in the tree
 * (a parent link that was not read), so that one broken row cannot stop the
 * tree from opening. `linkIds` maps `parent_links.id` to the link.
 */
export function assertionFromRow(
  r: Row,
  linkIds: Map<string, { childId: string; parentId: string }>,
  sources: AssertionSource[],
): Assertion | null {
  let subject: AssertionSubject;
  if (r.person_id) subject = { person: r.person_id };
  else if (r.partnership_id) subject = { partnership: r.partnership_id };
  else if (r.parent_link_id) {
    const link = linkIds.get(r.parent_link_id);
    if (!link) return null;
    subject = { link: { childId: link.childId, parentId: link.parentId } };
  } else return null;
  return {
    id: r.id,
    subject,
    field: r.field as AssertionField,
    value: (r.value ?? null) as AssertionValue,
    asWritten: r.as_written ?? undefined,
    status: r.status as Status,
    confidence: (r.confidence ?? undefined) as Confidence | undefined,
    rationale: r.rationale ?? undefined,
    accepted: Boolean(r.is_accepted),
    sources,
    origin: originOf(r),
    createdBy: r.created_by ?? undefined,
    authorName: r.author_name ?? undefined,
    createdAt: r.created_at ?? undefined,
  };
}

/** Groups the links to sources by version. */
export function groupSources(rows: Row[]): Map<string, AssertionSource[]> {
  const by = new Map<string, AssertionSource[]>();
  for (const r of rows) {
    const list = by.get(r.assertion_id) ?? [];
    list.push(assertionSourceFromRow(r));
    by.set(r.assertion_id, list);
  }
  return by;
}

/** Builds the versions of a tree from the rows of the three tables. */
export function assertionsFromRows(
  assertionRows: Row[],
  linkRows: Row[],
  assertionSourceRows: Row[],
): Assertion[] {
  const linkIds = new Map(
    linkRows
      .filter((l) => l.id)
      .map((l) => [l.id as string, { childId: l.child_id, parentId: l.parent_id }]),
  );
  const sources = groupSources(assertionSourceRows);
  return assertionRows.flatMap((r) => {
    const a = assertionFromRow(r, linkIds, sources.get(r.id) ?? []);
    return a ? [a] : [];
  });
}

/** Display names of members by user id. */
export function memberNamesFromRows(rows: Row[]): Record<string, string> {
  const names: Record<string, string> = {};
  for (const r of rows) {
    const name = typeof r.display_name === "string" ? r.display_name.trim() : "";
    if (name) names[r.user_id] = name;
  }
  return names;
}

/**
 * Who entered a fact, as a name: the name stamped when it was entered, else
 * the member's current name, else `former` (the app's "former member" text).
 * Never an email address. Undefined when nobody is recorded, such as a value
 * the tree had before versions existed.
 */
export function authorLabel(
  who: { createdBy?: string; authorName?: string },
  memberNames: Record<string, string> | undefined,
  former: string,
): string | undefined {
  const stamped = who.authorName?.trim();
  if (stamped) return stamped;
  if (!who.createdBy) return undefined;
  return memberNames?.[who.createdBy] || former;
}

// ---------------------------------------------------------------------------
// Imports history
// ---------------------------------------------------------------------------

export type ImportRecord = {
  id: string;
  format: "research" | "gedcom" | "csv" | "json";
  fileName?: string;
  caseId?: string;
  caseTitle?: string;
  baseExportedAt?: string;
  createdBy?: string;
  authorName?: string;
  createdAt: string;
  /** Counters and the report of the import; see docs/dev/functions.md. */
  summary: { counters?: Record<string, number>; report?: unknown };
  revertedAt?: string;
  revertedBy?: string;
  revertedName?: string;
};

export function importFromRow(r: Row): ImportRecord {
  return {
    id: r.id,
    format: r.format,
    fileName: r.file_name ?? undefined,
    caseId: r.case_id ?? undefined,
    caseTitle: r.case_title ?? undefined,
    baseExportedAt: r.base_exported_at ?? undefined,
    createdBy: r.created_by ?? undefined,
    authorName: r.author_name ?? undefined,
    createdAt: r.created_at,
    summary: (r.summary ?? {}) as ImportRecord["summary"],
    revertedAt: r.reverted_at ?? undefined,
    revertedBy: r.reverted_by ?? undefined,
    revertedName: r.reverted_name ?? undefined,
  };
}
