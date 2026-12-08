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
  /** The city where the person lives, or lived. */
  residence?: Place;
  living: boolean;
  notes?: string;
  /** Where the profile picture is stored, and a temporary link to it. */
  avatar?: string;
  avatarUrl?: string;
};

export type ParentKind = "biological" | "adoptive" | "step";

export type ParentLink = {
  childId: string;
  parentId: string;
  kind: ParentKind;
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
};

export type TreeData = {
  people: Person[];
  /** The color of each family, by family key; see `lib/families.ts`. */
  familyColors?: Record<string, number>;
  parentLinks: ParentLink[];
  partnerships: Partnership[];
};
