"use client";

import type { Change, ChangeKind, Side } from "@/lib/import-merge";
import { getHint, importKindHintKey } from "@/lib/help";
import { formatDate, useLocale, useT } from "@/lib/i18n";
import type { Dict } from "@/lib/i18n";
import type { FuzzyDate, Locale, OtherEntry, Place } from "@/lib/types";

type Value = Side["value"];

const isDate = (v: unknown): v is FuzzyDate =>
  typeof v === "object" && v !== null && "year" in v;
const isPlace = (v: unknown): v is Place =>
  typeof v === "object" && v !== null && "lat" in v && "name" in v;
const isOther = (v: unknown): v is OtherEntry =>
  typeof v === "object" && v !== null && "title" in v;

/** A value of a fact as one line of text; empty when there is none. */
export function valueText(value: Value, t: Dict): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (isDate(value)) return formatDate(value, t);
  if (isPlace(value)) return value.name;
  if (isOther(value)) {
    return [
      value.title,
      value.text,
      value.date ? formatDate(value.date, t) : "",
      value.place,
    ]
      .filter(Boolean)
      .join(", ");
  }
  const name = value as {
    givenName?: string;
    patronymic?: string;
    surname?: string;
    maidenName?: string;
  };
  return [name.surname, name.givenName, name.patronymic, name.maidenName]
    .filter(Boolean)
    .join(" ");
}

/** The text of one side of a change: a value, or the living flag. */
export function sideText(side: Side | undefined, t: Dict): string {
  if (!side) return "";
  if (side.living !== undefined) {
    return side.living ? t.impLiving : t.impNotLiving;
  }
  return valueText(side.value, t);
}

export function fieldLabel(field: string, t: Dict): string {
  switch (field) {
    case "givenName":
      return t.givenName;
    case "patronymic":
      return t.patronymic;
    case "surname":
      return t.surname;
    case "maidenName":
      return t.maidenName;
    case "birth":
      return t.birthDate;
    case "death":
      return t.deathDate;
    case "birthPlace":
      return t.birthPlace;
    case "deathPlace":
      return t.deathPlace;
    case "residence":
      return t.residence;
    case "other":
      return t.otherFacts;
    case "link":
      return t.factLink;
    case "start":
      return t.partnershipStarted;
    case "end":
      return t.partnershipEnded;
    case "living":
      return t.impFieldLiving;
    default:
      return t.impFieldPerson;
  }
}

export function kindLabel(kind: ChangeKind, locale: Locale): string {
  return getHint(importKindHintKey(kind)).title[locale];
}

/** Writers of the texts used on screen and in the report. */
export function useImportText() {
  const t = useT();
  const locale = useLocale();
  return {
    t,
    locale,
    side: (side: Side | undefined) => sideText(side, t),
    field: (field: string) => fieldLabel(field, t),
    kind: (kind: ChangeKind) => kindLabel(kind, locale),
    /** The line that names what a link joins. */
    relation: (change: Change) => {
      const r = change.relation;
      if (!r) return "";
      return (r.type === "parent" ? t.impRelParent : t.impRelPartner).replace(
        "{name}",
        r.otherName,
      );
    },
  };
}

/** What the database counts when it writes or undoes an import. */
const COUNTERS = [
  "peopleCreated",
  "peopleChanged",
  "sourcesCreated",
  "linksCreated",
  "factsAccepted",
  "versionsAdded",
  "hypothesesKept",
  "factsMerged",
  "factsUpdated",
  "factsSkipped",
  "versionsRemoved",
] as const;

function counterName(key: (typeof COUNTERS)[number], t: Dict): string {
  switch (key) {
    case "peopleCreated":
      return t.impCtPeopleCreated;
    case "peopleChanged":
      return t.impCtPeopleChanged;
    case "sourcesCreated":
      return t.impCtSourcesCreated;
    case "linksCreated":
      return t.impCtLinksCreated;
    case "factsAccepted":
      return t.impCtFactsAccepted;
    case "versionsAdded":
      return t.impCtVersionsAdded;
    case "hypothesesKept":
      return t.impCtHypothesesKept;
    case "factsMerged":
      return t.impCtFactsMerged;
    case "factsUpdated":
      return t.impCtFactsUpdated;
    case "factsSkipped":
      return t.impCtFactsSkipped;
    case "versionsRemoved":
      return t.impCtVersionsRemoved;
  }
}

/** The non-zero counters of an import as "People added: 3 · Links added: 2". */
export function counterList(
  counters: Record<string, number> | undefined,
  t: Dict,
): string {
  if (!counters) return "";
  return COUNTERS.filter((k) => (counters[k] ?? 0) > 0)
    .map((k) => `${counterName(k, t)}: ${counters[k]}`)
    .join(" · ");
}
