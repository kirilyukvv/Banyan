import { parseDateText, parseImport } from "./import.ts";
import type { ImportData } from "./import.ts";
import { dateOfRecord, parseDateRecord, withOriginal } from "./dates.ts";
import type {
  Confidence,
  FuzzyDate,
  Gender,
  Originality,
  OtherEntry,
  ParentKind,
  Place,
  SourceKind,
  Status,
} from "./types.ts";

/**
 * The normalized import package. A research package, a GEDCOM, a CSV and a
 * JSON file are all brought to this one shape, and the merge (matching people,
 * preview, conflicts) works on it alone.
 *
 * Described for people in docs/RESEARCH-IMPORT.md; keep the two in step.
 * Pure functions, no DOM. Tests import this file directly, so imports carry
 * ".ts" and no path aliases are used.
 */

export type PackageFormat = "research" | "gedcom" | "csv" | "json";

/** How the file relates a person to the tree. */
export type PersonKind = "existing" | "new" | "candidate";

/** The fields a fact can state. */
export type PackageField =
  | "name"
  | "birth.date"
  | "birth.place"
  | "death.date"
  | "death.place"
  | "residence"
  | "other";

export const PACKAGE_FIELDS: PackageField[] = [
  "name",
  "birth.date",
  "birth.place",
  "death.date",
  "death.place",
  "residence",
  "other",
];

/** A name in parts. Empty parts are left out. */
export type NameValue = {
  givenName?: string;
  patronymic?: string;
  surname?: string;
  maidenName?: string;
};

/**
 * The value of a fact: a date for `birth.date` and `death.date`, a NameValue
 * for `name`, an OtherEntry for `other`, text for the places and `residence`.
 */
export type PackageValue = FuzzyDate | NameValue | OtherEntry | string;

export type PackagePerson = {
  /** The person's id inside the file. Facts and links refer to it. */
  ref: string;
  /** The id of the person in the tree, when the file knows it. */
  banyanId?: string;
  kind: PersonKind;
  givenName: string;
  patronymic?: string;
  surname: string;
  maidenName?: string;
  gender: Gender;
  /** The file's own word, or derived by the import rule when it has none. */
  living: boolean;
  /** The file says whether the person is living (false: `living` is derived). */
  livingStated: boolean;
  notes?: string;
  /** When the record last changed in the tree; Banyan JSON exports only. */
  updatedAt?: string;
};

export type PackageSourceLink = {
  /** `ref` of a source of the package. */
  source: string;
  role: "supports" | "contradicts";
  directness?: "direct" | "indirect";
  /** The words as the source writes them. */
  quote?: string;
};

export type PackageSource = {
  ref: string;
  title: string;
  kind: SourceKind;
  citation?: string;
  url?: string;
  /** ISO day. */
  accessedOn?: string;
  originality?: Originality;
  /** Independence group; copies of one record share it. */
  chain?: string;
  note?: string;
  /** For family testimony: who told it. */
  informantName?: string;
  /** Name of the member who entered it; Banyan JSON exports only. */
  authorName?: string;
  createdAt?: string;
};

export type PackageFact = {
  ref: string;
  /** `ref` of a person of the package. */
  person: string;
  field: PackageField;
  value: PackageValue;
  /** The date or text as the source writes it. */
  asWritten?: string;
  status: Status;
  confidence?: Confidence;
  rationale?: string;
  sources: PackageSourceLink[];
  /** The tree's value when the research began (research packages). */
  baseValue?: PackageValue;
  /** `residence` came as a name only: Banyan must look the place up. */
  needsGeocoding?: boolean;
  /** Coordinates, when the file brings them (Banyan JSON). */
  place?: Place;
  /** False for a version that is not the accepted one (Banyan JSON export). */
  accepted?: boolean;
  authorName?: string;
  createdAt?: string;
  /**
   * For `name`: the support of each part, when the file knows it (a Banyan
   * export carries one version per part). A part not listed has none. Without
   * this, every part has the support of the fact.
   */
  partSupport?: Partial<
    Record<
      "givenName" | "patronymic" | "surname" | "maidenName",
      {
        status: Status;
        confidence?: Confidence;
        rationale?: string;
        asWritten?: string;
        sources: PackageSourceLink[];
      }
    >
  >;
};

type LinkCommon = {
  ref: string;
  status: Status;
  confidence?: Confidence;
  rationale?: string;
  sources: PackageSourceLink[];
  /** Id of the record in the tree, when the file knows it. */
  banyanId?: string;
};

export type PackageParentLink = LinkCommon & {
  type: "parent";
  /** `ref` of the parent and of the child. */
  parent: string;
  child: string;
  kind: ParentKind;
};

export type PackagePartnership = LinkCommon & {
  type: "partnership";
  a: string;
  b: string;
  kind: "married" | "partners";
  start?: FuzzyDate;
  end?: FuzzyDate;
  ended?: boolean;
};

export type PackageLink = PackageParentLink | PackagePartnership;

export type PackageCase = {
  id: string;
  title: string;
  generatedAt?: string;
};

export type PackageBase = {
  treeId?: string;
  /** When the tree was exported; the research started from that. */
  exportedAt?: string;
};

/** Things that were skipped or changed, with how many times. */
export type PackageCounters = {
  /** A date that could not be read: the value is left out. */
  badDates: number;
  /** Records that refer to a person that is not in the package. */
  unknownPersonRefs: number;
  /** Records that refer to a source that is not in the package. */
  unknownSourceRefs: number;
  /** Records whose ref repeats an earlier one. */
  duplicateRefs: number;
  /** Records that are not usable: wrong field, no value, bad kind. */
  invalidRecords: number;
  /** A status that is not one of the seven: read as "unassessed". */
  badStatus: number;
};

export type PackageWarning =
  | { code: "corroboratedOneChain"; refs: string[] }
  | { code: "statusWithoutSources"; refs: string[] }
  | { code: "baseTreeMismatch"; expected: string; found: string }
  | { code: "livingPerson"; refs: string[] }
  | { code: "existingWithoutId"; refs: string[] };

export type PackageFindings = {
  counters: PackageCounters;
  warnings: PackageWarning[];
};

export type ImportPackage = {
  format: PackageFormat;
  fileName: string;
  /** Research packages only. */
  case?: PackageCase;
  /** Research packages and Banyan JSON exports. */
  base?: PackageBase;
  /** Name of the tree the file was exported from (Banyan JSON). */
  treeName?: string;
  /**
   * False when `base.treeId` is not the open tree: the `banyanId`s of the
   * file then do not point into the open tree and are only a hint.
   */
  trustBanyanIds: boolean;
  people: PackagePerson[];
  sources: PackageSource[];
  facts: PackageFact[];
  links: PackageLink[];
  findings: PackageFindings;
};

export type PackageError =
  | "empty"
  | "unreadable"
  | "noHeader"
  | "wrongFormat"
  | "wrongVersion"
  | "noCase"
  | "noPeople"
  | "tooMany";

export type PackageResult =
  | { ok: true; package: ImportPackage }
  | { ok: false; error: PackageError };

export type ParseOptions = {
  /** Upper limit of years; defaults to this year. */
  currentYear?: number;
  /** The id of the open tree, to compare with `base.treeId` / `meta.treeId`. */
  openTreeId?: string;
  /**
   * People of the open tree, to tell which facts change a living person.
   * Without it the package's own `living` flag of existing people is used.
   */
  openTreePeople?: { id: string; living: boolean }[];
};

export const MAX_PACKAGE_PEOPLE = 5000;
export const RESEARCH_FORMAT = "banyan-research";
export const RESEARCH_VERSION = 1;
const OLDEST_LIVING_AGE = 110;

const STATUSES: Status[] = [
  "corroborated",
  "single-source",
  "family-testimony",
  "unassessed",
  "hypothesis",
  "unresolved",
  "contradicted",
];
/** The research registers' names for the same things. */
const STATUS_ALIASES: Record<string, Status> = {
  "strongly-corroborated": "corroborated",
};
/** From strongest to weakest, for the "status above no source" test. */
const ABOVE_UNASSESSED: Status[] = [
  "corroborated",
  "single-source",
  "family-testimony",
];
const SOURCE_KINDS: SourceKind[] = [
  "archive",
  "database",
  "publication",
  "reference",
  "family",
];
const ORIGINALITIES: Originality[] = [
  "original",
  "image",
  "extract",
  "index",
  "transcript",
  "retelling",
];
const GENDERS: Gender[] = ["female", "male", "other", "unknown"];
const PARENT_KINDS: ParentKind[] = ["biological", "adoptive", "step"];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v);

const text = (value: unknown): string =>
  typeof value === "string"
    ? value.trim()
    : typeof value === "number"
      ? String(value)
      : "";

const optional = (value: unknown): string | undefined => text(value) || undefined;

const list = (value: unknown): Obj[] =>
  (Array.isArray(value) ? value : []).filter(isObj);

function oneOf<T extends string>(value: unknown, allowed: T[]): T | undefined {
  const v = text(value).toLowerCase();
  return allowed.find((a) => a === v);
}

function newCounters(): PackageCounters {
  return {
    badDates: 0,
    unknownPersonRefs: 0,
    unknownSourceRefs: 0,
    duplicateRefs: 0,
    invalidRecords: 0,
    badStatus: 0,
  };
}

/** A name for comparing: no case, "ё" as "е", single spaces. */
export function foldName(value: string): string {
  return value
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/\s+/g, " ")
    .trim();
}

/** The full name of a person as written: surname, given name, patronymic. */
export function fullName(
  p: Pick<PackagePerson, "givenName" | "patronymic" | "surname">,
): string {
  return [p.surname, p.givenName, p.patronymic].filter(Boolean).join(" ");
}

/**
 * Reads a name written "Surname Given Patronymic" (the Russian order). Three
 * or more words: the first is the surname, the second the given name, the rest
 * the patronymic; two words: surname and given name; one: the surname.
 */
export function parseFullName(value: string): NameValue {
  const words = value.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return {};
  const [surname, givenName, ...rest] = words;
  const name: NameValue = { surname };
  if (givenName) name.givenName = givenName;
  if (rest.length) name.patronymic = rest.join(" ");
  return name;
}

function readNameValue(value: unknown): NameValue | undefined {
  let name: NameValue | undefined;
  if (typeof value === "string") name = parseFullName(value);
  else if (isObj(value)) {
    name = {
      givenName: optional(value.givenName),
      patronymic: optional(value.patronymic),
      surname: optional(value.surname),
      maidenName: optional(value.maidenName),
    };
    if (typeof value.text === "string" && !Object.values(name).some(Boolean)) {
      name = parseFullName(value.text);
    }
  }
  if (!name) return undefined;
  const clean: NameValue = {};
  for (const key of ["givenName", "patronymic", "surname", "maidenName"] as const) {
    if (name[key]) clean[key] = name[key];
  }
  return Object.keys(clean).length ? clean : undefined;
}

type DateRead = { date?: FuzzyDate; bad: boolean };

/**
 * Reads a date in any form docs/IMPORT.md allows, including a record of the
 * source in `original` or written out in GEDCOM's words.
 */
function readDate(
  value: unknown,
  original: unknown,
  currentYear: number,
): DateRead {
  if (value === undefined || value === null || value === "") {
    return { bad: false };
  }
  let date = parseDateText(value, currentYear);
  if (date === null && typeof value === "string") {
    const record = parseDateRecord(value);
    if (record) {
      const fromRecord = dateOfRecord(record);
      if (fromRecord.year >= 1000 && fromRecord.year <= currentYear) {
        date = withOriginal(fromRecord, value.trim().slice(0, 255));
      }
    }
  }
  if (date === null || date === undefined) return { bad: true };
  const record = typeof original === "string" ? original.slice(0, 255) : "";
  if (record.trim() && !date.original) date = withOriginal(date, record);
  return { date, bad: false };
}

function readPlaceValue(value: unknown): { name: string; place?: Place } | undefined {
  if (typeof value === "string") {
    const name = value.trim();
    return name ? { name } : undefined;
  }
  if (isObj(value)) {
    const name = text(value.name);
    if (!name) return undefined;
    const { lat, lng } = value;
    if (
      typeof lat === "number" &&
      typeof lng === "number" &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    ) {
      return { name, place: { name, lat, lng } };
    }
    return { name };
  }
  return undefined;
}

type ValueRead = {
  value?: PackageValue;
  place?: Place;
  bad: boolean;
};

/** Turns the raw value of a fact into the value its field takes. */
function readValue(
  field: PackageField,
  value: unknown,
  original: unknown,
  currentYear: number,
): ValueRead {
  switch (field) {
    case "name": {
      const name = readNameValue(value);
      return { value: name, bad: false };
    }
    case "birth.date":
    case "death.date": {
      const { date, bad } = readDate(value, original, currentYear);
      return { value: date, bad };
    }
    case "birth.place":
    case "death.place": {
      const place = readPlaceValue(value);
      return { value: place?.name, bad: false };
    }
    case "residence": {
      const place = readPlaceValue(value);
      return { value: place?.name, place: place?.place, bad: false };
    }
    case "other": {
      if (typeof value === "string") {
        const title = value.trim();
        return { value: title ? { title } : undefined, bad: false };
      }
      if (!isObj(value)) return { bad: false };
      const title = text(value.title) || text(value.text);
      if (!title) return { bad: false };
      const entry: OtherEntry = { title };
      if (text(value.text) && text(value.title)) entry.text = text(value.text);
      if (text(value.place)) entry.place = text(value.place);
      let bad = false;
      if (value.date !== undefined && value.date !== null && value.date !== "") {
        const { date, bad: b } = readDate(value.date, undefined, currentYear);
        if (date) entry.date = date;
        bad = b;
      }
      return { value: entry, bad };
    }
  }
}

function readStatus(
  value: unknown,
  counters: PackageCounters,
): Status {
  if (value === undefined || value === null || value === "") return "unassessed";
  const v = text(value).toLowerCase();
  const status = STATUS_ALIASES[v] ?? oneOf(v, STATUSES);
  if (!status) {
    counters.badStatus++;
    return "unassessed";
  }
  return status;
}

/** `supports`/`contradicts`: source refs, or objects with a quote. */
function readSourceLinks(
  supports: unknown,
  contradicts: unknown,
): PackageSourceLink[] {
  const out: PackageSourceLink[] = [];
  const add = (items: unknown, role: "supports" | "contradicts") => {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (isObj(item)) {
        const source = text(item.source ?? item.ref ?? item.id);
        if (!source) continue;
        const link: PackageSourceLink = { source, role };
        const directness = oneOf(item.directness, ["direct", "indirect"]);
        if (directness) link.directness = directness;
        const quote = optional(item.quote);
        if (quote) link.quote = quote;
        out.push(link);
      } else {
        const source = text(item);
        if (source) out.push({ source, role });
      }
    }
  };
  add(supports, "supports");
  add(contradicts, "contradicts");
  return out;
}

function derivedLiving(
  facts: PackageFact[],
  person: string,
  currentYear: number,
): boolean {
  const own = facts.filter((f) => f.person === person && f.accepted !== false);
  const death = own.find((f) => f.field === "death.date");
  if (death && death.status !== "hypothesis") return false;
  const birth = own.find((f) => f.field === "birth.date");
  if (!birth || birth.status === "hypothesis") return false;
  const year = (birth.value as FuzzyDate).year;
  return currentYear - year <= OLDEST_LIVING_AGE;
}

// ---------------------------------------------------------------------------
// Findings that need the whole package
// ---------------------------------------------------------------------------

/** Number of independent chains among the sources that support a record. */
function countChains(
  links: PackageSourceLink[],
  sources: Map<string, PackageSource>,
): number {
  const chains = new Set<string>();
  for (const link of links) {
    if (link.role !== "supports") continue;
    const source = sources.get(link.source);
    if (!source) continue;
    // A source with no chain label is a chain of its own.
    chains.add(source.chain ? `c:${source.chain}` : `s:${source.ref}`);
  }
  return chains.size;
}

function collectWarnings(
  pkg: Omit<ImportPackage, "findings">,
  options: ParseOptions,
  warnings: PackageWarning[],
  /** Without a tree to compare with, warn by the package's own `living`. */
  warnLiving = true,
): void {
  const sources = new Map(pkg.sources.map((s) => [s.ref, s]));
  const records: { ref: string; status: Status; sources: PackageSourceLink[] }[] =
    [...pkg.facts, ...pkg.links];

  const oneChain: string[] = [];
  const noSources: string[] = [];
  for (const r of records) {
    const supporting = r.sources.filter((s) => s.role === "supports").length;
    if (r.status === "corroborated" && countChains(r.sources, sources) === 1) {
      oneChain.push(r.ref);
    }
    if (ABOVE_UNASSESSED.includes(r.status) && supporting === 0) {
      noSources.push(r.ref);
    }
  }
  if (oneChain.length) {
    warnings.push({ code: "corroboratedOneChain", refs: oneChain });
  }
  if (noSources.length) {
    warnings.push({ code: "statusWithoutSources", refs: noSources });
  }

  const found = pkg.base?.treeId;
  if (options.openTreeId && found && found !== options.openTreeId) {
    warnings.push({
      code: "baseTreeMismatch",
      expected: options.openTreeId,
      found,
    });
  }

  // Facts that change a person who is already in the tree and living.
  const living = new Map<string, boolean>();
  const openPeople = new Map(
    (options.openTreePeople ?? []).map((p) => [p.id, p.living]),
  );
  for (const p of pkg.people) {
    if (p.kind !== "existing" || !p.banyanId) continue;
    living.set(p.ref, openPeople.get(p.banyanId) ?? p.living);
  }
  const livingFacts = pkg.facts
    .filter((f) => f.accepted !== false && living.get(f.person))
    .map((f) => f.ref);
  if (warnLiving && livingFacts.length) {
    warnings.push({ code: "livingPerson", refs: livingFacts });
  }
}

// ---------------------------------------------------------------------------
// Research package
// ---------------------------------------------------------------------------

/**
 * Reads a research package (`"format": "banyan-research"`) and runs step 1 of
 * the import on it: rejects what cannot be used, skips records that point
 * nowhere, and counts and warns about the rest.
 */
export function parseResearchPackage(
  source: string,
  fileName = "research.json",
  options: ParseOptions = {},
): PackageResult {
  const content = source.replace(/^﻿/, "");
  if (!content.trim()) return { ok: false, error: "empty" };
  let root: unknown;
  try {
    root = JSON.parse(content);
  } catch {
    return { ok: false, error: "unreadable" };
  }
  if (!isObj(root)) return { ok: false, error: "unreadable" };
  if (root.format !== RESEARCH_FORMAT) {
    return { ok: false, error: "wrongFormat" };
  }
  if (root.version !== RESEARCH_VERSION) {
    return { ok: false, error: "wrongVersion" };
  }
  const caseId = text(root.case && isObj(root.case) ? root.case.id : undefined);
  if (!isObj(root.case) || !caseId) return { ok: false, error: "noCase" };
  const currentYear = options.currentYear ?? new Date().getFullYear();
  const counters = newCounters();

  const rawPeople = list(root.people);
  if (rawPeople.length === 0) return { ok: false, error: "noPeople" };
  if (rawPeople.length > MAX_PACKAGE_PEOPLE) {
    return { ok: false, error: "tooMany" };
  }

  const pkgCase: PackageCase = {
    id: caseId,
    title: text(root.case.title) || caseId,
    generatedAt: optional(root.case.generatedAt ?? root.case.date),
  };
  let base: PackageBase | undefined;
  if (isObj(root.base)) {
    base = {
      treeId: optional(root.base.treeId),
      exportedAt: optional(root.base.exportedAt),
    };
  }

  // Sources
  const sources: PackageSource[] = [];
  const sourceRefs = new Set<string>();
  for (const s of list(root.sources)) {
    const ref = text(s.ref);
    if (!ref) {
      counters.invalidRecords++;
      continue;
    }
    if (sourceRefs.has(ref)) {
      counters.duplicateRefs++;
      continue;
    }
    sourceRefs.add(ref);
    sources.push(readSource(s, ref));
  }

  // People
  const people: PackagePerson[] = [];
  const personRefs = new Set<string>();
  const stated = new Map<string, boolean | undefined>();
  const noIdExisting: string[] = [];
  for (const p of rawPeople) {
    const ref = text(p.ref);
    if (!ref) {
      counters.invalidRecords++;
      continue;
    }
    if (personRefs.has(ref)) {
      counters.duplicateRefs++;
      continue;
    }
    const banyanId = optional(p.banyanId);
    let kind: PersonKind | undefined = oneOf(p.kind, [
      "existing",
      "new",
      "candidate",
    ]);
    if (p.kind !== undefined && p.kind !== "" && !kind) {
      counters.invalidRecords++;
      continue;
    }
    if (!kind) kind = banyanId ? "existing" : "new";
    if (kind === "existing" && !banyanId) {
      // Nothing to match by: it is handled as a new person.
      noIdExisting.push(ref);
      kind = "new";
    }
    // Explicit parts win over the written-out name.
    const name: NameValue = {
      ...readNameValue(p.name),
      ...readNameValue({
        givenName: p.givenName,
        patronymic: p.patronymic,
        surname: p.surname,
        maidenName: p.maidenName,
      }),
    };
    personRefs.add(ref);
    stated.set(ref, typeof p.living === "boolean" ? p.living : undefined);
    people.push({
      ref,
      banyanId: kind === "new" && !banyanId ? undefined : banyanId,
      kind,
      givenName: name.givenName ?? "",
      patronymic: name.patronymic,
      surname: name.surname ?? "",
      maidenName: name.maidenName,
      gender: oneOf(p.gender, GENDERS) ?? "unknown",
      living: false,
      livingStated: typeof p.living === "boolean",
      notes: optional(p.notes),
      updatedAt: optional(p.updatedAt),
    });
  }
  if (people.length === 0) return { ok: false, error: "noPeople" };

  // Facts
  const facts: PackageFact[] = [];
  const factRefs = new Set<string>();
  const sourceMap = new Map(sources.map((s) => [s.ref, s]));
  for (const f of list(root.facts)) {
    const ref = text(f.ref);
    const field = oneOf(f.field, PACKAGE_FIELDS);
    if (!ref || !field) {
      counters.invalidRecords++;
      continue;
    }
    if (factRefs.has(ref)) {
      counters.duplicateRefs++;
      continue;
    }
    const person = text(f.person);
    if (!personRefs.has(person)) {
      counters.unknownPersonRefs++;
      continue;
    }
    const links = readSourceLinks(f.supports, f.contradicts);
    if (links.some((l) => !sourceMap.has(l.source))) {
      counters.unknownSourceRefs++;
      continue;
    }
    const value = readValue(field, f.value, f.original, currentYear);
    if (value.bad) counters.badDates++;
    if (value.value === undefined) {
      if (!value.bad) counters.invalidRecords++;
      continue;
    }
    const fact: PackageFact = {
      ref,
      person,
      field,
      value: value.value,
      status: readStatus(f.status, counters),
      sources: links,
    };
    factRefs.add(ref);
    const asWritten = optional(f.asWritten);
    if (asWritten) fact.asWritten = asWritten;
    const confidence = oneOf(f.confidence, ["low", "medium", "high"]);
    if (confidence) fact.confidence = confidence;
    const rationale = optional(f.rationale);
    if (rationale) fact.rationale = rationale;
    if (field === "residence") {
      fact.needsGeocoding = !value.place;
      if (value.place) fact.place = value.place;
    }
    if (f.baseValue !== undefined && f.baseValue !== null) {
      const base = readValue(field, f.baseValue, undefined, currentYear);
      if (base.bad) counters.badDates++;
      if (base.value !== undefined) fact.baseValue = base.value;
    }
    facts.push(fact);
  }

  // Links
  const links: PackageLink[] = [];
  const linkRefs = new Set<string>();
  for (const l of list(root.links)) {
    const ref = text(l.ref);
    const type = oneOf(l.type, ["parent", "partnership"]);
    if (!ref || !type) {
      counters.invalidRecords++;
      continue;
    }
    if (linkRefs.has(ref)) {
      counters.duplicateRefs++;
      continue;
    }
    const pair = Array.isArray(l.participants) ? l.participants : [];
    const first = text(type === "parent" ? (l.parent ?? pair[0]) : (l.a ?? pair[0]));
    const second = text(type === "parent" ? (l.child ?? pair[1]) : (l.b ?? pair[1]));
    if (!first || !second || first === second) {
      counters.invalidRecords++;
      continue;
    }
    if (!personRefs.has(first) || !personRefs.has(second)) {
      counters.unknownPersonRefs++;
      continue;
    }
    const sourceLinks = readSourceLinks(
      l.sources ?? l.supports,
      l.contradicts,
    );
    if (sourceLinks.some((s) => !sourceMap.has(s.source))) {
      counters.unknownSourceRefs++;
      continue;
    }
    const common = {
      ref,
      status: readStatus(l.status, counters),
      confidence: oneOf(l.confidence, ["low", "medium", "high"] as Confidence[]),
      rationale: optional(l.rationale),
      sources: sourceLinks,
    };
    linkRefs.add(ref);
    if (type === "parent") {
      links.push({
        ...common,
        type,
        parent: first,
        child: second,
        kind: oneOf(l.kind, PARENT_KINDS) ?? "biological",
      });
    } else {
      const start = readDate(l.start, undefined, currentYear);
      const end = readDate(l.end, undefined, currentYear);
      if (start.bad) counters.badDates++;
      if (end.bad) counters.badDates++;
      const ended = typeof l.ended === "boolean" ? l.ended : undefined;
      links.push({
        ...common,
        type,
        a: first,
        b: second,
        kind: l.kind === "partners" ? "partners" : "married",
        start: start.date,
        end: end.date,
        ended: ended ?? (end.date ? true : undefined),
      });
    }
  }

  for (const p of people) {
    p.living = stated.get(p.ref) ?? derivedLiving(facts, p.ref, currentYear);
  }

  const warnings: PackageWarning[] = [];
  const pkg: Omit<ImportPackage, "findings"> = {
    format: "research",
    fileName,
    case: pkgCase,
    base,
    trustBanyanIds: true,
    people,
    sources,
    facts,
    links,
  };
  collectWarnings(pkg, options, warnings);
  if (noIdExisting.length) {
    warnings.push({ code: "existingWithoutId", refs: noIdExisting });
  }
  const mismatch = warnings.some((w) => w.code === "baseTreeMismatch");
  return {
    ok: true,
    package: {
      ...pkg,
      trustBanyanIds: !mismatch,
      findings: { counters, warnings },
    },
  };
}

function readSource(s: Obj, ref: string): PackageSource {
  const accessedOn = text(s.accessedOn);
  return {
    ref,
    title: text(s.title) || ref,
    kind: oneOf(s.kind, SOURCE_KINDS) ?? "archive",
    citation: optional(s.citation),
    url: optional(s.url),
    accessedOn: /^\d{4}-\d{2}-\d{2}/.test(accessedOn)
      ? accessedOn.slice(0, 10)
      : undefined,
    originality: oneOf(s.originality, ORIGINALITIES),
    chain: optional(s.chain),
    note: optional(s.note),
    informantName: optional(s.informantName ?? s.informant),
    authorName: optional(s.authorName),
    createdAt: optional(s.createdAt),
  };
}

// ---------------------------------------------------------------------------
// GEDCOM, CSV and JSON
// ---------------------------------------------------------------------------

export type FromImportOptions = {
  format: "gedcom" | "csv" | "json";
  fileName: string;
  /** Counters of the file reader, added to the findings. */
  warnings?: { badDates: number; unknownRefs: number; duplicateIds: number };
};

/**
 * Brings what `parseImport` read to the shape of a package. Every value
 * becomes a fact with status "unassessed"; people are all "new" and have no
 * `banyanId`, so they are matched by similarity only.
 */
export function fromImportData(
  data: ImportData,
  options: FromImportOptions,
): ImportPackage {
  const counters = newCounters();
  if (options.warnings) {
    counters.badDates = options.warnings.badDates;
    counters.unknownPersonRefs = options.warnings.unknownRefs;
    counters.duplicateRefs = options.warnings.duplicateIds;
  }
  const people: PackagePerson[] = [];
  const facts: PackageFact[] = [];
  const add = (
    person: string,
    field: PackageField,
    value: PackageValue | undefined,
    extra: Partial<PackageFact> = {},
  ) => {
    if (value === undefined) return;
    facts.push({
      ref: `${person}:${field}`,
      person,
      field,
      value,
      status: "unassessed",
      sources: [],
      ...extra,
    });
  };

  for (const p of data.people) {
    const raw = p as typeof p & { deathPlace?: string };
    people.push({
      ref: p.ref,
      kind: "new",
      givenName: p.givenName,
      patronymic: p.patronymic,
      surname: p.surname,
      maidenName: p.maidenName,
      gender: p.gender,
      living: p.living,
      livingStated: true,
      notes: p.notes,
    });
    const name: NameValue = {};
    if (p.givenName) name.givenName = p.givenName;
    if (p.patronymic) name.patronymic = p.patronymic;
    if (p.surname) name.surname = p.surname;
    if (p.maidenName) name.maidenName = p.maidenName;
    if (Object.keys(name).length) add(p.ref, "name", name);
    add(p.ref, "birth.date", p.birth);
    add(p.ref, "birth.place", p.birthPlace || undefined);
    add(p.ref, "death.date", p.death);
    add(p.ref, "death.place", raw.deathPlace || undefined);
    if (p.residence) {
      add(p.ref, "residence", p.residence.name, {
        place: p.residence,
        needsGeocoding: false,
      });
    }
  }

  const links: PackageLink[] = [];
  for (const l of data.parentLinks) {
    links.push({
      ref: `parent:${l.child}:${l.parent}`,
      type: "parent",
      parent: l.parent,
      child: l.child,
      kind: l.kind,
      status: "unassessed",
      sources: [],
    });
  }
  for (const p of data.partnerships) {
    links.push({
      ref: `partnership:${p.a}:${p.b}`,
      type: "partnership",
      a: p.a,
      b: p.b,
      kind: p.kind,
      start: p.start,
      end: p.end,
      ended: p.ended ?? (p.end ? true : undefined),
      status: "unassessed",
      sources: [],
    });
  }

  return {
    format: options.format,
    fileName: options.fileName,
    trustBanyanIds: true,
    people,
    sources: [],
    facts,
    links,
    findings: { counters, warnings: [] },
  };
}

// ---------------------------------------------------------------------------
// JSON exported from Banyan
// ---------------------------------------------------------------------------

/** `meta.format` that Banyan writes into its JSON export. */
export const EXPORT_FORMAT = "banyan-tree";

/** Does this parsed JSON carry `meta` of a Banyan export (not of a research package)? */
function isBanyanExport(doc: Obj): boolean {
  if (!isObj(doc.meta)) return false;
  const format = text(doc.meta.format);
  return format.startsWith("banyan") && format !== RESEARCH_FORMAT;
}

const FIELD_OF_ASSERTION: Record<string, PackageField> = {
  givenName: "name",
  patronymic: "name",
  surname: "name",
  maidenName: "name",
  birth: "birth.date",
  birthPlace: "birth.place",
  death: "death.date",
  deathPlace: "death.place",
  residence: "residence",
  other: "other",
};

const RANK: Status[] = [
  "corroborated",
  "single-source",
  "family-testimony",
  "unassessed",
  "hypothesis",
  "unresolved",
  "contradicted",
];

/** Reads the `sources` of an `assertion` of a Banyan export. */
function readAssertionSources(value: unknown): PackageSourceLink[] {
  const out: PackageSourceLink[] = [];
  for (const s of list(value)) {
    const source = text(s.sourceId);
    const role = oneOf(s.role, ["supports", "contradicts"]);
    if (!source || !role) continue;
    const link: PackageSourceLink = { source, role };
    const directness = oneOf(s.directness, ["direct", "indirect"]);
    if (directness) link.directness = directness;
    const quote = optional(s.quote);
    if (quote) link.quote = quote;
    out.push(link);
  }
  return out;
}

/**
 * Reads a JSON file and decides what it is: a research package, a JSON
 * exported from Banyan (has `meta`), or a plain JSON. Other formats go through
 * `parseImport`. This is the one entry point for the import dialog.
 */
export function readImportFile(
  fileName: string,
  source: string,
  options: ParseOptions = {},
): PackageResult {
  const content = source.replace(/^﻿/, "");
  if (!content.trim()) return { ok: false, error: "empty" };
  const currentYear = options.currentYear ?? new Date().getFullYear();
  const extension = fileName.toLowerCase().split(".").pop();
  const looksJson = extension === "json" || content.trimStart().startsWith("{");
  if (looksJson) {
    let root: unknown;
    try {
      root = JSON.parse(content);
    } catch {
      return { ok: false, error: "unreadable" };
    }
    if (isObj(root) && root.format === RESEARCH_FORMAT) {
      return parseResearchPackage(content, fileName, options);
    }
    if (isObj(root) && isBanyanExport(root)) {
      return parseBanyanExport(root, content, fileName, options);
    }
  }
  const read = parseImport(fileName, content, currentYear);
  if (!read.ok) return { ok: false, error: read.error };
  return {
    ok: true,
    package: fromImportData(read.data, {
      format: read.format,
      fileName,
      warnings: read.warnings,
    }),
  };
}

/** A JSON exported from Banyan: ids, dates of change, versions and sources. */
export function parseBanyanExport(
  doc: Obj,
  content: string,
  fileName: string,
  options: ParseOptions = {},
): PackageResult {
  const currentYear = options.currentYear ?? new Date().getFullYear();
  const read = parseImport(fileName, content, currentYear);
  if (!read.ok) return { ok: false, error: read.error };
  const pkg = fromImportData(read.data, {
    format: "json",
    fileName,
    warnings: read.warnings,
  });
  const meta = doc.meta as Obj;
  const counters = pkg.findings.counters;
  const warnings = pkg.findings.warnings;
  pkg.base = {
    treeId: optional(meta.treeId),
    exportedAt: optional(meta.exportedAt),
  };
  pkg.treeName = optional(meta.treeName);

  // People: the id is the id in the tree.
  const rawPeople = new Map<string, Obj>();
  for (const p of list(doc.people)) {
    const id = text(p.id);
    if (id && !rawPeople.has(id)) rawPeople.set(id, p);
  }
  for (const person of pkg.people) {
    const raw = rawPeople.get(person.ref);
    if (!raw) continue;
    person.banyanId = person.ref;
    person.kind = "existing";
    person.livingStated = typeof raw.living === "boolean";
    person.updatedAt = optional(raw.updatedAt);
    const place = text(raw.deathPlace);
    if (place) {
      pkg.facts.push({
        ref: `${person.ref}:death.place`,
        person: person.ref,
        field: "death.place",
        value: place,
        status: "unassessed",
        sources: [],
      });
    }
  }

  // Partnerships: the id of the pair.
  const rawPairs = list(doc.partnerships);
  for (const link of pkg.links) {
    if (link.type !== "partnership") continue;
    const raw = rawPairs.find(
      (p) =>
        (text(p.a) === link.a && text(p.b) === link.b) ||
        (text(p.a) === link.b && text(p.b) === link.a),
    );
    const id = raw ? text(raw.id) : "";
    if (id) link.banyanId = id;
  }

  // Sources and versions.
  const sourceRefs = new Set<string>();
  for (const s of list(doc.sources)) {
    const ref = text(s.id ?? s.ref);
    if (!ref) {
      counters.invalidRecords++;
      continue;
    }
    if (sourceRefs.has(ref)) {
      counters.duplicateRefs++;
      continue;
    }
    sourceRefs.add(ref);
    pkg.sources.push(readSource(s, ref));
  }
  applyAssertions(pkg, list(doc.assertions), sourceRefs, currentYear);

  const mismatch =
    options.openTreeId &&
    pkg.base.treeId &&
    pkg.base.treeId !== options.openTreeId;
  if (mismatch) {
    warnings.push({
      code: "baseTreeMismatch",
      expected: options.openTreeId!,
      found: pkg.base.treeId!,
    });
    pkg.trustBanyanIds = false;
  }
  const partial: Omit<ImportPackage, "findings"> = pkg;
  const extra: PackageWarning[] = [];
  collectWarnings(
    partial,
    { ...options, openTreeId: undefined },
    extra,
    options.openTreePeople !== undefined,
  );
  warnings.push(...extra);
  return { ok: true, package: pkg };
}

function applyAssertions(
  pkg: ImportPackage,
  assertions: Obj[],
  sourceRefs: Set<string>,
  currentYear: number,
): void {
  const counters = pkg.findings.counters;
  const personRefs = new Set(pkg.people.map((p) => p.ref));
  const namesSeen = new Set<string>();
  const factOf = (person: string, field: PackageField) =>
    pkg.facts.find(
      (f) => f.person === person && f.field === field && f.accepted !== false,
    );

  for (const a of assertions) {
    const subject = isObj(a.subject) ? a.subject : {};
    const accepted = a.accepted !== false;
    const status = readStatus(a.status, counters);
    const sources = readAssertionSources(a.sources).filter((s) =>
      sourceRefs.has(s.source),
    );
    const confidence = oneOf(a.confidence, ["low", "medium", "high"]);
    const fields = {
      status,
      sources,
      ...(confidence ? { confidence } : {}),
      ...(optional(a.rationale) ? { rationale: optional(a.rationale) } : {}),
      ...(optional(a.asWritten) ? { asWritten: optional(a.asWritten) } : {}),
      ...(optional(a.authorName) ? { authorName: optional(a.authorName) } : {}),
      ...(optional(a.createdAt) ? { createdAt: optional(a.createdAt) } : {}),
    };

    if (a.field === "link") {
      // Status of a parent link or a pair.
      let link: PackageLink | undefined;
      if (isObj(subject.link)) {
        // Banyan's export writes `child` and `parent`; accept the type's names too.
        const child = text(subject.link.child) || text(subject.link.childId);
        const parent = text(subject.link.parent) || text(subject.link.parentId);
        link = pkg.links.find(
          (l) => l.type === "parent" && l.child === child && l.parent === parent,
        );
      } else if (typeof subject.partnership === "string") {
        link = pkg.links.find(
          (l) => l.type === "partnership" && l.banyanId === subject.partnership,
        );
      }
      if (link && accepted) Object.assign(link, fields);
      continue;
    }

    const person = isObj(subject) ? text(subject.person) : "";
    const field = FIELD_OF_ASSERTION[text(a.field)];
    if (!person || !field || !personRefs.has(person)) {
      // Start and end of a pair, and versions of unknown people, are not read.
      continue;
    }
    const value = readExportValue(field, a.value, currentYear);
    if (value.bad) counters.badDates++;
    if (value.value === undefined) continue;

    if (accepted) {
      const fact = factOf(person, field);
      if (field === "name" && fact) {
        const { status: st, sources: so, confidence: co, rationale: ra, asWritten: aw } = fields;
        const part = text(a.field) as keyof NonNullable<PackageFact["partSupport"]>;
        fact.partSupport = {
          ...fact.partSupport,
          [part]: {
            status: st,
            sources: so,
            ...(co ? { confidence: co } : {}),
            ...(ra ? { rationale: ra } : {}),
            ...(aw ? { asWritten: aw } : {}),
          },
        };
      }
      if (field === "name") {
        // One name fact stands for the four parts: it is as strong as the
        // weakest of them, and carries every source.
        if (fact && !namesSeen.has(person)) {
          Object.assign(fact, fields);
          namesSeen.add(person);
        } else if (fact) {
          if (RANK.indexOf(status) > RANK.indexOf(fact.status)) {
            fact.status = status;
          }
          for (const s of sources) {
            if (!fact.sources.some((o) => o.source === s.source && o.role === s.role)) {
              fact.sources.push(s);
            }
          }
        }
      } else if (fact) {
        Object.assign(fact, fields);
        if (value.place) fact.place = value.place;
      } else {
        pkg.facts.push({
          ref: text(a.id) || `${person}:${field}`,
          person,
          field,
          value: value.value,
          ...fields,
          ...(field === "residence"
            ? { needsGeocoding: !value.place, place: value.place }
            : {}),
        });
      }
      continue;
    }

    // A version that is not the accepted one.
    let versionValue: PackageValue = value.value;
    if (field === "name") {
      versionValue = { [text(a.field)]: value.value } as NameValue;
    }
    pkg.facts.push({
      ref: text(a.id) || `${person}:${field}:v${pkg.facts.length}`,
      person,
      field,
      value: versionValue,
      ...fields,
      accepted: false,
      ...(field === "residence"
        ? { needsGeocoding: !value.place, place: value.place }
        : {}),
    });
  }
}

/** The value of an exported version: dates as objects, places by name. */
function readExportValue(
  field: PackageField,
  value: unknown,
  currentYear: number,
): ValueRead {
  if (field === "name") {
    const s = text(value);
    return { value: s || undefined, bad: false };
  }
  return readValue(field, value, undefined, currentYear);
}
