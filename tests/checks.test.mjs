import assert from "node:assert/strict";
const { findIssues } = await import("../src/lib/checks.ts");
const { buildRelations } = await import("../src/lib/layout.ts");

const person = (id, givenName, surname, gender, birth, death, more = {}) => ({
  id,
  givenName,
  surname,
  gender,
  living: death === undefined,
  ...(birth ? { birth: { year: birth } } : {}),
  ...(death ? { death: { year: death } } : {}),
  ...more,
});
const link = (childId, parentId) => ({ childId, parentId, kind: "biological" });
const tree = {
  people: [
    person("father", "Иван", "Орлов", "male", 1950, 1980),
    person("mother", "Мария", "Орлова", "female", 1952),
    person("ok", "Пётр", "Орлов", "male", 1975, undefined, {
      patronymic: "Иванович",
    }),
    person("late", "Олег", "Орлов", "male", 1985, undefined, {
      patronymic: "Петрович",
    }),
    person("early", "Анна", "Орлова", "female", 1955),
    person("ghost", "", "", "unknown", undefined, undefined, { living: false }),
    person("old", "Вера", "Белова", "female", 1890),
    person("back", "Нина", "Белова", "female", 1950, 1940),
    person("twin", "Нина", "Белова", "female", 1950),
  ],
  parentLinks: [
    link("ok", "father"),
    link("ok", "mother"),
    link("late", "father"),
    link("early", "mother"),
  ],
  partnerships: [{ id: "m", a: "father", b: "mother", kind: "married" }],
};
const issues = findIssues(tree, buildRelations(tree), 2026);
const codes = (id) => (issues.get(id) ?? []).map((i) => i.code).sort();

assert.deepEqual(codes("ok"), []);
assert.deepEqual(codes("father"), []);
assert.deepEqual(codes("late"), [
  "bornAfterParentDeath",
  "checkPatronymic",
  "oneParent",
]);
assert.equal(
  issues.get("late").find((i) => i.code === "checkPatronymic").values.value,
  "Иванович",
);
assert.deepEqual(codes("early"), ["oneParent", "parentTooYoung"]);
assert.deepEqual(codes("ghost"), [
  "noBirth",
  "noDeath",
  "noGender",
  "noName",
  "noRelatives",
  "noSurname",
]);
assert.deepEqual(codes("old"), ["noRelatives", "tooOld"]);
assert.deepEqual(codes("back"), [
  "deathBeforeBirth",
  "noRelatives",
  "possibleDuplicate",
]);
assert.deepEqual(codes("twin"), ["noRelatives", "possibleDuplicate"]);
console.log("all check tests passed");

// Statuses
{
  const as = (id, subject, field, status, sources = []) => ({
    id, subject, field, value: null, status, accepted: true, sources,
  });
  const src = (id, kind = "archive", chain) => ({ id, title: id, kind, ...(chain ? { chain } : {}) });
  const t = {
    people: [person("a", "A", "B", "male", 1900, 1950), person("b", "C", "D", "male", 1900, 1950), person("c", "E", "F", "male", 1900, 1950), person("d", "G", "H", "male", 1900, 1950)],
    parentLinks: [],
    partnerships: [],
    sources: [src("s1", "archive", "x"), src("s2", "archive", "x")],
    assertions: [
      as("1", { person: "a" }, "birth", "contradicted"),
      as("2", { person: "b" }, "birth", "corroborated", [{ sourceId: "s1", role: "supports" }, { sourceId: "s2", role: "supports" }]),
      as("3", { person: "c" }, "birth", "single-source"),
      as("4", { person: "d" }, "birth", "unresolved"),
      as("5", { person: "d" }, "death", "hypothesis"),
    ],
  };
  const found = findIssues(t, buildRelations(t), 2026);
  const has = (id, code, level) => assert.ok(found.get(id)?.some((i) => i.code === code && i.level === level), `${id} ${code}`);
  has("a", "contradictedFact", "mistake");
  has("b", "oneChain", "mistake");
  has("c", "noSource", "missing");
  has("d", "unresolvedFact", "suggestion");
  has("d", "hypothesisFact", "suggestion");
}
