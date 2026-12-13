import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const { readImport, decodeText } = await import("../src/lib/import.ts");
const M = await import("../src/lib/import-merge.ts");
const {
  matchPeople, buildPreview, canApply, toApplyPayload, confirmSuggestions,
  allNewChoices, applyToAll, hashValue, pendingMatches,
} = M;
const Y = 2027;
const sampleText = readFileSync(new URL("../public/samples/banyan-research-sample.json", import.meta.url), "utf8");
const sample = JSON.parse(sampleText);
const sampleFile = (name) =>
  decodeText(new Uint8Array(readFileSync(new URL("../public/samples/" + name, import.meta.url))));
const TREE_ID = sample.base.treeId;
const id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const clone = (o) => JSON.parse(JSON.stringify(o));
const pkgOf = (obj, opts = {}) => {
  const r = readImport("p.json", typeof obj === "string" ? obj : JSON.stringify(obj), { currentYear: Y, openTreeId: TREE_ID, ...opts });
  assert.ok(r.ok, JSON.stringify(r));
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
const run = (pkg, tree, choices = {}, decisions = {}) => {
  const matches = matchPeople(pkg, tree, choices);
  const preview = buildPreview(pkg, tree, matches, decisions);
  return { matches, preview };
};
const change = (preview, key) => preview.changes.find((c) => c.key === key);

// ---------------------------------------------------------------------------
// A small stand-in for apply_import, to test what a second import sees.
// ---------------------------------------------------------------------------
let seq = 0;
function simulate(tree, payload, importId = "imp" + ++seq) {
  const t = clone(tree);
  t.assertions ??= [];
  t.sources ??= [];
  const pkg = payload.package;
  const caseId = pkg.case?.id;
  const time = () => new Date(Date.UTC(2027, 5, 1, 0, ++seq)).toISOString();
  const origin = (ref) => ({ importId, ...(caseId ? { caseId } : {}), ref });
  const nid = (p) => `${p}${++seq}`;
  const refs = { people: {}, sources: {}, links: {} };

  for (const s of pkg.sources ?? []) {
    if (s.match) { refs.sources[s.ref] = s.match; continue; }
    const have = caseId && t.sources.find((x) => x.origin?.caseId === caseId && x.origin.ref === s.ref);
    if (have) { refs.sources[s.ref] = have.id; continue; }
    const src = { id: nid("src"), ...s, origin: origin(s.ref) };
    delete src.ref;
    delete src.match;
    t.sources.push(src);
    refs.sources[s.ref] = src.id;
  }
  for (const p of pkg.people ?? []) {
    if (p.match) { refs.people[p.ref] = p.match; if (p.set) Object.assign(t.people.find((x) => x.id === p.match), p.set); continue; }
    const have = caseId && t.people.find((x) => x.origin?.caseId === caseId && x.origin.ref === p.ref);
    if (have) { refs.people[p.ref] = have.id; continue; }
    const person = { id: nid("per"), gender: "unknown", living: false, givenName: "", surname: "", ...p.create, origin: origin(p.ref) };
    t.people.push(person);
    refs.people[p.ref] = person.id;
  }
  const mkAssertion = (subject, field, value, extra = {}) => {
    const a = { id: nid("as"), subject, field, value, status: "unassessed", accepted: true, sources: [], createdAt: time(), ...extra };
    t.assertions.push(a);
    return a;
  };
  const srcLinks = (list = []) => list.map((s) => ({ sourceId: refs.sources[s.source], role: s.role ?? "supports" }));
  const acceptedOf = (subject, field) =>
    t.assertions.find((a) => a.accepted && a.field === field && JSON.stringify(a.subject) === JSON.stringify(subject));
  for (const l of pkg.links ?? []) {
    if (l.action === "skip") continue;
    if (l.type === "parent") {
      const childId = refs.people[l.child], parentId = refs.people[l.parent];
      const subject = { link: { childId, parentId } };
      if (l.action === "add") {
        t.parentLinks.push({ childId, parentId, kind: l.kind, id: nid("pl"), origin: origin(l.ref) });
        if (l.status || l.sources?.length) mkAssertion(subject, "link", null, { status: l.status ?? "unassessed", sources: srcLinks(l.sources), origin: origin(l.ref) });
      } else {
        let a = acceptedOf(subject, "link");
        if (!a) a = mkAssertion(subject, "link", null);
        if (l.status) a.status = l.status;
        if (l.sources) a.sources = srcLinks(l.sources);
        if (l.action === "update" || !a.origin) a.origin = origin(l.ref);
      }
    } else {
      let ps = l.partnership && t.partnerships.find((x) => x.id === l.partnership);
      if (l.action === "add") {
        ps = { id: nid("ps"), a: refs.people[l.a], b: refs.people[l.b], kind: l.kind, start: l.start, end: l.end, origin: origin(l.ref) };
        t.partnerships.push(ps);
      }
      const subject = { partnership: ps.id };
      if (l.status || l.sources?.length) {
        let a = acceptedOf(subject, "link");
        if (!a) a = mkAssertion(subject, "link", null, { origin: origin(l.ref) });
        if (l.status) a.status = l.status;
        if (l.sources) a.sources = srcLinks(l.sources);
      }
    }
  }
  for (const f of pkg.facts ?? []) {
    if (f.action === "skip") continue;
    const subject = f.person ? { person: refs.people[f.person] } : { partnership: f.partnership };
    const owner = f.person ? t.people.find((p) => p.id === subject.person) : t.partnerships.find((p) => p.id === subject.partnership);
    const col = f.field === "start" || f.field === "end" ? owner[f.field] : owner[f.field];
    if (f.action === "accept" || f.action === "version") {
      const extra = { status: f.status ?? "unassessed", rationale: f.rationale, confidence: f.confidence, asWritten: f.asWritten, sources: srcLinks(f.sources), origin: origin(f.ref) };
      if (f.action === "version") { mkAssertion(subject, f.field, f.value, { ...extra, accepted: false }); continue; }
      const prev = f.field === "other" ? undefined : acceptedOf(subject, f.field);
      if (prev) prev.accepted = false;
      else if (col !== undefined && col !== "" && f.field !== "other") mkAssertion(subject, f.field, col, { accepted: false, createdAt: undefined });
      mkAssertion(subject, f.field, f.value, extra);
      if (f.field !== "other") owner[f.field] = f.value;
    } else {
      let a = acceptedOf(subject, f.field);
      if (f.action === "update") a = t.assertions.find((x) => x.origin?.caseId === caseId && x.origin.ref === f.ref && x.field === f.field) ?? a;
      if (!a) a = mkAssertion(subject, f.field, col, { createdAt: undefined });
      if (f.status) a.status = f.status;
      if (f.rationale) a.rationale = f.rationale;
      if (f.sources) a.sources = srcLinks(f.sources);
      if (f.action === "update") a.origin = origin(f.ref);
    }
  }
  for (const id of pkg.removeVersions ?? []) t.assertions = t.assertions.filter((a) => a.id !== id);
  return t;
}

// ---------------------------------------------------------------------------
// The sample package against a small tree
// ---------------------------------------------------------------------------
{
  const pkg = pkgOf(sample);
  const tree = baseTree();
  const { matches, preview } = run(pkg, tree);
  assert.deepEqual(matches.map((m) => [m.ref, m.resolution.kind, m.resolution.how]), [
    ["P1", "matched", "id"], ["P2", "matched", "id"], ["P3", "matched", "id"],
    ["P4", "new", "kind"], ["P5", "skip", "candidate"],
  ]);
  assert.deepEqual(
    { ...preview.counters },
    { match: 1, newPerson: 1, newLink: 2, newFact: 4, refinement: 1, valueConflict: 1, linkConflict: 0, livingPerson: 0, deletedPerson: 0, statusOnly: 0 },
  );
  assert.deepEqual(preview.people, { matched: 3, created: 1, skipped: 1, pending: 0 });
  assert.equal(preview.droppedRecords.links, 1); // L1 names the candidate
  assert.deepEqual(preview.skippedPeople.map((s) => [s.ref, s.reason]), [["P5", "candidate"]]);

  // refinement: "about 1895" -> 18.02.1895
  const f1 = change(preview, "fact:F1");
  assert.equal(f1.kind, "refinement");
  assert.equal(f1.decision, "accept");
  assert.equal(f1.pkg.status, "single-source");
  assert.equal(f1.tree.status, "unassessed");
  assert.equal(f1.pkg.sources.length, 2);
  // hypothesis about a field: kept as a version, never accepted
  const f2 = change(preview, "fact:F2");
  assert.equal(f2.kind, "newFact");
  assert.ok(f2.flags.hypothesis);
  // conflict: 1899 vs 1901
  const f3 = change(preview, "fact:F3");
  assert.equal(f3.kind, "valueConflict");
  assert.equal(f3.decision, null);
  assert.deepEqual(f3.options, ["keep", "accept", "skip"]);
  assert.equal(f3.flags.treeChangedAfterExport, undefined); // baseValue 1899 = tree
  assert.equal(change(preview, "fact:F5").kind, "match");
  assert.equal(change(preview, "fact:F6").flags.needsPlace, true);
  assert.equal(change(preview, "link:L3").kind, "newLink");

  // Apply is closed until the conflict is decided.
  assert.equal(canApply(preview), false);
  assert.equal(preview.undecided, 1);
  assert.throws(() => toApplyPayload(pkg, preview));
  for (const choice of ["keep", "accept", "skip"]) {
    const d = { changes: { "fact:F3": choice } };
    const p = buildPreview(pkg, tree, matches, d);
    assert.ok(canApply(p));
    const payload = toApplyPayload(pkg, p, d);
    const fact = payload.package.facts.find((f) => f.ref === "F3");
    assert.equal(fact.action, { keep: "version", accept: "accept", skip: "skip" }[choice]);
    assert.equal(fact.person, "P2");
    assert.deepEqual(fact.value, { year: 1901 });
    assert.equal(fact.status, "family-testimony");
    // the decision is stored so that it is not asked again
    assert.deepEqual(payload.decisions, [{
      caseId: "orlovy-2027", ref: "F3", field: "birth", valueHash: hashValue({ year: 1901 }), decision: choice,
    }]);
  }

  // The payload follows docs/dev/functions.md.
  const d = { changes: { "fact:F3": "accept" } };
  const p = buildPreview(pkg, tree, matches, d);
  const { package: ap } = toApplyPayload(pkg, p, d);
  assert.equal(ap.format, "research");
  assert.deepEqual(ap.case, { id: "orlovy-2027", title: "Орловы" });
  assert.equal(ap.baseExportedAt, sample.base.exportedAt);
  assert.deepEqual(ap.people.map((x) => x.ref).sort(), ["P1", "P2", "P3", "P4"]);
  assert.equal(ap.people.find((x) => x.ref === "P1").match, id(1));
  assert.equal(ap.people.find((x) => x.ref === "P4").match, undefined);
  assert.equal(ap.people.find((x) => x.ref === "P4").create.givenName, "Анна");
  assert.deepEqual(ap.people.find((x) => x.ref === "P4").create.birth, { year: 1924 });
  assert.deepEqual(Object.fromEntries(ap.facts.map((f) => [f.ref, f.action])), {
    F1: "accept", F2: "version", F3: "accept", F4: "accept", F5: "merge", F6: "version", F7: "accept", F8: "accept",
  });
  assert.deepEqual(ap.facts.find((f) => f.ref === "F6").value, { name: "Калинин" });
  assert.equal(ap.facts.find((f) => f.ref === "F1").sources[1].quote, "родился 18 февраля 1895");
  assert.equal(ap.facts.find((f) => f.ref === "F5").status, "single-source");
  assert.deepEqual(ap.links.map((l) => [l.ref, l.action]), [["L2", "add"], ["L3", "add"]]);
  assert.ok(!ap.links.some((l) => l.ref === "L1"));
  assert.ok(ap.sources.every((s) => ["S1", "S2", "S3", "S4", "S5"].includes(s.ref)));
  assert.deepEqual(ap.removeVersions, []);
  assert.equal(ap.report.counters.refinement, 1);
  // residence with a looked-up place
  const withPlace = { changes: { "fact:F3": "skip" }, places: { F6: { name: "Калинин", lat: 56.85, lng: 35.9 } } };
  const p2 = buildPreview(pkg, tree, matches, withPlace);
  assert.equal(change(p2, "fact:F6").flags.needsPlace, undefined);
  assert.equal(toApplyPayload(pkg, p2, withPlace).package.facts.find((f) => f.ref === "F6").action, "accept");

  // Second import of the same package after it was applied: nothing to do.
  const after = simulate(tree, toApplyPayload(pkg, p, d));
  const again = run(pkg, after, {}, { remembered: toApplyPayload(pkg, p, d).decisions });
  assert.deepEqual(again.preview.changes.map((c) => [c.key, c.kind]), []);
  assert.ok(again.preview.noChanges);
  assert.equal(again.preview.undecided, 0);
  assert.equal(after.people.length, 4); // no copy of P4
  // "Keep mine" answered once is not asked again while the value stays.
  const dk = { changes: { "fact:F3": "keep" } };
  const pk = buildPreview(pkg, tree, matches, dk);
  const payloadK = toApplyPayload(pkg, pk, dk);
  const afterK = simulate(tree, payloadK);
  const againK = run(pkg, afterK);
  assert.equal(againK.preview.changes.length, 0, "kept version is not a conflict again");
  // ... and a changed value asks again, with a remembered answer only for the same hash
  const edited = clone(sample);
  edited.facts.find((f) => f.ref === "F3").value = "1902";
  const againE = run(pkgOf(edited), afterK, {}, { remembered: payloadK.decisions });
  assert.equal(change(againE.preview, "fact:F3").kind, "valueConflict");
  assert.equal(change(againE.preview, "fact:F3").decision, null);
  const sameValueAgain = run(pkg, afterK, {}, { remembered: payloadK.decisions });
  assert.equal(sameValueAgain.preview.changes.length, 0);
}

// 1895 about -> exact; flagged when the tree changed after the export
{
  const pkg = pkgOf(sample);
  const tree = baseTree();
  tree.people[1].birth = { year: 1900 }; // edited after the export; the package says 1899
  const { preview } = run(pkg, tree);
  const f3 = change(preview, "fact:F3");
  assert.equal(f3.kind, "valueConflict");
  assert.ok(f3.flags.treeChangedAfterExport);
  assert.ok(preview.treeChangedAfterExport);
  // without baseValue, a record changed after the export date marks it too
  const noBase = clone(sample);
  delete noBase.facts.find((f) => f.ref === "F3").baseValue;
  const t2 = baseTree();
  t2.people[1].updatedAt = "2027-03-10T00:00:00Z";
  assert.ok(change(run(pkgOf(noBase), t2).preview, "fact:F3").flags.treeChangedAfterExport);
  t2.people[1].updatedAt = "2027-02-10T00:00:00Z";
  assert.ok(!change(run(pkgOf(noBase), t2).preview, "fact:F3").flags.treeChangedAfterExport);
}

// document vs family testimony
{
  const pkg = pkgOf(sample);
  const tree = baseTree();
  tree.assertions = [{
    id: "a1", subject: { person: id(2) }, field: "birth", value: { year: 1899 }, status: "family-testimony", accepted: true, sources: [],
  }];
  const doc = clone(sample);
  const f3 = doc.facts.find((f) => f.ref === "F3");
  f3.status = "single-source";
  const { preview } = run(pkgOf(doc), tree);
  assert.equal(change(preview, "fact:F3").recommended, "accept");
  const { preview: p2 } = run(pkg, tree);
  assert.equal(change(p2, "fact:F3").recommended, undefined);
}

// ---------------------------------------------------------------------------
// Matching people
// ---------------------------------------------------------------------------
{
  const pkg = pkgOf({
    format: "banyan-research", version: 1, case: { id: "c1", title: "T" },
    people: [
      { ref: "A", kind: "new", name: "Орлов Пётр Ильич", gender: "male", living: false },
      { ref: "B", kind: "new", name: "Козлов Пётр Ильич", gender: "male", living: false },
      { ref: "C", kind: "new", name: "Соколов Иван", gender: "male", living: false },
      { ref: "D", kind: "new", name: "Белов Иван", gender: "male", living: false },
    ],
    facts: [
      { ref: "fa", person: "A", field: "birth.date", value: "1850", status: "unassessed" },
      { ref: "fb", person: "B", field: "birth.date", value: "1850", status: "unassessed" },
    ],
  });
  const tree = {
    people: [
      { id: "t1", givenName: "Петр", patronymic: "Ильич", surname: "ОРЛОВ", gender: "male", birth: { year: 1851 }, living: false },
      { id: "t2", givenName: "Пётр", surname: "Козлов", gender: "male", birth: { year: 1900 }, living: false },
      { id: "t3", givenName: "Иван", surname: "Соколов", gender: "male", living: false },
      { id: "t4", givenName: "Иван", surname: "Белов", gender: "male", living: false },
      { id: "t5", givenName: "Иван", surname: "Белов", gender: "male", living: false },
      { id: "t6", givenName: "Иван", surname: "Орлов", gender: "male", living: false },
    ],
    parentLinks: [], partnerships: [],
  };
  const m = matchPeople(pkg, tree);
  const by = Object.fromEntries(m.map((x) => [x.ref, x]));
  // ё and case do not count; birth year within two years suggests "this is him"
  assert.deepEqual(by.A.candidates.map((c) => c.personId), ["t1"]);
  assert.deepEqual(by.A.suggestion, { choice: "same", personId: "t1" });
  assert.equal(by.A.resolution, null, "nobody is merged without an answer");
  // same name, birth year too far: similar, no suggestion
  assert.deepEqual(by.B.candidates.map((c) => c.personId), ["t2"]);
  assert.equal(by.B.suggestion, undefined);
  // one similar, name only: no suggestion
  assert.equal(by.C.suggestion, undefined);
  // two similar: no suggestion
  assert.equal(by.D.candidates.length, 2);
  assert.equal(by.D.suggestion, undefined);
  assert.equal(pendingMatches(m).length, 4);
  // the preview is incomplete and cannot be applied
  const pv = buildPreview(pkg, tree, m);
  assert.equal(pv.people.pending, 4);
  assert.equal(canApply(pv), false);
  // confirming the list takes only the suggestions
  const choices = confirmSuggestions(m);
  assert.deepEqual(Object.keys(choices), ["A"]);
  const m2 = matchPeople(pkg, tree, { ...choices, B: { choice: "new" }, C: { choice: "skip" }, D: { choice: "same", personId: "t4" } });
  assert.equal(m2.find((x) => x.ref === "A").resolution.personId, "t1");
  assert.equal(m2.find((x) => x.ref === "D").resolution.how, "choice");
  const pv2 = buildPreview(pkg, tree, m2);
  assert.equal(pv2.people.pending, 0);
  assert.equal(pv2.counters.newPerson, 1);
  // A: tree 1851 vs file 1850 is a conflict of exact years, which has to be decided
  assert.equal(change(pv2, "fact:fa").kind, "valueConflict");
  assert.equal(canApply(pv2), false);
  assert.ok(canApply(buildPreview(pkg, tree, m2, { changes: { "fact:fa": "skip" } })));
  // everyone as new: the old behaviour
  const all = allNewChoices(m);
  const pv3 = buildPreview(pkg, tree, matchPeople(pkg, tree, all));
  assert.equal(pv3.counters.newPerson, 4);
  assert.ok(canApply(pv3));
  // a confirmed match refines the search for relatives
  const rel = pkgOf({
    format: "banyan-research", version: 1, case: { id: "c1", title: "T" },
    people: [
      { ref: "F", kind: "new", name: "Орлов Иван", gender: "male", living: false },
      { ref: "K", kind: "new", name: "Орлов Пётр Иванович", gender: "male", living: false },
    ],
    links: [{ ref: "l", type: "parent", parent: "F", child: "K" }],
  });
  const tree2 = {
    people: [
      { id: "x1", givenName: "Иван", surname: "Орлов", gender: "male", living: false },
      { id: "x2", givenName: "Иван", surname: "Орлов", gender: "male", living: false },
      { id: "x3", givenName: "Пётр", patronymic: "Иванович", surname: "Орлов", gender: "male", living: false },
    ],
    parentLinks: [{ childId: "x3", parentId: "x2", kind: "biological" }],
    partnerships: [],
  };
  const before = matchPeople(rel, tree2);
  assert.equal(before.find((x) => x.ref === "K").suggestion, undefined);
  const after = matchPeople(rel, tree2, { K: { choice: "same", personId: "x3" } });
  const f = after.find((x) => x.ref === "F");
  assert.deepEqual(f.suggestion, { choice: "same", personId: "x2" }, "shared child settles it");
  assert.equal(f.candidates[0].personId, "x2");
}

// empty tree: all new, nobody to ask; deleted person; untrusted ids
{
  const pkg = readImport("banyan-sample.ged", sampleFile("banyan-sample.ged"), { currentYear: Y }).package;
  const empty = { people: [], parentLinks: [], partnerships: [] };
  const { matches, preview } = run(pkg, empty);
  assert.ok(matches.every((m) => m.resolution.kind === "new" && m.resolution.how === "empty"));
  assert.equal(preview.counters.newPerson, pkg.people.length);
  assert.equal(preview.counters.valueConflict, 0);
  assert.equal(preview.counters.newFact, 0);
  assert.ok(preview.counters.newLink > 0);
  assert.ok(canApply(preview));
  const payload = toApplyPayload(pkg, preview);
  assert.equal(payload.package.format, "gedcom");
  assert.equal(payload.package.people.length, pkg.people.length);
  assert.ok(payload.package.people.every((p) => p.create && !p.match));
  assert.equal(payload.package.case, undefined);
  assert.equal(payload.package.links.length, pkg.links.length);
  assert.deepEqual(payload.decisions, []);
}
{
  // banyanId that is not in the tree: deleted, skipped by default, addable
  const pkg = pkgOf(sample);
  const tree = baseTree();
  tree.people = tree.people.filter((p) => p.id !== id(3));
  tree.parentLinks = [];
  const { matches, preview } = run(pkg, tree, {}, { changes: { "fact:F3": "skip" } });
  const p3 = matches.find((m) => m.ref === "P3");
  assert.equal(p3.removed, true);
  assert.deepEqual(p3.resolution, { kind: "skip", how: "deleted" });
  const del = change(preview, "deleted:P3");
  assert.equal(del.kind, "deletedPerson");
  assert.equal(del.decision, "skip");
  assert.ok(canApply(preview));
  assert.ok(!toApplyPayload(pkg, preview, { changes: { "fact:F3": "skip" } }).package.people.some((p) => p.ref === "P3"));
  // brought in as a new person by decision
  const d = { changes: { "deleted:P3": "accept", "fact:F3": "skip" } };
  const p2 = buildPreview(pkg, tree, matches, d);
  assert.equal(p2.counters.deletedPerson, 0);
  assert.equal(p2.counters.newPerson, 2);
  const pay = toApplyPayload(pkg, p2, d).package;
  assert.ok(pay.people.find((p) => p.ref === "P3").create);
}
{
  // a package for another tree: ids are hints; everything is confirmed
  const pkg = pkgOf(sample, { openTreeId: "other-tree" });
  assert.equal(pkg.trustBanyanIds, false);
  const tree = baseTree();
  const { matches, preview } = run(pkg, tree);
  assert.ok(preview.treeMismatch);
  assert.ok(matches.every((m) => m.kind === "candidate" || m.resolution === null), "every person waits for confirmation");
  const p1 = matches.find((m) => m.ref === "P1");
  assert.equal(p1.candidates[0].personId, id(1));
  assert.deepEqual(p1.suggestion, { choice: "same", personId: id(1) }); // name and birth year agree
  assert.equal(canApply(preview), false);
  const confirmed = matchPeople(pkg, tree, { P1: { choice: "same", personId: id(1) }, P2: { choice: "same", personId: id(2) }, P3: { choice: "same", personId: id(3) }, P4: { choice: "new" } });
  assert.equal(buildPreview(pkg, tree, confirmed).people.pending, 0);
}

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------
{
  const mk = (links, people) => pkgOf({
    format: "banyan-research", version: 1, case: { id: "c2", title: "T" },
    base: { treeId: TREE_ID },
    people: people ?? ["A", "B", "C", "D"].map((r, i) => ({ ref: r, banyanId: id(i + 1), kind: "existing", name: "Лицо " + r, gender: "unknown", living: false })),
    links,
  });
  const tree = {
    people: ["A", "B", "C", "D"].map((r, i) => ({ id: id(i + 1), givenName: "Лицо", surname: r, gender: "unknown", living: false })),
    parentLinks: [
      { childId: id(1), parentId: id(2), kind: "biological" },
      { childId: id(1), parentId: id(3), kind: "biological" },
      { childId: id(2), parentId: id(4), kind: "biological" },
    ],
    partnerships: [{ id: "ps1", a: id(2), b: id(3), kind: "married", start: { year: 1900 } }],
  };
  // A already has two biological parents (B, C): D as a third is a conflict
  let pv = run(mk([{ ref: "l1", type: "parent", parent: "D", child: "A", kind: "biological" }]), tree).preview;
  assert.equal(pv.changes[0].kind, "linkConflict");
  assert.equal(pv.changes[0].flags.reason, "thirdParent");
  assert.equal(canApply(pv), false);
  // ... but not when D is only a hypothesis, or an adoptive parent
  pv = run(mk([{ ref: "l1", type: "parent", parent: "D", child: "A", kind: "biological", status: "hypothesis" }]), tree).preview;
  assert.equal(pv.changes[0].kind, "newLink");
  assert.equal(pv.changes[0].decision, "skip", "a hypothesis is added only when ticked");
  assert.deepEqual(pv.changes[0].options, ["accept", "skip"]);
  pv = run(mk([{ ref: "l1", type: "parent", parent: "D", child: "A", kind: "adoptive" }]), tree).preview;
  assert.equal(pv.changes[0].kind, "newLink");
  assert.equal(pv.changes[0].decision, "accept");
  // a hypothesis link of the tree does not count as a parent
  const t2 = clone(tree);
  t2.assertions = [{ id: "h", subject: { link: { childId: id(1), parentId: id(3) } }, field: "link", value: null, status: "hypothesis", accepted: true, sources: [] }];
  pv = run(mk([{ ref: "l1", type: "parent", parent: "D", child: "A", kind: "biological" }]), t2).preview;
  assert.equal(pv.changes[0].kind, "newLink");
  // a cycle: A is a descendant of D (A<-B<-D); making D a child of A
  pv = run(mk([{ ref: "l1", type: "parent", parent: "A", child: "D", kind: "biological" }]), tree).preview;
  assert.equal(pv.changes[0].kind, "linkConflict");
  assert.equal(pv.changes[0].flags.reason, "cycle");
  // the link exists: not made twice, and no change without support
  pv = run(mk([{ ref: "l1", type: "parent", parent: "B", child: "A", kind: "biological" }]), tree).preview;
  assert.equal(pv.changes.length, 0);
  assert.equal(pv.unchanged, 1);
  // with a status it is a match
  pv = run(mk([{ ref: "l1", type: "parent", parent: "B", child: "A", kind: "biological", status: "family-testimony" }], undefined), tree).preview;
  assert.equal(pv.changes[0].kind, "match");
  // conflict decisions: accept adds the link
  const pk = mk([{ ref: "l1", type: "parent", parent: "D", child: "A", kind: "biological" }]);
  const dec = { changes: { "link:l1": "accept" } };
  const r = run(pk, tree, {}, dec);
  assert.ok(canApply(r.preview));
  assert.deepEqual(toApplyPayload(pk, r.preview, dec).package.links.map((l) => l.action), ["add"]);
  assert.deepEqual(toApplyPayload(pk, run(pk, tree, {}, { changes: { "link:l1": "keep" } }).preview, { changes: { "link:l1": "keep" } }).package.links.map((l) => l.action), ["skip"]);
  // partnership: same pair with other dates is a conflict; a new pair is new; the same dates are nothing
  const ps = (start, extra = {}) => mk([{ ref: "s1", type: "partnership", a: "B", b: "C", kind: "married", start, ...extra }]);
  pv = run(ps("1905"), tree).preview;
  assert.equal(pv.changes[0].kind, "linkConflict");
  assert.equal(pv.changes[0].flags.reason, "partnershipDates");
  pv = run(ps("1900"), tree).preview;
  assert.equal(pv.changes.length, 0);
  pv = run(ps("1900-05-01"), tree).preview;
  assert.equal(pv.changes[0].kind, "refinement");
  assert.equal(pv.changes[0].field, "start");
  const pcheck = toApplyPayload(ps("1900-05-01"), run(ps("1900-05-01"), tree).preview).package;
  assert.equal(pcheck.facts[0].partnership, "ps1");
  pv = run(mk([{ ref: "s1", type: "partnership", a: "A", b: "D", kind: "partners", start: "1950" }]), tree).preview;
  assert.equal(pv.changes[0].kind, "newLink");
  // by banyanId of the pair
  pv = run(mk([{ ref: "s1", type: "partnership", a: "B", b: "C", kind: "married", banyanId: "ps1", start: "1900" }]), tree).preview;
  assert.equal(pv.changes.length, 0);
}

// ---------------------------------------------------------------------------
// Living people, statuses and rules
// ---------------------------------------------------------------------------
{
  const doc = {
    format: "banyan-research", version: 1, case: { id: "c3", title: "T" },
    people: [{ ref: "L", banyanId: id(1), kind: "existing", name: "Живой Человек", gender: "male", living: true }],
    facts: [
      { ref: "f1", person: "L", field: "birth.date", value: "1950-02-03", status: "single-source", supports: ["s"] },
      { ref: "f2", person: "L", field: "birth.place", value: "Тверь", status: "single-source", supports: ["s"] },
    ],
    sources: [{ ref: "s", title: "Документ", kind: "archive", citation: "ф.1" }],
  };
  const tree = {
    people: [{ id: id(1), givenName: "Человек", surname: "Живой", gender: "male", birth: { year: 1950 }, living: true }],
    parentLinks: [], partnerships: [],
  };
  const pkg = pkgOf(doc, { openTreePeople: [{ id: id(1), living: true }] });
  const { matches, preview } = run(pkg, tree);
  assert.equal(preview.counters.livingPerson, 2);
  assert.ok(pkg.findings.warnings.some((w) => w.code === "livingPerson"));
  const f1 = change(preview, "fact:f1");
  assert.equal(f1.kind, "livingPerson");
  assert.equal(f1.flags.underlying, "refinement");
  assert.equal(f1.decision, null, "each fact of a living person is confirmed on its own");
  assert.equal(canApply(preview), false);
  // bulk actions never touch them
  assert.equal(applyToAll(preview, "livingPerson", "accept").count, 0);
  const d = { changes: { "fact:f1": "accept", "fact:f2": "skip" } };
  const pay = toApplyPayload(pkg, buildPreview(pkg, tree, matches, d), d).package;
  assert.equal(pay.people[0].confirmLiving, true);
  assert.equal(pay.facts.find((f) => f.ref === "f1").confirmLiving, true);
  assert.equal(pay.facts.find((f) => f.ref === "f1").action, "accept");
  assert.equal(pay.facts.find((f) => f.ref === "f2").action, "skip");
  // the flag itself
  const flag = clone(doc);
  flag.people[0].living = false;
  const pf = pkgOf(flag);
  const fl = run(pf, tree).preview;
  assert.equal(change(fl, "living:L").kind, "livingPerson");
  const dd = { changes: { "living:L": "accept", "fact:f1": "skip", "fact:f2": "skip" } };
  const pp = toApplyPayload(pf, buildPreview(pf, tree, matchPeople(pf, tree), dd), dd).package;
  assert.deepEqual(pp.people[0].set, { living: false });
  assert.equal(pp.people[0].confirmLiving, true);
  // a new person is added whole, "living" included, no confirmation
  const added = clone(doc);
  added.people[0] = { ref: "L", kind: "new", name: "Другой Человек", gender: "male", living: true };
  const pa = pkgOf(added);
  const r = run(pa, tree);
  assert.equal(r.preview.counters.livingPerson, 0);
  assert.equal(toApplyPayload(pa, r.preview).package.people[0].create.living, true);
}
{
  // the tree's stronger status is not replaced silently
  const tree = {
    people: [{ id: "t1", givenName: "Иван", surname: "Орлов", gender: "male", birth: { year: 1895 }, living: false }],
    parentLinks: [], partnerships: [],
    assertions: [{ id: "a1", subject: { person: "t1" }, field: "birth", value: { year: 1895 }, status: "corroborated", accepted: true, sources: [] }],
  };
  const gedcom = readImport("x.csv", "id,given_name,surname,birth,gender\n1,Иван,Орлов,12.03.1895,male\n", { currentYear: Y }).package;
  const m = matchPeople(gedcom, tree, { "1": { choice: "same", personId: "t1" } });
  const pv = buildPreview(gedcom, tree, m);
  const c = change(pv, "fact:1:birth.date");
  assert.equal(c.kind, "refinement");
  assert.ok(c.flags.weakerStatus);
  assert.equal(c.decision, null);
  assert.equal(canApply(pv), false);
  // a hypothesis never becomes accepted, even when the person says "accept"
  const hyp = pkgOf({
    format: "banyan-research", version: 1, case: { id: "c4", title: "T" },
    people: [{ ref: "A", banyanId: "t1", kind: "existing", name: "Орлов Иван", gender: "male", living: false }],
    facts: [
      { ref: "h1", person: "A", field: "birth.date", value: "1895-03-12", status: "hypothesis" },
      { ref: "h2", person: "A", field: "death.date", value: "1950", status: "hypothesis" },
      { ref: "h3", person: "A", field: "birth.date", value: "1800", status: "hypothesis" },
    ],
  }, { openTreeId: undefined });
  const hm = matchPeople(hyp, tree);
  const hp = buildPreview(hyp, tree, hm);
  const h1 = change(hp, "fact:h1");
  assert.deepEqual(h1.options, ["accept", "skip"]);
  const h3 = change(hp, "fact:h3");
  assert.equal(h3.kind, "valueConflict");
  assert.deepEqual(h3.options, ["keep", "skip"], "a hypothesis cannot be taken from the file");
  const hd = { changes: { "fact:h3": "keep", "fact:h1": "accept" } };
  const hpay = toApplyPayload(hyp, buildPreview(hyp, tree, hm, hd), hd).package;
  assert.deepEqual(hpay.facts.map((f) => f.action), ["version", "version", "version"]);
  // refinement is applied by "apply to all"; conflicts too; the count is shown first
  const bulk = applyToAll(hp, "valueConflict", "keep");
  assert.equal(bulk.count, 1);
  assert.deepEqual(bulk.changes, { "fact:h3": "keep" });
  assert.equal(applyToAll(hp, "valueConflict", "accept").count, 0);
  assert.equal(applyToAll(hp, "newFact", "accept").count, 0);
}

// ---------------------------------------------------------------------------
// Re-import: origin, status only, removed records, manual edits, duplicates
// ---------------------------------------------------------------------------
{
  const pkg = pkgOf(sample);
  const tree = baseTree();
  const d = { changes: { "fact:F3": "skip" } };
  const first = run(pkg, tree, {}, d);
  const after = simulate(tree, toApplyPayload(pkg, first.preview, d));
  // F2 was a hypothesis: stored as a version. A new package says "single-source".
  const v2 = clone(sample);
  const f2 = v2.facts.find((f) => f.ref === "F2");
  f2.status = "single-source";
  const r2 = run(pkgOf(v2), after);
  assert.deepEqual(r2.preview.changes.map((c) => [c.key, c.kind]), [["fact:F2", "statusOnly"], ["fact:F3", "valueConflict"]]);
  assert.equal(r2.preview.counters.statusOnly, 1);
  assert.equal(r2.preview.counters.newPerson, 0);
  assert.equal(change(r2.preview, "fact:F2").decision, "accept");
  // F6 (residence, version only) is unchanged
  // a record gone from the package: the version can be removed
  const v3 = clone(sample);
  v3.facts = v3.facts.filter((f) => f.ref !== "F2");
  const pk3 = pkgOf(v3);
  const r3 = run(pk3, after, {}, d);
  assert.equal(r3.preview.removedFromPackage.length, 1);
  assert.equal(r3.preview.removedFromPackage[0].field, "birthPlace");
  assert.equal(r3.preview.removedFromPackage[0].decision, "keep");
  assert.ok(canApply(r3.preview));
  assert.deepEqual(toApplyPayload(pk3, r3.preview).package.removeVersions, []);
  const dr = { changes: { ...d.changes, [r3.preview.removedFromPackage[0].key]: "remove" } };
  const pr = buildPreview(pk3, after, r3.matches, dr);
  assert.deepEqual(toApplyPayload(pk3, pr, dr).package.removeVersions, [r3.preview.removedFromPackage[0].assertionId]);
  // a hand edit after the import is a conflict marked "edited after import"
  const manual = clone(after);
  const old = manual.assertions.find((a) => a.origin?.ref === "F4" && a.field === "deathPlace");
  old.accepted = false;
  manual.people.find((p) => p.id === id(3)).deathPlace = "Тверь";
  manual.assertions.push({ id: "m1", subject: { person: id(3) }, field: "deathPlace", value: "Тверь", status: "unassessed", accepted: true, sources: [], createdAt: "2027-09-01T00:00:00Z" });
  old.createdAt = "2027-06-01T00:00:00Z";
  const r4 = run(pkg, manual, {}, d);
  const f4 = change(r4.preview, "fact:F4");
  assert.equal(f4.kind, "valueConflict");
  assert.ok(f4.flags.editedAfterImport);
  // sources of one research are found again by origin; same citation of another is a possible duplicate
  const other = clone(after);
  other.sources.push({ id: "foreign", title: "Другое", kind: "archive", citation: "Вымышленный архив, ф. Р-7, оп. 1, д. 310, л. 52" });
  const withOther = { ...clone(tree), sources: [other.sources[other.sources.length - 1]] };
  const dup = run(pkg, withOther, {}, d).preview.duplicateSources;
  assert.deepEqual(dup.map((x) => [x.ref, x.existingIds]), [["S3", ["foreign"]]]);
  const sameDec = { changes: d.changes, sources: { S3: "same" } };
  const payload = toApplyPayload(pkg, run(pkg, withOther, {}, sameDec).preview, sameDec).package;
  assert.equal(payload.sources.find((s) => s.ref === "S3").match, "foreign");
  assert.equal(payload.sources.find((s) => s.ref === "S4").match, undefined);
}

// ---------------------------------------------------------------------------
// GEDCOM, CSV and JSON
// ---------------------------------------------------------------------------
{
  const empty = { people: [], parentLinks: [], partnerships: [] };
  const ged = readImport("banyan-sample.ged", sampleFile("banyan-sample.ged"), { currentYear: Y }).package;
  const first = run(ged, empty);
  const tree1 = simulate(empty, toApplyPayload(ged, first.preview));
  assert.equal(tree1.people.length, ged.people.length);
  assert.equal(tree1.parentLinks.length, ged.links.filter((l) => l.type === "parent").length);
  // second time: every person is proposed as "this is him"; after confirming, nothing changes
  const second = run(ged, tree1);
  assert.equal(second.preview.people.pending, ged.people.length);
  assert.equal(canApply(second.preview), false);
  assert.ok(second.matches.every((m) => m.suggestion?.choice === "same"), "each person is proposed as the same");
  const confirmed = confirmSuggestions(second.matches);
  const third = run(ged, tree1, confirmed);
  assert.equal(third.preview.people.pending, 0);
  assert.deepEqual(third.preview.changes.map((c) => c.key), []);
  assert.ok(third.preview.noChanges);
  assert.ok(canApply(third.preview));
  // "new person" for every row adds the file again, beside what is there
  const allNew = run(ged, tree1, allNewChoices(second.matches));
  assert.equal(allNew.preview.counters.newPerson, ged.people.length);
  assert.equal(simulate(tree1, toApplyPayload(ged, allNew.preview)).people.length, ged.people.length * 2);

  // CSV: a person already in the tree with another birth date, an empty birth place
  const csv = "id,given_name,patronymic,surname,gender,birth,birth_place\n1,Иван,Петрович,Орлов,male,1897,Тверь\n";
  const pc = readImport("x.csv", csv, { currentYear: Y }).package;
  const tree = baseTree();
  tree.people[0].birth = { year: 1895 };
  const m = matchPeople(pc, tree);
  assert.equal(m[0].resolution, null);
  assert.deepEqual(m[0].candidates.map((c) => c.personId), [id(1)]);
  const pv = buildPreview(pc, tree, matchPeople(pc, tree, { "1": { choice: "same", personId: id(1) } }));
  assert.equal(change(pv, "fact:1:birth.date").kind, "valueConflict");
  const bp = change(pv, "fact:1:birth.place");
  assert.equal(bp.kind, "newFact");
  assert.equal(bp.pkg.status, "unassessed");
  // decisions of other formats are remembered by the person of the tree
  const dc = { changes: { "fact:1:birth.date": "keep" } };
  const pay = toApplyPayload(pc, buildPreview(pc, tree, matchPeople(pc, tree, { "1": { choice: "same", personId: id(1) } }), dc), dc);
  assert.deepEqual(pay.decisions, [{ personId: id(1), field: "birth", valueHash: hashValue({ year: 1897 }), decision: "keep" }]);
  assert.equal(pay.package.format, "csv");
  assert.equal(pay.package.facts.find((f) => f.field === "birth").action, "version");
  assert.equal(pay.package.facts.find((f) => f.field === "birthPlace").status, undefined);
  const remembered = buildPreview(pc, tree, matchPeople(pc, tree, { "1": { choice: "same", personId: id(1) } }), { remembered: pay.decisions });
  assert.equal(change(remembered, "fact:1:birth.date").decision, "keep");
  assert.ok(change(remembered, "fact:1:birth.date").flags.remembered);
  assert.ok(canApply(remembered));
}
{
  // JSON exported from Banyan, imported into the same tree: matched by id, no changes
  const { exportJson } = await import("../src/lib/export.ts");
  const tree = baseTree();
  tree.people[0].updatedAt = "2027-01-01T00:00:00Z";
  tree.partnerships = [{ id: "ps1", a: id(1), b: id(2), kind: "married", start: { year: 1920 } }];
  const text = exportJson(tree, { treeId: TREE_ID, treeName: "Орловы", exportedAt: "2027-03-01T00:00:00Z" });
  const pkg = readImport("tree.json", text, { currentYear: Y, openTreeId: TREE_ID }).package;
  assert.equal(pkg.format, "json");
  const { matches, preview } = run(pkg, tree);
  assert.ok(matches.every((m) => m.resolution?.kind === "matched" && m.resolution.how === "id"));
  assert.deepEqual(preview.changes.map((c) => [c.key, c.kind]), []);
  assert.ok(preview.noChanges);
  // into another tree: by similarity
  const other = readImport("tree.json", text, { currentYear: Y, openTreeId: "another" }).package;
  assert.equal(other.trustBanyanIds, false);
  const o = run(other, tree);
  assert.equal(o.preview.people.pending, 3);
  // into an empty tree: all new
  const e = run(readImport("tree.json", text, { currentYear: Y, openTreeId: "another" }).package, { people: [], parentLinks: [], partnerships: [] });
  assert.equal(e.preview.counters.newPerson, 3);
  // an id that is not in the tree is a deleted person
  const gone = run(pkg, { ...tree, people: tree.people.slice(1), parentLinks: [], partnerships: [] });
  assert.equal(gone.preview.counters.deletedPerson, 1);
}

// ---------------------------------------------------------------------------
// Performance: 5,000 people against 5,000 people
// ---------------------------------------------------------------------------
{
  const N = 5000;
  const first = ["Иван", "Пётр", "Мария", "Анна", "Ольга", "Николай", "Сергей", "Елена", "Дмитрий", "Ирина"];
  const sur = Array.from({ length: 400 }, (_, i) => "Фамилия" + i);
  const people = Array.from({ length: N }, (_, i) => ({
    id: "t" + i, givenName: first[i % 10], patronymic: "Иванович", surname: sur[i % 400] + (i % 7 === 0 ? "" : "ов"),
    gender: "male", birth: { year: 1800 + (i % 150) }, birthPlace: i % 3 ? "Тверь" : undefined, living: false,
  }));
  const parentLinks = [];
  for (let i = 10; i < N; i++) parentLinks.push({ childId: "t" + i, parentId: "t" + ((i * 7) % i), kind: "biological" });
  const tree = { people, parentLinks, partnerships: [] };
  const csvRows = ["id,given_name,patronymic,surname,gender,birth,birth_place,father_id"];
  people.forEach((p, i) => {
    csvRows.push([i, p.givenName, p.patronymic, p.surname, "male", p.birth.year + (i % 5 === 0 ? 1 : 0), "Москва", i >= 10 ? (i * 7) % i : ""].join(","));
  });
  const pkg = readImport("big.csv", csvRows.join("\n"), { currentYear: Y }).package;
  assert.equal(pkg.people.length, N);
  const t0 = performance.now();
  const matches = matchPeople(pkg, tree);
  const t1 = performance.now();
  const confirmed = confirmSuggestions(matches);
  const matches2 = matchPeople(pkg, tree, confirmed);
  const preview = buildPreview(pkg, tree, matches2);
  const t2 = performance.now();
  console.log(`matching ${Math.round(t1 - t0)} ms, preview ${Math.round(t2 - t1)} ms`);
  assert.ok(t1 - t0 < 10000, "the matching list opens in under 10 s");
  assert.ok(t2 - t0 < 5000, "matching and preview take well under 5 s");
  assert.ok(matches.length === N);
  assert.ok(preview.changes.length > 0);
  // the same for a package with 5,000 new people
  const empty = { people: [], parentLinks: [], partnerships: [] };
  const t3 = performance.now();
  const big = run(pkg, empty);
  assert.equal(big.preview.counters.newPerson, N);
  assert.ok(performance.now() - t3 < 5000);
}

console.log("import-merge ok");
