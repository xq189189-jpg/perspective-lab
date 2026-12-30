const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const vm = require("node:vm");
const db = new Map();
const localStorage = {
  getItem: (k) => db.get(k),
  setItem: (k, v) => db.set(k, v),
};
const Practice = vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, "..", "practice.js"), "utf8") +
    ";Practice",
  { localStorage },
);
const line = (ps, i = 0) => ({ ps, i });
const straight = line([
  [0, 0],
  [0.5, 0],
]);
test("Only matched targets estimate overshoot, in either direction", () => {
  const target = [
    {
      edges: [
        [
          [0, 0],
          [0.5, 0],
        ],
      ],
    },
  ];
  for (const l of [
    line([
      [0, 0],
      [0.52, 0],
    ]),
    line([
      [0.5, 0],
      [-0.02, 0],
    ]),
  ])
    assert.ok(Math.abs(Practice.analyze([l], target).over - 2) < 1e-6);
  assert.equal(Practice.analyze([straight]).over, null);
  assert.equal(
    Practice.analyze(
      [
        line([
          [0, 0],
          [0, 0.5],
        ]),
      ],
      target,
    ).over,
    null,
  );
  assert.equal(
    Practice.analyze(
      [
        line([
          [0, 0],
          [0.48, 0],
        ]),
      ],
      target,
    ).over,
    0,
  );
});
test("No penalty for painting, separate cells, crossings or rough ink", () => {
  const r = Practice.analyze([
    straight,
    { ...straight, block: true },
    { ...straight, rough: true },
  ]);
  assert.equal(r.count, 1);
  assert.equal(r.repeat, 0);
  assert.equal(Practice.analyze([{ ...straight, block: true }]).jitter, null);
  assert.equal(
    Practice.analyze([
      straight,
      line([
        [0.5, 0],
        [0, 0],
      ]),
    ]).repeat,
    50,
  );
  assert.equal(
    Practice.analyze([
      straight,
      line(straight.ps, 1),
      line([
        [0.2, -0.2],
        [0.2, 0.2],
      ]),
    ]).repeat,
    0,
  );
});
test("Equal sampling separates smooth arcs and abrupt changes", () => {
  const arc = Practice.analyze([
    line(
      Array.from({ length: 161 }, (_, i) => [
        0.2 * Math.cos(i * 0.02),
        0.2 * Math.sin(i * 0.02),
      ]),
    ),
  ]);
  const turns = Practice.analyze([
    line(Array.from({ length: 31 }, (_, i) => [i * 0.01, 0.013 * (i % 2)])),
  ]);
  assert.ok(arc.flow > 90 && arc.flow > turns.flow);
  assert.ok(arc.jitter < turns.jitter);
  assert.equal(Practice.analyze([straight]).flow, null);
  assert.equal(
    Practice.analyze([
      line([
        [0, 0],
        [0, 0],
      ]),
    ]).count,
    0,
  );
});
test("Plan responds to recent estimates, manual focus and missing samples", () => {
  for (const [r, name] of [
    [{}, "shape"],
    [{ jitter: 29 }, "straight"],
    [{ flow: 45 }, "ellipse"],
    [{ arm: 13 }, "arm"],
    [{ torso: 17 }, "torso"],
  ]) {
    const tasks = Practice.plan([r]);
    assert.equal(tasks[0], name);
    assert.equal(new Set(tasks).size, 3);
  }
  assert.equal(Practice.plan([{ jitter: 3 }, { jitter: 50 }])[0], "shape");
  assert.equal(Practice.plan([{ jitter: 90 }], "recall")[0], "recall");
});
test("Daily summary keeps counters and the latest numeric measurements without ink", () => {
  assert.equal(Practice.day(new Date(2026, 0, 2, 23, 59)), "2026-01-02");
  Practice.stroke(true);
  Practice.stroke(false);
  Practice.record({ arm: 7.127, ps: [[1, 2]] });
  Practice.record({ arm: null, flow: 88 });
  assert.deepEqual(JSON.parse(db.get("xingzhun-day-v1:" + Practice.day())), {
    block: 1,
    pen: 1,
    arm: 7.13,
    flow: 88,
  });
});
