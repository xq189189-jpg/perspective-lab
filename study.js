// Pose entries use degrees. The two limb arrays describe opposite sides:
// arm abduction, forward swing, elbow, hip, knee, stance, inward rotation.
const Study = (() => {
  const moves = [
    [
      "重心偏移",
      [4, 18, 9],
      [21, 10, 49, 12, 20, 14, 12],
      [9, -8, 14, -4, 6, 5, 3],
    ],
    [
      "迈步奔跑",
      [19, 26, 6],
      [18, -39, 66, 54, 60, 8, -4],
      [15, 41, 77, -22, 41, 7, 12],
    ],
    [
      "伸展举手",
      [-7, 18, 13],
      [148, 4, 22, 5, 13, 16, 8],
      [65, 17, 38, 0, 8, 20, -8],
    ],
    [
      "转身出拳",
      [13, 41, 6],
      [13, 81, 10, -9, 12, 19, 22],
      [25, 8, 111, 29, 37, 14, 36],
    ],
    [
      "屈膝下蹲",
      [26, 12, 5],
      [25, 54, 32, 68, 94, 17, 3],
      [23, 43, 35, 65, 89, 18, 5],
    ],
    ["原始姿态", [0, 0, 0], [], []],
    [
      "侧身舒展",
      [-9, 28, 17],
      [132, 19, 32, 22, 30, 26, 0],
      [97, 12, 25, -8, 11, 28, 0],
    ],
    [
      "弓步前探",
      [24, 32, 14],
      [19, 53, 18, 55, 59, 18, 16],
      [37, -24, 23, -21, 14, 9, 3],
    ],
    [
      "展臂平衡",
      [5, 18, 13],
      [88, 0, 13, 19, 25, 16, 0],
      [89, 9, 18, -12, 44, 31, 0],
    ],
    [
      "高抬膝",
      [10, 30, 9],
      [14, 29, 101, 77, 85, 8, 12],
      [43, -20, 30, 0, 7, 5, 0],
    ],
    [
      "回眸转身",
      [2, 46, 5],
      [16, 7, 27, 4, 9, 7, 9],
      [24, -16, 23, -10, 20, 13, 0],
    ],
    [
      "跃起收腿",
      [-11, 21, 10],
      [146, 6, 19, 44, 87, 14, 0],
      [75, -22, 26, -21, 82, 14, 0],
    ],
    [
      "坐姿前倾",
      [23, 9, 4],
      [14, 15, 43, 87, 93, 9, 8],
      [16, 23, 30, 83, 79, 13, 6],
    ],
    [
      "挥手招呼",
      [-2, 21, 9],
      [96, 4, 93, 4, 7, 9, 4],
      [9, 7, 25, 9, 12, 12, 7],
    ],
    [
      "抬手遮阳",
      [-7, 15, 7],
      [41, 65, 84, 0, 8, 12, 46],
      [14, -5, 12, 11, 18, 12, 0],
    ],
    [
      "侧向跨步",
      [14, 28, 19],
      [54, 23, 25, 39, 55, 31, 7],
      [74, -13, 16, 1, 10, 38, 0],
    ],
    [
      "向前伸手",
      [15, 30, 6],
      [8, 88, 6, 17, 20, 10, 15],
      [24, -25, 23, -18, 21, 16, 0],
    ],
    [
      "抬腿前踢",
      [-15, 24, 10],
      [68, -16, 23, 84, 12, 8, 0],
      [46, 22, 55, 1, 8, 6, 12],
    ],
    [
      "双臂前抱",
      [6, 5, 3],
      [22, 25, 92, 8, 13, 6, 64],
      [17, 19, 97, 0, 8, 7, 68],
    ],
    [
      "低头读书",
      [8, 8, 4],
      [14, 14, 88, 6, 8, 8, 29],
      [13, 17, 83, 10, 13, 11, 30],
    ],
    [
      "投掷蓄力",
      [-12, 45, 16],
      [85, -39, 89, -13, 16, 19, 0],
      [35, 58, 12, 28, 33, 21, 15],
    ],
    [
      "跪姿起身",
      [22, 23, 9],
      [18, 23, 38, 77, 98, 12, 11],
      [25, -9, 36, -12, 116, 10, 0],
    ],
    [
      "弯腰拾物",
      [55, 21, 13],
      [12, 6, 8, 25, 42, 8, 4],
      [27, -30, 18, -8, 21, 10, 0],
    ],
    [
      "双臂上举",
      [-13, 6, 6],
      [159, 9, 18, 4, 9, 11, 0],
      [152, -1, 21, 1, 7, 12, 0],
    ],
    [
      "后撤防守",
      [-5, 32, 8],
      [15, 43, 76, -14, 22, 21, 17],
      [18, 19, 111, 26, 33, 19, 27],
    ],
  ];
  const rand = (a, b) => a + Math.random() * (b - a),
    limit = (v, a, b) => Math.max(a, Math.min(b, v));
  function pose(fixed = 0, previous = 0, side = Math.random() < 0.5 ? 1 : -1) {
    const pool = moves
      .map((_, i) => i + 1)
      .filter((i) => i !== 6 && i !== previous);
    const t = fixed || pool[Math.floor(Math.random() * pool.length)];
    const [, body, first, other] = moves[t - 1];
    const gain = rand(0.87, 1.07),
      direction = [4, 8, 17, 21].includes(t) ? -side : side;
    const jitter = rand(-4, 4);
    const p = {
      t,
      side,
      variant: Math.floor(rand(0, 7)),
      bend: body[0] * gain + jitter,
      turn: body[1] * direction * gain,
      lean: body[2] * side * rand(0.45, 1) + jitter,
      look:
        t === 11
          ? 50 * side
          : t === 17
            ? -15 * direction
            : rand(-28, 28) - body[1] * direction * 0.27,
      nod: t === 20 || t === 23 ? 23 : t === 15 ? -18 : rand(-16, 17),
      tilt: rand(-11, 11),
      sides: [1, -1].map((s) => {
        const data = s === side ? first : other;
        const a = [0, 1, 2, 3, 4, 5, 6].map(
          (i) =>
            (data[i] || 0) * (i === 6 ? 1 : gain) +
            rand(-1, 1) * [7, 6, 7, 4, 4, 4, 5][i],
        );
        return [
          limit(a[0], 4, 166),
          limit(a[1], -45, 98),
          limit(a[2], 3, 132),
          limit(a[3], -28, 99),
          limit(a[4], 2, 128),
          limit(a[5], 2, 45),
          rand(-14, 14),
          rand(-18, 18),
          a[6],
        ];
      }),
    };
    if (t === 6)
      Object.assign(p, { bend: 0, lean: 0, turn: 0, look: 0, nod: 0, tilt: 0 });
    return p;
  }
  return { moves, pose };
})();

// Build construction guides in model space so they follow the pose and lens.
function structureLines(fig, rig, cam, canvas, flip, enabled, alpha) {
  const { bone, world, limbs, model } = fig;
  const { Vector3: V, Quaternion: Q } = THREE;
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height,
    unit = Math.min(w, h) / 560;
  const red = "#db4939",
    green = "#00836f",
    blue = "#2d58c4";
  const mid = (a, b) => a.clone().lerp(b, 0.5);
  c.save();
  c.globalAlpha = alpha;
  c.lineJoin = c.lineCap = "round";
  function line(points, color, width = 2, dash = false) {
    c.beginPath();
    let last = false;
    for (const v of points) {
      const p = v.clone().project(cam);
      if (!Number.isFinite(p.x) || Math.abs(p.z) > 1) {
        last = false;
        continue;
      }
      const x = (w * (1 + p.x * (flip ? -1 : 1))) / 2,
        y = (h * (1 - p.y)) / 2;
      if (last) c.lineTo(x, y);
      else c.moveTo(x, y);
      last = true;
    }
    c.setLineDash(dash ? [5 * unit, 4 * unit] : []);
    c.lineWidth = (width + 1.4) * unit;
    c.strokeStyle = "#ffffffa0";
    c.stroke();
    c.lineWidth = width * unit;
    c.strokeStyle = color;
    c.stroke();
  }
  function frame(center, q, width, height, depth, color) {
    const point = (x, y, z) =>
      new V((x * width) / 2, (y * height) / 2, (z * depth) / 2)
        .applyQuaternion(q)
        .add(center);
    if (enabled.includes("mass")) {
      for (const z of [-1, 1])
        line(
          [
            point(-1, -1, z),
            point(1, -1, z),
            point(1, 1, z),
            point(-1, 1, z),
            point(-1, -1, z),
          ],
          color,
          1.45,
          z < 0,
        );
      for (const x of [-1, 1])
        for (const y of [-1, 1])
          line([point(x, y, -1), point(x, y, 1)], color, 1.35, true);
      line([point(0, -1, 1), point(0, 1, 1)], color, 1.7);
    }
    if (enabled.includes("flow"))
      line([point(-1.35, 0, 0), point(1.35, 0, 0)], color, 2.7);
  }
  if (!rig) {
    const parts = ["Ribcage", "Pelvis"].map((n) => model.getObjectByName(n));
    parts.forEach((m, i) => {
      m.geometry.computeBoundingBox();
      const size = m.geometry.boundingBox.getSize(new V());
      frame(
        world(m),
        m.getWorldQuaternion(new Q()),
        size.x,
        size.y,
        size.z,
        i ? green : red,
      );
    });
    if (enabled.includes("flow")) line(parts.map(world), blue, 2.4);
  } else {
    const [waist, chest, neck, head] = rig[0].split(" ").map(bone);
    const l = limbs("L").map(world),
      r = limbs("R").map(world);
    const hips = mid(l[3], r[3]),
      shoulders = mid(l[0], r[0]),
      d = world(neck).distanceTo(hips);
    const axis = (b) => b.getWorldQuaternion(new Q()).multiply(b.axis);
    const qc = axis(chest),
      qh = axis(head),
      qbase = model.getWorldQuaternion(new Q());
    if (fig.id === "E1")
      qbase.multiply(new Q().setFromAxisAngle(new V(0, 1, 0), Math.PI));
    frame(
      shoulders.clone().lerp(hips, 0.29),
      qc,
      d * 0.68,
      d * 0.64,
      d * 0.46,
      red,
    );
    frame(hips, qbase, d * 0.62, d * 0.36, d * 0.44, green);
    if (enabled.includes("flow")) {
      line(
        [hips, world(waist), world(chest), world(neck), world(head)],
        blue,
        2.6,
      );
      line([l[0], r[0]], red, 2.3);
      line([l[3], r[3]], green, 2.3);
    }
    if (enabled.includes("balance")) {
      const p = hips.clone().lerp(shoulders, 0.38),
        b = p.clone();
      b.y = Math.min(l[5].y, r[5].y) - d * 0.12;
      line([p, b], "#8152b4", 2, true);
      line(
        [
          b.clone().add(new V(-d * 0.07, 0, 0)),
          b.clone().add(new V(d * 0.07, 0, 0)),
        ],
        "#8152b4",
        2.4,
      );
    }
    if (enabled.includes("face")) {
      const scale =
        d *
        ({ T4: 0.4, A1: 0.32, E1: 0.26, P1: 0.26, P2: 0.28 }[fig.id] || 0.3);
      const point = (x, y, z) =>
        new V(x, y + 0.56, z + 0.13)
          .multiplyScalar(scale)
          .applyQuaternion(qh)
          .add(world(head));
      const angles = Array.from(
        { length: 33 },
        (_, i) => ((i - 16) * Math.PI) / 32,
      );
      line(
        angles.map((a) => point(0, Math.sin(a), Math.cos(a))),
        blue,
        2,
      );
      line(
        angles.map((a) => point(0.9 * Math.sin(a), -0.08, Math.cos(a))),
        red,
        2,
      );
    }
  }
  c.restore();
}
