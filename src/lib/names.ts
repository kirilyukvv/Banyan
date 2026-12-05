import type { Gender, Person, Place } from "./types";

/**
 * Guesses for a new relative's fields, taken from the person they are being
 * linked to. They only pre-fill the form; everything stays editable.
 */

type Ending = [male: string, female: string];

// Surnames that change with gender, Russian style, in both scripts.
const SURNAME_ENDINGS: Ending[] = [
  ["ский", "ская"],
  ["цкий", "цкая"],
  ["ов", "ова"],
  ["ев", "ева"],
  ["ёв", "ёва"],
  ["ин", "ина"],
  ["ын", "ына"],
  ["skiy", "skaya"],
  ["sky", "skaya"],
  ["ov", "ova"],
  ["ev", "eva"],
];

const lower = (s: string) => s.toLowerCase();

/** "Orlov" for a daughter is "Orlova", and the other way round. */
export function surnameFor(surname: string, gender: Gender): string {
  const name = surname.trim();
  if (gender !== "male" && gender !== "female") return name;
  for (const [male, female] of SURNAME_ENDINGS) {
    if (lower(name).endsWith(female)) {
      return gender === "male" ? name.slice(0, -female.length) + male : name;
    }
  }
  for (const [male, female] of SURNAME_ENDINGS) {
    if (lower(name).endsWith(male)) {
      return gender === "female" ? name.slice(0, -male.length) + female : name;
    }
  }
  return name;
}

// Fathers' names whose patronymic does not follow the usual rules.
const PATRONYMIC_STEMS: Record<string, Ending> = {
  пётр: ["Петрович", "Петровна"],
  петр: ["Петрович", "Петровна"],
  павел: ["Павлович", "Павловна"],
  лев: ["Львович", "Львовна"],
  михаил: ["Михайлович", "Михайловна"],
  яков: ["Яковлевич", "Яковлевна"],
  илья: ["Ильич", "Ильинична"],
  никита: ["Никитич", "Никитична"],
  фома: ["Фомич", "Фоминична"],
  лука: ["Лукич", "Лукинична"],
  кузьма: ["Кузьмич", "Кузьминична"],
  савва: ["Саввич", "Саввична"],
};

const CONSONANT = /[бвгджзклмнпрстфхцчшщ]/;

/**
 * The Russian patronymic from a father's given name: Иван → Иванович or
 * Ивановна. Returns nothing for names not written in Cyrillic, for names it
 * has no rule for, and while the child's gender is not known.
 */
export function patronymicFrom(
  fatherName: string,
  gender: Gender,
): string | undefined {
  const name = fatherName.trim();
  if (gender !== "male" && gender !== "female") return undefined;
  if (!/^[А-Яа-яЁё]{2,}$/.test(name)) return undefined;
  const pick = (pair: Ending) => pair[gender === "male" ? 0 : 1];
  const known = PATRONYMIC_STEMS[lower(name)];
  if (known) return pick(known);

  const last = lower(name.slice(-1));
  const stem = name.slice(0, -1);
  if (last === "й") {
    // Дмитрий → Дмитриевич, Василий → Васильевич, Сергей → Сергеевич.
    if (lower(stem).endsWith("и")) {
      const root = stem.slice(0, -1);
      const twoConsonants =
        CONSONANT.test(lower(root.slice(-1))) &&
        CONSONANT.test(lower(root.slice(-2, -1)));
      return (twoConsonants ? root + "и" : root + "ь") + pick(["евич", "евна"]);
    }
    return stem + pick(["евич", "евна"]);
  }
  if (last === "ь") return stem + pick(["евич", "евна"]);
  if (/[жшчщц]/.test(last)) return name + pick(["евич", "евна"]);
  if (CONSONANT.test(last)) return name + pick(["ович", "овна"]);
  return undefined;
}

/** A sibling's patronymic from one's own: Иванович ↔ Ивановна. */
export function patronymicFor(
  patronymic: string,
  gender: Gender,
): string | undefined {
  const name = patronymic.trim();
  if (gender !== "male" && gender !== "female") return undefined;
  const pairs: Ending[] = [
    ["ович", "овна"],
    ["евич", "евна"],
  ];
  for (const [male, female] of pairs) {
    if (lower(name).endsWith(male)) {
      return gender === "male" ? name : name.slice(0, -male.length) + female;
    }
    if (lower(name).endsWith(female)) {
      return gender === "female" ? name : name.slice(0, -female.length) + male;
    }
  }
  return undefined;
}

export type Suggestion = {
  gender?: Gender;
  surname?: string;
  patronymic?: string;
  residence?: Place;
};

const opposite = (gender: Gender): Gender | undefined =>
  gender === "male" ? "female" : gender === "female" ? "male" : undefined;

/** The family name a person was born with. */
const birthSurname = (p: Person) => p.maidenName?.trim() || p.surname;

/**
 * What can be guessed about a new relative of `of`.
 * `gender` is the gender chosen in the form so far, if any.
 */
export function suggestRelative(
  relation: "parent" | "partner" | "child" | "sibling",
  of: Person,
  gender: Gender,
  otherParent?: Person,
): Suggestion {
  if (relation === "partner") {
    const guessed = gender === "unknown" ? opposite(of.gender) : undefined;
    return {
      gender: guessed,
      surname: surnameFor(of.surname, guessed ?? gender),
      residence: of.residence,
    };
  }
  if (relation === "child") {
    const father = [of, otherParent].find((p) => p?.gender === "male");
    return {
      surname: surnameFor((father ?? of).surname, gender),
      patronymic: father && patronymicFrom(father.givenName, gender),
    };
  }
  if (relation === "sibling") {
    return {
      surname: surnameFor(birthSurname(of), gender),
      patronymic: of.patronymic && patronymicFor(of.patronymic, gender),
    };
  }
  return { surname: surnameFor(birthSurname(of), gender) };
}
