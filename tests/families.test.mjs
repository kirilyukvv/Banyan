import assert from "node:assert/strict";
const { assignFamilyColors, familyKey } = await import("../src/lib/families.ts");

assert.equal(familyKey("Орлова"), "орлов");
assert.equal(familyKey("Орлов"), "орлов");
assert.equal(familyKey("Королёва"), "королев");
assert.equal(familyKey("Smith"), "smith");
assert.equal(familyKey("  "), null);

const p = (surname) => ({ surname });
let r = assignFamilyColors([p("Орлов"), p("Орлова"), p("Белов"), p("Smith"), p("")]);
// One color per family, all different, given in alphabetical order.
assert.deepEqual(r.colors, { smith: 0, белов: 1, орлов: 2 });
assert.deepEqual(r.fresh, r.colors);

// Stored colors stay; a new family takes a color nobody has yet.
r = assignFamilyColors([p("Орлов"), p("Белов"), p("Яковлев")], { орлов: 0, белов: 5 });
assert.deepEqual(r.colors, { орлов: 0, белов: 5, яковлев: 1 });
assert.deepEqual(r.fresh, { яковлев: 1 });

// A stored color outside the palette is replaced.
r = assignFamilyColors([p("Орлов")], { орлов: 99 });
assert.deepEqual(r.colors, { орлов: 0 });

// More families than colors: colors repeat evenly.
const many = Array.from({ length: 10 }, (_, i) => p("Fam" + String.fromCharCode(97 + i)));
r = assignFamilyColors(many);
assert.deepEqual(Object.values(r.colors), [0, 1, 2, 3, 4, 5, 6, 7, 0, 1]);
console.log("all family tests passed");
