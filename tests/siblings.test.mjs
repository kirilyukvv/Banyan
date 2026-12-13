import assert from "node:assert/strict";
const { siblingGroups } = await import("../src/lib/siblings.ts");

// Father F has M1 (first wife) and M2 (second wife). Me and Full are children
// of F and M2; Half is a child of F and M1; Unsure has only F recorded.
// M2's partner before F was X; Step is their child. Kid is a child brought in
// by a step link to F.
const links = [
  ["me", "F"], ["me", "M2"],
  ["full", "F"], ["full", "M2"],
  ["half", "F"], ["half", "M1"],
  ["unsure", "F"],
  ["step", "X"], ["step", "M2", "step"],
  ["stepkid", "F", "step"], ["stepkid", "Y"],
  ["other", "X"], ["other", "Z"],
];
const parents = new Map();
const children = new Map();
const kinds = new Map();
for (const [c, p, kind] of links) {
  parents.set(c, [...(parents.get(c) ?? []), p]);
  children.set(p, [...(children.get(p) ?? []), c]);
  if (kind) kinds.set(`${c}:${p}`, kind);
}
const partners = new Map([
  ["F", ["M1", "M2"]],
  ["M1", ["F"]],
  ["M2", ["F", "X"]],
  ["X", ["M2"]],
]);
const g = siblingGroups("me", {
  parents,
  children,
  partners,
  kindOf: (c, p) => kinds.get(`${c}:${p}`),
});
assert.deepEqual(g.full, ["full"]);
assert.deepEqual(g.half, [{ parentId: "F", ids: ["half"] }]);
assert.deepEqual(g.unknown, ["unsure"]);
// "step" is reached through M2 (a step link), "stepkid" through F (a step
// link), "other" through M2's partner X. None shares a parent with "me".
assert.deepEqual(g.step.sort(), ["other", "step", "stepkid"]);

// Adoptive parents count as parents: two adopted children are full siblings.
const a = siblingGroups("a", {
  parents: new Map([["a", ["P", "Q"]], ["b", ["P", "Q"]]]),
  children: new Map([["P", ["a", "b"]], ["Q", ["a", "b"]]]),
  partners: new Map(),
  kindOf: () => "adoptive",
});
assert.deepEqual(a.full, ["b"]);

// No parents, no siblings.
const none = siblingGroups("x", { parents: new Map(), children: new Map(), partners: new Map(), kindOf: () => undefined });
assert.deepEqual(none, { full: [], half: [], step: [], unknown: [] });
console.log("all sibling tests passed");
