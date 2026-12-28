const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const files = ["forms.js", "geometry.js", "views.js", "challenges.js"].map(
  (f) => readFileSync(join(__dirname, "..", f), "utf8"),
);
const { pool, scene, makeTask, samplePath, assess } = runInNewContext(
  "const {min,max,abs,sin,cos,hypot,round,PI}=Math;let mode=8;\n" +
    files.join("\n") +
    "\n;({pool:practicePool,scene,makeTask,samplePath,assess(task,paths){course={task};return scorePractice(paths.map(ps=>({ps})),samplePath(task.target),100,1,1).score}})",
);
test("Exercise prompts and targets stay separate for all ten subjects", () => {
  for (const shape of pool) {
    for (let j = 0; j < 20; j++) {
      const a = [0.081 + j * 0.419, Math.sin(j + 0.43) * 1.1, 0.1 + j * 0.35];
      const s = scene(a, shape, false);
      const task = makeTask(s, 4, a);
      assert.ok(task.target.length && task.given.length);
      assert.ok(task.dots.length >= 1);
      assert.equal(
        new Set([...task.target, ...task.given]).size,
        s.edges.length,
      );
      assert.deepEqual(makeTask(s, 4, a), task);
      const mirror = makeTask(s, 5, a);
      mirror.target.forEach(([p, q], i) => {
        assert.ok(p[0] > 0 && q[0] > 0 && p[0] < 0.45 && q[0] < 0.45);
        assert.equal(-p[0], mirror.given[i][0][0]);
      });
      const boundary = makeTask(s, 7, a).target;
      assert.ok(boundary.length >= 3);
      assert.equal(boundary[0][0], boundary.at(-1)[1]);
      const path = makeTask(s, 8, a);
      assert.ok(path.dots.length >= 3);
      assert.equal(path.dots.length, path.target.length + 1);
      assert.equal(assess(path, [path.dots]), 100);
    }
  }
});
test("Connecting dots requires one stroke, starting and ending in order", () => {
  const a = [0.9, 0.36, 0.21],
    task = makeTask(scene(a, 0, false), 8, a);
  assert.equal(assess(task, [task.dots]), 100);
  assert.ok(assess(task, [task.dots.slice().reverse()]) < 100);
  assert.equal(assess(task, task.target), 50);
});
