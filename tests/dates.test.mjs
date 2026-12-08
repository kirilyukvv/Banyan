import assert from "node:assert/strict";
const { parseDateRecord, dateOfRecord, withOriginal, julianToGregorian, newStyle, describeDate, describeDateInFull } = await import("../src/lib/dates.ts");

// Reading a record
assert.deepEqual(parseDateRecord("14 MAR 1922"), { kind: "exact", first: { year: 1922, month: 3, day: 14 }, second: undefined, phrase: undefined, plain: true });
assert.deepEqual(parseDateRecord("@#DJULIAN@ 12 MAR 1890").first, { year: 1890, month: 3, day: 12, julian: true });
assert.deepEqual(parseDateRecord("julian 12 mar 1890").first, { year: 1890, month: 3, day: 12, julian: true }); // GEDCOM 7
assert.equal(parseDateRecord("ABT 1895").plain, true);
assert.equal(parseDateRecord("EST 1895").plain, false);
assert.equal(parseDateRecord("@#DGREGORIAN@ 1895").plain, true);
const between = parseDateRecord("BET 1890 AND MAR 1895");
assert.equal(between.kind, "between");
assert.deepEqual(between.second, { year: 1895, month: 3 });
assert.equal(parseDateRecord("FROM 1890").kind, "from");
assert.equal(parseDateRecord("TO 1895").kind, "until");
assert.equal(parseDateRecord("FROM 1890 TO 1895").kind, "fromUntil");
assert.equal(parseDateRecord("INT 1890 (со слов бабушки)").phrase, "со слов бабушки");
assert.equal(parseDateRecord("@#DJULIAN@ ABT 1890").first.julian, true);
for (const bad of ["", "(зимой)", "someday", "31 FEB 1890", "29 FEB 1900", "@#DHEBREW@ 5 TSH 5650", "BET 1890 AND soon", "BET 1 AND 2 AND 3"]) {
  assert.equal(parseDateRecord(bad), null, bad);
}

// The date a record comes down to
const date = (text) => dateOfRecord(parseDateRecord(text));
assert.deepEqual(date("@#DJULIAN@ 12 MAR 1890"), { year: 1890, month: 3, day: 12 });
assert.deepEqual(date("BET 1890 AND 1895"), { year: 1890, approx: true });
assert.deepEqual(date("TO MAR 1895"), { year: 1895, month: 3, approx: true });
// The Julian calendar had a 29 February in 1900; a Gregorian date column has none.
assert.deepEqual(date("@#DJULIAN@ 29 FEB 1900"), { year: 1900, month: 2 });

// A record stays with its date only while it agrees with it and adds to it
assert.deepEqual(withOriginal({ year: 1890, month: 3, day: 12 }, "@#DJULIAN@  12 MAR 1890"), { year: 1890, month: 3, day: 12, original: "@#DJULIAN@ 12 MAR 1890" });
assert.deepEqual(withOriginal({ year: 1890, approx: true }, "BET 1890 AND 1895"), { year: 1890, approx: true, original: "BET 1890 AND 1895" });
assert.deepEqual(withOriginal({ year: 1890 }, "BET 1890 AND 1895"), { year: 1890 }); // no longer approximate
assert.deepEqual(withOriginal({ year: 1900 }, "@#DJULIAN@ 12 MAR 1890"), { year: 1900 }); // changed since
assert.deepEqual(withOriginal({ year: 1895, approx: true }, "ABT 1895"), { year: 1895, approx: true }); // says nothing more
assert.deepEqual(withOriginal({ year: 1895 }, "nonsense"), { year: 1895 });
assert.deepEqual(withOriginal({ year: 1895, original: "BEF 1895" }, null), { year: 1895 });

// Old Style to New Style
assert.deepEqual(julianToGregorian(1890, 3, 12), { year: 1890, month: 3, day: 24 });
assert.deepEqual(julianToGregorian(1917, 10, 25), { year: 1917, month: 11, day: 7 });
assert.deepEqual(julianToGregorian(1918, 1, 31), { year: 1918, month: 2, day: 13 });
assert.deepEqual(julianToGregorian(1900, 2, 29), { year: 1900, month: 3, day: 13 });
assert.deepEqual(julianToGregorian(1899, 12, 20), { year: 1900, month: 1, day: 1 });
assert.deepEqual(julianToGregorian(1700, 2, 18), { year: 1700, month: 2, day: 28 });
assert.deepEqual(newStyle({ year: 1890, month: 3, day: 12, original: "@#DJULIAN@ 12 MAR 1890" }), { year: 1890, month: 3, day: 24 });
assert.equal(newStyle({ year: 1890, month: 3, original: "@#DJULIAN@ MAR 1890" }), undefined);
assert.equal(newStyle({ year: 1890, month: 3, day: 12 }), undefined);

// In words
const en = { unknown: "unknown", about: "about", dateOldStyle: "{date} O.S.", dateNewStyle: "{date} New Style", dateBefore: "before {date}", dateAfter: "after {date}", dateBetween: "between {from} and {to}", dateFrom: "from {date}", dateUntil: "until {date}", dateFromUntil: "from {from} to {to}" };
const words = (text) => describeDate(withOriginal(date(text), text), en);
assert.equal(describeDate(undefined, en), "unknown");
assert.equal(describeDate({ year: 1962, month: 4, day: 16 }, en), "16.04.1962");
assert.equal(describeDate({ year: 1962, month: 4, approx: true }, en), "about 04.1962");
assert.equal(words("@#DJULIAN@ 12 MAR 1890"), "12.03.1890 O.S.");
assert.equal(words("BET 1890 AND 1895"), "between 1890 and 1895");
assert.equal(words("BET @#DJULIAN@ 1 JAN 1890 AND @#DJULIAN@ 5 JAN 1890"), "between 01.01.1890 and 05.01.1890 O.S.");
assert.equal(words("BEF 1900"), "before 1900");
assert.equal(words("AFT MAR 1900"), "after 03.1900");
assert.equal(words("FROM 1890 TO 1895"), "from 1890 to 1895");
assert.equal(words("TO 1895"), "until 1895");
assert.equal(words("CAL 1895"), "about 1895");
assert.equal(words("INT 1890 (со слов бабушки)"), "about 1890 (со слов бабушки)");
assert.equal(describeDateInFull({ year: 1890, month: 3, day: 12, original: "@#DJULIAN@ 12 MAR 1890" }, en), "12.03.1890 O.S. (24.03.1890 New Style)");
assert.equal(describeDateInFull({ year: 1890, approx: true, original: "BET 1890 AND 1895" }, en), "between 1890 and 1895");
// A record that no longer reads is not shown
assert.equal(describeDate({ year: 1890, original: "nonsense" }, en), "1890");
console.log("all dates tests passed");
