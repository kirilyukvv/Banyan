import assert from "node:assert/strict";
const { cropFor, fitWithin } = await import("../src/lib/image.ts");

assert.deepEqual(fitWithin(4000, 3000, 1600), { width: 1600, height: 1200 });
assert.deepEqual(fitWithin(800, 600, 1600), { width: 800, height: 600 });

// At zoom 1 the crop is the largest centered square.
assert.deepEqual(cropFor(400, 300, 1, 200, 150), { x: 50, y: 0, size: 300 });
// Zooming in halves it around the center.
assert.deepEqual(cropFor(400, 300, 2, 200, 150), { x: 125, y: 75, size: 150 });
// The square never leaves the image.
assert.deepEqual(cropFor(400, 300, 2, 0, 0), { x: 0, y: 0, size: 150 });
assert.deepEqual(cropFor(400, 300, 2, 999, 999), { x: 250, y: 150, size: 150 });
// Zoom stays within its limits.
assert.equal(cropFor(400, 300, 0.2, 200, 150).size, 300);
assert.equal(cropFor(400, 300, 99, 200, 150).size, 75);
console.log("all image tests passed");
