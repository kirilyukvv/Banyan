import assert from "node:assert/strict";
const { readImport } = await import("../src/lib/import.ts");
const M = await import("../src/lib/import-merge.ts");
const R = await import("../src/lib/import-report.ts");
import { readFileSync } from "node:fs";

const csv = readFileSync(
  new URL("../public/samples/banyan-sample.csv", import.meta.url),
  "utf8",
);
const r = readImport("a.csv", csv, { currentYear: 2027 });
assert.ok(r.ok);
const empty = { people: [], parentLinks: [], partnerships: [] };
const matches = M.matchPeople(r.package, empty, {});
const preview = M.buildPreview(r.package, empty, matches, {});
assert.ok(M.canApply(preview));

const text = (c, side) =>
  (side === "tree" ? c.tree?.value : c.pkg?.value) ? "v" : undefined;
const data = R.reportOfPreview(
  preview,
  { fileName: "a.csv", format: "csv", author: "Anna" },
  text,
);
const totals = R.outcomeTotals(data.items);
assert.equal(
  totals.added,
  preview.counters.newPerson +
    preview.counters.newLink +
    preview.counters.newFact,
);
assert.equal(totals.skipped, 0);

// Skipped people stay in the report and a candidate is listed apart.
const stored = R.readStoredReport(
  JSON.parse(
    JSON.stringify({
      ...data,
      skippedPeople: [
        { ref: "c1", name: "Candidate One", reason: "candidate" },
        { ref: "x", name: "X", reason: "weird" },
      ],
      warnings: [{ code: "livingPerson", refs: ["a", "b"] }],
      bogus: 1,
    }),
  ),
  { fileName: "a.csv" },
);
assert.equal(stored.skippedPeople.length, 2);
assert.equal(stored.skippedPeople[1].reason, "choice");
assert.deepEqual(stored.warnings, [{ code: "livingPerson", n: 2 }]);

// A stored report of any shape is read without throwing.
for (const junk of [
  null,
  undefined,
  5,
  "x",
  [],
  { items: [1, null, { k: "nope" }], counters: { newPerson: "3" } },
]) {
  const d = R.readStoredReport(junk);
  assert.equal(d.items.length, 0);
  assert.equal(d.unchanged, 0);
}

// Outcomes.
assert.equal(R.outcomeOf({ kind: "newPerson", decision: "accept" }), "added");
assert.equal(
  R.outcomeOf({ kind: "valueConflict", decision: "accept" }),
  "updated",
);
assert.equal(R.outcomeOf({ kind: "valueConflict", decision: "keep" }), "kept");
assert.equal(R.outcomeOf({ kind: "valueConflict", decision: null }), "skipped");

// The text report names every section and the candidates left out.
const L = {
  title: "Report",
  file: "File",
  research: "Research",
  author: "Author",
  date: "Date",
  format: "Format",
  people: "People",
  peopleLine: "{matched}/{created}/{skipped}",
  unchanged: "Unchanged",
  dropped: "{facts} {links}",
  sections: {
    added: "Added",
    updated: "Updated",
    kept: "Kept",
    skipped: "Skipped",
    candidates: "Candidates",
    warnings: "Warnings",
  },
  none: "none",
  kind: (k) => k,
  field: (f) => f,
  reason: { choice: "c", default: "d", deleted: "x" },
  skippedPerson: { candidate: "cand", deleted: "del", choice: "ch" },
  warning: (c, n) => `${c} ${n}`,
  inTree: "tree",
  inFile: "file",
  truncated: (n) => `+${n}`,
  versionsRemoved: (n) => `rm ${n}`,
};
const out = R.renderReport(stored, L);
assert.match(out, /## Candidates \(1\)/);
assert.match(out, /- Candidate One/);
assert.match(out, /livingPerson 2/);

// Large previews are cut and the cut is counted.
const many = {
  ...preview,
  changes: Array.from({ length: R.MAX_REPORT_ITEMS + 7 }, (_, i) => ({
    key: "k" + i,
    kind: "newFact",
    personName: "P" + i,
    field: "birth",
    decision: "accept",
    defaultDecision: "accept",
  })),
};
const cut = R.reportItems(many, () => undefined);
assert.equal(cut.items.length, R.MAX_REPORT_ITEMS);
assert.equal(cut.itemsTruncated, 7);
console.log("import-report ok");
