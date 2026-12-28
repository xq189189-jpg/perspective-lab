// Auxiliary marks are drawn separately from the geometry used for scoring.
function marker(c, p, d, color, radius = 3) {
  c.beginPath();
  c.arc(p[0], p[1], min(radius / d, 0.018), 0, 2 * PI);
  c.fillStyle = color;
  c.fill();
}
function guide(c, s, d, type, stage) {
  const e = s.edges,
    ref = type === "ref",
    sil = type === "sil",
    review = type === "review";
  const line = (p, q, color = "#93abc7", dotted = false) =>
    path(c, [p, q], color, 1 / d, dotted ? [3 / d, 4 / d] : []);
  const point = (p, color = "#3176e1") => marker(c, p, d, color);
  if (lesson === 5 || lesson === 6) {
    if (ref || sil || review) {
      if (!review) for (const [a, b] of e) point(lesson === 5 ? b : a);
      for (const [a, b] of e) point(lesson === 5 ? a : b, "#e65456");
    }
    return sil || (ref && stage === 0);
  }
  if (lesson === 8) {
    const a = e[0][0],
      b = e[24][0],
      p = (u, v) => [u * a[0] + v * b[0], u * a[1] + v * b[1]];
    const corners = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)];
    if (ref || sil) {
      path(c, corners, "#eef4fb");
      corners.forEach((x, i) => line(x, corners[(i + 1) % 4]));
      if (ref) {
        line(corners[0], corners[2], "#b7c9dc", true);
        line(corners[1], corners[3], "#b7c9dc", true);
      }
    }
    line(a, p(-1, 0), "#9ab5d4", true);
    line(b, p(0, -1), "#9ab5d4", true);
    if (ref || sil) for (let j = 0; j < 4; j++) point(e[j * 24][0], "#e36358");
    if (ref && stage > 0) for (let j = 0; j < 4; j++) point(e[j * 24 + 12][0]);
    return sil || (ref && stage < 2);
  }
  if (lesson === 7) {
    const corners = e.slice(0, 4).map((v) => v[0]);
    if (sil || review || (ref && stage !== 2)) {
      path(c, corners, "#eaf1fb");
      for (let j = 0; j < 4; j++) line(corners[j], corners[(j + 1) % 4]);
    }
    if ((ref && stage > 0) || review) {
      line(corners[0], corners[2], "#92accb", true);
      line(corners[1], corners[3], "#92accb", true);
      const [a, b, f, g] = corners;
      const cross = (x, y, z) =>
        (y[0] - x[0]) * (z[1] - x[1]) - (y[1] - x[1]) * (z[0] - x[0]);
      const t = cross(b, g, a) / (cross(b, g, a) - cross(b, g, f));
      point([a[0] + t * (f[0] - a[0]), a[1] + t * (f[1] - a[1])], "#e95651");
    }
    if (review || (ref && stage === 2))
      path(c, e[4].slice(0, 2), review ? "#0baf99" : "#675bd9", 1.7 / d);
    return sil || review || (ref && stage !== 2);
  }
  return false;
}
function ellipseAdvice(ink, edges) {
  const axis = edges[0][0],
    short = edges[24][0],
    radius = hypot(...axis);
  const x = axis[0] / radius,
    y = axis[1] / radius;
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (const [u, v] of ink) {
    const a = u * x + v * y,
      b = v * x - u * y;
    left = min(left, a);
    right = max(right, a);
    top = min(top, b);
    bottom = max(bottom, b);
  }
  if (right - left < radius || bottom - top < hypot(...short))
    return "先沿辅助框四边的中点画出完整椭圆。";
  const ratio = (bottom - top) / (right - left),
    ideal = hypot(...short) / radius;
  const difference = ratio - ideal;
  return (
    "短长轴比 " +
    round(ratio * 100) +
    "%，参考 " +
    round(ideal * 100) +
    "%。" +
    (abs(difference) < 0.045
      ? "扁率接近，检查四处相切位置。"
      : difference > 0
        ? "偏圆，缩短短轴。"
        : "偏扁，拉开短轴两端。")
  );
}
function reviewMark(c, r, d) {
  if (!r.issue) return;
  const { from, to, spot } = r.issue;
  if (from && to) path(c, [from, to], "#db495b", 1.7 / d, [4 / d, 3 / d]);
  c.beginPath();
  c.arc(spot[0], spot[1], max(0.032, 6 / d), 0, PI * 2);
  c.strokeStyle = "#d83e57";
  c.lineWidth = 1.6 / d;
  c.setLineDash([]);
  c.stroke();
}

// The far endpoint has smaller camera-space depth. Extend toward it, stopping
// at the vanishing point if that point is closer than the edge of the frame.
function construction(c, edges, d) {
  for (const [u, v, seen, axis] of edges) {
    if (axis == null) continue;
    const [near, far] = u[2] > v[2] ? [u, v] : [v, u];
    const x = far[0] - near[0],
      y = far[1] - near[1],
      len = hypot(x, y);
    if (len < 0.005) continue;
    const color = ["#d85d40", "#008b80", "#5356da"][axis];
    const k = min(0.58 / len, (7 - near[2]) / (near[2] - far[2] || 1e-9));
    path(
      c,
      [near, far],
      color,
      (seen ? 2 : 1.3) / d,
      seen ? [] : [4 / d, 3 / d],
    );
    path(c, [far, [far[0] + k * x, far[1] + k * y]], color, 1.25 / d, [
      5 / d,
      4 / d,
    ]);
  }
}

function solidStep(c, s, d, stage) {
  const rows = s.structure.solid;
  const base = rows[1];
  const loop = (points, color) =>
    path(c, [...points, points[0]], color, 1.5 / d);
  loop(base, "#173957");
  if (base.length === 4)
    for (let j = 0; j < 2; j++)
      path(c, [base[j], base[j + 2]], "#9caec8", 1 / d, [3 / d, 3 / d]);
  if (stage === 0) return;
  const center = (r) => {
    const mean = r.reduce(
      (v, p) => [
        v[0] + p[0] * (7 - p[2]),
        v[1] + p[1] * (7 - p[2]),
        v[2] + 1 * (7 - p[2]),
      ],
      [0, 0, 0],
    );
    return [mean[0] / mean[2], mean[1] / mean[2]];
  };
  rows.forEach((r) => {
    if (r !== base && r.length > 1) loop(r, "#2678c8");
    marker(c, center(r), d, "#e46338", 4);
  });
  path(c, rows.map(center), "#3265bf", 1.5 / d, [4 / d, 3 / d]);
}
