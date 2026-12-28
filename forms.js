// Each ring goes around a common local Y axis. Surfaces and guide lines share
// the same projection so turning a solid never changes the registration.
function figureSolid(rings, labels, seamLabels, project, faces, edges, tint) {
  const rows = rings.map((r) => r.map(project));
  const adjacent = new Map();
  function face(indices, light) {
    const ps = indices.map((id) => rows[Math.floor(id / 4)][id % 4]);
    const visible =
      ps.reduce((s, [x, y], j) => {
        const q = ps[(j + 1) % ps.length];
        return s + x * q[1] - y * q[0];
      }, 0) > 0;
    if (visible) faces.push({ ps, light, tint });
    indices.forEach((v, j) => {
      const w = indices[(j + 1) % indices.length],
        lo = min(v, w),
        hi = max(v, w);
      const key = lo * 32 + hi;
      const prev = adjacent.get(key);
      if (prev) {
        prev[2] ||= visible;
        return;
      }
      const a = Math.floor(lo / 4),
        b = Math.floor(hi / 4);
      const tag = a === b ? seamLabels[a] : labels[a];
      const edge = [rows[a][lo % 4], rows[b][hi % 4], visible, null, tag];
      adjacent.set(key, edge);
      edges.push(edge);
    });
    return visible;
  }
  const last = (rows.length - 1) * 4;
  face([0, 1, 2, 3], 0.94);
  face([last + 3, last + 2, last + 1, last], 0.31);
  const fronts = [];
  for (let level = 0; level < rows.length - 1; level++) {
    for (let j = 0; j < 4; j++) {
      const start = level * 4 + j,
        end = level * 4 + ((j + 1) % 4);
      const seen = face(
        [end, start, start + 4, end + 4],
        [0.44, 0.5, 0.82, 0.38][j] - level * 0.13,
      );
      if (j === 2) fronts.push(seen);
    }
  }
  return { rows, fronts };
}
function headPlanes(project, faces, edges) {
  const ring = (y, w, back, front) => [
    [-w, y, back],
    [w, y, back],
    [w, y, front],
    [-w, y, front],
  ];
  const rings = [
    ring(-1.12, 0.79, -0.88, 0.9),
    ring(0.13, 0.79, -0.88, 0.9),
    ring(1.13, 0.36, -0.08, 0.77),
  ];
  const { rows, fronts } = figureSolid(
    rings,
    ["上部头盒", "下颌斜棱"],
    ["顶面", "颧骨转折", "下巴底面"],
    project,
    faces,
    edges,
    213,
  );
  const center = rings.map((r, i) => project([0, r[2][1], r[2][2]]));
  for (let i = 0; i < 2; i++)
    edges.push([center[i], center[i + 1], fronts[i], null, "面部中线"]);
  const brow = [project([-0.79, -0.18, 0.9]), project([0.79, -0.18, 0.9])];
  edges.push([...brow, fronts[0], null, "眉线"]);
  return { rows, center, brow };
}
function torsoBlock(upper, twist, project, faces, edges) {
  const turn = upper ? twist * 0.57 : -twist * 0.43,
    lean = upper ? twist * 0.21 : -twist * 0.18;
  function place(x, y, z) {
    const X = x * cos(turn) + z * sin(turn);
    return [
      X * cos(lean) - y * sin(lean) + (upper ? -0.14 : 0.14) * twist,
      y * cos(lean) + X * sin(lean) + (upper ? -0.74 : 0.61),
      z * cos(turn) - x * sin(turn),
    ];
  }
  const dims = upper
    ? [
        [-0.58, 0.92, 0.56],
        [0.46, 0.71, 0.45],
      ]
    : [
        [-0.36, 0.81, 0.52],
        [0.4, 0.65, 0.4],
      ];
  const rings = dims.map(([y, w, d]) => [
    place(-w, y, -d),
    place(w, y, -d),
    place(w, y, d),
    place(-w, y, d),
  ]);
  const tag = upper ? "胸腔" : "骨盆";
  const { rows, fronts } = figureSolid(
    rings,
    [tag],
    [tag, tag],
    project,
    faces,
    edges,
    upper ? 213 : 178,
  );
  const center = dims.map(([y, , d]) => project(place(0, y, d)));
  edges.push([...center, fronts[0], null, tag + "中线"]);
  return { rows, center, axis: dims.map(([y]) => project(place(0, y, 0))) };
}

// Show the model's structural landmarks without including them in the grade.
const overlays = {
  0: [
    "延长线",
    "同色棱线在空间中平行，虚线沿远端延伸。检查每组线是否向同一方向收拢。",
  ],
  1: ["中轴线", "蓝线穿过两端的圆心。先比两端开合，再沿切线连接轮廓。"],
  2: ["切面", "橙色标出新切面，灰色虚线还原原来的方块。"],
  3: [
    "中轴线",
    "从粗柱到细柱，各端面圆心共用一根轴。留意接缝处两个圆的半径差。",
  ],
  4: ["正面线", "蓝线标记胸腔正面，橙线标记头盒正面。比较两条线的朝向。"],
  10: ["中线", "沿蓝色面中线检查转头角度，红色横弧标示眉线方向。"],
  11: ["十字线", "红线定位眉弓，蓝线从额头经过转折面落到下巴。"],
  12: ["动作线", "蓝、橙两条线标出胸腔与骨盆的正面。虚线连接两个体块的中心。"],
  13: ["切面", "橙色区域为斜顶。先找前后两个切口，再连接对应的点。"],
};
function showStructure(c, s, d, index, stage) {
  const { solids, head, upper, lower } = s.structure;
  const blue = "#2562c3",
    orange = "#d65e26",
    red = "#d7475b",
    grey = "#8198b8",
    dark = "#183957";
  const stroke = (ps, color = dark, width = 1.5, dash = false) =>
    path(c, ps, color, width / d, dash ? [4 / d, 3 / d] : []);
  const ring = (r, color, dash = false) =>
    stroke([...r, r[0]], color, 1.3, dash);
  const mark = (p, color) => marker(c, p, d, color, 4);
  function cage(rows, color = grey, dash = false) {
    rows.forEach((r) => ring(r, color, dash));
    for (let j = 0; j < 4; j++)
      stroke(
        rows.map((r) => r[j]),
        color,
        1.3,
        dash,
      );
  }
  if (index === 0) return construction(c, s.edges, d);
  if (index === 1 || index === 3) {
    const starts = solids.flatMap((o) => o.axis);
    const a = starts[1],
      b = starts.at(-2);
    const extend = (p, q) => p.map((v, j) => v + 0.14 * (v - q[j]));
    stroke([extend(a, b), extend(b, a)], blue, 1.6, true);
    for (const o of solids) {
      o.axis.forEach((pt, i) => {
        const ringPts = o.rings[i];
        if (stage === 1) ring(ringPts, o === solids[0] ? dark : orange);
        if (stage === 0 || stage === 1) {
          // Extreme points along the major axis of the projected end.
          const along = (p) => p[0] * (a[1] - b[1]) - p[1] * (a[0] - b[0]);
          const l = ringPts.reduce((u, v) => (along(u) < along(v) ? u : v));
          const r = ringPts.reduce((u, v) => (along(u) > along(v) ? u : v));
          stroke([l, r], grey, 1.1, stage === 1);
        }
        mark(pt, blue);
      });
    }
    return;
  }
  if (index === 2 || index === 13) {
    const { box, cut } = solids[0];
    cage(box, grey, stage === 2);
    if (stage === 0) return;
    path(c, cut, "#ff9b484d");
    ring(cut, orange);
    cut.forEach((p) => mark(p, orange));
    return;
  }
  if (index === 4) {
    if (stage < 2) cage(solids[0].rings, dark);
    stroke(solids[0].center, blue, 2);
    if (stage === 0) return;
    if (stage === 1) cage(solids[1].rings, grey);
    stroke(solids[1].center, orange, 2);
    return;
  }
  if (index === 10) {
    const centers = s.curves;
    if (stage === 0 || stage === 1) ring(centers.outline, dark);
    if (stage !== 0) ring(centers.side, orange);
    if (stage > 0) {
      for (let [curve, color] of [
        [centers.vertical, blue],
        [centers.horizontal, red],
      ]) {
        for (let i = 0; i < curve.length; i++)
          if (curve[i][2] >= 1 / 7)
            stroke([curve[i], curve[(i + 1) % curve.length]], color, 1.8);
      }
    }
    if (stage === 2) stroke(centers.jaw, blue, 1.9);
    return;
  }
  if (index === 11) {
    if (stage < 2) cage(head.rows.slice(0, 2), dark);
    if (stage === 0) return;
    stroke(head.center.slice(0, stage === 1 ? 2 : 3), blue, 2);
    stroke(head.brow, red, 2);
    if (stage === 2) mark(head.center.at(-1), blue);
    return;
  }
  if (index === 12) {
    if (stage === 1) cage(upper.rows, dark);
    for (let [o, color] of [
      [upper, blue],
      [lower, orange],
    ]) {
      if (stage === 0 || (stage === 1 && o === lower)) continue;
      stroke(o.center, color, 2.2);
    }
    const points = [...upper.axis, ...lower.axis];
    stroke(points, red, 1.6, true);
    points.forEach((p) => mark(p, red));
  }
}

// Sample each component on the same scale as the overall coverage score.
function componentFeedback(edges, segments, tol) {
  const parts = new Map();
  for (const e of edges) {
    if (!e[4]) continue;
    if (!parts.has(e[4])) parts.set(e[4], []);
    parts.get(e[4]).push(e);
  }
  const stats = [];
  for (const [name, group] of parts) {
    const pts = samplePath(group);
    if (pts.length < 8) continue;
    const missed = pts.filter(
      (p) => !segments.some(([a, b]) => distance(p, a, b) < tol),
    );
    stats.push({
      name,
      rate: round(100 * (1 - missed.length / pts.length)),
      spot: missed[Math.floor(missed.length / 2)],
    });
  }
  return stats.sort((a, b) => a.rate - b.rate);
}

// The inspector uses the exact target and ink coordinates of the selected cell.
function inspectParts() {
  const parts = result[cell].parts;
  if (!parts.length) return;
  popup(
    names[lesson] + " · 第 " + num(cell) + " 格",
    '<div id="detail"><canvas id="closeup" width="800" height="800"></canvas><div><b>分项覆盖率</b><div id="parts"></div><p>选择部件查看对应的参考线。<br>深色是笔迹，蓝色是选中部件，橙色标出缺口。</p></div></div><div class="row"><button id="showInk">隐藏笔迹</button><div class="grow"></div><button id="again" class="primary">重练本格</button></div>',
  );
  const canvas = $("closeup"),
    ctx = canvas.getContext("2d"),
    d = 930;
  let selected = 0,
    visible = true;
  $("parts").innerHTML = parts
    .map(
      (p) =>
        "<button><span>" +
        p.name +
        "</span><b>" +
        p.rate +
        '%</b><span class="track"><span style="width:' +
        p.rate +
        '%"></span></span></button>',
    )
    .join("");
  const strokes = activeLines(cell);
  const segments = strokes.flatMap((l) =>
    l.ps.slice(1).map((p, j) => [l.ps[j], p]),
  );
  function paintPart() {
    select("parts", selected);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 800, 800);
    ctx.translate(400, 400);
    ctx.scale(mirror ? -d : d, d);
    ctx.lineCap = ctx.lineJoin = "round";
    const group = scenes[cell].edges.filter(
      (e) => e[4] === parts[selected].name,
    );
    for (const [p, q] of scenes[cell].edges)
      path(ctx, [p, q], "#c8d5e6", 0.0035);
    for (const [p, q] of group) path(ctx, [p, q], "#3166d6", 0.009);
    if (visible) for (const l of strokes) ink(ctx, l, d);
    for (const p of samplePath(group)) {
      if (!segments.some(([a, b]) => distance(p, a, b) < 0.022))
        marker(ctx, p, d, "#ed752f", 5);
    }
  }
  bind("parts", (i) => {
    selected = i;
    paintPart();
  });
  $("showInk").onclick = () => {
    visible = !visible;
    $("showInk").textContent = visible ? "隐藏笔迹" : "显示笔迹";
    paintPart();
  };
  $("again").onclick = () => {
    modal.close();
    $("retryCell").click();
  };
  paintPart();
}

// Stage hints follow the selected view. The last step uses the lesson summary.
const stageHints = {
  0: [
    "先从最近的顶点起笔，向三条相邻棱各拉一笔。",
    "补外轮廓。先比较同组边的斜率，再检查转角位置。",
  ],
  1: [
    "蓝线连接圆心，灰线给出端面宽度。先定长短，再画椭圆。",
    "比较两端椭圆的开合。背面被遮挡的弧线仅在画穿模式计分。",
  ],
  2: [
    "先把被削掉的角补回去，观察完整外盒。",
    "在两个底面各找一对切点，再用两条棱连接前后切口。",
  ],
  3: [
    "一根中轴定位两段圆柱，在台阶交界处标出共同圆心。",
    "深色为粗柱，橙色为细柱。比较交界处两个圆的宽度。",
  ],
  4: [
    "暂时忽略头部，先用胸腔的宽高和正面线定朝向。",
    "对比蓝色和橙色正面线，再确定头与胸腔的间隔。",
  ],
  5: [
    "先找红色灭点，再逐一确认蓝色起点。",
    "每一笔都朝同一个红点汇聚，避免到末端才改方向。",
  ],
  6: ["从一对蓝红端点确定倾角。", "保持前一笔的方向，检查各线之间的距离。"],
  7: [
    "比较两组对边，先区分平面的近边和远边。",
    "对角线交点是透视中心。中线应经过它，辅助对角线无需画。",
  ],
  8: [
    "先看红色的四个切点，它们决定两条轴的长短。",
    "让弧线经过四个蓝点，平滑过渡到红色切点。",
  ],
  9: ["先定球体的圆形外轮廓。", "沿横向弧线判断球体的俯仰方向。"],
  10: [
    "先画颅球，再根据转向确定近侧。",
    "橙色为颅骨侧切圆。沿蓝色中线定位下巴的朝向。",
  ],
  11: [
    "先确定上半个头盒，观察正面和侧面的宽度。",
    "沿蓝色面中线找正面朝向，再让红色眉线顺着正面透视走。",
  ],
  12: [
    "先看红色虚线，按四个圆点的位置找出躯干的弯折。",
    "在上半段动作线外画出胸腔，蓝线标出胸腔正面的朝向。",
  ],
  13: [
    "先按灰线画出完整方块，定位顶面和两个侧面。",
    "观察橙色切面，沿四个切点分别确认两端的斜率。",
  ],
};
