import {
  foldName,
  fullName,
  type ImportPackage,
  type NameValue,
  type PackageFact,
  type PackageLink,
  type PackagePartnership,
  type PackagePerson,
  type PackageSource,
  type PackageSourceLink,
  type PackageValue,
  type PackageWarning,
  type PersonKind,
} from "./research-import.ts";
import {
  dateCompatibility,
  isOnScale,
  statusRank,
  subjectKey,
  valuesCompatible,
} from "./reliability.ts";
import type {
  Assertion,
  AssertionField,
  AssertionValue,
  FuzzyDate,
  OtherEntry,
  ParentLink,
  Partnership,
  Person,
  Place,
  Source,
  Status,
  TreeData,
} from "./types.ts";

/**
 * Merging an import into the tree: matching people, the preview with its ten
 * kinds of change, the decisions, and the payload of the database function
 * `apply_import`. Works on the normalized package of `research-import.ts`, so
 * a research package, a GEDCOM, a CSV and a JSON all go through the same code.
 *
 * Described for people in docs/IMPORT.md and docs/RESEARCH-IMPORT.md, for
 * developers in docs/dev/functions.md (`apply_import`). Pure functions, no
 * DOM; tests import this file directly, so imports carry ".ts".
 */

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/** The ten kinds of change, as in the spec's table. */
export type ChangeKind =
  | "match"
  | "newPerson"
  | "newLink"
  | "newFact"
  | "refinement"
  | "valueConflict"
  | "linkConflict"
  | "livingPerson"
  | "deletedPerson"
  | "statusOnly";

export const CHANGE_KINDS: ChangeKind[] = [
  "match",
  "newPerson",
  "newLink",
  "newFact",
  "refinement",
  "valueConflict",
  "linkConflict",
  "livingPerson",
  "deletedPerson",
  "statusOnly",
];

/**
 * What the person decides about a change. `keep`: the tree's value stays
 * accepted and the file's is stored as a version. `accept`: the file's value
 * is taken (for an addition: add it). `skip`: nothing is written. `remove`:
 * only for a version whose record is gone from the package.
 */
export type Decision = "keep" | "accept" | "skip" | "remove";

/** What the person says about one person of the file. */
export type MatchChoice =
  | { choice: "same"; personId: string }
  | { choice: "new" }
  | { choice: "skip" };

export type MatchChoices = Record<string, MatchChoice>;

export type Candidate = {
  personId: string;
  /** Higher is more alike. */
  score: number;
  /** What made the person similar: "name", "birth", "relative", "id". */
  reasons: ("name" | "birth" | "relative" | "id")[];
};

export type Resolution =
  /** Matched to a person of the tree. */
  | { kind: "matched"; personId: string; how: "id" | "origin" | "choice" }
  /** Added as a new person. */
  | { kind: "new"; how: "empty" | "kind" | "choice" }
  /** Not imported. */
  | { kind: "skip"; how: "candidate" | "deleted" | "choice" };

export type PersonMatch = {
  /** Ref of the person in the file. */
  ref: string;
  kind: PersonKind;
  name: string;
  birthYear?: number;
  /** Similar people of the tree, most alike first (at most 5). */
  candidates: Candidate[];
  /** What Banyan proposes; absent when the person must choose alone. */
  suggestion?: MatchChoice;
  /**
   * The outcome. `null`: unresolved, the person has to answer (or confirm the
   * suggestions list) before the preview is complete.
   */
  resolution: Resolution | null;
  /** The file names a tree id that is not in the tree. */
  removed: boolean;
  /** Two people of the file point at one person of the tree. */
  duplicateTarget?: boolean;
};

export type Side = {
  /** The value, in the canonical shape of the field. */
  value?: AssertionValue | NameValue;
  /** For the flag "living": true is living, false is not. */
  living?: boolean;
  status: Status;
  sources: { title: string; citation?: string }[];
  asWritten?: string;
};

export type LinkConflictReason =
  | "thirdParent"
  | "cycle"
  | "selfParent"
  | "partnershipDates";

export type ChangeFlags = {
  /** The tree's value is not the one the research started from. */
  treeChangedAfterExport?: boolean;
  /** The value was edited by hand after the earlier import. */
  editedAfterImport?: boolean;
  /** The file's status is weaker than the tree's. */
  weakerStatus?: boolean;
  /** The file's version is a hypothesis: it is stored as a version only. */
  hypothesis?: boolean;
  /** A residence that has to be looked up and confirmed. */
  needsPlace?: boolean;
  /** The change touches a living person: confirmed one by one. */
  living?: boolean;
  /** The kind the change would have without the "living" rule. */
  underlying?: ChangeKind;
  reason?: LinkConflictReason;
  /** The decision comes from an earlier import. */
  remembered?: boolean;
};

export type Change = {
  /** Stable id of the change; keys of `Decisions.changes`. */
  key: string;
  kind: ChangeKind;
  personRef: string;
  personId?: string;
  personName: string;
  /** An `AssertionField`, "living", "person" or "link". */
  field: string;
  /** Ref of the fact or link in the file. */
  recordRef?: string;
  /** For links: the other end and the type of the link. */
  relation?: {
    type: "parent" | "partnership";
    /** "parent": the person is the child of `otherName`. */
    otherRef: string;
    otherName: string;
    kind: string;
  };
  tree?: Side;
  pkg?: Side;
  options: Decision[];
  defaultDecision: Decision | null;
  /** The effective decision; `null` while the person has not chosen. */
  decision: Decision | null;
  /** The side a document favours in a dispute with family testimony. */
  recommended?: "keep" | "accept";
  flags: ChangeFlags;
  /** What identifies the question in the memory of decisions. */
  memory: ChangeMemory;
};

export type ChangeMemory = {
  /** Ref of the record in the package (research packages). */
  ref?: string;
  field: string;
  valueHash: string;
  /** Person of the tree (other formats). */
  personId?: string;
};

export type RemovedRecord = {
  key: string;
  assertionId: string;
  /** Ref the version was made with, and the hash of its value. */
  originRef: string;
  valueHash: string;
  personName: string;
  field: string;
  value: AssertionValue;
  status: Status;
  options: Decision[];
  decision: Decision;
};

export type DuplicateSource = {
  /** Ref of the source in the file. */
  ref: string;
  title: string;
  /** Ids of sources of the tree with identical particulars. */
  existingIds: string[];
  /** The decision: "same" reuses the source of the tree, "new" makes one. */
  decision: "same" | "new";
};

export type SkippedPerson = {
  ref: string;
  name: string;
  reason: "candidate" | "deleted" | "choice";
};

export type PreviewCounters = Record<ChangeKind, number>;

export type Preview = {
  changes: Change[];
  counters: PreviewCounters;
  /** Records that need nothing: the same value, nothing to add. */
  unchanged: number;
  people: {
    matched: number;
    created: number;
    skipped: number;
    /** Still to be matched; the preview is incomplete while there are any. */
    pending: number;
  };
  skippedPeople: SkippedPerson[];
  /** Records left out because they belong to a skipped person. */
  droppedRecords: { facts: number; links: number };
  removedFromPackage: RemovedRecord[];
  duplicateSources: DuplicateSource[];
  /** Some change carries the note "the tree changed after the export". */
  treeChangedAfterExport: boolean;
  /** Nothing to write: the preview reports "no changes". */
  noChanges: boolean;
  warnings: PackageWarning[];
  /** The file was made for another tree. */
  treeMismatch: boolean;
  /** Number of changes that wait for a decision. */
  undecided: number;
  /** Internal: what `toApplyPayload` writes. */
  plan: Plan;
};

/** An earlier decision, kept so the same question is not asked again. */
export type RememberedDecision = {
  /** A research package: the case and the record in it. */
  caseId?: string;
  ref?: string;
  /** Other formats: the person of the tree. */
  personId?: string;
  field: string;
  valueHash: string;
  decision: string;
};

export type Decisions = {
  /** By `Change.key`. */
  changes?: Record<string, Decision>;
  remembered?: RememberedDecision[];
  /** Residences that were looked up and confirmed, by ref of the fact. */
  places?: Record<string, Place>;
  /** What to do with a possible duplicate source, by ref in the file. */
  sources?: Record<string, "same" | "new">;
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const NAME_PARTS = ["givenName", "patronymic", "surname", "maidenName"] as const;

const BIRTH_YEAR_TOLERANCE = 2;
const MAX_CANDIDATES = 5;

const isDate = (v: unknown): v is FuzzyDate =>
  typeof v === "object" && v !== null && "year" in v;
const isPlace = (v: unknown): v is Place =>
  typeof v === "object" && v !== null && "lat" in v && "name" in v;
const isOther = (v: unknown): v is OtherEntry =>
  typeof v === "object" && v !== null && "title" in v;

function treeName(p: Pick<Person, "givenName" | "patronymic" | "surname">): string {
  return [p.surname, p.givenName, p.patronymic].filter(Boolean).join(" ");
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

function addTo<K, V>(map: Map<K, Set<V>>, key: K, value: V): void {
  const set = map.get(key);
  if (set) set.add(value);
  else map.set(key, new Set([value]));
}

/** A stable JSON text: keys in order, no undefined, no empty strings. */
function canon(v: unknown): string {
  if (v === undefined || v === null) return "null";
  if (typeof v === "string") return JSON.stringify(v.trim());
  if (typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canon).join(",")}]`;
  const o = v as Record<string, unknown>;
  const keys = Object.keys(o)
    .filter((k) => o[k] !== undefined && o[k] !== "")
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canon(o[k])}`).join(",")}}`;
}

/** A short hash of a value, to tell whether it changed (FNV-1a, 32 bits). */
export function hashValue(value: unknown): string {
  const text = canon(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

const originKey = (caseId: string, ref: string) => `${caseId}\u0000${ref}`;

function isEmptyValue(v: unknown): boolean {
  return v === undefined || v === null || (typeof v === "string" && !v.trim());
}

/** A residence may arrive as a name only; compare it by its name. */
function forCompare(
  field: AssertionField,
  v: AssertionValue | undefined,
): AssertionValue | undefined {
  if (field === "residence" && typeof v === "object" && v !== null && "name" in v) {
    return (v as { name: string }).name;
  }
  return v;
}

function compat(
  field: AssertionField,
  a: AssertionValue | undefined,
  b: AssertionValue | undefined,
) {
  return valuesCompatible(field, forCompare(field, a), forCompare(field, b));
}

/** Both ways compatible with nothing to add: the values are the same. */
function sameValue(
  field: AssertionField,
  a: AssertionValue | undefined,
  b: AssertionValue | undefined,
): boolean {
  if (isEmptyValue(a) && isEmptyValue(b)) return true;
  if (isEmptyValue(a) || isEmptyValue(b)) return false;
  return compat(field, a, b) === "same" && compat(field, b, a) === "same";
}

function timeOf(value: string | undefined): number {
  if (!value) return NaN;
  return Date.parse(value);
}

// ---------------------------------------------------------------------------
// Indexes
// ---------------------------------------------------------------------------

type TreeIndex = {
  byId: Map<string, Person>;
  /** Folded "given|surname" of a person, also under the maiden name. */
  byName: Map<string, Person[]>;
  parentsOf: Map<string, Set<string>>;
  childrenOf: Map<string, Set<string>>;
  partnersOf: Map<string, Set<string>>;
  originPerson: Map<string, string>;
};

function nameKey(given: string, surname: string): string {
  return `${foldName(given)}|${foldName(surname)}`;
}

function indexTree(tree: TreeData): TreeIndex {
  const idx: TreeIndex = {
    byId: new Map(),
    byName: new Map(),
    parentsOf: new Map(),
    childrenOf: new Map(),
    partnersOf: new Map(),
    originPerson: new Map(),
  };
  for (const p of tree.people) {
    idx.byId.set(p.id, p);
    push(idx.byName, nameKey(p.givenName, p.surname), p);
    if (p.maidenName && foldName(p.maidenName) !== foldName(p.surname)) {
      push(idx.byName, nameKey(p.givenName, p.maidenName), p);
    }
    if (p.origin?.caseId && p.origin.ref) {
      idx.originPerson.set(originKey(p.origin.caseId, p.origin.ref), p.id);
    }
  }
  for (const l of tree.parentLinks) {
    addTo(idx.parentsOf, l.childId, l.parentId);
    addTo(idx.childrenOf, l.parentId, l.childId);
  }
  for (const s of tree.partnerships) {
    addTo(idx.partnersOf, s.a, s.b);
    addTo(idx.partnersOf, s.b, s.a);
  }
  return idx;
}

type PackageIndex = {
  people: Map<string, PackagePerson>;
  sources: Map<string, PackageSource>;
  factsOf: Map<string, PackageFact[]>;
  parentsOf: Map<string, Set<string>>;
  childrenOf: Map<string, Set<string>>;
  partnersOf: Map<string, Set<string>>;
};

function indexPackage(pkg: ImportPackage): PackageIndex {
  const idx: PackageIndex = {
    people: new Map(pkg.people.map((p) => [p.ref, p])),
    sources: new Map(pkg.sources.map((s) => [s.ref, s])),
    factsOf: new Map(),
    parentsOf: new Map(),
    childrenOf: new Map(),
    partnersOf: new Map(),
  };
  for (const f of pkg.facts) push(idx.factsOf, f.person, f);
  for (const l of pkg.links) {
    if (l.type === "parent") {
      addTo(idx.parentsOf, l.child, l.parent);
      addTo(idx.childrenOf, l.parent, l.child);
    } else {
      addTo(idx.partnersOf, l.a, l.b);
      addTo(idx.partnersOf, l.b, l.a);
    }
  }
  return idx;
}

function packageBirthYear(
  pi: PackageIndex,
  ref: string,
): number | undefined {
  for (const f of pi.factsOf.get(ref) ?? []) {
    if (f.field === "birth.date" && f.accepted !== false && isDate(f.value)) {
      return f.value.year;
    }
  }
  return undefined;
}

function isCaseOfPackage(pkg: ImportPackage): string | undefined {
  return pkg.format === "research" ? pkg.case?.id : undefined;
}

// ---------------------------------------------------------------------------
// Step 2: matching people
// ---------------------------------------------------------------------------

function patronymicAgrees(a?: string, b?: string): boolean {
  if (!a || !b) return true;
  return foldName(a) === foldName(b);
}

/**
 * Matches the people of a file to the people of the tree.
 *
 * - A `banyanId` that is in the tree (and trusted) matches without a question.
 *   So does a person made by an earlier import of the same research case.
 * - The others get similar people of the tree: the same name (no case, "ё" as
 *   "е"), with the birth year within two years and shared relatives as further
 *   signs. Nobody is merged without an answer.
 * - `choices` holds the answers; a confirmed match refines the search for the
 *   relatives of that person.
 *
 * `resolution` is null where the person must answer. `confirmSuggestions`
 * turns every suggestion into an answer, the "confirm the list" action.
 */
export function matchPeople(
  pkg: ImportPackage,
  tree: TreeData,
  choices: MatchChoices = {},
): PersonMatch[] {
  const ti = indexTree(tree);
  const pi = indexPackage(pkg);
  const caseId = isCaseOfPackage(pkg);
  const emptyTree = tree.people.length === 0;
  const trusted = pkg.trustBanyanIds;

  // First pass: what needs no question.
  const matchedId = new Map<string, string>();
  const how = new Map<string, "id" | "origin" | "choice">();
  const removed = new Set<string>();
  for (const p of pkg.people) {
    if (p.kind !== "candidate" && p.banyanId && trusted) {
      if (ti.byId.has(p.banyanId)) {
        matchedId.set(p.ref, p.banyanId);
        how.set(p.ref, "id");
        continue;
      }
      removed.add(p.ref);
    }
    if (caseId) {
      const found = ti.originPerson.get(originKey(caseId, p.ref));
      if (found) {
        matchedId.set(p.ref, found);
        how.set(p.ref, "origin");
        removed.delete(p.ref);
        continue;
      }
    }
    const choice = choices[p.ref];
    if (choice?.choice === "same" && ti.byId.has(choice.personId)) {
      matchedId.set(p.ref, choice.personId);
      how.set(p.ref, "choice");
    }
  }

  // Two people of the file for one person of the tree: only the first stays.
  const claimed = new Map<string, string>();
  const duplicate = new Set<string>();
  for (const p of pkg.people) {
    const id = matchedId.get(p.ref);
    if (!id) continue;
    const first = claimed.get(id);
    if (first === undefined) claimed.set(id, p.ref);
    else if (how.get(p.ref) === "choice" || how.get(p.ref) === "id") {
      matchedId.delete(p.ref);
      how.delete(p.ref);
      duplicate.add(p.ref);
    }
  }

  const out: PersonMatch[] = [];
  for (const p of pkg.people) {
    const birthYear = packageBirthYear(pi, p.ref);
    const match: PersonMatch = {
      ref: p.ref,
      kind: p.kind,
      name: fullName(p),
      ...(birthYear !== undefined ? { birthYear } : {}),
      candidates: [],
      resolution: null,
      removed: removed.has(p.ref),
      ...(duplicate.has(p.ref) ? { duplicateTarget: true } : {}),
    };
    const id = matchedId.get(p.ref);
    if (id) {
      match.resolution = { kind: "matched", personId: id, how: how.get(p.ref)! };
      out.push(match);
      continue;
    }

    match.candidates = findCandidates(p, birthYear, pi, ti, matchedId, trusted);
    const known = match.candidates;
    const evidence = known.length === 1 && known[0].reasons.some(
      (r) => r === "birth" || r === "relative",
    );
    if (p.kind !== "candidate") {
      if (known.length === 1 && evidence) {
        match.suggestion = { choice: "same", personId: known[0].personId };
      } else if (known.length === 0) {
        match.suggestion = { choice: "new" };
      }
    }

    const choice = choices[p.ref];
    if (choice?.choice === "new") {
      match.resolution = { kind: "new", how: "choice" };
    } else if (choice?.choice === "skip") {
      match.resolution = { kind: "skip", how: "choice" };
    } else if (p.kind === "candidate") {
      match.resolution = { kind: "skip", how: "candidate" };
    } else if (emptyTree && !(pkg.format === "research" && match.removed)) {
      match.resolution = { kind: "new", how: "empty" };
    } else if (match.removed) {
      // Gone from the tree: skipped unless there is someone similar to ask about.
      if (known.length === 0) match.resolution = { kind: "skip", how: "deleted" };
    } else if (
      pkg.format === "research" &&
      trusted &&
      p.kind === "new" &&
      known.length === 0
    ) {
      match.resolution = { kind: "new", how: "kind" };
    }
    // Everything else waits for the list to be confirmed.
    out.push(match);
  }
  return out;
}

function findCandidates(
  p: PackagePerson,
  birthYear: number | undefined,
  pi: PackageIndex,
  ti: TreeIndex,
  matchedId: Map<string, string>,
  trusted: boolean,
): Candidate[] {
  const found = new Map<string, Candidate>();
  const taken = new Set(matchedId.values());
  const consider = (t: Person, reason: "name" | "id") => {
    if (taken.has(t.id) || found.has(t.id)) return;
    if (reason === "name" && !patronymicAgrees(p.patronymic, t.patronymic)) {
      return;
    }
    const reasons: Candidate["reasons"] = [reason];
    let score = reason === "id" ? 1 : 3;
    if (
      birthYear !== undefined &&
      t.birth &&
      Math.abs(t.birth.year - birthYear) <= BIRTH_YEAR_TOLERANCE
    ) {
      reasons.push("birth");
      score += 2;
    }
    if (hasMatchedRelative(p.ref, t.id, pi, ti, matchedId)) {
      reasons.push("relative");
      score += 2;
    }
    found.set(t.id, { personId: t.id, score, reasons });
  };

  const keys = new Set<string>();
  keys.add(nameKey(p.givenName, p.surname));
  if (p.maidenName) keys.add(nameKey(p.givenName, p.maidenName));
  for (const key of keys) {
    for (const t of ti.byName.get(key) ?? []) consider(t, "name");
  }
  // An id that cannot be trusted is still a hint.
  if (!trusted && p.banyanId) {
    const hinted = ti.byId.get(p.banyanId);
    if (hinted) consider(hinted, "id");
  }
  let all = [...found.values()];
  // A relative that is matched already narrows the search to that relative's
  // own relatives in the tree.
  const byRelative = all.filter((c) => c.reasons.includes("relative"));
  if (byRelative.length > 0) all = byRelative;
  return all.sort((a, b) => b.score - a.score).slice(0, MAX_CANDIDATES);
}

/** Does a relative of the file's person, already matched, relate to `treeId`? */
function hasMatchedRelative(
  ref: string,
  treeId: string,
  pi: PackageIndex,
  ti: TreeIndex,
  matchedId: Map<string, string>,
): boolean {
  const test = (
    refs: Set<string> | undefined,
    treeSet: Set<string> | undefined,
  ) => {
    if (!refs || !treeSet) return false;
    for (const r of refs) {
      const id = matchedId.get(r);
      if (id && treeSet.has(id)) return true;
    }
    return false;
  };
  return (
    test(pi.parentsOf.get(ref), ti.parentsOf.get(treeId)) ||
    test(pi.childrenOf.get(ref), ti.childrenOf.get(treeId)) ||
    test(pi.partnersOf.get(ref), ti.partnersOf.get(treeId))
  );
}

/** The answers that confirm every suggestion; "confirm the list in one action". */
export function confirmSuggestions(
  matches: PersonMatch[],
  current: MatchChoices = {},
): MatchChoices {
  const out: MatchChoices = { ...current };
  for (const m of matches) {
    if (m.resolution === null && m.suggestion && !out[m.ref]) {
      out[m.ref] = m.suggestion;
    }
  }
  return out;
}

/** "New person" for every person that is not matched by id: the old behaviour. */
export function allNewChoices(
  matches: PersonMatch[],
  current: MatchChoices = {},
): MatchChoices {
  const out: MatchChoices = { ...current };
  for (const m of matches) {
    if (m.resolution?.kind === "matched") continue;
    out[m.ref] = { choice: "new" };
  }
  return out;
}

/** People that still wait for an answer. */
export function pendingMatches(matches: PersonMatch[]): PersonMatch[] {
  return matches.filter((m) => m.resolution === null);
}

// ---------------------------------------------------------------------------
// The plan: what apply_import will be told, before decisions are applied
// ---------------------------------------------------------------------------

type PlanSourceLink = PackageSourceLink;

type PlanSupport = {
  status: Status;
  /** Write no status: the tree's stays (the file's is weaker). */
  keepStatus?: boolean;
  confidence?: string;
  rationale?: string;
  asWritten?: string;
  sources: PlanSourceLink[];
};

type PlanPerson = {
  ref: string;
  /** Tree id of a matched person. */
  match?: string;
  isNew: boolean;
  /** Key of the "new person" change; the person goes in when it is accepted. */
  changeKey?: string;
  /** Key of the change that sets the flag "living". */
  livingKey?: string;
  livingValue?: boolean;
  create?: Record<string, unknown>;
};

type PlanFact = {
  changeKey: string;
  /** Exactly one of these names the subject. */
  personRef?: string;
  partnershipId?: string;
  linkRef?: string;
  ref: string;
  field: AssertionField;
  value: AssertionValue;
  support: PlanSupport;
  /** Which action an accepted change writes. */
  mode: "set" | "merge" | "update";
  /** Written as a version whatever is decided (hypothesis, unknown place). */
  versionOnly: boolean;
  living: boolean;
};

type PlanLink = {
  changeKey: string;
  ref: string;
  entry: Record<string, unknown>;
  /** Refs of the people the link names. */
  people: string[];
  mode: "add" | "merge" | "update";
  support: PlanSupport;
};

export type Plan = {
  people: PlanPerson[];
  facts: PlanFact[];
  links: PlanLink[];
  /** Matched people of the file, by ref, with the id in the tree. */
  matchedRefs: Map<string, string>;
  /** Sources of the file that are sources of the tree already (same-tree JSON). */
  sourceMatches: Map<string, string>;
};

// ---------------------------------------------------------------------------
// Step 3: preview
// ---------------------------------------------------------------------------

type Resolved =
  | { kind: "matched"; personId: string; person: Person }
  | { kind: "new" }
  | { kind: "skip" }
  | { kind: "pending" };

type AssertionIndex = {
  accepted: Map<string, Assertion[]>;
  all: Map<string, Assertion[]>;
  byOrigin: Map<string, Assertion[]>;
};

const factKey = (a: Pick<Assertion, "subject" | "field">) =>
  `${subjectKey(a.subject)}|${a.field}`;

function indexAssertions(tree: TreeData): AssertionIndex {
  const idx: AssertionIndex = {
    accepted: new Map(),
    all: new Map(),
    byOrigin: new Map(),
  };
  for (const a of tree.assertions ?? []) {
    const key = factKey(a);
    push(idx.all, key, a);
    if (a.accepted) push(idx.accepted, key, a);
    if (a.origin?.caseId && a.origin.ref) {
      push(idx.byOrigin, originKey(a.origin.caseId, a.origin.ref), a);
    }
  }
  return idx;
}

type Ctx = {
  pkg: ImportPackage;
  tree: TreeData;
  ti: TreeIndex;
  pi: PackageIndex;
  ai: AssertionIndex;
  decisions: Decisions;
  rememberedIndex: Map<string, string>;
  caseId?: string;
  resolved: Map<string, Resolved>;
  matchOf: Map<string, PersonMatch>;
  changes: Change[];
  counters: PreviewCounters;
  unchanged: number;
  dropped: { facts: number; links: number };
  plan: Plan;
  sourceIndex: Map<string, Source>;
  treeSourceById: Map<string, Source>;
  exportedAt: number;
};

function emptyCounters(): PreviewCounters {
  return Object.fromEntries(CHANGE_KINDS.map((k) => [k, 0])) as PreviewCounters;
}

function rememberedKey(r: {
  caseId?: string;
  ref?: string;
  personId?: string;
  field: string;
  valueHash: string;
}): string {
  return [r.caseId ?? "", r.ref ?? "", r.personId ?? "", r.field, r.valueHash].join(
    "\u0000",
  );
}

/** Takes the status that a version of the tree has, or "unassessed". */
const statusOfAssertion = (a: Assertion | undefined): Status =>
  a?.status ?? "unassessed";

/** "Weaker" in the sense of the rule: never replace silently with less. */
function isWeaker(pkgStatus: Status, treeStatus: Status): boolean {
  return (
    isOnScale(pkgStatus) &&
    isOnScale(treeStatus) &&
    statusRank(pkgStatus) > statusRank(treeStatus)
  );
}

function sourceFingerprint(s: {
  citation?: string;
  title?: string;
  url?: string;
}): string {
  const c = foldName(s.citation ?? "");
  if (c) return `c:${c}`;
  return "";
}

/** The tree's source for a source of the file, when it is the same record. */
function treeSourceFor(ctx: Ctx, ref: string): Source | undefined {
  const own = ctx.pkg.format === "json" && ctx.pkg.trustBanyanIds
    ? ctx.treeSourceById.get(ref)
    : undefined;
  if (own) return own;
  if (ctx.caseId) return ctx.sourceIndex.get(originKey(ctx.caseId, ref));
  return undefined;
}

type SupportCompare = {
  /** Every part of the file's support is already in the version. */
  identical: boolean;
  /** The file brings something the version does not have. */
  adds: boolean;
  weaker: boolean;
  /** The status to write, or undefined when it must stay as it is. */
  status?: Status;
};

function compareSupport(
  ctx: Ctx,
  support: PlanSupport,
  a: Assertion | undefined,
): SupportCompare {
  const treeStatus = statusOfAssertion(a);
  const weaker = isWeaker(support.status, treeStatus);
  const have = new Set((a?.sources ?? []).map((s) => `${s.sourceId}:${s.role}`));
  const want = new Set<string>();
  let unknown = false;
  for (const s of support.sources) {
    const t = treeSourceFor(ctx, s.source);
    if (t) want.add(`${t.id}:${s.role}`);
    else unknown = true;
  }
  let allKnown = !unknown;
  for (const w of want) if (!have.has(w)) allKnown = false;
  const sourcesAdd = !allKnown;
  const statusAdds = support.status !== treeStatus && !weaker;
  const rationaleAdds = !!support.rationale && support.rationale !== a?.rationale;
  const confidenceAdds =
    !!support.confidence && support.confidence !== a?.confidence;
  const adds = statusAdds || sourcesAdd || rationaleAdds || confidenceAdds;
  let same = support.status === treeStatus && !sourcesAdd;
  if (support.rationale && support.rationale !== a?.rationale) same = false;
  if (support.confidence && support.confidence !== a?.confidence) same = false;
  // The version carries sources the file no longer has.
  for (const h of have) {
    if (!want.has(h) && a?.origin?.caseId === ctx.caseId) {
      const t = ctx.treeSourceById.get(h.split(":")[0]);
      if (t?.origin?.caseId === ctx.caseId) same = false;
    }
  }
  return {
    identical: same,
    adds,
    weaker,
    ...(statusAdds ? { status: support.status } : {}),
  };
}

function sideOf(
  ctx: Ctx,
  value: AssertionValue | NameValue | undefined,
  status: Status,
  links: { sourceId: string }[] | undefined,
  asWritten?: string,
): Side {
  const sources = (links ?? []).map((l) => {
    const s = ctx.treeSourceById.get(l.sourceId);
    return { title: s?.title ?? l.sourceId, ...(s?.citation ? { citation: s.citation } : {}) };
  });
  return {
    ...(value !== undefined ? { value } : {}),
    status,
    sources,
    ...(asWritten ? { asWritten } : {}),
  };
}

function pkgSideOf(
  ctx: Ctx,
  value: AssertionValue | NameValue | undefined,
  support: PlanSupport,
): Side {
  return {
    ...(value !== undefined ? { value } : {}),
    status: support.status,
    sources: support.sources.map((s) => {
      const src = ctx.pi.sources.get(s.source);
      return {
        title: src?.title ?? s.source,
        ...(src?.citation ? { citation: src.citation } : {}),
      };
    }),
    ...(support.asWritten ? { asWritten: support.asWritten } : {}),
  };
}

function supportOf(
  r: Pick<PackageFact, "status" | "confidence" | "rationale" | "sources"> & {
    asWritten?: string;
  },
): PlanSupport {
  return {
    status: r.status,
    ...(r.confidence ? { confidence: r.confidence } : {}),
    ...(r.rationale ? { rationale: r.rationale } : {}),
    ...(r.asWritten ? { asWritten: r.asWritten } : {}),
    sources: r.sources,
  };
}

type ChangeInit = {
  key: string;
  kind: ChangeKind;
  personRef: string;
  personId?: string;
  personName: string;
  field: string;
  recordRef?: string;
  relation?: Change["relation"];
  tree?: Side;
  pkg?: Side;
  flags?: ChangeFlags;
  recommended?: "keep" | "accept";
  /** Forces the person to decide, whatever the kind says. */
  mustDecide?: boolean;
  /** The file's version is not to become accepted. */
  hypothesis?: boolean;
  /** For the memory of decisions. */
  memory: { ref?: string; field: string; valueHash: string; personId?: string };
  /** Default for "accept"-type changes that the file marks as optional. */
  defaultSkip?: boolean;
  /** For the "living" flag: three options even if kind says otherwise. */
  conflictOptions?: boolean;
};

/** Kinds whose "skip" is remembered although they have a default decision. */
const SKIP_REMEMBERED: ChangeKind[] = ["newFact", "refinement", "newLink"];

function addChange(ctx: Ctx, init: ChangeInit): Change {
  const kind = init.kind;
  const flags: ChangeFlags = { ...(init.flags ?? {}) };
  if (init.hypothesis) flags.hypothesis = true;
  const conflictLike =
    kind === "valueConflict" ||
    kind === "linkConflict" ||
    init.conflictOptions === true;

  let options: Decision[];
  let def: Decision | null;
  switch (kind) {
    case "valueConflict":
    case "linkConflict":
      options = ["keep", "accept", "skip"];
      def = null;
      break;
    case "refinement":
      options = ["accept", "keep", "skip"];
      def = "accept";
      break;
    case "deletedPerson":
      options = ["skip", "accept"];
      def = "skip";
      break;
    case "livingPerson":
      options = conflictLike
        ? ["keep", "accept", "skip"]
        : ["accept", "skip"];
      def = null;
      break;
    default:
      options = ["accept", "skip"];
      def = init.defaultSkip ? "skip" : "accept";
  }
  if (init.hypothesis && kind !== "newLink" && kind !== "deletedPerson") {
    // A hypothesis is only ever stored as a version: "accept" stores it.
    if (conflictLike) options = options.filter((o) => o !== "accept");
    else options = options.filter((o) => o !== "keep");
  }
  if (init.mustDecide && def !== null) def = null;
  if (flags.weakerStatus && kind === "refinement") def = null;

  let remembered = false;
  let decision: Decision | null = def;
  const given = ctx.decisions.changes?.[init.key];
  if (given !== undefined && options.includes(given)) {
    decision = given;
  } else {
    const r = ctx.rememberedIndex.get(
      rememberedKey({
        ...(ctx.caseId
          ? { caseId: ctx.caseId, ref: init.memory.ref }
          : { personId: init.memory.personId }),
        field: init.memory.field,
        valueHash: init.memory.valueHash,
      }),
    );
    // A question is answered from memory; so is a "skip" of a change that
    // would otherwise go in by default (the person said no once already).
    const usable =
      def === null || (r === "skip" && SKIP_REMEMBERED.includes(kind));
    if (usable && r && (options as string[]).includes(r)) {
      decision = r as Decision;
      remembered = true;
    }
  }
  if (remembered) flags.remembered = true;

  const change: Change = {
    key: init.key,
    kind,
    personRef: init.personRef,
    ...(init.personId ? { personId: init.personId } : {}),
    personName: init.personName,
    field: init.field,
    ...(init.recordRef ? { recordRef: init.recordRef } : {}),
    ...(init.relation ? { relation: init.relation } : {}),
    ...(init.tree ? { tree: init.tree } : {}),
    ...(init.pkg ? { pkg: init.pkg } : {}),
    options,
    defaultDecision: def,
    decision,
    ...(init.recommended ? { recommended: init.recommended } : {}),
    flags,
    memory: init.memory,
  };
  ctx.changes.push(change);
  ctx.counters[kind]++;
  return change;
}

// -- facts ------------------------------------------------------------------

type Unit = {
  ref: string;
  field: AssertionField;
  value: AssertionValue;
  base?: AssertionValue;
  fact: PackageFact;
};

const FIELD_OF: Record<string, AssertionField> = {
  "birth.date": "birth",
  "birth.place": "birthPlace",
  "death.date": "death",
  "death.place": "deathPlace",
  residence: "residence",
  other: "other",
};

/** One fact of the file is one unit, or up to four for a name. */
function unitsOf(f: PackageFact): Unit[] {
  const withBase = (base: unknown): { base?: AssertionValue } =>
    base === undefined || base === null ? {} : { base: base as AssertionValue };
  if (f.field === "name") {
    if (typeof f.value !== "object" || f.value === null) return [];
    const name = f.value as NameValue;
    const baseName =
      typeof f.baseValue === "object" && f.baseValue !== null
        ? (f.baseValue as NameValue)
        : undefined;
    const out: Unit[] = [];
    for (const part of NAME_PARTS) {
      const v = name[part];
      if (!v || !v.trim()) continue;
      out.push({
        ref: `${f.ref}#${part}`,
        field: part,
        value: v,
        ...withBase(baseName?.[part]),
        fact: f,
      });
    }
    return out;
  }
  const field = FIELD_OF[f.field];
  if (!field) return [];
  const v = f.value as PackageValue;
  switch (field) {
    case "birth":
    case "death":
      return isDate(v) ? [{ ref: f.ref, field, value: v, ...withBase(f.baseValue), fact: f }] : [];
    case "birthPlace":
    case "deathPlace":
      return typeof v === "string" && v.trim()
        ? [{ ref: f.ref, field, value: v, ...withBase(f.baseValue), fact: f }]
        : [];
    case "residence": {
      const value: AssertionValue | undefined = f.place ?? (typeof v === "string" && v.trim() ? v : undefined);
      return value !== undefined
        ? [{ ref: f.ref, field, value, ...withBase(f.baseValue), fact: f }]
        : [];
    }
    case "other":
      return isOther(v) ? [{ ref: f.ref, field, value: v, fact: f }] : [];
    default:
      return [];
  }
}

function treeValueOf(p: Person, field: AssertionField): AssertionValue | undefined {
  switch (field) {
    case "givenName":
      return p.givenName || undefined;
    case "patronymic":
      return p.patronymic || undefined;
    case "surname":
      return p.surname || undefined;
    case "maidenName":
      return p.maidenName || undefined;
    case "birth":
      return p.birth;
    case "death":
      return p.death;
    case "birthPlace":
      return p.birthPlace || undefined;
    case "deathPlace":
      return p.deathPlace || undefined;
    case "residence":
      return p.residence;
    default:
      return undefined;
  }
}

/** Is the value of the file the one the research started from? */
function treeChangedAfterExport(
  ctx: Ctx,
  field: AssertionField,
  treeValue: AssertionValue | undefined,
  base: AssertionValue | undefined,
  updatedAt: string | undefined,
): boolean {
  if (base !== undefined) return !sameValue(field, base, treeValue);
  const exported = ctx.exportedAt;
  const changed = timeOf(updatedAt);
  return Number.isFinite(exported) && Number.isFinite(changed) && changed > exported;
}

/** The value as a short label for the memory of decisions and the hash. */
function valueForHash(v: AssertionValue | undefined): unknown {
  if (v === undefined) return null;
  return v;
}

function recommend(
  tree: Status,
  pkg: Status,
): "keep" | "accept" | undefined {
  const doc = (s: Status) => s === "corroborated" || s === "single-source";
  if (doc(pkg) && tree === "family-testimony") return "accept";
  if (doc(tree) && pkg === "family-testimony") return "keep";
  return undefined;
}

/** The support of one unit: a name part has its own, when the file says so. */
function unitFact(unit: Unit): Pick<PackageFact, "status" | "confidence" | "rationale" | "sources"> & { asWritten?: string } {
  const f = unit.fact;
  if (f.field === "name" && f.partSupport) {
    const own = f.partSupport[unit.field as keyof typeof f.partSupport];
    return own ?? { status: "unassessed", sources: [] };
  }
  return f;
}

function evaluateUnit(
  ctx: Ctx,
  ref: string,
  person: Person,
  unit: Unit,
  personName: string,
): void {
  const fact = unit.fact;
  const support = supportOf(unitFact(unit));
  const field = unit.field;
  const key = `fact:${unit.ref}`;
  const hypothesis = support.status === "hypothesis";
  const living = person.living;
  const needsPlace =
    field === "residence" &&
    !isPlace(unit.value) &&
    !ctx.decisions.places?.[fact.ref];
  const value: AssertionValue =
    field === "residence" && !isPlace(unit.value) && ctx.decisions.places?.[fact.ref]
      ? ctx.decisions.places[fact.ref]
      : unit.value;
  const subject = { person: person.id };
  const subjectK = subjectKey(subject);
  const memory = {
    ref: unit.ref,
    field,
    valueHash: hashValue(valueForHash(unit.value)),
    personId: person.id,
  };

  const plan = (mode: PlanFact["mode"]): PlanFact => ({
    changeKey: key,
    personRef: ref,
    ref: unit.ref,
    field,
    value,
    support,
    mode,
    versionOnly: hypothesis || needsPlace,
    living,
  });

  // A version of the file that the file's own tree did not accept.
  const acceptedList = ctx.ai.accepted.get(`${subjectK}|${field}`) ?? [];
  const versions = ctx.ai.all.get(`${subjectK}|${field}`) ?? [];

  const found = ctx.caseId
    ? (ctx.ai.byOrigin.get(originKey(ctx.caseId, unit.ref)) ?? []).find(
        (a) => factKey(a) === `${subjectK}|${field}`,
      )
    : undefined;

  if (fact.accepted === false) {
    // A version a Banyan export kept beside the accepted one.
    const known = versions.some((a) => sameValue(field, a.value, value));
    if (known || isEmptyValue(value)) {
      ctx.unchanged++;
      return;
    }
    emit("newFact", { tree: undefined });
    ctx.plan.facts.push({ ...plan("set"), versionOnly: true });
    return;
  }

  const treeValue = field === "other" ? undefined : treeValueOf(person, field);
  const treeAssertion = acceptedList[0];
  const treeStatus = statusOfAssertion(treeAssertion);

  function emit(
    kind: ChangeKind,
    extra: {
      tree?: Side | undefined;
      flags?: ChangeFlags;
      recommended?: "keep" | "accept";
      treeValue?: AssertionValue;
    },
  ): Change {
    let k = kind;
    const flags: ChangeFlags = { ...(extra.flags ?? {}) };
    if (needsPlace) flags.needsPlace = true;
    let conflictOptions = kind === "valueConflict";
    if (living) {
      flags.underlying = kind;
      flags.living = true;
      k = "livingPerson";
      conflictOptions = kind === "valueConflict" || kind === "refinement";
    }
    return addChange(ctx, {
      key,
      kind: k,
      personRef: ref,
      personId: person.id,
      personName,
      field,
      recordRef: unit.ref,
      ...(extra.tree ? { tree: extra.tree } : {}),
      pkg: pkgSideOf(ctx, value, support),
      flags,
      ...(extra.recommended ? { recommended: extra.recommended } : {}),
      hypothesis,
      memory,
      conflictOptions,
    });
  }

  const treeSide = (): Side | undefined => {
    if (treeValue === undefined) return undefined;
    return sideOf(ctx, treeValue, treeStatus, treeAssertion?.sources, treeAssertion?.asWritten);
  };

  // `other`: a free-form entry is one of many; look for the same one.
  if (field === "other") {
    const same = acceptedList.find((a) => sameValue("other", a.value, value));
    const mine =
      found && sameValue("other", found.value, value) ? found : undefined;
    const target = mine ?? same;
    if (!target) {
      emit("newFact", {});
      ctx.plan.facts.push(plan("set"));
      return;
    }
    support0(target, "other", target.value);
    return;
  }

  if (treeValue === undefined || isEmptyValue(treeValue)) {
    // The version made by the earlier import of this record, if it is there.
    if (found && !found.accepted && sameValue(field, found.value, value)) {
      supportOnlyOrSame(found);
      return;
    }
    emit("newFact", {});
    ctx.plan.facts.push(plan("set"));
    return;
  }

  // An earlier import of the same record: nothing but the support may differ.
  if (found && sameValue(field, found.value, value)) {
    const edited = editedAfterImport(found, treeAssertion);
    if (!found.accepted && !edited) {
      supportOnlyOrSame(found);
      return;
    }
    if (found.accepted && sameValue(field, treeValue, value)) {
      supportOnlyOrSame(found);
      return;
    }
  }

  const relation = compat(field, treeValue, value);
  const edited = !!found && editedAfterImport(found, treeAssertion);
  if (relation === "same") {
    support0(treeAssertion, field, treeValue);
    return;
  }
  const weaker = isWeaker(support.status, treeStatus);
  if (relation === "refines") {
    emit("refinement", {
      tree: treeSide(),
      flags: { ...(weaker ? { weakerStatus: true } : {}), ...(edited ? { editedAfterImport: true } : {}) },
    });
    ctx.plan.facts.push(plan("set"));
    return;
  }
  const flags: ChangeFlags = {};
  if (treeChangedAfterExport(ctx, field, treeValue, unit.base, person.updatedAt)) {
    flags.treeChangedAfterExport = true;
  }
  if (edited) flags.editedAfterImport = true;
  if (weaker) flags.weakerStatus = true;
  emit("valueConflict", {
    tree: treeSide(),
    flags,
    recommended: recommend(treeStatus, support.status),
  });
  ctx.plan.facts.push(plan("set"));

  /** The values agree: add what the file knows, or nothing. */
  function support0(
    target: Assertion | undefined,
    f: AssertionField,
    treeVal: AssertionValue | undefined,
  ): void {
    const cmp = compareSupport(ctx, support, target);
    if (!cmp.adds) {
      ctx.unchanged++;
      return;
    }
    const kindOfFound = found && target && found.id === target.id ? "statusOnly" : "match";
    emit(kindOfFound, { tree: sideOf(ctx, treeVal, statusOfAssertion(target), target?.sources, target?.asWritten) });
    ctx.plan.facts.push({
      ...plan(kindOfFound === "statusOnly" ? "update" : "merge"),
      support: stripWeaker(support, cmp),
    });
  }

  /** A version of an earlier import of this record: is only the support new? */
  function supportOnlyOrSame(v: Assertion): void {
    const cmp = compareSupport(ctx, support, v);
    if (cmp.identical || !cmp.adds) {
      ctx.unchanged++;
      return;
    }
    emit("statusOnly", {
      tree: sideOf(ctx, v.value, v.status, v.sources, v.asWritten),
    });
    ctx.plan.facts.push({ ...plan("update"), versionOnly: false });
  }
}

/** The status stays when the file's is weaker; sources are still added. */
function stripWeaker(support: PlanSupport, cmp: SupportCompare): PlanSupport {
  if (cmp.status !== undefined) return support;
  return { ...support, keepStatus: true };
}

/** Was the value changed by hand after the version of `found` was made? */
function editedAfterImport(
  found: Assertion,
  accepted: Assertion | undefined,
): boolean {
  if (!accepted || accepted.id === found.id) return false;
  if (accepted.origin?.importId) return false;
  const a = timeOf(accepted.createdAt);
  const f = timeOf(found.createdAt);
  return Number.isFinite(a) && Number.isFinite(f) && a > f;
}

// -- people -----------------------------------------------------------------

function createOf(
  ctx: Ctx,
  p: PackagePerson,
): Record<string, unknown> {
  const create: Record<string, unknown> = {};
  const set = (k: string, v: unknown) => {
    if (v !== undefined && v !== "") create[k] = v;
  };
  set("givenName", p.givenName);
  set("patronymic", p.patronymic);
  set("surname", p.surname);
  set("maidenName", p.maidenName);
  set("gender", p.gender);
  create.living = p.living;
  set("notes", p.notes);
  for (const f of ctx.pi.factsOf.get(p.ref) ?? []) {
    if (f.accepted === false || f.status === "hypothesis") continue;
    if (f.field === "name") {
      const n = f.value as NameValue;
      for (const part of NAME_PARTS) {
        if (!n[part]) continue;
        // A part that is only a hypothesis stays out of the new person.
        const own = f.partSupport?.[part];
        if (own?.status === "hypothesis") continue;
        create[part] = n[part];
      }
      continue;
    }
    const field = FIELD_OF[f.field];
    if (!field) continue;
    if (field === "birth") set("birth", f.value);
    else if (field === "death" && !p.living) set("death", f.value);
    else if (field === "birthPlace") set("birthPlace", f.value);
    else if (field === "deathPlace") set("deathPlace", f.value);
    else if (field === "residence") {
      const place = f.place ?? ctx.decisions.places?.[f.ref];
      if (place) create.residence = place;
    }
  }
  return create;
}

function resolveAll(
  ctx: Ctx,
  matches: PersonMatch[],
): {
  pending: number;
  matched: number;
  created: number;
  skipped: SkippedPerson[];
} {
  let pending = 0;
  let matched = 0;
  let created = 0;
  const skipped: SkippedPerson[] = [];
  for (const m of matches) {
    ctx.matchOf.set(m.ref, m);
    const p = ctx.pi.people.get(m.ref);
    if (!p) continue;
    let res = m.resolution;
    if (!res) {
      ctx.resolved.set(m.ref, { kind: "pending" });
      pending++;
      continue;
    }
    // A person gone from the tree can be added as a new one by decision.
    if (
      res.kind === "skip" &&
      res.how === "deleted" &&
      ctx.decisions.changes?.[`deleted:${m.ref}`] === "accept"
    ) {
      res = { kind: "new", how: "choice" };
    }
    if (res.kind === "matched") {
      const person = ctx.ti.byId.get(res.personId);
      if (!person) {
        ctx.resolved.set(m.ref, { kind: "pending" });
        pending++;
        continue;
      }
      ctx.resolved.set(m.ref, { kind: "matched", personId: person.id, person });
      matched++;
    } else if (res.kind === "new") {
      ctx.resolved.set(m.ref, { kind: "new" });
      created++;
    } else {
      ctx.resolved.set(m.ref, { kind: "skip" });
      skipped.push({
        ref: m.ref,
        name: m.name,
        reason: res.how,
      });
    }
  }
  return { pending, matched, created, skipped };
}

function previewNewPerson(ctx: Ctx, p: PackagePerson): void {
  const key = `person:${p.ref}`;
  const facts = ctx.pi.factsOf.get(p.ref) ?? [];
  const wasCandidate = ctx.matchOf.get(p.ref)?.kind === "candidate";
  addChange(ctx, {
    key,
    kind: "newPerson",
    personRef: p.ref,
    personName: fullName(p),
    field: "person",
    recordRef: p.ref,
    pkg: {
      status: "unassessed",
      sources: [],
      value: fullName(p),
      living: p.living,
    },
    memory: { ref: p.ref, field: "person", valueHash: hashValue(fullName(p)) },
    flags: wasCandidate ? { hypothesis: true } : {},
  });
  const planPerson: PlanPerson = {
    ref: p.ref,
    isNew: true,
    changeKey: key,
    create: createOf(ctx, p),
  };
  ctx.plan.people.push(planPerson);
  // Facts of a new person are written whole; the ones with support are
  // repeated as facts so that status and sources are kept.
  for (const f of facts) {
    for (const unit of unitsOf(f)) {
      const uf = unitFact(unit);
      const carries =
        uf.status !== "unassessed" ||
        uf.sources.length > 0 ||
        !!uf.rationale ||
        !!uf.confidence ||
        f.accepted === false ||
        (unit.field === "residence" && !isPlace(unit.value));
      if (!carries && unit.field !== "other") continue;
      const place =
        unit.field === "residence" && !isPlace(unit.value)
          ? ctx.decisions.places?.[f.ref]
          : undefined;
      ctx.plan.facts.push({
        changeKey: key,
        personRef: p.ref,
        ref: unit.ref,
        field: unit.field,
        value: place ?? unit.value,
        support: supportOf(uf),
        mode: "set",
        versionOnly:
          uf.status === "hypothesis" ||
          f.accepted === false ||
          (unit.field === "residence" && !isPlace(unit.value) && !place),
        living: false,
      });
    }
  }
}

function previewMatchedPerson(
  ctx: Ctx,
  p: PackagePerson,
  person: Person,
): void {
  const name = treeName(person);
  ctx.plan.people.push({ ref: p.ref, match: person.id, isNew: false });
  ctx.plan.matchedRefs.set(p.ref, person.id);

  // The flag "living".
  if (p.livingStated && p.living !== person.living) {
    const key = `living:${p.ref}`;
    addChange(ctx, {
      key,
      kind: "livingPerson",
      personRef: p.ref,
      personId: person.id,
      personName: name,
      field: "living",
      tree: { living: person.living, status: "unassessed", sources: [] },
      pkg: { living: p.living, status: "unassessed", sources: [] },
      flags: { living: true },
      memory: {
        ref: `${p.ref}#living`,
        field: "living",
        valueHash: hashValue(p.living),
        personId: person.id,
      },
      conflictOptions: true,
    });
    const pp = ctx.plan.people[ctx.plan.people.length - 1];
    pp.livingKey = key;
    pp.livingValue = p.living;
  }

  for (const f of ctx.pi.factsOf.get(p.ref) ?? []) {
    for (const unit of unitsOf(f)) evaluateUnit(ctx, p.ref, person, unit, name);
  }
}

// -- links ------------------------------------------------------------------

type Node =
  | { kind: "tree"; id: string; name: string; ref: string }
  | { kind: "new"; id: string; name: string; ref: string }
  | { kind: "none" };

function nodeOf(ctx: Ctx, ref: string): Node {
  const r = ctx.resolved.get(ref);
  const p = ctx.pi.people.get(ref);
  if (!r || !p) return { kind: "none" };
  if (r.kind === "matched") {
    return { kind: "tree", id: r.personId, name: treeName(r.person), ref };
  }
  if (r.kind === "new") {
    return { kind: "new", id: `new:${ref}`, name: fullName(p), ref };
  }
  return { kind: "none" };
}

type LinkGraph = {
  /** Parent id to child ids, links of the tree and accepted ones of the file. */
  children: Map<string, Set<string>>;
  /** Child id to the number of biological parents that are not hypotheses. */
  bio: Map<string, number>;
  treeLinks: Map<string, ParentLink>;
  partnerships: Map<string, Partnership[]>;
  partnershipById: Map<string, Partnership>;
  partnershipOrigin: Map<string, Partnership>;
  /** Pairs of a new partnership made by this file. */
  newPairs: Set<string>;
  newLinks: Set<string>;
  hypothesisLinks: Set<string>;
};

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function buildGraph(ctx: Ctx): LinkGraph {
  const g: LinkGraph = {
    children: new Map(),
    bio: new Map(),
    treeLinks: new Map(),
    partnerships: new Map(),
    partnershipById: new Map(),
    partnershipOrigin: new Map(),
    newPairs: new Set(),
    newLinks: new Set(),
    hypothesisLinks: new Set(),
  };
  for (const a of ctx.tree.assertions ?? []) {
    if (!a.accepted || a.field !== "link" || a.status !== "hypothesis") continue;
    if ("link" in a.subject) {
      g.hypothesisLinks.add(`${a.subject.link.childId}>${a.subject.link.parentId}`);
    } else if ("partnership" in a.subject) {
      g.hypothesisLinks.add(`s:${a.subject.partnership}`);
    }
  }
  for (const l of ctx.tree.parentLinks) {
    g.treeLinks.set(`${l.childId}>${l.parentId}`, l);
    if (g.hypothesisLinks.has(`${l.childId}>${l.parentId}`)) continue;
    addTo(g.children, l.parentId, l.childId);
    if (l.kind === "biological") g.bio.set(l.childId, (g.bio.get(l.childId) ?? 0) + 1);
  }
  for (const s of ctx.tree.partnerships) {
    push(g.partnerships, pairKey(s.a, s.b), s);
    g.partnershipById.set(s.id, s);
    if (s.origin?.caseId && s.origin.ref) {
      g.partnershipOrigin.set(originKey(s.origin.caseId, s.origin.ref), s);
    }
  }
  return g;
}

/** Is `target` reachable from `from` going down to children? */
function reaches(g: LinkGraph, from: string, target: string): boolean {
  if (from === target) return true;
  const seen = new Set<string>([from]);
  const stack = [from];
  while (stack.length) {
    const next = g.children.get(stack.pop()!);
    if (!next) continue;
    for (const c of next) {
      if (c === target) return true;
      if (!seen.has(c)) {
        seen.add(c);
        stack.push(c);
      }
    }
  }
  return false;
}

function linkSide(
  ctx: Ctx,
  a: Assertion | undefined,
  hypothesisTree: boolean,
): Side {
  return sideOf(
    ctx,
    undefined,
    hypothesisTree ? "hypothesis" : statusOfAssertion(a),
    a?.sources,
  );
}

function previewParentLink(
  ctx: Ctx,
  g: LinkGraph,
  l: Extract<PackageLink, { type: "parent" }>,
): void {
  const child = nodeOf(ctx, l.child);
  const parent = nodeOf(ctx, l.parent);
  if (child.kind === "none" || parent.kind === "none") {
    ctx.dropped.links++;
    return;
  }
  const key = `link:${l.ref}`;
  const support = supportOf(l);
  const hypothesis = l.status === "hypothesis";
  const relation = {
    type: "parent" as const,
    otherRef: l.parent,
    otherName: parent.name,
    kind: l.kind,
  };
  const memory = {
    ref: l.ref,
    field: "link",
    valueHash: hashValue({ parent: parent.id, kind: l.kind }),
    personId: child.kind === "tree" ? child.id : undefined,
  };
  const base = {
    key,
    personRef: l.child,
    ...(child.kind === "tree" ? { personId: child.id } : {}),
    personName: child.name,
    field: "link",
    recordRef: l.ref,
    relation,
    pkg: pkgSideOf(ctx, undefined, support),
    memory,
  };
  const entry = (mode: PlanLink["mode"]): PlanLink => ({
    changeKey: key,
    ref: l.ref,
    entry: {
      ref: l.ref,
      type: "parent",
      child: l.child,
      parent: l.parent,
      kind: l.kind,
    },
    people: [l.child, l.parent],
    mode,
    support,
  });

  const treeKey = `${child.id}>${parent.id}`;
  const existing = child.kind === "tree" && parent.kind === "tree"
    ? g.treeLinks.get(treeKey)
    : undefined;
  if (existing) {
    const a = (ctx.ai.accepted.get(`l:${treeKey}|link`) ?? [])[0];
    const found = ctx.caseId
      ? (ctx.ai.byOrigin.get(originKey(ctx.caseId, l.ref)) ?? []).find(
          (x) => factKey(x) === `l:${treeKey}|link`,
        )
      : undefined;
    const cmp = compareSupport(ctx, support, a);
    // The pair is known already; only its support may be new.
    if (!cmp.adds) {
      ctx.unchanged++;
      return;
    }
    const statusOnly = !!found && found.id === a?.id;
    addChange(ctx, {
      ...base,
      kind: statusOnly ? "statusOnly" : "match",
      tree: linkSide(ctx, a, g.hypothesisLinks.has(treeKey)),
    });
    ctx.plan.links.push({
      ...entry(statusOnly ? "update" : "merge"),
      support: stripWeaker(support, cmp),
    });
    return;
  }

  // A link that is new: does the tree's rules allow it?
  let reason: LinkConflictReason | undefined;
  if (child.id === parent.id) reason = "selfParent";
  else if (!hypothesis) {
    if (l.kind === "biological" && (g.bio.get(child.id) ?? 0) >= 2) {
      reason = "thirdParent";
    } else if (reaches(g, child.id, parent.id)) reason = "cycle";
  }
  const dup = g.newLinks.has(`${child.id}>${parent.id}`);
  if (dup) {
    ctx.unchanged++;
    return;
  }
  g.newLinks.add(`${child.id}>${parent.id}`);
  if (reason) {
    addChange(ctx, {
      ...base,
      kind: "linkConflict",
      flags: { reason },
      conflictOptions: true,
    });
    ctx.plan.links.push(entry("add"));
    return;
  }
  if (!hypothesis) {
    addTo(g.children, parent.id, child.id);
    if (l.kind === "biological") g.bio.set(child.id, (g.bio.get(child.id) ?? 0) + 1);
  }
  // A hypothesis is added only when ticked; a candidate chosen by hand ticks it.
  const parentIsCandidate =
    ctx.matchOf.get(l.parent)?.kind === "candidate" ||
    ctx.matchOf.get(l.child)?.kind === "candidate";
  addChange(ctx, {
    ...base,
    kind: "newLink",
    flags: hypothesis ? { hypothesis: true } : {},
    defaultSkip: hypothesis && !parentIsCandidate,
  });
  ctx.plan.links.push(entry("add"));
}

function previewPartnership(
  ctx: Ctx,
  g: LinkGraph,
  l: PackagePartnership,
): void {
  const a = nodeOf(ctx, l.a);
  const b = nodeOf(ctx, l.b);
  if (a.kind === "none" || b.kind === "none") {
    ctx.dropped.links++;
    return;
  }
  const key = `link:${l.ref}`;
  const support = supportOf(l);
  const hypothesis = l.status === "hypothesis";
  const relation = {
    type: "partnership" as const,
    otherRef: l.b,
    otherName: b.name,
    kind: l.kind,
  };
  const base = {
    key,
    personRef: l.a,
    ...(a.kind === "tree" ? { personId: a.id } : {}),
    personName: a.name,
    field: "link",
    recordRef: l.ref,
    relation,
    pkg: pkgSideOf(ctx, undefined, support),
    memory: {
      ref: l.ref,
      field: "link",
      valueHash: hashValue({ other: b.id, kind: l.kind }),
      personId: a.kind === "tree" ? a.id : undefined,
    },
  };
  const entryOf = (mode: PlanLink["mode"], partnershipId?: string): PlanLink => ({
    changeKey: key,
    ref: l.ref,
    entry: {
      ref: l.ref,
      type: "partnership",
      a: l.a,
      b: l.b,
      kind: l.kind,
      ...(l.start ? { start: l.start } : {}),
      ...(l.end ? { end: l.end } : {}),
      ...(l.ended !== undefined ? { ended: l.ended } : {}),
      ...(partnershipId ? { partnership: partnershipId } : {}),
    },
    people: [l.a, l.b],
    mode,
    support,
  });

  let existing: Partnership | undefined;
  if (l.banyanId && ctx.pkg.trustBanyanIds) existing = g.partnershipById.get(l.banyanId);
  if (!existing && ctx.caseId) existing = g.partnershipOrigin.get(originKey(ctx.caseId, l.ref));
  if (!existing && a.kind === "tree" && b.kind === "tree") {
    const list = g.partnerships.get(pairKey(a.id, b.id)) ?? [];
    existing = list[0];
  }

  if (existing) {
    const subjK = `s:${existing.id}`;
    const acc = (ctx.ai.accepted.get(`${subjK}|link`) ?? [])[0];
    const found = ctx.caseId
      ? (ctx.ai.byOrigin.get(originKey(ctx.caseId, l.ref)) ?? []).find(
          (x) => factKey(x) === `${subjK}|link`,
        )
      : undefined;
    const cmp = compareSupport(ctx, support, acc);
    if (cmp.adds) {
      const statusOnly = !!found && found.id === acc?.id;
      addChange(ctx, {
        ...base,
        kind: statusOnly ? "statusOnly" : "match",
        personId: a.kind === "tree" ? a.id : undefined,
        tree: linkSide(ctx, acc, g.hypothesisLinks.has(subjK)),
      });
      ctx.plan.links.push({
        ...entryOf(statusOnly ? "update" : "merge", existing.id),
        support: stripWeaker(support, cmp),
      });
    } else {
      ctx.unchanged++;
    }
    // The dates of the pair.
    for (const [field, value] of [
      ["start", l.start],
      ["end", l.end],
    ] as const) {
      if (!value) continue;
      previewPartnershipDate(ctx, l, existing, field, value, a.name, b.name, support, hypothesis);
    }
    return;
  }

  const pair = pairKey(a.id, b.id);
  if (g.newPairs.has(pair)) {
    ctx.unchanged++;
    return;
  }
  g.newPairs.add(pair);
  const candidateEnd =
    ctx.matchOf.get(l.a)?.kind === "candidate" ||
    ctx.matchOf.get(l.b)?.kind === "candidate";
  addChange(ctx, {
    ...base,
    kind: "newLink",
    flags: hypothesis ? { hypothesis: true } : {},
    defaultSkip: hypothesis && !candidateEnd,
  });
  ctx.plan.links.push(entryOf("add"));
}

function previewPartnershipDate(
  ctx: Ctx,
  l: PackagePartnership,
  existing: Partnership,
  field: "start" | "end",
  value: FuzzyDate,
  nameA: string,
  nameB: string,
  support: PlanSupport,
  hypothesis: boolean,
): void {
  const treeDate = existing[field];
  const ref = `${l.ref}#${field}`;
  const key = `fact:${ref}`;
  const memory = {
    ref,
    field,
    valueHash: hashValue(value),
    personId: existing.a,
  };
  const subj = { partnership: existing.id };
  const acc = (ctx.ai.accepted.get(`${subjectKey(subj)}|${field}`) ?? [])[0];
  const mk = (): PlanFact => ({
    changeKey: key,
    partnershipId: existing.id,
    ref,
    field,
    value,
    support,
    mode: "set",
    versionOnly: hypothesis,
    living: false,
  });
  const common = {
    key,
    personRef: l.a,
    personId: existing.a,
    personName: `${nameA} / ${nameB}`,
    field,
    recordRef: ref,
    relation: {
      type: "partnership" as const,
      otherRef: l.b,
      otherName: nameB,
      kind: l.kind,
    },
    pkg: pkgSideOf(ctx, value, support),
    memory,
    hypothesis,
  };
  if (!treeDate) {
    addChange(ctx, { ...common, kind: "newFact" });
    ctx.plan.facts.push(mk());
    return;
  }
  const compat = dateCompatibility(treeDate, value);
  if (compat === "same") {
    ctx.unchanged++;
    return;
  }
  const tree = sideOf(ctx, treeDate, statusOfAssertion(acc), acc?.sources);
  if (compat === "refines") {
    addChange(ctx, { ...common, kind: "refinement", tree });
  } else {
    addChange(ctx, {
      ...common,
      kind: "linkConflict",
      tree,
      flags: { reason: "partnershipDates" },
      conflictOptions: true,
    });
  }
  ctx.plan.facts.push(mk());
}

// -- the whole preview ------------------------------------------------------

function nameOfRecord(ctx: Ctx, a: Assertion): string {
  if ("person" in a.subject) {
    const p = ctx.ti.byId.get(a.subject.person);
    return p ? treeName(p) : a.subject.person;
  }
  return "";
}

/**
 * Builds the preview of an import: what changes in the tree, grouped in ten
 * kinds, with the decision each change needs. Pure; call it again after every
 * decision. People of the file that are still unresolved are counted in
 * `people.pending` and their records are left out until they are answered.
 */
export function buildPreview(
  pkg: ImportPackage,
  tree: TreeData,
  matches: PersonMatch[],
  decisions: Decisions = {},
): Preview {
  const remembered = new Map<string, string>();
  for (const r of decisions.remembered ?? []) {
    remembered.set(rememberedKey(r), r.decision);
  }
  const treeSourceById = new Map((tree.sources ?? []).map((s) => [s.id, s]));
  const sourceIndex = new Map<string, Source>();
  for (const s of tree.sources ?? []) {
    if (s.origin?.caseId && s.origin.ref) {
      sourceIndex.set(originKey(s.origin.caseId, s.origin.ref), s);
    }
  }
  const ctx: Ctx = {
    pkg,
    tree,
    ti: indexTree(tree),
    pi: indexPackage(pkg),
    ai: indexAssertions(tree),
    decisions,
    rememberedIndex: remembered,
    caseId: isCaseOfPackage(pkg),
    resolved: new Map(),
    matchOf: new Map(),
    changes: [],
    counters: emptyCounters(),
    unchanged: 0,
    dropped: { facts: 0, links: 0 },
    plan: {
      people: [],
      facts: [],
      links: [],
      matchedRefs: new Map(),
      sourceMatches: new Map(),
    },
    sourceIndex,
    treeSourceById,
    exportedAt: timeOf(pkg.base?.exportedAt),
  };

  const counts = resolveAll(ctx, matches);
  for (const src of pkg.sources) {
    if (pkg.format === "json" && pkg.trustBanyanIds && treeSourceById.has(src.ref)) {
      ctx.plan.sourceMatches.set(src.ref, src.ref);
    }
  }

  // People.
  for (const p of pkg.people) {
    const r = ctx.resolved.get(p.ref);
    if (!r || r.kind === "pending") {
      ctx.dropped.facts += ctx.pi.factsOf.get(p.ref)?.length ?? 0;
      continue;
    }
    if (r.kind === "new") previewNewPerson(ctx, p);
    else if (r.kind === "matched") previewMatchedPerson(ctx, p, r.person);
    else {
      ctx.dropped.facts += ctx.pi.factsOf.get(p.ref)?.length ?? 0;
      const m = ctx.matchOf.get(p.ref);
      if (m?.removed && m.resolution?.kind === "skip" && m.resolution.how === "deleted") {
        addChange(ctx, {
          key: `deleted:${p.ref}`,
          kind: "deletedPerson",
          personRef: p.ref,
          personName: fullName(p),
          field: "person",
          recordRef: p.ref,
          pkg: { value: fullName(p), status: "unassessed", sources: [] },
          memory: { ref: p.ref, field: "person", valueHash: hashValue(fullName(p)) },
        });
      }
    }
  }

  // Links, after all people are known.
  const graph = buildGraph(ctx);
  for (const l of pkg.links) {
    if (l.type === "parent") previewParentLink(ctx, graph, l);
    else previewPartnership(ctx, graph, l);
  }

  // Records of an earlier import that the package no longer has.
  const removedFromPackage = collectRemoved(ctx);

  const duplicateSources = collectDuplicateSources(ctx);

  const undecided = ctx.changes.filter((c) => c.decision === null).length;
  const treeChanged = ctx.changes.some((c) => c.flags.treeChangedAfterExport);
  const noChanges =
    ctx.changes.length === 0 &&
    removedFromPackage.every((r) => r.decision !== "remove") &&
    counts.pending === 0;
  const mismatch = pkg.findings.warnings.some((w) => w.code === "baseTreeMismatch");

  return {
    changes: ctx.changes,
    counters: ctx.counters,
    unchanged: ctx.unchanged,
    people: {
      matched: counts.matched,
      created: counts.created,
      skipped: counts.skipped.length,
      pending: counts.pending,
    },
    skippedPeople: counts.skipped,
    droppedRecords: ctx.dropped,
    removedFromPackage,
    duplicateSources,
    treeChangedAfterExport: treeChanged,
    noChanges,
    warnings: pkg.findings.warnings,
    treeMismatch: mismatch || !pkg.trustBanyanIds,
    undecided,
    plan: ctx.plan,
  };
}

function collectRemoved(ctx: Ctx): RemovedRecord[] {
  const caseId = ctx.caseId;
  if (!caseId) return [];
  const refs = new Set<string>();
  for (const f of ctx.pkg.facts) refs.add(f.ref);
  for (const l of ctx.pkg.links) refs.add(l.ref);
  const out: RemovedRecord[] = [];
  for (const a of ctx.tree.assertions ?? []) {
    if (a.origin?.caseId !== caseId || !a.origin.ref) continue;
    if (a.accepted) continue;
    const base = a.origin.ref.split("#")[0];
    if (refs.has(base)) continue;
    const key = `removed:${a.id}`;
    const hash = hashValue(valueForHash(a.value));
    const known = ctx.rememberedIndex.get(
      rememberedKey({ caseId, ref: a.origin.ref, field: a.field, valueHash: hash }),
    );
    const given = ctx.decisions.changes?.[key];
    const decision: Decision =
      given === "remove" || given === "keep"
        ? given
        : known === "remove"
          ? "remove"
          : "keep";
    // A question the person answered "keep" once is not asked again.
    if (known === "keep" && given === undefined) continue;
    out.push({
      key,
      assertionId: a.id,
      originRef: a.origin.ref,
      valueHash: hash,
      personName: nameOfRecord(ctx, a),
      field: a.field,
      value: a.value,
      status: a.status,
      options: ["keep", "remove"],
      decision,
    });
  }
  return out;
}

function collectDuplicateSources(ctx: Ctx): DuplicateSource[] {
  const byPrint = new Map<string, Source[]>();
  for (const s of ctx.tree.sources ?? []) {
    const fp = sourceFingerprint(s);
    if (fp) push(byPrint, fp, s);
  }
  const used = new Set<string>();
  for (const f of ctx.pkg.facts) for (const s of f.sources) used.add(s.source);
  for (const l of ctx.pkg.links) for (const s of l.sources) used.add(s.source);
  const out: DuplicateSource[] = [];
  for (const s of ctx.pkg.sources) {
    if (!used.has(s.ref)) continue;
    if (treeSourceFor(ctx, s.ref)) continue;
    const fp = sourceFingerprint(s);
    const same = fp ? byPrint.get(fp) : undefined;
    if (!same?.length) continue;
    out.push({
      ref: s.ref,
      title: s.title,
      existingIds: same.map((x) => x.id),
      decision: ctx.decisions.sources?.[s.ref] === "same" ? "same" : "new",
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Step 4: deciding
// ---------------------------------------------------------------------------

/** The import can be applied: nothing is unanswered. */
export function canApply(preview: Preview): boolean {
  return preview.people.pending === 0 && preview.undecided === 0;
}

/** What is still in the way, for the message beside the disabled button. */
export function blockers(preview: Preview): {
  pendingPeople: number;
  undecided: number;
} {
  return {
    pendingPeople: preview.people.pending,
    undecided: preview.undecided,
  };
}

/** Kinds that "apply to all of this kind" works on. */
export const BULK_KINDS: ChangeKind[] = [
  "refinement",
  "valueConflict",
  "linkConflict",
];

/**
 * The changes `decision` would be applied to by "apply to all of this kind":
 * every change of the kind that allows it. A living person's changes are
 * never included: each is confirmed on its own.
 */
export function bulkTargets(
  preview: Preview,
  kind: ChangeKind,
  decision: Decision,
): Change[] {
  if (!BULK_KINDS.includes(kind)) return [];
  return preview.changes.filter(
    (c) => c.kind === kind && c.options.includes(decision),
  );
}

/**
 * Applies a decision to every change of a kind. Returns the new decisions and
 * the number of changes touched, which the dialog shows before it asks to
 * confirm.
 */
export function applyToAll(
  preview: Preview,
  kind: ChangeKind,
  decision: Decision,
  current: Record<string, Decision> = {},
): { changes: Record<string, Decision>; count: number } {
  const targets = bulkTargets(preview, kind, decision);
  const changes = { ...current };
  for (const t of targets) changes[t.key] = decision;
  return { changes, count: targets.length };
}

/**
 * The decisions to store with the import, in the form `apply_import` takes:
 * every question the person answered (those with no default), so that it is
 * not asked again while the value in the file stays the same. A research
 * package is remembered by case and record, the other formats by the person
 * of the tree.
 */
export function rememberedDecisions(
  pkg: ImportPackage,
  preview: Preview,
  decisions: Decisions = {},
): RememberedDecision[] {
  const caseId = isCaseOfPackage(pkg);
  const out: RememberedDecision[] = [];
  for (const c of preview.changes) {
    if (c.decision === null) continue;
    if (
      c.defaultDecision !== null &&
      !(c.decision === "skip" && c.defaultDecision !== "skip" && SKIP_REMEMBERED.includes(c.kind))
    ) {
      continue;
    }
    const m = c.memory;
    if (caseId) {
      if (!m.ref) continue;
      out.push({ caseId, ref: m.ref, field: m.field, valueHash: m.valueHash, decision: c.decision });
    } else {
      if (!m.personId) continue;
      out.push({ personId: m.personId, field: m.field, valueHash: m.valueHash, decision: c.decision });
    }
  }
  if (caseId) {
    for (const r of preview.removedFromPackage) {
      if (decisions.changes?.[r.key] === undefined) continue;
      out.push({
        caseId,
        ref: r.originRef,
        field: r.field,
        valueHash: r.valueHash,
        decision: r.decision,
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Step 5: the payload of apply_import
// ---------------------------------------------------------------------------

export type ApplyPayload = {
  /** The `package` argument of `apply_import`. */
  package: Record<string, unknown>;
  /** The `decisions` argument. */
  decisions: Record<string, unknown>[];
};

type ApplyAction = "accept" | "version" | "merge" | "update" | "skip";

function factAction(f: PlanFact, c: Change): ApplyAction {
  switch (c.decision) {
    case "accept":
      if (f.mode === "merge") return "merge";
      if (f.mode === "update") return "update";
      return f.versionOnly ? "version" : "accept";
    case "keep":
      return f.mode === "set" ? "version" : "skip";
    default:
      return "skip";
  }
}

function linkAction(l: PlanLink, c: Change): ApplyAction | "add" {
  return c.decision === "accept" ? l.mode : "skip";
}

function applySources(
  links: PackageSourceLink[],
  used: Set<string>,
): Record<string, unknown>[] {
  return links.map((s) => {
    used.add(s.source);
    return {
      source: s.source,
      role: s.role,
      ...(s.directness ? { directness: s.directness } : {}),
      ...(s.quote ? { quote: s.quote } : {}),
    };
  });
}

function supportEntry(
  support: PlanSupport,
  used: Set<string>,
  action: string,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!support.keepStatus && (support.status !== "unassessed" || action === "update")) {
    out.status = support.status;
  }
  if (support.confidence) out.confidence = support.confidence;
  if (support.rationale) out.rationale = support.rationale;
  if (support.asWritten) out.asWritten = support.asWritten;
  if (support.sources.length && action !== "skip") {
    out.sources = applySources(support.sources, used);
  }
  return out;
}

/**
 * The JSON that `apply_import(tree, package, decisions)` takes, as described
 * in docs/dev/functions.md. Only the changes the person accepted are written;
 * the others are sent as `skip` so that the database counts them. Throws when
 * the preview still has unanswered questions (`canApply` is false).
 */
export function toApplyPayload(
  pkg: ImportPackage,
  preview: Preview,
  decisions: Decisions = {},
  extraReport: Record<string, unknown> = {},
): ApplyPayload {
  if (!canApply(preview)) {
    throw new Error("The import has unanswered questions");
  }
  const byKey = new Map<string, Change>(preview.changes.map((c) => [c.key, c]));
  const plan = preview.plan;

  // Which new people go in.
  const included = new Set<string>();
  for (const p of plan.people) {
    if (!p.isNew) continue;
    const c = p.changeKey ? byKey.get(p.changeKey) : undefined;
    if (c?.decision === "accept") included.add(p.ref);
  }
  const matchedRefs = new Set(plan.people.filter((p) => !p.isNew).map((p) => p.ref));
  const present = (ref: string) => included.has(ref) || matchedRefs.has(ref);

  const referenced = new Set<string>();
  const usedSources = new Set<string>();
  const confirmLiving = new Set<string>();

  const facts: Record<string, unknown>[] = [];
  for (const f of plan.facts) {
    const c = byKey.get(f.changeKey);
    if (!c) continue;
    if (f.personRef && !present(f.personRef)) continue;
    const isNewOwner = !!f.personRef && included.has(f.personRef);
    const action: ApplyAction = isNewOwner
      ? f.versionOnly
        ? "version"
        : "accept"
      : factAction(f, c);
    if (f.personRef) referenced.add(f.personRef);
    const entry: Record<string, unknown> = {
      ref: f.ref,
      ...(f.personRef
        ? { person: f.personRef }
        : f.partnershipId
          ? { partnership: f.partnershipId }
          : { link: f.linkRef }),
      field: f.field,
      value: typeof f.value === "string" && f.field === "residence" ? { name: f.value } : f.value,
      ...supportEntry(f.support, usedSources, action),
      action,
    };
    if (f.living && action !== "skip" && f.personRef) {
      entry.confirmLiving = true;
      confirmLiving.add(f.personRef);
    }
    facts.push(entry);
  }

  const links: Record<string, unknown>[] = [];
  for (const l of plan.links) {
    const c = byKey.get(l.changeKey);
    if (!c) continue;
    if (!l.people.every(present)) continue;
    // A link to a new person goes in only with that person.
    const action = linkAction(l, c);
    for (const r of l.people) referenced.add(r);
    links.push({
      ...l.entry,
      action,
      ...supportEntry(l.support, usedSources, action),
    });
  }

  const people: Record<string, unknown>[] = [];
  for (const p of plan.people) {
    if (p.isNew) {
      if (!included.has(p.ref)) continue;
      people.push({ ref: p.ref, create: p.create ?? {} });
      continue;
    }
    const living = p.livingKey ? byKey.get(p.livingKey) : undefined;
    const setsLiving = living?.decision === "accept" && p.livingValue !== undefined;
    if (!referenced.has(p.ref) && !setsLiving) continue;
    const entry: Record<string, unknown> = { ref: p.ref, match: p.match };
    if (setsLiving) {
      entry.set = { living: p.livingValue };
      confirmLiving.add(p.ref);
    }
    if (confirmLiving.has(p.ref)) entry.confirmLiving = true;
    people.push(entry);
  }

  const sourceDecisions = new Map(
    preview.duplicateSources.map((d) => [d.ref, d]),
  );
  const sources: Record<string, unknown>[] = [];
  for (const s of pkg.sources) {
    if (!usedSources.has(s.ref)) continue;
    const dup = sourceDecisions.get(s.ref);
    const matchId =
      plan.sourceMatches.get(s.ref) ??
      (dup?.decision === "same" ? dup.existingIds[0] : undefined);
    sources.push({
      ref: s.ref,
      ...(matchId ? { match: matchId } : {}),
      title: s.title,
      kind: s.kind,
      ...(s.citation ? { citation: s.citation } : {}),
      ...(s.url ? { url: s.url } : {}),
      ...(s.accessedOn ? { accessedOn: s.accessedOn } : {}),
      ...(s.originality ? { originality: s.originality } : {}),
      ...(s.chain ? { chain: s.chain } : {}),
      ...(s.note ? { note: s.note } : {}),
      ...(s.informantName ? { informantName: s.informantName } : {}),
    });
  }

  const report = {
    counters: preview.counters,
    unchanged: preview.unchanged,
    people: preview.people,
    skippedPeople: preview.skippedPeople,
    droppedRecords: preview.droppedRecords,
    treeChangedAfterExport: preview.treeChangedAfterExport,
    warnings: preview.warnings,
    ...extraReport,
  };

  const payload: Record<string, unknown> = {
    format: pkg.format,
    fileName: pkg.fileName,
    ...(pkg.format === "research" && pkg.case
      ? { case: { id: pkg.case.id, title: pkg.case.title } }
      : {}),
    ...(pkg.base?.exportedAt ? { baseExportedAt: pkg.base.exportedAt } : {}),
    people,
    sources,
    links,
    facts,
    removeVersions: preview.removedFromPackage
      .filter((r) => r.decision === "remove")
      .map((r) => r.assertionId),
    report,
  };
  return {
    package: payload,
    decisions: rememberedDecisions(pkg, preview, decisions),
  };
}
