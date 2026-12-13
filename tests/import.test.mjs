import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const { parseImport, parseDateText, decodeText, isResearchPackage, readImport } = await import("../src/lib/import.ts");
const Y = 2026;
const read = (f) => decodeText(new Uint8Array(readFileSync(new URL("../public/samples/" + f, import.meta.url))));
const by = (r, name) => r.data.people.find((p) => p.givenName === name);

// dates
assert.deepEqual(parseDateText("1922", Y), { year: 1922 });
assert.deepEqual(parseDateText("1922-03", Y), { year: 1922, month: 3 });
assert.deepEqual(parseDateText("14.03.1922", Y), { year: 1922, month: 3, day: 14 });
assert.deepEqual(parseDateText("03.1922", Y), { year: 1922, month: 3 });
assert.deepEqual(parseDateText("~1895", Y), { year: 1895, approx: true });
assert.deepEqual(parseDateText("около 1895", Y), { year: 1895, approx: true });
assert.equal(parseDateText("", Y), undefined);
assert.equal(parseDateText("31.02.1922", Y), null);
assert.equal(parseDateText("2090", Y), null);
assert.equal(parseDateText("spring", Y), null);

// CSV
let r = parseImport("banyan-sample.csv", read("banyan-sample.csv"), Y);
assert.ok(r.ok); assert.equal(r.format, "csv");
assert.equal(r.data.people.length, 8);
assert.equal(r.data.parentLinks.length, 8);
assert.equal(r.data.partnerships.length, 3);
assert.deepEqual(r.warnings, { badDates: 0, unknownRefs: 0, duplicateIds: 0 });
assert.deepEqual(by(r, "Ivan").birth, { year: 1895, approx: true });
assert.equal(by(r, "Ivan").living, false);
assert.equal(by(r, "Sergei").living, true);
assert.equal(by(r, "Elena").notes, "Taught mathematics for forty years.");
assert.deepEqual(by(r, "Dmitri").birth, { year: 1977, month: 6 });
assert.equal(by(r, "Dmitri").living, true);
assert.deepEqual(r.data.partnerships[0].start, { year: 1920 });

// CSV: semicolons, Russian headers, windows-1251, both partners listing each other, problems
const ru = "ид;имя;фамилия;пол;дата рождения;отец;супруги\r\n1;Иван;Орлов;м;1895;;\"2:1920\"\r\n2;Мария;Орлова;ж;весна 1899;;1\r\n3;Николай;Орлов;м;1922;1;\r\n3;Дубль;Орлов;м;;99;\r\n";
const cp1251 = (s) => { const out = []; for (const ch of s) { const c = ch.codePointAt(0); out.push(c < 128 ? c : c === 0x401 ? 0xa8 : c === 0x451 ? 0xb8 : c - 0x410 + 0xc0); } return new Uint8Array(out); };
r = parseImport("семья.csv", decodeText(cp1251(ru)), Y);
assert.ok(r.ok);
assert.equal(r.data.people.length, 3);
assert.equal(r.data.people[0].givenName, "Иван");
assert.equal(r.data.people[1].gender, "female");
assert.equal(r.data.partnerships.length, 1);
assert.deepEqual(r.data.partnerships[0].start, { year: 1920 });
assert.equal(r.data.parentLinks.length, 1);
assert.deepEqual(r.warnings, { badDates: 1, unknownRefs: 1, duplicateIds: 1 });
assert.equal(r.data.people[0].living, false); // born 1895, no death given

// CSV errors
assert.deepEqual(parseImport("x.csv", "a,b\n1,2\n", Y), { ok: false, error: "noHeader" });
assert.deepEqual(parseImport("x.csv", "given_name,surname\n", Y), { ok: false, error: "noPeople" });
assert.deepEqual(parseImport("x.csv", "  \n", Y), { ok: false, error: "empty" });

// JSON
r = parseImport("banyan-sample.json", read("banyan-sample.json"), Y);
assert.ok(r.ok); assert.equal(r.format, "json");
assert.equal(r.data.people.length, 5);
assert.equal(r.data.parentLinks.length, 4);
assert.equal(r.data.partnerships.length, 2);
assert.deepEqual(by(r, "Nikolai").birth, { year: 1922, month: 3, day: 14 });
assert.equal(by(r, "Maria").maidenName, "Belova");
assert.deepEqual(parseImport("x.json", "{oops", Y), { ok: false, error: "unreadable" });

// GEDCOM
r = parseImport("banyan-sample.ged", read("banyan-sample.ged"), Y);
assert.ok(r.ok); assert.equal(r.format, "gedcom");
assert.equal(r.data.people.length, 5);
assert.equal(r.data.parentLinks.length, 4);
assert.equal(r.data.partnerships.length, 2);
const maria = by(r, "Maria");
assert.equal(maria.patronymic, "Stepanovna"); assert.equal(maria.surname, "Orlova"); assert.equal(maria.maidenName, "Belova");
assert.deepEqual(by(r, "Ivan").birth, { year: 1895, approx: true });
assert.deepEqual(by(r, "Nikolai").birth, { year: 1922, month: 3, day: 14 });
assert.equal(by(r, "Elena").notes, "Taught mathematics for forty years.");
assert.equal(by(r, "Elena").birthPlace, "Saratov");
assert.equal(by(r, "Sergei").living, true);
assert.equal(r.data.partnerships[0].kind, "married");
// GEDCOM oddities: DEAT Y, ranges, adoption, notes with CONT/CONC, sniffing without extension
const ged = `0 HEAD\n0 @A@ INDI\n1 NAME John /Smith/\n1 BIRT\n2 DATE BET 1990 AND 1995\n1 DEAT Y\n1 NOTE First line\n2 CONT second\n2 CONC  joined\n0 @B@ INDI\n1 NAME Kid /Smith/\n1 BIRT\n2 DATE 5 JUN 2015\n1 FAMC @F@\n2 PEDI adopted\n0 @C@ INDI\n1 NAME /Lone/\n1 BIRT\n2 DATE someday\n0 @F@ FAM\n1 HUSB @A@\n1 CHIL @B@\n1 CHIL @Z@\n0 TRLR\n`;
r = parseImport("export.txt", ged, Y);
assert.ok(r.ok); assert.equal(r.format, "gedcom");
assert.equal(by(r, "John").living, false);
assert.deepEqual(by(r, "John").birth, { year: 1990, approx: true, original: "BET 1990 AND 1995" });
assert.equal(by(r, "John").notes, "First line\nsecond joined");
assert.equal(r.data.parentLinks.length, 1);
assert.equal(r.data.parentLinks[0].kind, "adoptive");
assert.equal(r.data.partnerships.length, 0);
assert.deepEqual(r.warnings, { badDates: 1, unknownRefs: 1, duplicateIds: 0 });
assert.equal(r.data.people[2].surname, "Lone");
// GEDCOM dates that say more than a date: the record is kept beside the date
const dated = (value) => {
  const out = parseImport("d.ged", `0 HEAD\n0 @A@ INDI\n1 NAME A /B/\n1 BIRT\n2 DATE ${value}\n0 TRLR\n`, Y);
  return out.ok ? [out.data.people[0].birth, out.warnings.badDates] : out;
};
assert.deepEqual(dated("@#DJULIAN@ 12 MAR 1890"), [{ year: 1890, month: 3, day: 12, original: "@#DJULIAN@ 12 MAR 1890" }, 0]);
assert.deepEqual(dated("BEF 1900"), [{ year: 1900, approx: true, original: "BEF 1900" }, 0]);
assert.deepEqual(dated("FROM 1890  TO 1895"), [{ year: 1890, approx: true, original: "FROM 1890 TO 1895" }, 0]);
assert.deepEqual(dated("INT 1890 (со слов бабушки)"), [{ year: 1890, approx: true, original: "INT 1890 (со слов бабушки)" }, 0]);
assert.deepEqual(dated("EST 1895"), [{ year: 1895, approx: true, original: "EST 1895" }, 0]);
// ...and plain ones, which need no record
assert.deepEqual(dated("abt. 1895"), [{ year: 1895, approx: true }, 0]);
assert.deepEqual(dated("@#DGREGORIAN@ 03 APR 1894"), [{ year: 1894, month: 4, day: 3 }, 0]);
// ...and ones that cannot be read
assert.deepEqual(dated("@#DHEBREW@ 5 TSH 5650"), [undefined, 1]);
assert.deepEqual(dated("31 FEB 1890"), [undefined, 1]);
assert.deepEqual(dated("@#DJULIAN@ 12 MAR 2090"), [undefined, 1]);
// A marriage and a divorce keep their records too
r = parseImport("m.ged", `0 HEAD\n0 @A@ INDI\n1 NAME A /B/\n0 @C@ INDI\n1 NAME C /D/\n0 @F@ FAM\n1 HUSB @A@\n1 WIFE @C@\n1 MARR\n2 DATE @#DJULIAN@ 2 FEB 1910\n1 DIV\n2 DATE AFT 1925\n0 TRLR\n`, Y);
assert.deepEqual(r.data.partnerships[0].start, { year: 1910, month: 2, day: 2, original: "@#DJULIAN@ 2 FEB 1910" });
assert.deepEqual(r.data.partnerships[0].end, { year: 1925, approx: true, original: "AFT 1925" });
// JSON: a record that agrees with its date is kept, any other is dropped
const jsonDate = (birth) => parseImport("d.json", JSON.stringify({ people: [{ id: "a", givenName: "A", birth }] }), Y).data.people[0].birth;
assert.deepEqual(jsonDate({ year: 1890, month: 3, day: 12, original: "@#DJULIAN@ 12 MAR 1890" }), { year: 1890, month: 3, day: 12, original: "@#DJULIAN@ 12 MAR 1890" });
assert.deepEqual(jsonDate({ year: 1891, original: "@#DJULIAN@ 12 MAR 1890" }), { year: 1891 });
assert.deepEqual(jsonDate({ year: 1890, original: "sometime in spring" }), { year: 1890 });
// A research package is recognized by its "format" and read by research-import.ts;
// the three older formats come out as before, as normalized packages
const research = readFileSync(new URL("../public/samples/banyan-research-sample.json", import.meta.url), "utf8");
assert.equal(isResearchPackage(research), true);
assert.equal(isResearchPackage("\uFEFF" + research), true);
assert.equal(isResearchPackage(read("banyan-sample.json")), false);
assert.equal(isResearchPackage(read("banyan-sample.csv")), false);
assert.equal(isResearchPackage(read("banyan-sample.ged")), false);
assert.equal(isResearchPackage('{"format":"other"}'), false);
let pr = readImport("pack.json", research, { currentYear: Y });
assert.ok(pr.ok);
assert.equal(pr.package.format, "research");
assert.equal(pr.package.case.id, "orlovy-2027");
for (const [file, format] of [["banyan-sample.csv", "csv"], ["banyan-sample.ged", "gedcom"], ["banyan-sample.json", "json"]]) {
  const plain = parseImport(file, read(file), Y);
  const wrapped = readImport(file, read(file), { currentYear: Y });
  assert.ok(plain.ok && wrapped.ok);
  assert.equal(wrapped.package.format, format);
  assert.equal(wrapped.package.people.length, plain.data.people.length);
  assert.ok(wrapped.package.people.length >= 1);
  assert.ok(wrapped.package.people.every((p) => p.kind === "new"));
}
// an empty file is refused the same way
assert.deepEqual(readImport("x.json", "", { currentYear: Y }), { ok: false, error: "empty" });
console.log("all import tests passed");
