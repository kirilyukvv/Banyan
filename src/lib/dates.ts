import type { FuzzyDate } from "./types";

/**
 * A date as its source records it. Banyan keeps a date as a year, a month and
 * a day with an "approximate" mark. A source can say more: that the date is in
 * the Julian calendar (Old Style), that something happened before or after a
 * date, or between two. Such a record is kept beside the date as
 * `FuzzyDate.original`, in GEDCOM's wording: "@#DJULIAN@ 12 MAR 1890",
 * "BET 1890 AND 1895". This file reads those records.
 * It has no dependencies so that it can be tested on its own.
 */

/** One date inside a record. */
export type DatePoint = {
  year: number;
  month?: number;
  day?: number;
  /** In the Julian calendar, which Russia used until 1918. */
  julian?: boolean;
};

export type DateRecord = {
  kind:
    | "exact"
    | "about"
    | "before"
    | "after"
    | "between"
    | "from"
    | "until"
    | "fromUntil";
  first: DatePoint;
  /** The later date of "between" and "from … until". */
  second?: DatePoint;
  /** A remark in the record's own words. */
  phrase?: string;
  /** The record says no more than a date and its "approximate" mark can. */
  plain: boolean;
};

const MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

// GEDCOM 5.5.1 names a calendar as "@#DJULIAN@" and GEDCOM 7 as "JULIAN".
const CALENDAR = String.raw`@#D[A-Z ]+@|JULIAN|GREGORIAN`;
const KEYWORD = "ABT|CAL|EST|INT|BEF|AFT|BET|FROM|TO";
// A calendar, then a day, a month and a year; all but the year may be absent.
const POINT = new RegExp(
  String.raw`^(?:(${CALENDAR})\s*)?` +
    String.raw`(?:(?:(\d{1,2})\s+)?([A-Z]{3})\.?\s+)?(\d{3,4})(\/\d{2})?$`,
);

function daysInMonth(year: number, month: number, julian: boolean): number {
  if (month !== 2) return [4, 6, 9, 11].includes(month) ? 30 : 31;
  const leap = julian
    ? year % 4 === 0
    : (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return leap ? 29 : 28;
}

/** Reads one date. `plain` is false when it says more than its numbers. */
function parsePoint(
  text: string,
  calendar: string | undefined,
): { point: DatePoint; plain: boolean } | null {
  const m = POINT.exec(text);
  if (!m) return null;
  const named = m[1] ?? calendar;
  const julian = named === "@#DJULIAN@" || named === "JULIAN";
  const gregorian = named === "@#DGREGORIAN@" || named === "GREGORIAN";
  // Other calendars, such as the Hebrew one, are not read.
  if (named && !julian && !gregorian) return null;
  const point: DatePoint = { year: Number(m[4]) };
  if (m[3]) {
    point.month = MONTHS.indexOf(m[3]) + 1;
    if (point.month === 0) return null;
  }
  if (m[2]) {
    point.day = Number(m[2]);
    if (
      point.day < 1 ||
      point.day > daysInMonth(point.year, point.month!, julian)
    ) {
      return null;
    }
  }
  if (julian) point.julian = true;
  // "1699/00" names a year that began in March: the first number is kept.
  return { point, plain: !julian && !m[5] };
}

/** Takes a date record apart. Returns null for one that cannot be read. */
export function parseDateRecord(value: string): DateRecord | null {
  let text = value.trim().replace(/\s+/g, " ");
  let phrase: string | undefined;
  const remark = /^(.*?)\s*\(([^()]*)\)$/.exec(text);
  if (remark) {
    text = remark[1];
    phrase = remark[2].trim() || undefined;
  }
  text = text.toUpperCase();
  // A calendar named before the keyword applies to the dates after it.
  let calendar: string | undefined;
  const lead = new RegExp(
    String.raw`^(${CALENDAR})\s*(?=(?:${KEYWORD})\b)`,
  ).exec(text);
  if (lead) {
    calendar = lead[1];
    text = text.slice(lead[0].length);
  }
  const keyed = new RegExp(String.raw`^(${KEYWORD})\.?\s+(.*)$`).exec(text);
  const keyword = keyed?.[1];
  const rest = keyed ? keyed[2] : text;

  let parts = [rest];
  if (keyword === "BET") parts = rest.split(/\s+AND\s+/);
  if (keyword === "FROM") parts = rest.split(/\s+TO\s+/);
  if (parts.length > 2) return null;
  const points = parts.map((part) => parsePoint(part, calendar));
  const [first, second] = points;
  if (!first || second === null) return null;

  let kind: DateRecord["kind"] = "exact";
  if (keyword === "BEF") kind = "before";
  else if (keyword === "AFT") kind = "after";
  else if (keyword === "BET") kind = second ? "between" : "about";
  else if (keyword === "FROM") kind = second ? "fromUntil" : "from";
  else if (keyword === "TO") kind = "until";
  else if (keyword) kind = "about";

  return {
    kind,
    first: first.point,
    second: second?.point,
    phrase,
    plain:
      first.plain && !phrase && (keyword === undefined || keyword === "ABT"),
  };
}

/**
 * The date a record comes down to: its first date as written, approximate
 * unless the record gives exactly one date. A Julian date keeps its numbers;
 * it is not moved to the Gregorian calendar.
 */
export function dateOfRecord(record: DateRecord): FuzzyDate {
  const { year, month, day, julian } = record.first;
  const about = record.kind === "exact" ? {} : { approx: true };
  if (!month) return { year, ...about };
  // The database keeps Gregorian dates, and the Julian calendar has a
  // 29 February in 1700, 1800 and 1900 that the Gregorian one lacks.
  if (!day || (julian && day > daysInMonth(year, month, false))) {
    return { year, month, ...about };
  }
  return { year, month, day, ...about };
}

function sameDate(a: FuzzyDate, b: FuzzyDate): boolean {
  return (
    a.year === b.year &&
    (a.month ?? 0) === (b.month ?? 0) &&
    (a.day ?? 0) === (b.day ?? 0) &&
    Boolean(a.approx) === Boolean(b.approx)
  );
}

/**
 * Puts a source's record beside a date, if the record still belongs there.
 * It is dropped when it cannot be read, when the date has since been changed
 * to something else, and when it says no more than the date does.
 */
export function withOriginal(
  date: FuzzyDate,
  original: string | null | undefined,
): FuzzyDate {
  const plain: FuzzyDate = { year: date.year };
  if (date.month) plain.month = date.month;
  if (date.month && date.day) plain.day = date.day;
  if (date.approx) plain.approx = true;
  const text = original?.trim().replace(/\s+/g, " ");
  if (!text) return plain;
  const record = parseDateRecord(text);
  if (!record || record.plain) return plain;
  if (!sameDate(dateOfRecord(record), plain)) return plain;
  return { ...plain, original: text };
}

/** Moves a day of the Julian calendar to the Gregorian one. */
export function julianToGregorian(
  year: number,
  month: number,
  day: number,
): { year: number; month: number; day: number } {
  const div = (a: number, b: number) => Math.floor(a / b);
  // The day's number in a count of days that both calendars share.
  const a = div(14 - month, 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  const count = day + div(153 * m + 2, 5) + 365 * y + div(y, 4) - 32083;
  // And that number as a Gregorian date.
  const f = count + 32044;
  const b = div(4 * f + 3, 146097);
  const c = f - div(146097 * b, 4);
  const d = div(4 * c + 3, 1461);
  const e = c - div(1461 * d, 4);
  const n = div(5 * e + 2, 153);
  return {
    year: 100 * b + d - 4800 + div(n, 10),
    month: n + 3 - 12 * div(n, 10),
    day: e - div(153 * n + 2, 5) + 1,
  };
}

/**
 * The same day in the Gregorian calendar (New Style), for a date whose record
 * gives one whole day in the Julian calendar.
 */
export function newStyle(date: FuzzyDate | undefined): FuzzyDate | undefined {
  const record = date?.original ? parseDateRecord(date.original) : null;
  const point = record?.first;
  if (!record || record.second || !point?.julian) return undefined;
  if (!point.month || !point.day) return undefined;
  return julianToGregorian(point.year, point.month, point.day);
}

/** The words a date is written out in; the interface's dictionary has them. */
export type DateWords = {
  unknown: string;
  about: string;
  dateOldStyle: string;
  dateNewStyle: string;
  dateBefore: string;
  dateAfter: string;
  dateBetween: string;
  dateFrom: string;
  dateUntil: string;
  dateFromUntil: string;
};

/** 16.04.1962, 04.1962 or 1962: as much of the date as is known. */
function numbers(d: { year: number; month?: number; day?: number }): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  if (d.month && d.day) return `${pad(d.day)}.${pad(d.month)}.${d.year}`;
  return d.month ? `${pad(d.month)}.${d.year}` : String(d.year);
}

/**
 * A date in words: "about 1895", and from a source's record
 * "12.03.1890 O.S." or "between 1890 and 1895".
 */
export function describeDate(
  date: FuzzyDate | undefined,
  words: DateWords,
): string {
  if (!date) return words.unknown;
  const record = date.original ? parseDateRecord(date.original) : null;
  if (!record) {
    const text = numbers(date);
    return date.approx ? `${words.about} ${text}` : text;
  }
  const { first, second } = record;
  const put = (pattern: string, values: Record<string, string>) =>
    pattern.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
  const point = (p: DatePoint, marked = true) =>
    p.julian && marked
      ? put(words.dateOldStyle, { date: numbers(p) })
      : numbers(p);
  // Two Julian dates share one "Old Style" mark, after the second.
  const pair = () => ({
    from: point(first, !second?.julian),
    to: second ? point(second) : "",
  });
  const text = {
    exact: () => point(first),
    about: () => `${words.about} ${point(first)}`,
    before: () => put(words.dateBefore, { date: point(first) }),
    after: () => put(words.dateAfter, { date: point(first) }),
    between: () => put(words.dateBetween, pair()),
    from: () => put(words.dateFrom, { date: point(first) }),
    until: () => put(words.dateUntil, { date: point(first) }),
    fromUntil: () => put(words.dateFromUntil, pair()),
  }[record.kind]();
  return record.phrase ? `${text} (${record.phrase})` : text;
}

/** The same, with the New Style day added to an Old Style one. */
export function describeDateInFull(
  date: FuzzyDate | undefined,
  words: DateWords,
): string {
  const text = describeDate(date, words);
  const modern = newStyle(date);
  return modern
    ? `${text} (${words.dateNewStyle.replace("{date}", numbers(modern))})`
    : text;
}
