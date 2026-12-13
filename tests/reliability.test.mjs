import assert from "node:assert/strict";
const r = await import("../src/lib/reliability.ts");
const { findIssues } = await import("../src/lib/checks.ts");
const { buildRelations, layoutTimeline } = await import("../src/lib/layout.ts");
const { sampleTree } = await import("../src/lib/sample-data.ts");

// Scale
assert.deepEqual(r.STATUS_SCALE, ["corroborated", "single-source", "family-testimony", "unassessed", "hypothesis"]);
assert.ok(r.statusRank("corroborated") < r.statusRank("hypothesis"));
assert.ok(r.isAttention("contradicted") && r.isAttention("unresolved"));
assert.ok(!r.isAttention("hypothesis"));

const person = (id, more = {}) => ({ id, givenName: id, surname: "X", gender: "male", living: false, ...more });
const src = (id, kind = "archive", chain) => ({ id, title: id, kind, ...(chain ? { chain } : {}) });
const sup = (sourceId, role = "supports") => ({ sourceId, role });
const as = (id, subject, field, status, sources = [], accepted = true) => ({
  id, subject, field, value: null, status, accepted, sources,
});

// Chains
const sources = [src("a", "archive", "c1"), src("b", "archive", "c1"), src("c"), src("d"), src("f", "family")];
assert.equal(r.countChains([sup("a"), sup("b")], sources), 1);
assert.equal(r.countChains([sup("a"), sup("c")], sources), 2);
assert.equal(r.countChains([sup("c"), sup("d")], sources), 2);
assert.equal(r.countChains([sup("c"), sup("d", "contradicts")], sources), 1);
assert.equal(r.countChains([sup("zzz")], sources), 0);

// Validation
assert.equal(r.validateStatus("unassessed", [], sources), null);
assert.equal(r.validateStatus("hypothesis", [], sources), null);
assert.equal(r.validateStatus("single-source", [], sources), "noSource");
assert.equal(r.validateStatus("single-source", [sup("a")], sources), null);
assert.equal(r.validateStatus("corroborated", [sup("a"), sup("b")], sources), "oneChain");
assert.equal(r.validateStatus("corroborated", [sup("a"), sup("c")], sources), null);
assert.equal(r.validateStatus("corroborated", [], sources), "noSource");
assert.equal(r.validateStatus("family-testimony", [sup("a")], sources), "noFamilySource");
assert.equal(r.validateStatus("family-testimony", [sup("f")], sources), null);

// Lookup and summary
const tree = {
  people: [person("p", { birth: { year: 1900 }, death: { year: 1950 } }), person("q"), person("child", { birth: { year: 1930 } })],
  parentLinks: [{ childId: "child", parentId: "p", kind: "biological" }],
  partnerships: [],
  sources,
  assertions: [
    as("1", { person: "p" }, "birth", "corroborated", [sup("a"), sup("c")]),
    as("2", { person: "p" }, "birth", "single-source", [sup("a")], false),
    as("3", { person: "p" }, "death", "contradicted", [sup("c", "contradicts")]),
    as("4", { person: "q" }, "other", "hypothesis"),
    as("5", { link: { childId: "child", parentId: "p" } }, "link", "corroborated", [sup("a"), sup("c")]),
  ],
};
assert.equal(r.acceptedAssertion(tree, { person: "p" }, "birth").id, "1");
assert.equal(r.statusOf(tree, { person: "p" }, "birth"), "corroborated");
assert.equal(r.statusOf(tree, { person: "p" }, "deathPlace"), "unassessed");
assert.equal(r.versionsOf(tree, { person: "p" }, "birth").length, 2);
assert.deepEqual(r.personSummary("p", tree), { status: "corroborated", attention: ["contradicted"] });
// q has no filled fields except a name, which is unassessed; the hypothesis wins nothing
assert.deepEqual(r.personSummary("q", tree), { status: "unassessed", attention: ["hypothesis"] });
// Links do not count: child's summary stays unassessed
assert.deepEqual(r.personSummary("child", tree), { status: "unassessed", attention: [] });
assert.deepEqual(r.personSummary("nobody", tree), { status: "unassessed", attention: [] });
const counts = r.summaryCounts(tree);
assert.equal(counts.corroborated, 1);
assert.equal(counts.contradicted, 1);
assert.equal(counts.hypothesis, 1);
assert.equal(counts.unassessed, 2);
assert.equal(counts.unresolved, 0);

// No assertions: everything unassessed
const plain = { people: [person("a", { birth: { year: 1900 } })], parentLinks: [], partnerships: [] };
assert.equal(r.personSummary("a", plain).status, "unassessed");
assert.equal(r.statusOf(plain, { person: "a" }, "birth"), "unassessed");

// Compatibility: dates
const d = (year, month, day, approx) => ({ year, ...(month ? { month } : {}), ...(day ? { day } : {}), ...(approx ? { approx } : {}) });
const vc = r.valuesCompatible;
assert.equal(vc("birth", d(1895), d(1895)), "same");
assert.equal(vc("birth", d(1895), d(1895, 2)), "refines");
assert.equal(vc("birth", d(1895, 2), d(1895, 2, 18)), "refines");
assert.equal(vc("birth", d(1895, 2, 18), d(1895, 2)), "same");
assert.equal(vc("birth", d(1895, 2, 18), d(1895, 2, 19)), "conflict");
assert.equal(vc("birth", d(1895, 2), d(1895, 3)), "conflict");
assert.equal(vc("birth", d(1895), d(1896)), "conflict");
assert.equal(vc("birth", d(1895, undefined, undefined, true), d(1895, 2, 18)), "refines");
assert.equal(vc("birth", d(1895, undefined, undefined, true), d(1897, 2, 18)), "refines");
assert.equal(vc("birth", d(1895, undefined, undefined, true), d(1898, 2, 18)), "conflict");
assert.equal(vc("death", undefined, d(1900)), "refines");
// places
assert.equal(vc("birthPlace", "Тверь", "Тверь, Россия"), "refines");
assert.equal(vc("birthPlace", "Tver", "Tver, Russia"), "refines");
assert.equal(vc("birthPlace", "Tver, Russia", "Tver"), "conflict");
assert.equal(vc("birthPlace", "Тверь", "Тула"), "conflict");
assert.equal(vc("birthPlace", "Tver", "tver"), "same");
assert.equal(vc("birthPlace", "Rig", "Riga"), "conflict");
// names
assert.equal(vc("givenName", "Фёдор", "федор"), "same");
assert.equal(vc("surname", "Орлов", " ОРЛОВ "), "same");
assert.equal(vc("patronymic", "", "Иванович"), "refines");
assert.equal(vc("surname", "Орлов", "Орлова"), "conflict");
assert.equal(vc("surname", "Орлов", ""), "same");

// Hypothesis links are left out of relations, layout and checks
const hyp = {
  people: [person("dad", { birth: { year: 1900 } }), person("kid"), person("mum", { birth: { year: 1905 } })],
  parentLinks: [
    { childId: "kid", parentId: "dad", kind: "biological" },
    { childId: "kid", parentId: "mum", kind: "biological" },
    { childId: "kid", parentId: "dad2", kind: "biological" },
  ],
  partnerships: [],
  assertions: [as("h", { link: { childId: "kid", parentId: "mum" } }, "link", "hypothesis")],
};
assert.ok(r.isHypothesisLink(hyp, hyp.parentLinks[1]));
assert.ok(!r.isHypothesisLink(hyp, hyp.parentLinks[0]));
const rel = buildRelations(hyp);
assert.deepEqual(rel.parents.get("kid"), ["dad"]);
assert.ok(rel.hypothesisLinks.has("kid>mum"));
assert.equal(layoutTimeline(hyp, 2026).byId.get("kid").start, 1925);
const three = { ...hyp, people: [...hyp.people, person("dad2")], parentLinks: [...hyp.parentLinks.slice(0, 2), { childId: "kid", parentId: "dad2", kind: "biological" }] };
// kid has 3 biological parent links, one a hypothesis: not too many
assert.ok(!(findIssues(three, buildRelations(three), 2026).get("kid") ?? []).some((i) => i.code === "tooManyParents"));
const plainThree = { ...three, assertions: [] };
assert.ok(findIssues(plainThree, buildRelations(plainThree), 2026).get("kid").some((i) => i.code === "tooManyParents"));

// Sample family
for (const locale of ["en", "ru"]) {
  const s = sampleTree(locale);
  const rel = buildRelations(s);
  assert.ok(rel.hypothesisLinks.has("pyotr>maria"));
  const issues = findIssues(s, rel, 2026);
  assert.ok(issues.get("anna").some((i) => i.code === "contradictedFact"));
  assert.ok(!Array.from(issues.values()).flat().some((i) => i.code === "oneChain" || i.code === "noSource"));
  assert.equal(r.personSummary("ivan", s).status, "corroborated");
  assert.equal(r.personSummary("elena", s).status, "family-testimony");
  assert.ok(r.personSummary("anna", s).attention.includes("contradicted"));
  assert.ok(Object.keys(s.memberNames).length > 0);
}
console.log("all reliability tests passed");
