import { surnameFor } from "./names.ts";
import type { Person } from "./types";

/** How many family colors the design system has: `--family-0` and up. */
export const FAMILY_COLOR_COUNT = 8;

/**
 * The family a surname belongs to. Орлов and Орлова are one family, so the
 * key is the male form, in lower case.
 */
export function familyKey(surname: string): string | null {
  const base = surnameFor(surname, "male")
    .trim()
    .toLowerCase()
    .replaceAll("ё", "е");
  return base || null;
}

/** The family's name as shown: the surname in its male form. */
export function familyName(surname: string): string {
  return surnameFor(surname, "male").trim();
}

/**
 * A color for every family in the tree. A family keeps the color stored for
 * it; the others take, in alphabetical order, the color used least so far,
 * so that families are told apart for as long as there are colors left.
 * `fresh` holds the colors given out here, to be stored.
 */
export function assignFamilyColors(
  people: Person[],
  stored: Record<string, number> = {},
): { colors: Record<string, number>; fresh: Record<string, number> } {
  const keys = new Set<string>();
  for (const person of people) {
    const key = familyKey(person.surname);
    if (key) keys.add(key);
  }
  const colors: Record<string, number> = {};
  const used = new Array<number>(FAMILY_COLOR_COUNT).fill(0);
  const valid = (color: number | undefined): color is number =>
    Number.isInteger(color) && color! >= 0 && color! < FAMILY_COLOR_COUNT;
  for (const key of keys) {
    const color = stored[key];
    if (valid(color)) {
      colors[key] = color;
      used[color]++;
    }
  }
  const fresh: Record<string, number> = {};
  for (const key of [...keys].sort()) {
    if (key in colors) continue;
    const color = used.indexOf(Math.min(...used));
    colors[key] = fresh[key] = color;
    used[color]++;
  }
  return { colors, fresh };
}
