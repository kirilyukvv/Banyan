import assert from "node:assert/strict";
const { birthdays, byMonth, isDeceased } = await import("../src/lib/birthdays.ts");

const person = (id, birth, extra = {}) => ({
  id,
  givenName: id,
  surname: "Test",
  gender: "unknown",
  living: true,
  birth,
  ...extra,
});

const today = new Date(2026, 11, 16); // 16 December 2026
const people = [
  person("today", { year: 1980, month: 12, day: 16 }),
  person("tomorrow", { year: 2000, month: 12, day: 17 }),
  person("january", { year: 1990, month: 1, day: 5 }),
  person("past", { year: 1970, month: 12, day: 1 }),
  person("dead", { year: 1900, month: 12, day: 20 }, { living: false, death: { year: 1970 } }),
  person("notLiving", { year: 1890, month: 3, day: 1 }, { living: false }),
  person("yearOnly", { year: 1950 }),
  person("noBirth", undefined),
  // 12 March 1890 Old Style is 24 March New Style.
  person("julian", { year: 1890, month: 3, day: 12, original: "@#DJULIAN@ 12 MAR 1890" }, { living: false }),
  person("leap", { year: 2000, month: 2, day: 29 }),
];

assert.equal(isDeceased(people[4]), true);
assert.equal(isDeceased(people[5]), true);
assert.equal(isDeceased(people[0]), false);

const all = birthdays(people, today, "all");
assert.deepEqual(
  all.list.map((b) => b.person.id),
  ["today", "tomorrow", "dead", "january", "leap", "notLiving", "julian", "past"],
);
assert.equal(all.undated, 2);
const byId = Object.fromEntries(all.list.map((b) => [b.person.id, b]));
assert.equal(byId.today.daysUntil, 0);
assert.equal(byId.today.turns, 46);
assert.equal(byId.tomorrow.daysUntil, 1);
assert.equal(byId.january.turns, 37);
assert.equal(byId.past.daysUntil, 350);
assert.equal(byId.past.turns, 57);
assert.equal(byId.dead.turns, undefined);
assert.equal(byId.dead.deceased, true);
assert.equal(byId.julian.month, 3);
assert.equal(byId.julian.day, 24);
assert.equal(byId.julian.oldStyle, true);
// 2027 is not a leap year: 29 February is kept on the 28th.
assert.equal(byId.leap.daysUntil, 74);
assert.equal(byId.leap.day, 29);

const living = birthdays(people, today, "living");
assert.deepEqual(
  living.list.map((b) => b.person.id),
  ["today", "tomorrow", "january", "leap", "past"],
);
assert.equal(living.undated, 2);

const months = byMonth(all.list, today);
assert.equal(months.length, 12);
assert.equal(months[0].month, 12);
assert.equal(months[1].month, 1);
assert.deepEqual(
  months[0].birthdays.map((b) => b.person.id),
  ["past", "today", "tomorrow", "dead"],
);

console.log("birthdays: ok");
