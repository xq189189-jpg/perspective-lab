function scene([a, b, roll = 0, twist = 0.42], lesson, wire, detail = 96) {
  let faces = [],
    edges = [],
    points = [];
  function project([x, y, z]) {
    let X = x * cos(a) + z * sin(a),
      Z = z * cos(a) - x * sin(a),
      Y = y * cos(b) + Z * sin(b),
      D = Z * cos(b) - y * sin(b),
      f = 7 / (7 - D);
    let p = [X * f, Y * f, D];
    points.push(p);
    return p;
  }
  let boundary;
  let curves;
  const structure = { solids: [] },
    extras = [];
  // Construction points must not enlarge the model's normalized bounds.
  function auxiliary(p) {
    const point = project(p);
    points.pop();
    extras.push(point);
    return point;
  }
  function prism(profile, top, bottom, curve = false) {
    const solid = structure.solids.length;
    const tag = (ring, idx) => {
      if (lesson === 1)
        return ring === 2 ? "侧轮廓" : ["上端椭圆", "下端椭圆"][ring];
      if (lesson === 3)
        return (
          (solid ? "细柱" : "粗柱") +
          (ring === 2 ? "侧边" : ring ? "下缘" : "上缘")
        );
      if (lesson === 4) return solid ? "头盒" : "胸腔";
      if (lesson === 2 || lesson === 13)
        return (ring === 2 ? [3, 4].includes(idx) : idx === 3)
          ? "切面棱线"
          : "外盒";
      if (lesson === 0)
        return ring === 2 ? "竖向棱线" : idx % 2 ? "纵深棱线" : "横向棱线";
    };
    const orient = (x, y, z) => (lesson === 13 ? [x, -z, y] : [x, y, z]);
    if (points.length) boundary = [points.length, faces.length, edges.length];
    const rings = [top, bottom].map((y) =>
        profile.map(([x, z]) => project(orient(x, y, z))),
      ),
      N = profile.length;
    const guide = { rings };
    structure.solids.push(guide);
    if (curve) guide.axis = [auxiliary([0, top, 0]), auxiliary([0, bottom, 0])];
    if (lesson === 2 || lesson === 13) {
      guide.box = [top, bottom].map((y) =>
        square.map(([x, z]) => auxiliary(orient(x, y, z))),
      );
      guide.cut = [rings[0][3], rings[0][4], rings[1][4], rings[1][3]];
    }
    if (lesson === 4)
      guide.center = [top, bottom].map((y) => auxiliary([0, y, profile[2][1]]));
    let visible = [];
    function face(ps, light) {
      let area = ps.reduce((s, [x, y], i) => {
        let q = ps[(i + 1) % ps.length];
        return s + x * q[1] - y * q[0];
      }, 0);
      if (area <= 0) return false;
      faces.push({
        ps,
        light,
        z: ps.reduce((s, p) => s + p[2], 0) / ps.length,
      });
      return true;
    }
    let caps = [face(rings[0], 0.91), face([...rings[1]].reverse(), 0.45)];
    for (let i = 0; i < N; i++) {
      let j = (i + 1) % N,
        [u, v] = rings;
      visible.push(
        face(
          [u[j], u[i], v[i], v[j]],
          0.52 + 0.32 * cos(a - (2 * PI * (i + 0.5)) / N + (curve ? 2.35 : 0)),
        ),
      );
    }
    for (let i = 0; i < N; i++) {
      let j = (i + 1) % N,
        k = (i + N - 1) % N;
      rings.forEach((r, t) =>
        edges.push([
          r[i],
          r[j],
          visible[i] || caps[t],
          lesson === 0 ? i % 2 : null,
          tag(t, i),
        ]),
      );
      if (!curve || visible[i] !== visible[k])
        edges.push([
          rings[0][i],
          rings[1][i],
          visible[i] || visible[k],
          lesson === 0 ? 2 : null,
          tag(2, i),
        ]);
    }
  }
  const square = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  function cylinder(r, t, h) {
    prism(
      Array.from({ length: detail }, (_, i) => [
        r * cos((i * PI * 2) / detail),
        r * sin((i * PI * 2) / detail),
      ]),
      t,
      h,
      true,
    );
  }
  if (lesson === 0) prism(square, -1, 1);
  if (lesson >= 14 && lesson <= 19)
    structure.solid = solidMesh(lesson, detail, project, faces, edges);
  if (lesson === 1) cylinder(0.91, -1.16, 1.16);
  if (lesson === 2 || lesson === 13)
    prism(
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [0.05, 1],
        [-1, 0.05],
      ],
      -1,
      1,
    );
  if (lesson === 3) {
    cylinder(1, -0.12, 1);
    cylinder(0.55, -1.15, -0.12);
  }
  if (lesson === 4) {
    prism(
      square.map(([x, z]) => [x * 0.86, z * 0.55]),
      -0.17,
      1.16,
    );
    a += 0.42;
    prism(
      square.map(([x, z]) => [x * 0.47, z * 0.47]),
      -1.4,
      -0.41,
    );
  }
  if (lesson === 11) structure.head = headPlanes(project, faces, edges);
  if (lesson === 12) {
    structure.lower = torsoBlock(false, twist, project, faces, edges);
    boundary = [points.length, faces.length, edges.length];
    structure.upper = torsoBlock(true, twist, project, faces, edges);
  }
  if (lesson === 5) {
    let vp = [0.68 * sin(a), -0.7 + b * 0.22];
    points.push(vp);
    for (let i = -3; i <= 3; i++) {
      let p = [i * 0.38, 1];
      points.push(p);
      edges.push([vp, p, true]);
    }
  }
  const loop = (ps, closed = true, visible = () => true) => {
    for (let j = 0; j < ps.length - (closed ? 0 : 1); j++)
      edges.push([ps[j], ps[(j + 1) % ps.length], visible(ps[j])]);
  };
  const circle = (fn) =>
    Array.from({ length: detail }, (_, j) => fn((j * PI * 2) / detail));
  if (lesson === 6) {
    for (let j = -3; j <= 3; j++) {
      let p = [-1, j * 0.24],
        q = [1, j * 0.24];
      points.push(p, q);
      edges.push([p, q, true]);
    }
    roll += a - 0.6;
  }
  if (lesson === 7) {
    let ps = square.map(([x, z]) => project([x, z, 0]));
    faces.push({ ps, light: 0.82 });
    loop(ps);
    edges.push([project([0, -1, 0]), project([0, 1, 0]), true]);
  }
  if (lesson === 8) {
    let ps = circle((t) => [cos(t), sin(t) * (0.14 + 0.8 * abs(sin(b)))]);
    points.push(...ps);
    loop(ps);
    faces.push({ ps, light: 0.8 });
    roll += a - 0.6;
  }
  if (lesson === 9 || lesson === 10) {
    let r = 7 / Math.sqrt(48);
    let ps = circle((t) => [r * cos(t), r * sin(t)]);
    points.push(...ps);
    faces.push({ ps, light: 0.85 });
    loop(ps);
    let front = (p) => p[2] >= 1 / 7;
    curves = {
      outline: ps,
      vertical: circle((t) => project([0, sin(t), cos(t)])),
      horizontal: circle((t) => project([cos(t), 0, sin(t)])),
    };
    loop(curves.vertical, true, front);
    loop(curves.horizontal, true, front);
    if (lesson === 10) {
      let side = sin(a) > 0 ? -1 : 1;
      curves.side = circle((t) =>
        project([side * 0.8, 0.6 * sin(t), 0.6 * cos(t)]),
      );
      loop(curves.side);
      curves.contour = [
        [-0.8, 0.32, 0.3],
        [-0.52, 1.05, 0.59],
        [-0.2, 1.32, 0.72],
        [0.2, 1.32, 0.72],
        [0.52, 1.05, 0.59],
        [0.8, 0.32, 0.3],
      ].map(project);
      loop(curves.contour, false);
      curves.jaw = [
        [0, 0, 1],
        [0, 0.67, 0.9],
        [0, 1.32, 0.72],
      ].map(project);
      loop(curves.jaw, false);
      edges.forEach((e, i) => {
        e[4] =
          ["头球外轮廓", "面部中线", "横向弧线", "侧切圆"][
            Math.floor(i / detail)
          ] || "下颌";
      });
    }
  }
  for (let p of points.concat(extras)) {
    const [x, y] = p;
    p[0] = x * cos(roll) - y * sin(roll);
    p[1] = x * sin(roll) + y * cos(roll);
  }
  let bounds = [0, 1].map((i) => {
    let v = points.map((p) => p[i]);
    return [(max(...v) + min(...v)) / 2, max(...v) - min(...v)];
  });
  let scale = 0.7 / max(...bounds.map((x) => x[1]));
  if (lesson === 8) {
    const a = points[0],
      b = points[24];
    scale = min(
      scale,
      0.41 / max(abs(a[0]) + abs(b[0]), abs(a[1]) + abs(b[1])),
    );
  }
  for (let p of points.concat(extras))
    for (let i = 0; i < 2; i++) p[i] = (p[i] - bounds[i][0]) * scale;
  // Split the rear solid's edges at the front silhouette.
  if (boundary) {
    const [np, nf, ne] = boundary,
      upperFront =
        -7 * sin(b) < (lesson === 3 ? -0.12 : lesson === 12 ? 0 : -0.29);
    const front = upperFront ? points.slice(np) : points.slice(0, np);
    if (!upperFront) faces = faces.slice(nf).concat(faces.slice(0, nf));
    const rear = upperFront ? edges.slice(0, ne) : edges.slice(ne);
    edges = upperFront ? edges.slice(ne) : edges.slice(0, ne);
    const cross = (a, b, p) =>
      (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    function chain(list) {
      let h = [];
      for (let p of list) {
        while (h.length > 1 && cross(h.at(-2), h.at(-1), p) <= 0) h.pop();
        h.push(p);
      }
      h.pop();
      return h;
    }
    front.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const hull = chain(front).concat(chain(front.reverse()));
    for (let [p, q, on, axis, part] of rear) {
      let lo = 0,
        hi = 1;
      for (let j = 0; j < hull.length; j++) {
        const u = hull[j],
          v = hull[(j + 1) % hull.length],
          a = cross(u, v, p),
          b = cross(u, v, q);
        if (a < 0 && b < 0) {
          hi = -1;
          break;
        }
        if (a < 0) lo = max(lo, a / (a - b));
        if (b < 0) hi = min(hi, a / (a - b));
      }
      if (lo >= hi) {
        edges.push([p, q, on, axis, part]);
        continue;
      }
      const at = (t) => [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
      if (lo > 0) edges.push([p, at(lo), on, axis, part]);
      edges.push([at(lo), at(hi), false, axis, part]);
      if (hi < 1) edges.push([at(hi), q, on, axis, part]);
    }
  }
  return {
    faces,
    structure,
    curves,
    edges: edges.filter((e) => wire || e[2]),
  };
}
function path(c, ps, color, w = 0, dash = []) {
  c.beginPath();
  ps.forEach(([x, y]) => c.lineTo(x, y));
  if (w) {
    c.lineWidth = w;
    c.strokeStyle = color;
    c.setLineDash(dash);
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}

// Mesh formed from two or three horizontal sections; a one-point section is an apex.
function solidMesh(id, res, project, faces, edges) {
  const roundSide = id === 17 || id === 18;
  const sides = roundSide ? res : id === 14 ? 3 : id === 15 ? 6 : 4;
  const levels =
    id === 19
      ? [
          [-1.4, 0],
          [0, 1.4],
          [1.4, 0],
        ]
      : [
          [-1.1, id === 18 ? 0.51 : id === 16 || id === 17 ? 0 : 1.06],
          [1.1, 1.06],
        ];
  const rings = levels.map(([y, r]) =>
    Array.from({ length: r ? sides : 1 }, (_, j) => {
      let t = (2 * PI * j) / sides + (sides === 4 ? PI / 4 : 0);
      return project([r * cos(t), y, r * sin(t)]);
    }),
  );

  const at = (level, j) => rings[level][j % rings[level].length];
  function face(vertices, light) {
    const front =
      vertices.reduce((sum, [x, y], i) => {
        const next = vertices[(i + 1) % vertices.length];
        return sum + x * next[1] - y * next[0];
      }, 0) > 0;
    if (front) faces.push({ ps: vertices, light });
    return front;
  }
  const caps = rings.map(
    (ring, j) =>
      ring.length > 1 &&
      (j === 0 || j === rings.length - 1) &&
      face(j === 0 ? ring : ring.slice().reverse(), j === 0 ? 0.94 : 0.42),
  );
  const panels = [];
  for (let k = 0; k < rings.length - 1; k++) {
    let side = [];
    for (let j = 0; j < sides; j++) {
      const ps = Array.from(
        new Set([at(k, j + 1), at(k, j), at(k + 1, j), at(k + 1, j + 1)]),
      );
      const light =
        0.55 + 0.27 * cos((2 * PI * (j + 0.5)) / sides + 0.4) - k * 0.15;
      side.push(face(ps, light));
    }
    panels.push(side);
    for (let j = 0; j < sides; j++) {
      const previous = side[(j + sides - 1) % sides];
      if (!roundSide || side[j] !== previous)
        edges.push([
          at(k, j),
          at(k + 1, j),
          side[j] || previous,
          null,
          id === 19 ? (k ? "下锥棱" : "上锥棱") : roundSide ? "侧轮廓" : "侧棱",
        ]);
    }
  }
  rings.forEach((ring, k) => {
    if (ring.length === 1) return;
    for (let j = 0; j < sides; j++) {
      const seen = !!(caps[k] || panels[k - 1]?.[j] || panels[k]?.[j]);
      edges.push([
        at(k, j),
        at(k, j + 1),
        seen,
        null,
        id === 19 ? "腰面" : k ? "底面" : "顶面",
      ]);
    }
  });
  return rings;
}

const lengthOf = ([a, b]) => hypot(b[0] - a[0], b[1] - a[1]);
function samplePath(segments) {
  let out = [],
    offset = 0.003;
  for (let [p, q] of segments) {
    const len = lengthOf([p, q]);
    for (; offset < len; offset += 0.006)
      out.push([
        p[0] + ((q[0] - p[0]) * offset) / len,
        p[1] + ((q[1] - p[1]) * offset) / len,
      ]);
    offset -= len;
  }
  return out;
}
function direction([a, b]) {
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}
function error(a, b) {
  return (abs(Math.asin(sin(a - b))) * 180) / PI;
}
