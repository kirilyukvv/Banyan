import assert from "node:assert/strict";
const { WORLD_EVENTS, placeEvents } = await import("../src/lib/events.ts");

assert.equal(new Set(WORLD_EVENTS.map((e) => e.id)).size, WORLD_EVENTS.length);
for (const e of WORLD_EVENTS) {
  assert.ok(e.name.en && e.name.ru, e.id);
  assert.ok(e.to === undefined || e.to >= e.from, e.id);
}

const x = (year) => (year - 1900) * 6;
const placed = placeEvents(WORLD_EVENTS, x, "en", 2026, 800, 3);
const by = (id) => placed.find((p) => p.event.id === id);
// A lasting event spans whole years; a moment has no width.
assert.equal(by("ww2").x1, x(1939));
assert.equal(by("ww2").x2, x(1946));
assert.equal(by("space").x2, by("space").x1);
assert.equal(by("ukraine").x2, x(2027));
// Events off screen are dropped.
assert.equal(by("napoleon"), undefined);
// The best known events keep their labels, and labels in one row never overlap.
assert.equal(by("ww2").lane, 0);
assert.equal(by("ww1").lane, 0);
for (let lane = 0; lane < 3; lane++) {
  const spans = placed
    .filter((p) => p.lane === lane)
    .map((p) => [p.labelX, p.labelX + p.event.name.en.length * 7.2])
    .sort((a, b) => a[0] - b[0]);
  spans.forEach(
    (s, i) => i && assert.ok(spans[i - 1][1] <= s[0], `lane ${lane}`),
  );
}
// With one row some labels have no room.
const tight = placeEvents(WORLD_EVENTS, x, "en", 2026, 800, 1);
assert.ok(tight.some((p) => p.lane === undefined));
console.log("all event tests passed");
