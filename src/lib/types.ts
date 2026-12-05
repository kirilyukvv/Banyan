export type Locale = "en" | "ru";

/** A date that may be known only to the year, or only roughly ("about 1890"). */
export type FuzzyDate = {
  year: number;
  month?: number;
  day?: number;
  approx?: boolean;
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
  end?: FuzzyDate;
};

export type TreeData = {
  people: Person[];
  parentLinks: ParentLink[];
  partnerships: Partnership[];
};
