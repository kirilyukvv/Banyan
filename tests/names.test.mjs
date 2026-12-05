import assert from "node:assert/strict";
import {
  patronymicFor,
  patronymicFrom,
  suggestRelative,
  surnameFor,
} from "../src/lib/names.ts";

const eq = assert.equal;
eq(surnameFor("Орлов", "female"), "Орлова");
eq(surnameFor("Орлова", "male"), "Орлов");
eq(surnameFor("Орлова", "female"), "Орлова");
eq(surnameFor("Орлова", "unknown"), "Орлова");
eq(surnameFor("Достоевский", "female"), "Достоевская");
eq(surnameFor("Никитина", "male"), "Никитин");
eq(surnameFor("Orlov", "female"), "Orlova");
eq(surnameFor("Kowalsky", "female"), "Kowalskaya");
eq(surnameFor("Martin", "female"), "Martin");
eq(surnameFor("Шевченко", "female"), "Шевченко");

for (const [father, son, daughter] of [
  ["Иван", "Иванович", "Ивановна"],
  ["Сергей", "Сергеевич", "Сергеевна"],
  ["Николай", "Николаевич", "Николаевна"],
  ["Дмитрий", "Дмитриевич", "Дмитриевна"],
  ["Василий", "Васильевич", "Васильевна"],
  ["Юрий", "Юрьевич", "Юрьевна"],
  ["Георгий", "Георгиевич", "Георгиевна"],
  ["Игорь", "Игоревич", "Игоревна"],
  ["Пётр", "Петрович", "Петровна"],
  ["Павел", "Павлович", "Павловна"],
  ["Михаил", "Михайлович", "Михайловна"],
  ["Илья", "Ильич", "Ильинична"],
  ["Никита", "Никитич", "Никитична"],
  ["Максим", "Максимович", "Максимовна"],
]) {
  eq(patronymicFrom(father, "male"), son);
  eq(patronymicFrom(father, "female"), daughter);
}
eq(patronymicFrom("Ivan", "male"), undefined);
eq(patronymicFrom("Иван", "unknown"), undefined);
eq(patronymicFor("Иванович", "female"), "Ивановна");
eq(patronymicFor("Сергеевна", "male"), "Сергеевич");
eq(patronymicFor("Ильич", "female"), undefined);

const person = (p) => ({
  id: "x",
  surname: "",
  gender: "unknown",
  living: true,
  ...p,
});
const ivan = person({
  givenName: "Иван",
  patronymic: "Петрович",
  surname: "Орлов",
  gender: "male",
  residence: { name: "Тверь", lat: 56.86, lng: 35.9 },
});
const anna = person({
  givenName: "Анна",
  patronymic: "Сергеевна",
  surname: "Орлова",
  maidenName: "Белова",
  gender: "female",
});

assert.deepEqual(suggestRelative("child", ivan, "unknown"), {
  surname: "Орлов",
  patronymic: undefined,
});
assert.deepEqual(suggestRelative("child", ivan, "female"), {
  surname: "Орлова",
  patronymic: "Ивановна",
});
assert.deepEqual(suggestRelative("child", anna, "male", ivan), {
  surname: "Орлов",
  patronymic: "Иванович",
});
assert.deepEqual(suggestRelative("child", anna, "male"), {
  surname: "Орлов",
  patronymic: undefined,
});
assert.deepEqual(suggestRelative("partner", ivan, "unknown"), {
  gender: "female",
  surname: "Орлова",
  residence: ivan.residence,
});
assert.deepEqual(suggestRelative("sibling", anna, "male"), {
  surname: "Белов",
  patronymic: "Сергеевич",
});
assert.deepEqual(suggestRelative("parent", anna, "male"), { surname: "Белов" });

console.log("all name tests passed");
