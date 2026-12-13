// Regression tests found while reviewing the reliability and import logic.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const { readImport } = await import("../src/lib/import.ts");
const { exportJson } = await import("../src/lib/export.ts");
const { sampleTree } = await import("../src/lib/sample-data.ts");
const M = await import("../src/lib/import-merge.ts");
const { matchPeople, buildPreview, toApplyPayload, canApply } = M;
const Y = 2027;
const sample = JSON.parse(
  readFileSync(new URL("../public/samples/banyan-research-sample.json", import.meta.url), "utf8"),
);
const id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const pkgOf = (obj) => {
  const r = readImport("p.json", JSON.stringify(obj), { currentYear: Y, openTreeId: sample.base.treeId });
  assert.ok(r.ok);
  return r.package;
};
const baseTree = () => ({
  people: [
    { id: id(1), givenName: "Иван", patronymic: "Петрович", surname: "Орлов", gender: "male", birth: { year: 1895, approx: true }, living: false },
    { id: id(2), givenName: "Мария", patronymic: "Степановна", surname: "Орлова", gender: "female", birth: { year: 1899 }, living: false },
    { id: id(3), givenName: "Николай", patronymic: "Иванович", surname: "Орлов", gender: "male", death: { year: 1995 }, living: false },
  ],
  parentLinks: [
    { childId: id(3), parentId: id(1), kind: "biological" },
    { childId: id(3), parentId: id(2), kind: "biological" },
  ],
  partnerships: [],
});

// The whole demonstration tree, exported and imported into itself: no changes,
// every person matched by id, and a hypothesis link stays a hypothesis.
for (const locale of ["ru", "en"]) {
  const tree = sampleTree(locale);
  for (const p of tree.people) p.updatedAt = "2027-01-01T00:00:00Z";
  const text = exportJson(tree, { treeId: "T", treeName: "x", exportedAt: "2027-03-01T00:00:00Z" });
  const r = readImport("t.json", text, { currentYear: Y, openTreeId: "T" });
  assert.ok(r.ok);
  const link = r.package.links.find((l) => l.type === "parent" && l.child === "pyotr" && l.parent === "maria");
  assert.equal(link.status, "hypothesis", "the status of an exported link is read");
  const matches = matchPeople(r.package, tree);
  assert.ok(matches.every((m) => m.resolution?.kind === "matched" && m.resolution.how === "id"));
  const preview = buildPreview(r.package, tree, matches);
  assert.deepEqual(preview.changes.map((c) => [c.key, c.kind]), [], locale);
  assert.ok(preview.noChanges);
}

// A "skip" of a change that would go in by default is remembered, too.
{
  const pkg = pkgOf(sample);
  const tree = baseTree();
  const matches = matchPeople(pkg, tree);
  const d = { changes: { "fact:F3": "skip", "fact:F1": "skip" } };
  const first = buildPreview(pkg, tree, matches, d);
  assert.equal(first.changes.find((c) => c.key === "fact:F1").decision, "skip");
  const payload = toApplyPayload(pkg, first, d);
  const remembered = payload.decisions.find((r) => r.ref === "F1");
  assert.equal(remembered?.decision, "skip");
  const again = buildPreview(pkg, tree, matches, { remembered: payload.decisions });
  const f1 = again.changes.find((c) => c.key === "fact:F1");
  assert.equal(f1.decision, "skip");
  assert.ok(f1.flags.remembered);
  assert.ok(canApply(again));
  // a different value in the file is a new question
  const changed = JSON.parse(JSON.stringify(sample));
  changed.facts.find((f) => f.ref === "F1").value = "1895-02-19";
  const third = buildPreview(pkgOf(changed), tree, matches, { remembered: payload.decisions });
  assert.equal(third.changes.find((c) => c.key === "fact:F1").decision, "accept");
}

// One name part with a status must not lift the other parts on re-import.
{
  const tree = baseTree();
  tree.sources = [
    { id: "s1", title: "A", kind: "archive", chain: "a" },
    { id: "s2", title: "B", kind: "archive", chain: "b" },
  ];
  tree.assertions = [
    {
      id: "n1", subject: { person: id(1) }, field: "surname", value: "Орлов", status: "corroborated",
      accepted: true, createdAt: "2027-01-01T00:00:00Z",
      sources: [{ sourceId: "s1", role: "supports" }, { sourceId: "s2", role: "supports" }],
    },
    {
      id: "n2", subject: { person: id(1) }, field: "patronymic", value: "Петрович", status: "hypothesis",
      accepted: true, createdAt: "2027-01-01T00:00:00Z", sources: [],
    },
  ];
  const text = exportJson(tree, { treeId: "T", exportedAt: "2027-03-01T00:00:00Z" });
  const r = readImport("t.json", text, { currentYear: Y, openTreeId: "T" });
  const preview = buildPreview(r.package, tree, matchPeople(r.package, tree));
  assert.deepEqual(preview.changes.map((c) => [c.key, c.kind]), []);
  // into an empty tree the parts keep their own statuses
  const empty = { people: [], parentLinks: [], partnerships: [] };
  const fresh = buildPreview(r.package, empty, matchPeople(r.package, empty));
  const payload = toApplyPayload(r.package, fresh);
  const surname = payload.package.facts.find((f) => f.field === "surname");
  const given = payload.package.facts.find((f) => f.field === "givenName");
  assert.equal(surname.status, "corroborated");
  assert.equal(given, undefined);
}

console.log("review-logic ok");
