import assert from "node:assert/strict";
const f = await import("../src/lib/facts.ts");

// How a version got in.
assert.equal(f.entryMethod(undefined), "manual");
assert.equal(f.entryMethod({}), "manual");
assert.equal(f.entryMethod({ importId: "i" }), "file");
assert.equal(f.entryMethod({ importId: "i", caseId: "orlovy" }), "package");

// Links lead outside: only web addresses are clickable.
assert.ok(f.isHttpUrl("https://example.org/a"));
assert.ok(!f.isHttpUrl("javascript:alert(1)"));
assert.ok(!f.isHttpUrl("orlovy"));

// Value keys.
assert.equal(f.factValueKey({ year: 1895 }), f.factValueKey({ year: 1895, original: "ABT 1895" }));
assert.notEqual(f.factValueKey({ year: 1895 }), f.factValueKey({ year: 1895, approx: true }));
assert.equal(f.factValueKey(" Tver "), "Tver");
assert.equal(f.factValueKey(null), "");

// Rules of a status with sources made in the form.
const tree = [{ id: "s1", title: "Metric", kind: "archive", chain: "a" }];
const draft = (ref, kind, chain, role = "supports") => ({
  ref,
  title: ref,
  kind,
  role,
  ...(ref.startsWith("new:") ? { source: { title: ref, kind, chain } } : {}),
});
assert.equal(f.statusProblem("unassessed", [], [], tree), null);
assert.equal(f.statusProblem("single-source", [], [], tree), "noSource");
assert.equal(f.statusProblem("single-source", [], [draft("s1", "archive")], tree), null);
assert.equal(f.statusProblem("corroborated", [], [draft("s1", "archive")], tree), "oneChain");
assert.equal(
  f.statusProblem("corroborated", [], [draft("s1", "archive"), draft("new:1", "database", "b")], tree),
  null,
);
// Two copies of one record are one chain.
assert.equal(
  f.statusProblem("corroborated", [], [draft("s1", "archive"), draft("new:1", "archive", "a")], tree),
  "oneChain",
);
// A source that contradicts is not support.
assert.equal(f.statusProblem("single-source", [], [draft("s1", "archive", undefined, "contradicts")], tree), "noSource");
assert.equal(f.statusProblem("family-testimony", [], [draft("s1", "archive")], tree), "noFamilySource");
assert.equal(f.statusProblem("family-testimony", [], [draft("new:1", "family")], tree), null);

// The source form.
assert.deepEqual(f.checkSourceForm({ title: "x", kind: "archive" }), {});
assert.equal(f.checkSourceForm({ title: " ", kind: "archive" }).title, "required");
assert.equal(f.checkSourceForm({ title: "x", kind: "archive", url: "ftp://a" }).url, "invalid");
assert.equal(
  f.checkSourceForm({ title: "x", kind: "archive", accessedOn: "2999-01-01" }, new Date(2026, 0, 1)).accessedOn,
  "future",
);
assert.equal(f.checkSourceForm({ title: "x", kind: "archive", accessedOn: "2020-02-31" }).accessedOn, "invalid");
assert.equal(
  f.checkSourceForm({ title: "x", kind: "family", informantIsName: true, informantName: " " }).informantName,
  "required",
);

// What goes to set_assertion.
const change = {
  field: "birth",
  value: { year: 1895 },
  status: "single-source",
  rationale: "  ",
  sources: [f.citationOf(draft("new:1", "archive", "a"))],
};
const input = f.changeInput("tree", { person: "p" }, change);
assert.equal(input.rationale, null);
assert.equal(input.accepted, true);
assert.equal(input.sources.length, 1);
assert.deepEqual(f.changeInput("t", { person: "p" }, { ...change, sources: [] }).sources, undefined);
assert.deepEqual(f.changeInput("t", { person: "p" }, { ...change, sources: [], versionId: "v" }).sources, []);

// History from change_log.
const row = (id, action, extra = {}) => ({
  id,
  table: "people",
  rowId: "p",
  action,
  changedAt: `2027-03-${10 + id}T10:00:00Z`,
  userId: `u${id}`,
  ...extra,
});
const log = [
  row(1, "insert", { newRow: { birth_date: null } }),
  row(2, "update", { oldRow: { birth_date: null, surname: "A" }, newRow: { birth_date: "1895-01-01", surname: "A" } }),
  row(3, "update", { oldRow: { surname: "A" }, newRow: { surname: "B" } }),
];
assert.equal(f.authorFromLog(log, "birth").userId, "u2");
assert.equal(f.authorFromLog(log, "surname").userId, "u3");
assert.equal(f.authorFromLog(log, "givenName").userId, "u1");
assert.equal(f.authorFromLog([], "birth"), undefined);

const vlog = [
  { id: 1, table: "assertions", rowId: "v", action: "insert", changedAt: "a", userId: "u", newRow: { status: "unassessed", is_accepted: true } },
  { id: 2, table: "assertions", rowId: "v", action: "update", changedAt: "b", importId: "i", oldRow: { status: "unassessed", is_accepted: true }, newRow: { status: "single-source", is_accepted: true } },
  { id: 3, table: "assertions", rowId: "v", action: "update", changedAt: "c", oldRow: { status: "x", is_accepted: true }, newRow: { status: "x", is_accepted: false } },
  { id: 4, table: "assertions", rowId: "other", action: "insert", changedAt: "d", newRow: {} },
];
const lines = f.historyLines(vlog, ["v"]);
assert.deepEqual(lines.map((l) => l.kind), ["edited", "status", "created"]);
assert.equal(lines[1].importId, "i");
assert.equal(lines[1].status, "single-source");

console.log("all facts tests passed");
