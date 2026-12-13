import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const {
  parseResearchPackage,
  fromImportData,
  readImportFile,
  foldName,
  parseFullName,
} = await import("../src/lib/research-import.ts");
const { parseImport } = await import("../src/lib/import.ts");
const Y = 2027;
const read = (f) => readFileSync(new URL("../public/samples/" + f, import.meta.url), "utf8");
const sample = JSON.parse(read("banyan-research-sample.json"));
const parse = (obj, opts = {}) =>
  parseResearchPackage(typeof obj === "string" ? obj : JSON.stringify(obj), "p.json", { currentYear: Y, ...opts });
const clone = () => JSON.parse(JSON.stringify(sample));

// the sample is clean
let r = parse(sample, { openTreeId: sample.base.treeId });
assert.ok(r.ok);
let pkg = r.package;
assert.equal(pkg.format, "research");
assert.equal(pkg.case.id, "orlovy-2027");
assert.deepEqual(pkg.people.map((p) => p.kind), ["existing", "existing", "existing", "new", "candidate"]);
assert.equal(pkg.people[0].banyanId, "00000000-0000-4000-8000-000000000001");
assert.equal(pkg.people[0].surname, "Орлов");
assert.equal(pkg.people[0].patronymic, "Петрович");
assert.equal(pkg.people[3].givenName, "Анна");
assert.equal(pkg.sources.length, 5);
assert.equal(pkg.facts.length, 8);
assert.equal(pkg.links.length, 3);
assert.deepEqual(pkg.findings.counters, {
  badDates: 0, unknownPersonRefs: 0, unknownSourceRefs: 0, duplicateRefs: 0, invalidRecords: 0, badStatus: 0,
});
assert.ok(pkg.trustBanyanIds);
// the sample has no warnings except the living-person check, which is off for dead people
assert.deepEqual(pkg.findings.warnings, []);
const f1 = pkg.facts.find((f) => f.ref === "F1");
assert.deepEqual(f1.value, { year: 1895, month: 2, day: 18, original: "@#DJULIAN@ 18 FEB 1895" });
assert.deepEqual(f1.baseValue, { year: 1895, approx: true });
assert.deepEqual(f1.sources.map((s) => s.source), ["S1", "S2"]);
assert.equal(f1.sources[1].quote, "родился 18 февраля 1895");
const f6 = pkg.facts.find((f) => f.ref === "F6");
assert.equal(f6.needsGeocoding, true);
assert.equal(pkg.facts.find((f) => f.ref === "F2").status, "hypothesis");
assert.equal(pkg.facts.find((f) => f.ref === "F8").value.place, "Западный фронт");
assert.equal(pkg.links.find((l) => l.ref === "L3").start.year, 1920);
assert.equal(pkg.links.find((l) => l.ref === "L1").status, "hypothesis");

// rejections
assert.deepEqual(parse(""), { ok: false, error: "empty" });
assert.deepEqual(parse("{nope"), { ok: false, error: "unreadable" });
assert.deepEqual(parse("[]"), { ok: false, error: "unreadable" });
assert.deepEqual(parse({ ...clone(), format: "other" }), { ok: false, error: "wrongFormat" });
assert.deepEqual(parse({ ...clone(), version: 2 }), { ok: false, error: "wrongVersion" });
assert.deepEqual(parse({ ...clone(), case: undefined }), { ok: false, error: "noCase" });
assert.deepEqual(parse({ ...clone(), people: [] }), { ok: false, error: "noPeople" });
{
  const big = clone();
  big.people = Array.from({ length: 5001 }, (_, i) => ({ ref: "p" + i, name: "A B" }));
  assert.deepEqual(parse(big), { ok: false, error: "tooMany" });
  big.people.length = 5000;
  assert.ok(parse(big).ok);
}

// unknown refs are skipped and counted
{
  const d = clone();
  d.facts.push({ ref: "X1", person: "NOPE", field: "birth.date", value: "1900" });
  d.facts.push({ ref: "X2", person: "P1", field: "birth.date", value: "1900", supports: ["NOSRC"] });
  d.links.push({ ref: "X3", type: "parent", parent: "P1", child: "NOPE" });
  d.links.push({ ref: "X4", type: "parent", parent: "P1", child: "P4", sources: ["NOSRC"] });
  r = parse(d);
  assert.equal(r.package.findings.counters.unknownPersonRefs, 2);
  assert.equal(r.package.findings.counters.unknownSourceRefs, 2);
  assert.equal(r.package.facts.length, 8);
  assert.equal(r.package.links.length, 3);
}

// bad dates: value left out, counted
{
  const d = clone();
  d.facts.push({ ref: "X5", person: "P4", field: "death.date", value: "31.02.1950" });
  d.facts.push({ ref: "X6", person: "P4", field: "birth.date", value: "BET 1890 AND 1895" });
  d.links.find((l) => l.ref === "L3").start = "someday";
  r = parse(d);
  assert.equal(r.package.findings.counters.badDates, 2);
  assert.ok(!r.package.facts.some((f) => f.ref === "X5"));
  const x6 = r.package.facts.find((f) => f.ref === "X6");
  assert.deepEqual(x6.value, { year: 1890, approx: true, original: "BET 1890 AND 1895" });
  assert.equal(r.package.links.find((l) => l.ref === "L3").start, undefined);
}

// warnings
{
  const d = clone();
  d.facts[0].status = "corroborated"; // F1: S1 and S2 share a chain
  d.facts.push({ ref: "X7", person: "P4", field: "birth.place", value: "Тверь", status: "single-source" });
  d.base.treeId = "other-tree";
  r = parse(d, { openTreeId: "mine" });
  const w = Object.fromEntries(r.package.findings.warnings.map((x) => [x.code, x]));
  assert.deepEqual(w.corroboratedOneChain.refs, ["F1"]);
  assert.deepEqual(w.statusWithoutSources.refs, ["X7"]);
  assert.equal(w.baseTreeMismatch.found, "other-tree");
  assert.equal(r.package.trustBanyanIds, false);
  // facts are kept as written
  assert.equal(r.package.facts[0].status, "corroborated");
  // without the open tree id nothing is compared
  assert.ok(parse(d).package.trustBanyanIds);
}

// living person
{
  const d = clone();
  d.people[2].living = true;
  r = parse(d);
  const living = r.package.findings.warnings.find((x) => x.code === "livingPerson");
  assert.deepEqual(living.refs, ["F4", "F5", "F6", "F8"]);
  // the open tree decides when given
  r = parse(d, { openTreePeople: [{ id: d.people[2].banyanId, living: false }] });
  assert.ok(!r.package.findings.warnings.some((x) => x.code === "livingPerson"));
}

// duplicates, bad status, kinds
{
  const d = clone();
  d.people.push({ ref: "P1", name: "Двойник" });
  d.people.push({ ref: "P9", kind: "ghost", name: "Призрак" });
  d.people.push({ ref: "P8", kind: "existing", name: "Без Ид" });
  d.facts.push({ ref: "X8", person: "P4", field: "death.place", value: "Тверь", status: "sure" });
  d.facts.push({ ref: "X9", person: "P4", field: "nickname", value: "Нюра" });
  d.facts.push({ ref: "F1", person: "P4", field: "death.place", value: "Тверь" });
  r = parse(d);
  const c = r.package.findings.counters;
  assert.equal(c.duplicateRefs, 2);
  assert.equal(c.invalidRecords, 2);
  assert.equal(c.badStatus, 1);
  assert.equal(r.package.facts.find((f) => f.ref === "X8").status, "unassessed");
  assert.equal(r.package.people.find((p) => p.ref === "P8").kind, "new");
  assert.deepEqual(r.package.findings.warnings.find((x) => x.code === "existingWithoutId").refs, ["P8"]);
}

// unknown keys are ignored, aliases and living derivation
{
  const d = clone();
  d.extra = { anything: 1 };
  d.people[3].surprise = true;
  d.people[3].living = undefined;
  d.people[4].living = undefined;
  d.facts[0].status = "strongly-corroborated";
  r = parse(d);
  assert.ok(r.ok);
  assert.equal(r.package.facts[0].status, "corroborated");
  assert.equal(r.package.people[3].livingStated, false);
  assert.equal(r.package.people[3].living, true); // born 1924, no death: 103 years in 2027
  assert.equal(r.package.people[4].living, false); // no dates at all
}

// residence with coordinates needs no lookup
{
  const d = clone();
  d.facts.push({ ref: "R1", person: "P4", field: "residence", value: { name: "Алматы", lat: 43.25, lng: 76.93 } });
  r = parse(d);
  const f = r.package.facts.find((x) => x.ref === "R1");
  assert.equal(f.value, "Алматы");
  assert.equal(f.needsGeocoding, false);
  assert.equal(f.place.lat, 43.25);
}

// names
assert.deepEqual(parseFullName("Орлов Иван Петрович"), { surname: "Орлов", givenName: "Иван", patronymic: "Петрович" });
assert.equal(foldName("  ОРЛОВ  Пётр "), "орлов петр");

// GEDCOM, CSV, JSON go through the same model
{
  const csv = parseImport("banyan-sample.csv", read("banyan-sample.csv"), Y);
  assert.ok(csv.ok);
  const p = fromImportData(csv.data, { format: "csv", fileName: "banyan-sample.csv", warnings: csv.warnings });
  assert.equal(p.format, "csv");
  assert.equal(p.people.length, 8);
  assert.ok(p.people.every((x) => x.kind === "new" && x.banyanId === undefined));
  assert.ok(p.facts.every((f) => f.status === "unassessed" && f.sources.length === 0));
  assert.equal(p.links.filter((l) => l.type === "parent").length, 8);
  assert.equal(p.links.filter((l) => l.type === "partnership").length, 3);
  const ivan = p.people.find((x) => x.givenName === "Ivan");
  assert.deepEqual(p.facts.find((f) => f.person === ivan.ref && f.field === "birth.date").value, { year: 1895, approx: true });
  assert.deepEqual(p.facts.find((f) => f.person === ivan.ref && f.field === "name").value, {
    givenName: "Ivan", patronymic: "Petrovich", surname: "Orlov",
  });
  for (const file of ["banyan-sample.ged", "banyan-sample.json"]) {
    const res = readImportFile(file, read(file), { currentYear: Y });
    assert.ok(res.ok, file);
    assert.equal(res.package.format, file.endsWith("ged") ? "gedcom" : "json");
    assert.ok(res.package.people.length >= 5);
  }
  assert.deepEqual(readImportFile("x.csv", "", {}), { ok: false, error: "empty" });
  // a research package is recognized by readImportFile
  const rp = readImportFile("p.json", JSON.stringify(sample), { currentYear: Y });
  assert.ok(rp.ok);
  assert.equal(rp.package.format, "research");
}

// JSON exported from Banyan: ids, meta, versions, sources
{
  const exported = {
    meta: { format: "banyan-tree", version: 1, treeId: "tree-1", treeName: "Орловы", exportedAt: "2027-03-01T09:00:00Z" },
    people: [
      { id: "id-1", givenName: "Иван", patronymic: "Петрович", surname: "Орлов", gender: "male", birth: { year: 1895, month: 2, day: 18, original: "@#DJULIAN@ 18 FEB 1895" }, death: { year: 1943 }, living: false, deathPlace: "Ржев", updatedAt: "2027-02-01T00:00:00Z", surprise: 1 },
      { id: "id-2", givenName: "Мария", surname: "Орлова", gender: "female", birth: "1899", living: false },
      { id: "id-3", givenName: "Николай", surname: "Орлов", gender: "male", birth: "1922", living: false },
    ],
    parents: [{ child: "id-3", parent: "id-1", kind: "biological" }],
    partnerships: [{ id: "pair-1", a: "id-1", b: "id-2", kind: "married", start: "1920" }],
    sources: [
      { id: "src-1", title: "Метрика", kind: "archive", chain: "c1", originality: "original", authorName: "Мария О." },
      { id: "src-2", title: "Копия метрики", kind: "archive", chain: "c1" },
    ],
    assertions: [
      { id: "a-1", subject: { person: "id-1" }, field: "birth", value: { year: 1895, month: 2, day: 18 }, status: "single-source", accepted: true, rationale: "Метрика", authorName: "Мария О.", createdAt: "2027-01-01T00:00:00Z", sources: [{ sourceId: "src-1", role: "supports", directness: "direct", quote: "родился" }, { sourceId: "src-gone", role: "supports" }] },
      { id: "a-2", subject: { person: "id-1" }, field: "birth", value: { year: 1894 }, status: "hypothesis", accepted: false, sources: [] },
      { id: "a-3", subject: { link: { childId: "id-3", parentId: "id-1" } }, field: "link", value: null, status: "family-testimony", accepted: true, sources: [{ sourceId: "src-2", role: "supports" }] },
      { id: "a-4", subject: { partnership: "pair-1" }, field: "link", value: null, status: "single-source", accepted: true, sources: [{ sourceId: "src-1", role: "supports" }] },
      { id: "a-5", subject: { person: "id-2" }, field: "surname", value: "Орлова", status: "single-source", accepted: true, sources: [{ sourceId: "src-1", role: "supports" }] },
      { id: "a-6", subject: { person: "id-2" }, field: "givenName", value: "Мария", status: "family-testimony", accepted: true, sources: [{ sourceId: "src-2", role: "supports" }] },
      { id: "a-7", subject: { person: "ghost" }, field: "birth", value: { year: 1900 }, status: "single-source", accepted: true, sources: [] },
    ],
    futureThing: { x: 1 },
  };
  const res = readImportFile("export.json", JSON.stringify(exported), { currentYear: Y, openTreeId: "tree-1" });
  assert.ok(res.ok);
  const p = res.package;
  assert.equal(p.format, "json");
  assert.deepEqual(p.base, { treeId: "tree-1", exportedAt: "2027-03-01T09:00:00Z" });
  assert.equal(p.treeName, "Орловы");
  assert.ok(p.trustBanyanIds);
  assert.deepEqual(p.people.map((x) => [x.banyanId, x.kind]), [["id-1", "existing"], ["id-2", "existing"], ["id-3", "existing"]]);
  assert.equal(p.people[0].updatedAt, "2027-02-01T00:00:00Z");
  assert.equal(p.facts.find((f) => f.person === "id-1" && f.field === "death.place").value, "Ржев");
  const birth = p.facts.find((f) => f.person === "id-1" && f.field === "birth.date" && f.accepted !== false);
  assert.equal(birth.status, "single-source");
  assert.deepEqual(birth.sources, [{ source: "src-1", role: "supports", directness: "direct", quote: "родился" }]);
  assert.equal(birth.authorName, "Мария О.");
  assert.deepEqual(birth.value, { year: 1895, month: 2, day: 18, original: "@#DJULIAN@ 18 FEB 1895" });
  const alt = p.facts.find((f) => f.ref === "a-2");
  assert.equal(alt.accepted, false);
  assert.equal(alt.status, "hypothesis");
  assert.equal(p.links.find((l) => l.type === "parent").status, "family-testimony");
  const pair = p.links.find((l) => l.type === "partnership");
  assert.equal(pair.banyanId, "pair-1");
  assert.equal(pair.status, "single-source");
  const name = p.facts.find((f) => f.person === "id-2" && f.field === "name");
  assert.equal(name.status, "family-testimony"); // the weakest of the parts
  assert.equal(name.sources.length, 2);
  assert.equal(p.sources.length, 2);
  // a different tree: ids are not trusted
  const other = readImportFile("export.json", JSON.stringify(exported), { currentYear: Y, openTreeId: "tree-2" });
  assert.equal(other.package.trustBanyanIds, false);
  assert.ok(other.package.findings.warnings.some((w) => w.code === "baseTreeMismatch"));
  // without meta it is a plain JSON: ids are refs only
  const plain = JSON.parse(JSON.stringify(exported));
  delete plain.meta;
  const pr = readImportFile("plain.json", JSON.stringify(plain), { currentYear: Y });
  assert.ok(pr.ok);
  assert.ok(pr.package.people.every((x) => x.kind === "new" && !x.banyanId));
  assert.equal(pr.package.sources.length, 0);
}

console.log("research-import ok");
