import { newStyle } from "./dates.ts";
import type { FuzzyDate, Person } from "./types.ts";

/**
 * The birthdays calendar: who has a birthday on which day of the year, and
 * how soon. A birthday needs a day and a month; a date known only to the year
 * or the month has no place in the calendar. An Old Style (Julian) date is
 * moved to the New Style day that is celebrated now.
 */

/** Everyone, or only people who are alive. */
export type BirthdayFilter = "all" | "living";

export type Birthday = {
  person: Person;
  month: number;
  day: number;
  /** The birth year, when it is known. */
  year?: number;
  /** The age the person turns on their next birthday; living people only. */
  turns?: number;
  /** Days from today to the next birthday: 0 is today. */
  daysUntil: number;
  /** The date is marked as approximate. */
  approx: boolean;
  /** The day was moved from the Julian calendar. */
  oldStyle: boolean;
  deceased: boolean;
};

/** Died, or not marked as living. */
export function isDeceased(p: Person): boolean {
  return !p.living || Boolean(p.death);
}

/** The day a birthday falls on, in the Gregorian calendar. */
export function birthdayOf(
  birth: FuzzyDate | undefined,
): { month: number; day: number; year: number; oldStyle: boolean } | null {
  if (!birth) return null;
  const moved = newStyle(birth);
  const date = moved ?? birth;
  if (!date.month || !date.day) return null;
  return {
    month: date.month,
    day: date.day,
    year: date.year,
    oldStyle: Boolean(moved),
  };
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** The day this birthday is kept in a year: 29 February is the 28th otherwise. */
function dayIn(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, month === 2 && day === 29 && !isLeap(year) ? 28 : day);
}

/**
 * The birthdays of `people` from `today` on, soonest first. `undated` counts
 * the people who pass the filter but have no day and month of birth.
 */
export function birthdays(
  people: Person[],
  today: Date,
  filter: BirthdayFilter,
): { list: Birthday[]; undated: number } {
  const y = today.getFullYear();
  const start = Date.UTC(y, today.getMonth(), today.getDate());
  const list: Birthday[] = [];
  let undated = 0;
  for (const person of people) {
    const deceased = isDeceased(person);
    if (filter === "living" && deceased) continue;
    const b = birthdayOf(person.birth);
    if (!b) {
      undated++;
      continue;
    }
    let next = dayIn(y, b.month, b.day);
    let nextYear = y;
    if (next < start) {
      nextYear = y + 1;
      next = dayIn(nextYear, b.month, b.day);
    }
    const turns = !deceased && b.year ? nextYear - b.year : undefined;
    list.push({
      person,
      month: b.month,
      day: b.day,
      year: b.year,
      turns: turns !== undefined && turns >= 0 ? turns : undefined,
      daysUntil: Math.round((next - start) / 86_400_000),
      approx: Boolean(person.birth?.approx),
      oldStyle: b.oldStyle,
      deceased,
    });
  }
  list.sort(
    (a, b) =>
      a.daysUntil - b.daysUntil ||
      a.person.surname.localeCompare(b.person.surname) ||
      a.person.givenName.localeCompare(b.person.givenName),
  );
  return { list, undated };
}

/** The twelve months from the current one on, each with its birthdays. */
export function byMonth(
  list: Birthday[],
  today: Date,
): { month: number; birthdays: Birthday[] }[] {
  const first = today.getMonth() + 1;
  return Array.from({ length: 12 }, (_, i) => {
    const month = ((first - 1 + i) % 12) + 1;
    return {
      month,
      // By day of the month, the days already past in this month included.
      birthdays: list
        .filter((b) => b.month === month)
        .sort((a, b) => a.day - b.day),
    };
  });
}
