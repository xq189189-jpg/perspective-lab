const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const files = ["brush.js", "worksheet.js"].map((name) =>
  readFileSync(join(__dirname, "..", name), "utf8"),
);
const { Brush, Worksheet } = runInNewContext(
  files.join("\n") + "\n;({Brush,Worksheet})",
  { Blob },
);
const line = {
  i: 0,
  width: 0.006,
  pressure: true,
  ps: [
    [-0.45, 0, 0.1],
    [0.45, 0, 0.9],
  ],
};
test("fast erase crosses one sparse stroke, preserves pressure and unrelated cells", () => {
  const other = { ...line, i: 1 };
  const result = Brush.erase([line, other], 0, [0, -0.5], [0, 0.5], 200);
  assert.equal(result.length, 3);
  assert.equal(result[2], other);
  assert.equal(line.ps.length, 2);
  assert.ok(Math.abs(result[0].ps[1][0] + 0.053) < 1e-8);
  assert.ok(Math.abs(result[1].ps[0][0] - 0.053) < 1e-8);
  assert.ok(result[0].ps[1][2] > 0.4 && result[1].ps[0][2] < 0.6);
});
test("disk eraser clips multiple passes without connecting fragments", () => {
  const pts = [
    [-0.3, 0],
    [0.3, 0],
    [0.3, 0.3],
    [0, 0.3],
    [0, -0.3],
  ];
  const result = Brush.erase(
    [{ ...line, pressure: false, ps: pts }],
    0,
    [0, 0],
    [0, 0],
    200,
  );
  assert.equal(result.length, 3);
  assert.ok(
    result
      .flatMap((s) => s.ps)
      .every((p) => Math.hypot(...p.slice(0, 2)) > 0.052),
  );
});
test("whole stroke option and no-op erase", () => {
  const lines = [line];
  assert.equal(Brush.erase(lines, 0, [0, 0.3], [0.4, 0.3], 200), lines);
  Brush.set({ whole: true });
  assert.equal(Brush.erase(lines, 0, [0, 0], [0, 0], 200).length, 0);
  Brush.set(Brush.defaults);
});
test("stabilization preserves endpoints", () => {
  const stroke = { ps: [] };
  for (const p of [
    [0, 0, 0.3],
    [0.03, 0.01, 0.3],
    [0.06, 0, 0.3],
  ])
    Brush.append(stroke, p, 200, 80);
  assert.equal(stroke.ps[0][0], 0);
  assert.equal(stroke.ps.at(-1)[0], 0.06);
  assert.ok(stroke.ps[1][1] < 0.01);
});
test("portable worksheet round trip and input limits", async () => {
  const data = {
    lesson: 12,
    n: 1,
    camera: 4,
    wire: true,
    mode: 2,
    mirror: false,
    cell: 0,
    angles: [[0.1, 0.2, 0.4, -0.7]],
    lines: [line],
  };
  const text = await Worksheet.encode(data).text();
  assert.deepEqual(JSON.parse(JSON.stringify(Worksheet.parse(text))), data);
  for (const invalid of [
    { n: 0 },
    { cell: 1 },
    { angles: [[0, 0, 0]] },
    { lesson: 20 },
    {
      lines: [
        {
          ...line,
          ps: [
            [0, 0, 1],
            [0, null, 1],
          ],
        },
      ],
    },
  ]) {
    assert.throws(() =>
      Worksheet.parse(JSON.stringify({ ...JSON.parse(text), ...invalid })),
    );
  }
});

test("Layer erasing leaves overlapping ink on the other layer untouched", () => {
  const draft = { ...line, rough: true };
  const keep = Brush.erase([line, draft], 0, [0, -1], [0, 1], 200, true);
  assert.ok(keep.includes(line));
  assert.ok(!keep.includes(draft));
  const ink = Brush.erase([line, draft], 0, [0, -1], [0, 1], 200, false);
  assert.ok(ink.includes(draft));
  assert.ok(!ink.includes(line));
});
