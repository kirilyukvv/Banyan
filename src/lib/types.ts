export type Locale = "en" | "ru";

/** A date that may be known only to the year, or only roughly ("about 1890"). */
export type FuzzyDate = {
  year: number;
  month?: number;
  day?: number;
  approx?: boolean;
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
