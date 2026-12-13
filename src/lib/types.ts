export type Locale = "en" | "ru";

/** A date that may be known only to the year, or only roughly ("about 1890"). */
export type FuzzyDate = {
  year: number;
  month?: number;
  day?: number;
  approx?: boolean;
  /**
   * The date as its source records it, when that says more than the fields
   * above can: "@#DJULIAN@ 12 MAR 1890", "BET 1890 AND 1895". See `lib/dates.ts`.
   */
  original?: string;
};

/** A place on the map: the name shown and where it is. */
export type Place = {
  name: string;
  lat: number;
  lng: number;
};

export type Gender = "female" | "male" | "other" | "unknown";

export type Person = {
  id: string;
  givenName: string;
  patronymic?: string;
  surname: string;
  maidenName?: string;
  gender: Gender;
  birth?: FuzzyDate;
  death?: FuzzyDate;
  birthPlace?: string;
  deathPlace?: string;
  /** Where this person came from, when an import created them. */
  origin?: Origin;
  /** The city where the person lives, or lived. */
  residence?: Place;
  living: boolean;
  notes?: string;
  /** Where the profile picture is stored, and a temporary link to it. */
  avatar?: string;
  avatarUrl?: string;
  /** ISO timestamp of the last change to the record; written into exports. */
  updatedAt?: string;
};

export type ParentKind = "biological" | "adoptive" | "step";

export type ParentLink = {
  childId: string;
  parentId: string;
  kind: ParentKind;
  /** Stable id of the link; versions of the fact refer to it. */
  id?: string;
  origin?: Origin;
};

export type Partnership = {
  id: string;
  a: string;
  b: string;
  kind: "married" | "partners";
  start?: FuzzyDate;
  /** The two divorced or separated; `end` says when, if that is known. */
  ended?: boolean;
  end?: FuzzyDate;
  origin?: Origin;
};

// ---------------------------------------------------------------------------
// Reliability: statuses, versions of a fact, sources.
// Specified in the "Banyan: reliability of facts and research import" doc;
// described for people in docs/user/ and for developers in docs/dev/.
// ---------------------------------------------------------------------------

/**
 * How well a version of a fact is supported. Five steps of a scale, strongest
 * first (corroborated, single-source, family-testimony, unassessed,
 * hypothesis), plus two marks that need attention (unresolved, contradicted).
 */
export type Status =
  | "corroborated"
  | "single-source"
  | "family-testimony"
  | "unassessed"
  | "hypothesis"
  | "unresolved"
  | "contradicted";

export type Confidence = "low" | "medium" | "high";

/** Where an import-made record came from. All empty for hand-entered ones. */
export type Origin = {
  /** The import that made the record; see `imports` in the database. */
  importId?: string;
  /** The research case of a research package; empty for GEDCOM, CSV, JSON. */
  caseId?: string;
  /** The record's id inside the file or package. */
  ref?: string;
};

/** How a version got into the tree. Follows from `origin` and the import. */
export type EntryMethod = "manual" | "file" | "package";

/** What a fact is about: one person, one parent link, or one partnership. */
export type AssertionSubject =
  | { person: string }
  | { link: { childId: string; parentId: string } }
  | { partnership: string };

/**
 * The fact a version states. Person fields use the property names of Person;
 * `link` is the existence of a parent link or partnership; `start` and `end`
 * are the dates of a partnership; `other` is a free-form entry.
 */
export type AssertionField =
  | "givenName"
  | "patronymic"
  | "surname"
  | "maidenName"
  | "birth"
  | "birthPlace"
  | "death"
  | "deathPlace"
  | "residence"
  | "other"
  | "link"
  | "start"
  | "end";

/** Value of a version: FuzzyDate, string, Place, or an `OtherEntry`. */
export type AssertionValue = FuzzyDate | Place | string | OtherEntry | null;

/** A free-form fact: service, work, address, burial. Text, date, place. */
export type OtherEntry = {
  title: string;
  text?: string;
  date?: FuzzyDate;
  place?: string;
};

export type SourceKind =
  | "archive"
  | "database"
  | "publication"
  | "reference"
  | "family";

export type Originality =
  | "original"
  | "image"
  | "extract"
  | "index"
  | "transcript"
  | "retelling";

export type Source = {
  id: string;
  title: string;
  kind: SourceKind;
  /** Archive, fonds, inventory, file, sheet, or a database record number. */
  citation?: string;
  url?: string;
  /** ISO day the page was opened. */
  accessedOn?: string;
  originality?: Originality;
  /** Independence group; copies of one record share it. */
  chain?: string;
  /** A note on reliability and legibility. */
  note?: string;
  /** For family testimony: who told it. A member id, or a name. */
  informantUser?: string;
  informantName?: string;
  origin?: Origin;
  createdBy?: string;
  authorName?: string;
  createdAt?: string;
};

export type SourceRole = "supports" | "contradicts";

/** A version's link to a source. */
export type AssertionSource = {
  sourceId: string;
  role: SourceRole;
  directness?: "direct" | "indirect";
  /** The words as the source writes them. */
  quote?: string;
};

/** One version of a fact. Exactly one version per fact is accepted. */
export type Assertion = {
  id: string;
  subject: AssertionSubject;
  field: AssertionField;
  value: AssertionValue;
  asWritten?: string;
  status: Status;
  confidence?: Confidence;
  rationale?: string;
  accepted: boolean;
  sources: AssertionSource[];
  origin?: Origin;
  /** Who entered it: a member's user id, and the name they had then. */
  createdBy?: string;
  authorName?: string;
  createdAt?: string;
};

export type TreeData = {
  people: Person[];
  /** The color of each family, by family key; see `lib/families.ts`. */
  familyColors?: Record<string, number>;
  parentLinks: ParentLink[];
  partnerships: Partnership[];
  /** Versions of facts. A fact with none is "unassessed". */
  assertions?: Assertion[];
  sources?: Source[];
  /** Display name of each member of the tree, by user id. */
  memberNames?: Record<string, string>;
};
