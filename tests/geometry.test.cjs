// Run with node --test tests/geometry.test.cjs. No browser or packages required.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const files = ["forms.js", "geometry.js", "views.js"].map((f) =>
  readFileSync(join(__dirname, "..", f), "utf8"),
);
const { scene, Views } = runInNewContext(
  "const {min,max,abs,sin,cos,hypot,round,PI}=Math;\n" +
    files.join("\n") +
    "\n;({scene,Views})",
);

test("All lessons and camera presets yield finite, bounded geometry", () => {
  for (let lesson = 0; lesson < 14; lesson++)
    for (let camera = 0; camera < 5; camera++) {
      const poses = Views.sheet(lesson, camera, 2, true);
      assert.equal(poses.length, 4);
      for (const pose of poses) {
        assert.ok(pose.every(Number.isFinite));
        for (const wire of [true, false]) {
          const { edges } = scene(pose, lesson, wire);
          assert.ok(edges.length > 0);
          for (const edge of edges) {
            if (!wire) assert.ok(edge[2]);
            for (const [x, y] of edge.slice(0, 2))
              assert.ok(Math.max(Math.abs(x), Math.abs(y)) < 0.351);
          }
        }
      }
    }
});
test("Head and torso landmarks survive occlusion clipping, with independent twist", () => {
  const head = scene([0.45, 0.3, 0.2], 11, true);
  assert.ok(head.edges.some((e) => e[4] === "眉线"));
  assert.ok(head.edges.some((e) => e[4] === "下颌斜棱"));
  const torso = scene([0.5, 0.8, 0.2, 0.7], 12, true);
  const other = scene([0.5, 0.8, 0.2, -0.7], 12, true);
  assert.ok(torso.edges.every((e) => e[4]));
  assert.notDeepEqual(
    torso.structure.upper.center,
    other.structure.upper.center,
  );
  assert.notDeepEqual(
    torso.structure.lower.center,
    other.structure.lower.center,
  );
});
test("Cut planes use the projected parent box and share its edges", () => {
  for (const lesson of [2, 13]) {
    const { box, cut } = scene([0.85, 0.33, -0.6], lesson, true).structure
      .solids[0];
    const distance = ([x, y], [a, b]) => Math.hypot(x - a, y - b);
    for (const point of cut)
      assert.ok(
        box.some((row) =>
          row.some((a, i) => {
            const b = row[(i + 1) % 4];
            return (
              Math.abs(
                distance(a, point) + distance(point, b) - distance(a, b),
              ) < 1e-8
            );
          }),
        ),
      );
  }
});
test("Both cylinders share the same projected shoulder center", () => {
  const [base, top] = scene([0.31, -0.85, 0.13], 3, true).structure.solids;
  assert.deepEqual(base.axis[0], top.axis[1]);
});
