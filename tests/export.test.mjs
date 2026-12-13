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

// Reliability data, meta and authors; never an email address.
const rich = {
  ...tree,
  people: [{ ...tree.people[0], deathPlace: "Москва", updatedAt: "2027-03-01T10:00:00Z" }, ...tree.people.slice(1)],
  memberNames: { u1: "ivan@example.com", u2: "Мария О." },
  sources: [{ id: "s1", title: "Метрическая книга", kind: "archive", createdBy: "u2", origin: { importId: "i1", caseId: "c1", ref: "A-1" } }],
  assertions: [
    { id: "x1", subject: { person: "a" }, field: "birth", value: { year: 1895 }, status: "single-source", accepted: true, createdBy: "u1", sources: [{ sourceId: "s1", role: "supports", quote: "родился" }] },
    { id: "x2", subject: { link: { childId: "b", parentId: "a" } }, field: "link", value: null, status: "hypothesis", accepted: true, createdBy: "u2", origin: { importId: "i2" }, sources: [] },
    { id: "x3", subject: { partnership: "p" }, field: "link", value: null, status: "unassessed", accepted: true, authorName: "Пётр", origin: { importId: "i1", caseId: "c1", ref: "F-3" }, sources: [] },
  ],
};
const text = exportJson(rich, { treeId: "t1", treeName: "Орловы", exportedAt: "2027-04-01T00:00:00Z" });
assert.ok(!/[\w.]+@[\w.]+\.\w+/.test(text), "no email in export");
assert.ok(!text.includes("u1") && !text.includes("u2"), "no user ids");
const out = JSON.parse(text);
assert.deepEqual(out.meta, { format: "banyan", version: 2, treeId: "t1", treeName: "Орловы", exportedAt: "2027-04-01T00:00:00Z" });
assert.equal(out.people[0].deathPlace, "Москва");
assert.equal(out.people[0].updatedAt, "2027-03-01T10:00:00Z");
assert.equal(out.partnerships[0].id, "p");
assert.deepEqual(out.assertions.map((a) => [a.entryMethod, a.authorName]), [["manual", "ivan"], ["file", "Мария О."], ["package", "Пётр"]]);
assert.deepEqual(out.assertions[1].subject, { link: { child: "b", parent: "a" } });
assert.equal(out.sources[0].entryMethod, "package");
assert.equal(out.sources[0].authorName, "Мария О.");
// Unknown keys (meta, sources, assertions, ...) are skipped by the importer.
const again = parseImport("tree.json", text, 2026);
assert.equal(again.ok, true);
assert.equal(again.data.people.length, 3);
assert.equal(again.data.partnerships.length, 2);
// An old export keeps its shape: the tree without reliability data.
const old = JSON.parse(exportJson(tree));
assert.deepEqual(old.sources, []);
assert.deepEqual(old.assertions, []);
console.log("all export tests passed");
