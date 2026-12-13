import assert from "node:assert/strict";
import { foldName, matchScore, searchPeople } from "../src/lib/search.ts";

const person = (id, givenName, surname, extra = {}) => ({
  id,
  givenName,
  surname,
  gender: "unknown",
  living: false,
  ...extra,
});

const ivan = person("1", "Иван", "Орлов", { patronymic: "Петрович" });
const olga = person("2", "Ольга", "Смирнова", { maidenName: "Орлова" });
const tatiana = person("3", "Tatiana", "Ivanova");
const yakov = person("4", "Яков", "Хрущёв");
const people = [ivan, olga, tatiana, yakov];
const ids = (q) => searchPeople(people, q, "ru").map((p) => p.id);

// Both scripts fold to the same letters.
assert.equal(foldName("Tatyana"), foldName("Татьяна"));
assert.equal(foldName("Хрущёв"), foldName("Khrushchev"));
assert.equal(foldName("Евгений"), foldName("Evgeniy"));
assert.equal(foldName("Евгений"), foldName("Evgeny"));

// Any word of the name, in either script, with the case ignored.
assert.deepEqual(ids("ива"), ["1", "3"]);
assert.deepEqual(ids("Ivan"), ["1", "3"]);
assert.deepEqual(ids("петр"), ["1"]);
assert.deepEqual(ids("Petrovich"), ["1"]);
assert.deepEqual(ids("tatya"), ["3"]);
assert.deepEqual(ids("Тати"), ["3"]);
assert.deepEqual(ids("jakov"), ["4"]);
assert.deepEqual(ids("Хрущев"), ["4"]);
// The maiden name finds her too.
assert.deepEqual(ids("орлова"), ["2"]);
assert.deepEqual(ids("Orlov"), ["1", "2"]);
// Every word has to match, in any order.
assert.deepEqual(ids("орлов иван"), ["1"]);
assert.deepEqual(ids("иван смирнова"), []);
// A word inside a name is not a match: words are matched from their start.
assert.deepEqual(ids("лов"), []);
// An empty query lists everyone, by surname.
assert.equal(ids("  ").length, 4);
// A whole word ranks above the start of one.
assert.ok(matchScore(ivan, "Орлов") > matchScore(olga, "Орлов"));
console.log("search: ok");
