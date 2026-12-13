// Reliability of facts: the status scale, the summary status of a person, the
// rules a status must obey, and whether two values of one fact agree.
// Pure functions; tests import this file directly, so imports carry ".ts".
import type {
  Assertion,
  AssertionField,
  AssertionSource,
  AssertionSubject,
  AssertionValue,
  FuzzyDate,
  OtherEntry,
  ParentLink,
  Person,
  Place,
  Source,
  Status,
  TreeData,
} from "./types.ts";

/** The five steps of the scale, strongest first. */
export const STATUS_SCALE: Status[] = [
  "corroborated",
  "single-source",
  "family-testimony",
  "unassessed",
  "hypothesis",
];

/** The two marks that are not on the scale: they point at what needs a look. */
export const ATTENTION_STATUSES: Status[] = ["unresolved", "contradicted"];

/** All seven, in the order the legend lists them. */
export const ALL_STATUSES: Status[] = [...STATUS_SCALE, ...ATTENTION_STATUSES];

/**
 * Position of a status, 0 for the strongest. The two attention marks come
 * after the scale (5 and 6): they are never the "strongest" of anything.
 */
export function statusRank(status: Status): number {
  return ALL_STATUSES.indexOf(status);
}

/** True for "unresolved" and "contradicted", which are not on the scale. */
export function isAttention(status: Status): boolean {
  return status === "unresolved" || status === "contradicted";
}

export function isOnScale(status: Status): boolean {
  return !isAttention(status);
}

// ---------------------------------------------------------------------------
// Looking up facts
// ---------------------------------------------------------------------------

/** A stable string for the subject of a fact. */
export function subjectKey(subject: AssertionSubject): string {
  if ("person" in subject) return `p:${subject.person}`;
  if ("link" in subject)
    return `l:${linkKey(subject.link.childId, subject.link.parentId)}`;
  return `s:${subject.partnership}`;
}

export function linkKey(childId: string, parentId: string): string {
  return `${childId}>${parentId}`;
}

const factKey = (subject: AssertionSubject, field: AssertionField) =>
  `${subjectKey(subject)}|${field}`;

type Index = {
  /** Accepted versions by subject and field; "other" can have many. */
  accepted: Map<string, Assertion[]>;
  /** Accepted versions of each person's own facts. */
  byPerson: Map<string, Assertion[]>;
};

const indexes = new WeakMap<Assertion[], Index>();
const EMPTY: Assertion[] = [];

function indexOf(tree: Pick<TreeData, "assertions">): Index {
  const list = tree.assertions ?? EMPTY;
  const cached = indexes.get(list);
  if (cached) return cached;
  const index: Index = { accepted: new Map(), byPerson: new Map() };
  for (const a of list) {
    if (!a.accepted) continue;
    const key = factKey(a.subject, a.field);
    index.accepted.set(key, [...(index.accepted.get(key) ?? []), a]);
    if ("person" in a.subject) {
      const id = a.subject.person;
      index.byPerson.set(id, [...(index.byPerson.get(id) ?? []), a]);
    }
  }
  indexes.set(list, index);
  return index;
}

/** The accepted version of a fact: the one the tree shows. */
export function acceptedAssertion(
  tree: Pick<TreeData, "assertions">,
  subject: AssertionSubject,
  field: AssertionField,
): Assertion | undefined {
  return indexOf(tree).accepted.get(factKey(subject, field))?.[0];
}

/** All accepted versions of a fact; more than one only for free entries. */
export function acceptedAssertions(
  tree: Pick<TreeData, "assertions">,
  subject: AssertionSubject,
  field: AssertionField,
): Assertion[] {
  return indexOf(tree).accepted.get(factKey(subject, field)) ?? EMPTY;
}

/** Status of a fact in the tree; "unassessed" when it has no version. */
export function statusOf(
  tree: Pick<TreeData, "assertions">,
  subject: AssertionSubject,
  field: AssertionField,
): Status {
  return acceptedAssertion(tree, subject, field)?.status ?? "unassessed";
}

/** Every version of one fact, accepted first. */
export function versionsOf(
  tree: Pick<TreeData, "assertions">,
  subject: AssertionSubject,
  field: AssertionField,
): Assertion[] {
  const key = factKey(subject, field);
  return (tree.assertions ?? [])
    .filter((a) => factKey(a.subject, a.field) === key)
    .sort((a, b) => Number(b.accepted) - Number(a.accepted));
}

/** True when the parent link is accepted as a hypothesis. */
export function isHypothesisLink(
  tree: Pick<TreeData, "assertions">,
  link: Pick<ParentLink, "childId" | "parentId">,
): boolean {
  return (
    statusOf(
      tree,
      { link: { childId: link.childId, parentId: link.parentId } },
      "link",
    ) === "hypothesis"
  );
}

/** True when the partnership is accepted as a hypothesis. */
export function isHypothesisPartnership(
  tree: Pick<TreeData, "assertions">,
  partnershipId: string,
): boolean {
  return (
    statusOf(tree, { partnership: partnershipId }, "link") === "hypothesis"
  );
}

// ---------------------------------------------------------------------------
// Summary status of a person
// ---------------------------------------------------------------------------

/** The marks that can sit next to a person's summary sign. */
export type AttentionFlag = "contradicted" | "unresolved" | "hypothesis";

export type PersonSummary = {
  /** The strongest status among the person's accepted facts. On the scale. */
  status: Status;
  /** Contradicted, unresolved, or an accepted hypothesis; in that order. */
  attention: AttentionFlag[];
};

/** Fields of a person that carry a status, with how to tell they are filled. */
const PERSON_FIELDS: [AssertionField, (p: Person) => boolean][] = [
  ["givenName", (p) => !!p.givenName.trim()],
  ["patronymic", (p) => !!p.patronymic?.trim()],
  ["surname", (p) => !!p.surname.trim()],
  ["maidenName", (p) => !!p.maidenName?.trim()],
  ["birth", (p) => !!p.birth],
  ["birthPlace", (p) => !!p.birthPlace?.trim()],
  ["death", (p) => !!p.death],
  ["deathPlace", (p) => !!p.deathPlace?.trim()],
  ["residence", (p) => !!p.residence],
];

const FLAG_ORDER: AttentionFlag[] = [
  "contradicted",
  "unresolved",
  "hypothesis",
];

function summarize(person: Person, accepted: Assertion[]): PersonSummary {
  const statuses: Status[] = [];
  const flags = new Set<AttentionFlag>();
  const covered = new Set<AssertionField>();
  for (const a of accepted) {
    if (a.field === "link" || a.field === "start" || a.field === "end")
      continue;
    covered.add(a.field);
    statuses.push(a.status);
  }
  // Filled fields without a version are "unassessed".
  for (const [field, filled] of PERSON_FIELDS) {
    if (!covered.has(field) && filled(person)) statuses.push("unassessed");
  }
  let best: Status | undefined;
  for (const s of statuses) {
    if (s === "contradicted" || s === "unresolved" || s === "hypothesis")
      flags.add(s);
    if (isAttention(s)) continue;
    if (best === undefined || statusRank(s) < statusRank(best)) best = s;
  }
  return {
    status: best ?? "unassessed",
    attention: FLAG_ORDER.filter((f) => flags.has(f)),
  };
}

/**
 * The sign of a person: the strongest status among the accepted versions of
 * their facts. Links are not counted. Contradicted, unresolved and accepted
 * hypotheses are listed in `attention`.
 */
export function personSummary(personId: string, tree: TreeData): PersonSummary {
  const person = tree.people.find((p) => p.id === personId);
  if (!person) return { status: "unassessed", attention: [] };
  return summarize(person, indexOf(tree).byPerson.get(personId) ?? EMPTY);
}

/** The summary of everyone, in one pass. */
export function personSummaries(tree: TreeData): Map<string, PersonSummary> {
  const index = indexOf(tree);
  return new Map(
    tree.people.map((p) => [
      p.id,
      summarize(p, index.byPerson.get(p.id) ?? EMPTY),
    ]),
  );
}

/** Whether a person is shown under a status in the legend and its filter. */
export function summaryHasStatus(
  summary: PersonSummary,
  status: Status,
): boolean {
  if (summary.status === status) return true;
  return (
    (status === "contradicted" ||
      status === "unresolved" ||
      status === "hypothesis") &&
    summary.attention.includes(status)
  );
}

/** Whether a summary asks for a look: contradicted, unresolved, hypothesis. */
export function needsAttention(summary: PersonSummary): boolean {
  return summary.attention.length > 0;
}

/** The legend: how many people each of the seven statuses applies to. */
export function summaryCounts(tree: TreeData): Record<Status, number> {
  const counts = Object.fromEntries(ALL_STATUSES.map((s) => [s, 0])) as Record<
    Status,
    number
  >;
  for (const summary of personSummaries(tree).values()) {
    for (const s of ALL_STATUSES) if (summaryHasStatus(summary, s)) counts[s]++;
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Rules for a status
// ---------------------------------------------------------------------------

/**
 * Distinct chains among the supporting sources. Copies of one record share a
 * chain; a source with no chain counts as a chain of its own. Sources that
 * contradict, or are not in the list, do not count.
 */
export function countChains(
  links: AssertionSource[],
  sources: Source[] | undefined,
): number {
  const byId = new Map((sources ?? []).map((s) => [s.id, s]));
  const chains = new Set<string>();
  for (const link of links) {
    if (link.role !== "supports") continue;
    const source = byId.get(link.sourceId);
    if (!source) continue;
    chains.add(
      source.chain?.trim() ? `c:${source.chain.trim()}` : `s:${source.id}`,
    );
  }
  return chains.size;
}

export type StatusProblem =
  /** A status above "unassessed" with no supporting source. */
  | "noSource"
  /** "Corroborated" with fewer than two chains. */
  | "oneChain"
  /** "Family testimony" without a source of the kind "family". */
  | "noFamilySource";

/** The first rule a status breaks, or null. */
export function validateStatus(
  status: Status,
  links: AssertionSource[],
  sources: Source[] | undefined,
): StatusProblem | null {
  if (
    status !== "corroborated" &&
    status !== "single-source" &&
    status !== "family-testimony"
  )
    return null;
  const chains = countChains(links, sources);
  if (chains === 0) return "noSource";
  if (status === "corroborated" && chains < 2) return "oneChain";
  if (status === "family-testimony") {
    const byId = new Map((sources ?? []).map((s) => [s.id, s]));
    const family = links.some(
      (l) => l.role === "supports" && byId.get(l.sourceId)?.kind === "family",
    );
    if (!family) return "noFamilySource";
  }
  return null;
}

export function validateAssertion(
  assertion: Pick<Assertion, "status" | "sources">,
  sources: Source[] | undefined,
): StatusProblem | null {
  return validateStatus(assertion.status, assertion.sources, sources);
}

// ---------------------------------------------------------------------------
// Are two values of one fact compatible?
// ---------------------------------------------------------------------------

/**
 * "same": nothing to add. "refines": the second value is compatible with the
 * first and says more. "conflict": they disagree. Usage: `a` is what the tree
 * has, `b` what a file brings.
 */
export type Compatibility = "same" | "refines" | "conflict";

const APPROX_YEARS = 2;

export function dateCompatibility(a: FuzzyDate, b: FuzzyDate): Compatibility {
  const aApprox = !!a.approx;
  const bApprox = !!b.approx;
  if (aApprox || bApprox) {
    const near = Math.abs(a.year - b.year) <= APPROX_YEARS;
    if (aApprox && bApprox) return a.year === b.year ? "same" : "conflict";
    if (!near) return "conflict";
    // An exact date refines "about"; "about" brings nothing to an exact one.
    return aApprox ? "refines" : "same";
  }
  if (a.year !== b.year) return "conflict";
  if (a.month === undefined) return b.month === undefined ? "same" : "refines";
  if (b.month === undefined) return "same";
  if (a.month !== b.month) return "conflict";
  if (a.day === undefined) return b.day === undefined ? "same" : "refines";
  if (b.day === undefined) return "same";
  return a.day === b.day ? "same" : "conflict";
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export function nameCompatibility(a: string, b: string): Compatibility {
  const x = a.replace(/\s+/g, "").toLowerCase().replaceAll("ё", "е");
  const y = b.replace(/\s+/g, "").toLowerCase().replaceAll("ё", "е");
  if (x === y) return "same";
  if (!x) return "refines";
  if (!y) return "same";
  return "conflict";
}

/** A place refines another when the whole old name is part of the new one. */
export function placeCompatibility(a: string, b: string): Compatibility {
  const x = norm(a);
  const y = norm(b);
  if (x === y) return "same";
  if (!x) return "refines";
  if (!y) return "same";
  return ` ${y} `.includes(` ${x} `) ? "refines" : "conflict";
}

const isDate = (v: unknown): v is FuzzyDate =>
  typeof v === "object" && v !== null && "year" in v;
const isPlace = (v: unknown): v is Place =>
  typeof v === "object" && v !== null && "lat" in v && "name" in v;
const isOther = (v: unknown): v is OtherEntry =>
  typeof v === "object" && v !== null && "title" in v;

const text = (v: AssertionValue | undefined): string =>
  v == null
    ? ""
    : typeof v === "string"
      ? v
      : isPlace(v)
        ? v.name
        : isOther(v)
          ? v.title
          : "";

/** Compares the tree's value with a value from a file, for one field. */
export function valuesCompatible(
  field: AssertionField,
  a: AssertionValue | undefined,
  b: AssertionValue | undefined,
): Compatibility {
  const empty = (v: AssertionValue | undefined) =>
    v == null || (typeof v === "string" && !v.trim());
  if (empty(b)) return "same";
  if (empty(a)) return "refines";
  switch (field) {
    case "birth":
    case "death":
    case "start":
    case "end":
      return isDate(a) && isDate(b) ? dateCompatibility(a, b) : "conflict";
    case "birthPlace":
    case "deathPlace":
    case "residence":
      return placeCompatibility(text(a), text(b));
    case "givenName":
    case "patronymic":
    case "surname":
    case "maidenName":
      return nameCompatibility(text(a), text(b));
    case "other": {
      if (!isOther(a) || !isOther(b)) return "conflict";
      const same =
        norm(a.title) === norm(b.title) &&
        norm(a.text ?? "") === norm(b.text ?? "") &&
        norm(a.place ?? "") === norm(b.place ?? "") &&
        (!a.date || !b.date
          ? !a.date === !b.date
          : dateCompatibility(a.date, b.date) === "same");
      return same ? "same" : "conflict";
    }
    default:
      // "link": the existence of a link has no value to compare.
      return "same";
  }
}
