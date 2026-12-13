import assert from "node:assert/strict";
const { layoutTimeline } = await import("../src/lib/layout.ts");

const person = (id, year) => ({
  id,
  givenName: id,
  surname: "",
  gender: "unknown",
  living: false,
  birth: { year },
});
const link = (childId, parentId) => ({ childId, parentId, kind: "biological" });
const pair = (a, b) => ({ id: `${a}-${b}`, a, b, kind: "married" });
const rowsOf = (tree) => {
  const layout = layoutTimeline(tree, 2026);
  assert.equal(layout.rows.length, tree.people.length);
  return Object.fromEntries(layout.rows.map((r) => [r.person.id, r.row]));
};

// A husband with a father, a wife with both parents and a sister, and a long
// line of the couple's descendants.
const tree = {
  people: [
    person("miron", 1880),
    person("grigory", 1908),
    person("pavlina", 1911),
    person("dmitry", 1885),
    person("evdokia", 1887),
    person("sister", 1915),
    person("nina", 1935),
    person("stefan", 1930),
    person("vera", 1931),
    person("olga", 1960),
    person("irina", 1958),
    person("larisa", 1962),
  ],
  parentLinks: [
    link("grigory", "miron"),
    link("pavlina", "dmitry"),
    link("pavlina", "evdokia"),
    link("sister", "dmitry"),
    link("sister", "evdokia"),
    link("nina", "grigory"),
    link("nina", "pavlina"),
    link("stefan", "grigory"),
    link("stefan", "pavlina"),
    link("olga", "stefan"),
    link("olga", "vera"),
    link("irina", "stefan"),
    link("irina", "vera"),
    link("larisa", "nina"),
  ],
  partnerships: [
    pair("grigory", "pavlina"),
    pair("dmitry", "evdokia"),
    pair("stefan", "vera"),
  ],
};
const row = rowsOf(tree);

// Every couple sits on neighbouring rows.
for (const p of tree.partnerships) {
  assert.equal(Math.abs(row[p.a] - row[p.b]), 1, `${p.a} and ${p.b}`);
}
// Parents are above their children.
for (const l of tree.parentLinks) {
  assert.ok(
    row[l.parentId] < row[l.childId],
    `${l.parentId} above ${l.childId}`,
  );
}
// The wife's parents are just above the couple, not below its descendants.
assert.ok(row.pavlina - row.dmitry <= 3);
assert.ok(row.pavlina - row.evdokia <= 3);
// Her sister is still in the chart, after the couple's descendants.
assert.ok(row.sister > row.larisa);

// The same holds when the wife's family is the older one and is walked first.
const flipped = {
  ...tree,
  people: tree.people.map((p) =>
    p.id === "dmitry" ? person("dmitry", 1860) : p,
  ),
};
const row2 = rowsOf(flipped);
assert.equal(Math.abs(row2.grigory - row2.pavlina), 1);
assert.ok(row2.grigory - row2.miron <= 3);

// Two marriages: both partners stay next to the person.
const twice = {
  people: [
    person("a", 1950),
    person("w1", 1952),
    person("w2", 1960),
    person("k1", 1975),
    person("k2", 1990),
    person("f2", 1930),
  ],
  parentLinks: [
    link("k1", "a"),
    link("k1", "w1"),
    link("k2", "a"),
    link("k2", "w2"),
    link("w2", "f2"),
  ],
  partnerships: [pair("a", "w1"), pair("a", "w2")],
};
const row3 = rowsOf(twice);
assert.ok(Math.abs(row3.a - row3.w1) <= 2 && Math.abs(row3.a - row3.w2) <= 2);
assert.ok(row3.f2 < row3.w2);
// A hypothesis parent link does not date the child
{
  const t = {
    people: [person("dad", 1900), { ...person("kid", 0), birth: undefined }],
    parentLinks: [link("kid", "dad")],
    partnerships: [],
    assertions: [
      {
        id: "h",
        subject: { link: { childId: "kid", parentId: "dad" } },
        field: "link",
        value: null,
        status: "hypothesis",
        accepted: true,
        sources: [],
      },
    ],
  };
  const withHyp = layoutTimeline(t, 2026).byId.get("kid");
  const without = layoutTimeline({ ...t, assertions: [] }, 2026).byId.get("kid");
  assert.equal(without.start, 1925);
  assert.notEqual(withHyp.start, 1925);
}
console.log("all layout tests passed");
