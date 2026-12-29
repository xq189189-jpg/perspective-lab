const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "..", "study.js"), "utf8");
const { moves, pose } = vm.runInNewContext(source + "; Study");

test("Random practice skips the neutral pose and the immediately previous move", () => {
  assert.equal(new Set(moves.map(([name]) => name)).size, 25);
  let previous = 0;
  for (let i = 0; i < 500; i++) {
    const { t } = pose(0, previous);
    assert.ok(moves[t - 1]);
    assert.notEqual(t, 6);
    assert.notEqual(t, previous);
    previous = t;
  }
  const neutral = pose(6);
  for (const key of ["bend", "lean", "turn", "look", "nod", "tilt"])
    assert.equal(neutral[key], 0);
});

test("Every action keeps both sides within joint limits across mirrored poses", () => {
  const limits = [
    [4, 166], [-45, 98], [3, 132], [-28, 99], [2, 128], [2, 45],
    [-14, 14], [-18, 18],
  ];
  for (let t = 1; t <= moves.length; t++) {
    for (const side of [-1, 1]) {
      const p = pose(t, 0, side);
      assert.equal(p.t, t);
      assert.equal(p.side, side);
      assert.equal(p.sides.length, 2);
      for (const angles of p.sides) {
        assert.equal(angles.length, 9);
        assert.ok(angles.every(Number.isFinite));
        limits.forEach(([min, max], i) => {
          assert.ok(angles[i] >= min && angles[i] <= max, moves[t - 1][0]);
        });
      }
    }
  }
});
