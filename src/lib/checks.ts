import type { Relations } from "./layout.ts";
import { patronymicFrom } from "./names.ts";
import { linkKey, validateAssertion } from "./reliability.ts";
import type { Assertion, Person, TreeData } from "./types.ts";

/** A mistake in the data, something not filled in, or an idea to improve it. */
export type IssueLevel = "mistake" | "missing" | "suggestion";

export type IssueCode =
  | "deathBeforeBirth"
  | "bornBeforeParent"
  | "parentTooYoung"
  | "bornAfterParentDeath"
  | "tooOld"
  | "tooManyParents"
  | "noName"
  | "noSurname"
  | "noGender"
  | "noBirth"
  | "noDeath"
  | "noRelatives"
  | "addPatronymic"
  | "checkPatronymic"
  | "oneParent"
  | "possibleDuplicate"
  | "contradictedFact"
  | "oneChain"
  | "noSource"
  | "unresolvedFact"
  | "hypothesisFact";

export type Issue = {
  level: IssueLevel;
  code: IssueCode;
  /** Values for the placeholders of the issue's text. */
  values?: Record<string, string>;
};

export const ISSUE_LEVELS: IssueLevel[] = ["mistake", "missing", "suggestion"];

const YOUNGEST_PARENT = 12;
const OLDEST_AGE = 110;

const nameOf = (p: Person) => `${p.givenName} ${p.surname}`.trim() || "?";
const same = (a: string, b: string) =>
  a.trim().toLowerCase().replaceAll("ё", "е") ===
  b.trim().toLowerCase().replaceAll("ё", "е");

/** Everything worth a second look, for each person who has something. */
export function findIssues(
  tree: TreeData,
  rel: Relations,
  currentYear: number,
): Map<string, Issue[]> {
  const byId = new Map(tree.people.map((p) => [p.id, p]));
  const kinds = new Map<string, number>();
  for (const link of tree.parentLinks) {
    if (link.kind !== "biological") continue;
    // A hypothesis is drawn, but it is not a parent yet.
    if (rel.hypothesisLinks.has(linkKey(link.childId, link.parentId))) continue;
    kinds.set(link.childId, (kinds.get(link.childId) ?? 0) + 1);
  }
  // People who share a name and a birth year are likely one person.
  const twins = new Map<string, Person[]>();
  for (const p of tree.people) {
    if (!p.givenName.trim() || !p.surname.trim() || !p.birth) continue;
    const key = `${nameOf(p).toLowerCase()}|${p.birth.year}`;
    twins.set(key, [...(twins.get(key) ?? []), p]);
  }

  // Checks of statuses, by the person each fact belongs to.
  const factIssues = new Map<string, Issue[]>();
  for (const a of tree.assertions ?? []) {
    if (!a.accepted) continue;
    for (const [id, issue] of factProblems(a, tree)) {
      factIssues.set(id, [...(factIssues.get(id) ?? []), issue]);
    }
  }

  const result = new Map<string, Issue[]>();
  for (const p of tree.people) {
    const found: Issue[] = [];
    const add = (
      level: IssueLevel,
      code: IssueCode,
      values?: Record<string, string>,
    ) => found.push({ level, code, values });
    const birth = p.birth?.year;
    const death = p.death?.year;
    const parents = (rel.parents.get(p.id) ?? []).flatMap(
      (id) => byId.get(id) ?? [],
    );

    if (birth !== undefined && death !== undefined && death < birth) {
      add("mistake", "deathBeforeBirth");
    }
    if (birth !== undefined) {
      const age = (p.living ? currentYear : (death ?? birth)) - birth;
      if (age > OLDEST_AGE) add("mistake", "tooOld", { age: String(age) });
      for (const parent of parents) {
        const name = nameOf(parent);
        const born = parent.birth?.year;
        const died = parent.death?.year;
        if (born !== undefined && birth <= born) {
          add("mistake", "bornBeforeParent", { name });
        } else if (born !== undefined && birth - born < YOUNGEST_PARENT) {
          add("mistake", "parentTooYoung", { name, age: String(birth - born) });
        }
        // A father can die before the birth, but not long before it.
        const allowed = parent.gender === "female" ? 0 : 1;
        if (died !== undefined && birth > died + allowed) {
          add("mistake", "bornAfterParentDeath", { name });
        }
      }
    }
    if ((kinds.get(p.id) ?? 0) > 2) add("mistake", "tooManyParents");

    if (!p.givenName.trim()) add("missing", "noName");
    if (!p.surname.trim()) add("missing", "noSurname");
    if (p.gender !== "male" && p.gender !== "female")
      add("missing", "noGender");
    if (!p.birth) add("missing", "noBirth");
    if (!p.living && !p.death) add("missing", "noDeath");
    const alone =
      !parents.length &&
      !(rel.children.get(p.id) ?? []).length &&
      !(rel.partners.get(p.id) ?? []).length;
    if (alone && tree.people.length > 1) add("missing", "noRelatives");

    const father = parents.find((parent) => parent.gender === "male");
    const expected = father && patronymicFrom(father.givenName, p.gender);
    if (expected && !p.patronymic?.trim()) {
      add("suggestion", "addPatronymic", { value: expected });
    } else if (expected && !same(expected, p.patronymic ?? "")) {
      add("suggestion", "checkPatronymic", {
        value: expected,
        name: nameOf(father),
      });
    }
    if (parents.length === 1) add("suggestion", "oneParent");
    const key = `${nameOf(p).toLowerCase()}|${birth}`;
    if ((twins.get(key)?.length ?? 0) > 1)
      add("suggestion", "possibleDuplicate");

    found.push(...(factIssues.get(p.id) ?? []));

    if (found.length) result.set(p.id, found);
  }
  return result;
}

/** The people a fact is shown on: its person, the child, or both partners. */
function owners(a: Assertion, tree: TreeData): string[] {
  if ("person" in a.subject) return [a.subject.person];
  if ("link" in a.subject) return [a.subject.link.childId];
  const id = a.subject.partnership;
  const p = tree.partnerships.find((x) => x.id === id);
  return p ? [p.a, p.b] : [];
}

/** Status problems of one accepted version, with the person to show each on. */
function factProblems(a: Assertion, tree: TreeData): [string, Issue][] {
  const values = { field: a.field };
  const issues: Issue[] = [];
  if (a.status === "contradicted")
    issues.push({ level: "mistake", code: "contradictedFact", values });
  if (a.status === "unresolved")
    issues.push({ level: "suggestion", code: "unresolvedFact", values });
  if (a.status === "hypothesis")
    issues.push({ level: "suggestion", code: "hypothesisFact", values });
  const problem = validateAssertion(a, tree.sources);
  if (problem === "oneChain")
    issues.push({ level: "mistake", code: "oneChain", values });
  else if (problem) issues.push({ level: "missing", code: "noSource", values });
  return owners(a, tree).flatMap((id) =>
    issues.map((i) => [id, i] as [string, Issue]),
  );
}
