// Shared by the reference renderer, light table, review, and saved sketches.
function studioTask(task, edges, kind, angle, subject) {
  const { target, given, dots } = task;
  const [yaw, pitch, roll] = angle;
  if (kind === 9) {
    // When the entire base of a cone faces the viewer there is no hidden arc.
    // Tip it away to expose a drawable back edge, preserving the roll on replay.
    let mesh = scene(angle, subject, true);
    if (
      mesh.edges.filter((e) => !e[2]).reduce((n, e) => n + lengthOf(e), 0) <
      0.18
    ) {
      mesh = scene(
        [yaw, 0.32 + 0.26 * abs(sin(pitch * 3)), roll],
        subject,
        true,
      );
    }
    for (const edge of mesh.edges) (edge[2] ? given : target).push(edge);
  } else if (kind === 10) {
    const turn = [1, -1, 2][
      Math.floor(abs(31 * yaw + 43 * pitch + 11 * roll)) % 3
    ];
    task.prompt =
      "把左侧参考" +
      (turn === 2
        ? "旋转 180°"
        : turn === 1
          ? "顺时针旋转 90°"
          : "逆时针旋转 90°") +
      "，在画板中心画出旋转后的形体。";
    for (const [a, b] of edges) {
      target.push(
        [a, b].map(([x, y]) => (turn === 2 ? [-x, -y] : [-turn * y, turn * x])),
      );
    }
  } else if (kind === 11) {
    const anchors = [
      [-0.18, -0.19],
      [0.178, -0.014],
      [-0.15, 0.202],
    ];
    const turn = roll + pitch * 2;
    for (const [j, [x, y]] of anchors.entries()) {
      const a = turn + j * 1.76;
      const rx = 0.153 + 0.023 * sin(roll * 5 + j);
      const ry = rx * (0.48 + 0.27 * cos(pitch * 7 + j * 2.5));
      const at = (t) => [
        x + cos(a) * rx * cos(t) - sin(a) * ry * sin(t),
        y + sin(a) * rx * cos(t) + cos(a) * ry * sin(t),
      ];
      for (let i = 0; i < 96; i++) {
        const p = at((i * PI) / 48);
        target.push([p, at(((i + 1) * PI) / 48)]);
        if (i % 24 === 0) dots.push(p);
      }
    }
  } else if (kind === 12) {
    const candidates = [0, 1, 2, 14, 15, 16, 17, 18, 19].filter(
      (id) => id !== subject,
    );
    const second = candidates.splice(
      Math.floor(abs(71 * roll + 37 * pitch)) % candidates.length,
      1,
    )[0];
    const third =
      candidates[Math.floor(abs(57 * pitch + 13 * yaw)) % candidates.length];
    const tilt = 0.37 + 0.19 * sin(roll + 2 * pitch);
    const shift = 0.045 * sin(pitch * 5 + yaw);
    const arrangement = [
      [subject, shift, 0.104, 0.71],
      [second, -0.19 + shift * 0.4, 0.252, 0.536],
      [third, 0.191 + shift * 0.5, 0.316, 0.486],
    ];
    task.objects = [];
    for (const [j, [id, x, bottom, scale]] of arrangement.entries()) {
      const object = scene(
        [yaw + j * 1.24 + roll, tilt + j * 0.035, 0],
        id,
        false,
      );
      const points = object.edges.flatMap((e) => e.slice(0, 2));
      const base = max(...points.map((p) => p[1]));
      const position = ([u, v]) => [x + u * scale, bottom + (v - base) * scale];
      const lines = object.edges.map(([a, b]) => [position(a), position(b)]);
      const hull = outline(lines);
      const visible = target.flatMap((e) => outsideHull(e, hull));
      target.length = 0;
      target.push(...visible, ...lines);
      task.objects.push({
        x,
        bottom,
        scale,
        lines,
        faces: object.faces.map((f) => ({ ...f, ps: f.ps.map(position) })),
      });
    }
  }
  return task;
}
// Subtract the interval lying inside a convex foreground silhouette.
function outsideHull([a, b], hull) {
  let first = 0,
    last = 1;
  for (let j = 0; j < hull.length; j++) {
    const u = hull[j],
      v = hull[(j + 1) % hull.length];
    const side = (p) =>
      (v[0] - u[0]) * (p[1] - u[1]) - (v[1] - u[1]) * (p[0] - u[0]);
    const start = side(a),
      end = side(b);
    if (start < 0 && end < 0) return [[a, b]];
    if (start < 0) first = max(first, start / (start - end));
    if (end < 0) last = min(last, start / (start - end));
    if (first >= last) return [[a, b]];
  }
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const result = [];
  if (first > 0) result.push([a, at(first)]);
  if (last < 1) result.push([at(last), b]);
  return result;
}
function paintArrangement(c, d, objects) {
  for (const { x, bottom, scale } of objects) {
    c.fillStyle = "#40537120";
    c.beginPath();
    c.ellipse(
      x + 0.055,
      bottom - 0.018,
      0.32 * scale,
      0.075 * scale,
      -0.09,
      0,
      2 * PI,
    );
    c.fill();
  }
  for (const [i, object] of objects.entries()) {
    for (const face of object.faces) {
      const hue = [214, 30, 172][i];
      path(c, face.ps, "hsl(" + hue + " 50% " + (56 + face.light * 38) + "%)");
    }
    for (const [p, q] of object.lines) path(c, [p, q], "#24394e", 1.65 / d);
  }
}

function turnPage(delta) {
  if (!course?.free || drag || course.index + delta < 0) return;
  const current = course.deck[course.index];
  const { phase, clock, ghost, rough, draftAlpha } = course;
  current.paper = {
    lines,
    past,
    future,
    state: { phase, clock, ghost, rough, draftAlpha },
  };
  if (course.index + delta === course.deck.length)
    course.deck.push(course.createPage());
  course.index += delta;
  loadPractice();
}
function updateStudio(looking) {
  select("inkLayer", course.rough ? 0 : 1);
  $("draftAlpha").value = course.draftAlpha;
  $("prevPage").disabled = course.index === 0;
  $("track").textContent =
    "第 " + (course.index + 1) + " 张 · " + names[lesson];
  $("next").textContent = "下一张 →";
  if (!looking) $("grade").textContent = course.ghost ? "隐藏叠图" : "叠图对照";
  $("opacityControl").hidden = !course.ghost;
  $("sketchFile").disabled = $("sketchPNG").disabled = !lines.length || looking;
  $("status").textContent = looking
    ? "观察中"
    : mode === 6 && !course.clock
      ? "计时结束，可以继续修整"
      : "← → 翻页　G 网格　L 切层　Enter 叠图";
}
function setupStudio() {
  $("prevPage").onclick = () => turnPage(-1);
  $("ghostAlpha").oninput = redraw;
  $("sketchFile").onclick = saveSheet;
  $("sketchPNG").onclick = exportSketch;
  bind("inkLayer", (i) => {
    if (drag || !course?.free) return;
    course.rough = i === 0;
    if (course.rough && !course.draftAlpha) course.draftAlpha = 35;
    render();
  });
  $("draftAlpha").oninput = (e) => {
    course.draftAlpha = +e.target.value;
    if (!course.draftAlpha) course.rough = false;
    render();
  };
}
function closeStudio() {
  const drawn = course.deck.filter((q, i) =>
    i === course.index ? lines.length : q.paper?.lines.length,
  );
  if (!drawn.length) return endPractice();
  popup(
    "退出自由连画？",
    "<p>本次画了 " +
      drawn.length +
      ' 张。退出会清空这组画纸并恢复原画板。需要保留的画请先点「保存笔迹」或「导出图片」。</p><div class="row"><button id="stay" class="primary">继续画</button><button id="quit">退出</button></div>',
  );
  $("stay").onclick = () => modal.close();
  $("quit").onclick = endPractice;
}

function drawStudioInk(c, d, strokes) {
  c.save();
  c.globalAlpha = course.draftAlpha / 100;
  for (const l of strokes) if (l.rough) ink(c, l, d, "#246ab5");
  c.restore();
  for (const l of strokes) if (!l.rough) ink(c, l, d);
}
function exportSketch() {
  const canvas = document.createElement("canvas");
  const scale = 2800 / max(paper.clientWidth, paper.clientHeight);
  const w = (canvas.width = round(paper.clientWidth * scale));
  const h = (canvas.height = round(paper.clientHeight * scale));
  const ctx = canvas.getContext("2d");
  const d = min(w, h);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2);
  ctx.scale(d, d);
  ctx.lineJoin = ctx.lineCap = "round";
  drawStudioInk(ctx, d, lines);
  download(canvas);
}
