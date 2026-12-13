import type { Person } from "./types";

/**
 * Finding people by name as the name is typed, in either script: "Ivan",
 * "иван" and "Иван" all find Иван Петрович, and "Орлова" finds Olga Orlova.
 *
 * Every word of the query must start a word of the person's name: the given
 * name, the patronymic, the surname or the maiden name.
 */

const CYRILLIC: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
  // Ukrainian and Belarusian letters.
  є: "ye",
  і: "i",
  ї: "yi",
  ґ: "g",
  ў: "u",
};

/**
 * One spelling for the ways a Russian name is written in Latin letters:
 * Khrushchev and Hrushchev, Yakov and Jakov, Ivanowa and Ivanova, Tatiana
 * and Tatyana, Evgeny and Evgeniy. "y" and "i" become one letter, so that a
 * name half typed still starts the folded name.
 */
const LATIN_FOLDS: [RegExp, string][] = [
  [/kh/g, "h"],
  [/ph/g, "f"],
  [/x/g, "ks"],
  [/w/g, "v"],
  [/[jy]/g, "i"],
  [/i+/g, "i"],
];

/** A word reduced to plain Latin letters, so both scripts compare alike. */
export function foldName(word: string): string {
  const latin = [...word.toLowerCase().normalize("NFD")]
    .filter((c) => !/\p{M}/u.test(c))
    .map((c) => CYRILLIC[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]/g, "");
  return LATIN_FOLDS.reduce((s, [from, to]) => s.replace(from, to), latin);
}

const words = (text: string) =>
  text
    .split(/[\s\-‐–—.,()'’"«»]+/)
    .map(foldName)
    .filter(Boolean);

/** The words of a person's name that a search looks at. */
export function nameWords(p: Person): string[] {
  return words(
    [p.givenName, p.patronymic, p.surname, p.maidenName]
      .filter(Boolean)
      .join(" "),
  );
}

/**
 * How well a person's name answers a query: 0 for not at all, higher for a
 * better answer. A query word that is a whole word of the name counts more
 * than one that only starts it. An empty query matches everyone.
 */
export function matchScore(p: Person, query: string): number {
  const wanted = words(query);
  if (wanted.length === 0) return 1;
  const have = nameWords(p);
  let score = 1;
  for (const w of wanted) {
    if (have.includes(w)) score += 2;
    else if (have.some((h) => h.startsWith(w))) score += 1;
    else return 0;
  }
  return score;
}

/**
 * The people whose names answer a query, best first, then by surname and
 * given name.
 */
export function searchPeople(
  people: Person[],
  query: string,
  locale: string,
): Person[] {
  return people
    .map((p) => ({ p, score: matchScore(p, query) }))
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.p.surname.localeCompare(b.p.surname, locale) ||
        a.p.givenName.localeCompare(b.p.givenName, locale),
    )
    .map(({ p }) => p);
}
