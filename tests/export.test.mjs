import assert from "node:assert/strict";
const { exportJson } = await import("../src/lib/export.ts");
const { parseImport } = await import("../src/lib/import.ts");

// What is exported can be imported again without loss.
const tree = {
  people: [
    { id: "a", givenName: "Иван", patronymic: "Петрович", surname: "Орлов", gender: "male", birth: { year: 1895, month: 3, day: 12, original: "@#DJULIAN@ 12 MAR 1895" }, death: { year: 1943, approx: true, original: "BET 1943 AND 1945" }, birthPlace: "Тверь", living: false, notes: "Плотник" },
    { id: "b", givenName: "Мария", surname: "Орлова", maidenName: "Белова", gender: "female", birth: { year: 1962, month: 4, day: 16 }, residence: { name: "Алматы, Казахстан", lat: 43.25, lng: 76.93 }, living: true },
    { id: "c", givenName: "Пётр", surname: "Орлов", gender: "unknown", living: true },
  ],
  parentLinks: [{ childId: "b", parentId: "a", kind: "adoptive" }],
  partnerships: [
    { id: "p", a: "a", b: "c", kind: "partners", start: { year: 1920, approx: true, original: "BEF 1920" } },
    { id: "q", a: "a", b: "b", kind: "married", ended: true },
  ],
};
const result = parseImport("tree.json", exportJson(tree), 2026);
assert.equal(result.ok, true);
const { data } = result;
const plain = (o) => JSON.parse(JSON.stringify(o));
assert.deepEqual(
  plain(data.people.map(({ ref, ...p }) => ({ id: ref, ...p }))),
  plain(tree.people),
);
assert.deepEqual(plain(data.parentLinks), [{ child: "b", parent: "a", kind: "adoptive" }]);
assert.deepEqual(plain(data.partnerships), [
  { a: "a", b: "c", kind: "partners", start: { year: 1920, approx: true, original: "BEF 1920" } },
  { a: "a", b: "b", kind: "married", ended: true },
]);
console.log("all export tests passed");
