const $ = (id) => document.getElementById(id);
const lessons = [
  "旋转方块",
  "透视圆柱",
  "切角方块",
  "阶梯圆柱",
  "头胸双盒",
  "控笔射线",
];
$("lessons").innerHTML = lessons
  .map(
    (s, i) =>
      "<button>@" +
      ["box", "cylinder", "hexagon", "layers", "boxes", "axis-3d"][i] +
      " " +
      s +
      "</button>",
  )
  .join("");
document.body.innerHTML = document.body.innerHTML.replace(
  /@([\w-]+)/g,
  (_, key) => icons[key],
);
const modal = document.querySelector("dialog"),
  model = $("model"),
  paper = $("paper");
const { sin, cos, PI, hypot, abs, min, max, round } = Math;
let lesson = 0,
  mode = 0,
  n = 1,
  wire = false,
  mirror = false,
  only = false,
  eraser = false,
  size = 1,
  angles = [],
  scenes = [],
  lines = [],
  past = [],
  future = [],
  result = null,
  hidden = false,
  drag = null,
  warm = null;
const initial = () => [0.61, 0.39],
  random = () => [Math.random() * PI * 2, Math.random() * 1.9 - 0.95];
function scene([a, b]) {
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
  function prism(profile, top, bottom, curve = false) {
    if (points.length) boundary = [points.length, faces.length, edges.length];
    const rings = [top, bottom].map((y) =>
        profile.map(([x, z]) => project([x, y, z])),
      ),
      N = profile.length;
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
      rings.forEach((r, t) => edges.push([r[i], r[j], visible[i] || caps[t]]));
      if (!curve || visible[i] !== visible[k])
        edges.push([rings[0][i], rings[1][i], visible[i] || visible[k]]);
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
      Array.from({ length: 96 }, (_, i) => [
        r * cos((i * PI) / 48),
        r * sin((i * PI) / 48),
      ]),
      t,
      h,
      true,
    );
  }
  if (lesson === 0) prism(square, -1, 1);
  if (lesson === 1) cylinder(0.91, -1.16, 1.16);
  if (lesson === 2)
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
  if (lesson === 5) {
    let vp = [0.68 * sin(a), -0.7 + b * 0.22];
    points.push(vp);
    for (let i = -3; i <= 3; i++) {
      let p = [i * 0.38, 1];
      points.push(p);
      edges.push([vp, p, true]);
    }
  }
  let bounds = [0, 1].map((i) => {
    let v = points.map((p) => p[i]);
    return [(max(...v) + min(...v)) / 2, max(...v) - min(...v)];
  });
  let scale = 0.64 / max(...bounds.map((x) => x[1]));
  for (let p of points)
    for (let i = 0; i < 2; i++) p[i] = (p[i] - bounds[i][0]) * scale;
  // Split the rear solid's edges at the front silhouette.
  if (boundary) {
    const [np, nf, ne] = boundary,
      upperFront = -7 * sin(b) < (lesson === 3 ? -0.12 : -0.29);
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
    for (let [p, q, on] of rear) {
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
        edges.push([p, q, on]);
        continue;
      }
      const at = (t) => [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
      if (lo > 0) edges.push([p, at(lo), on]);
      edges.push([at(lo), at(hi), false]);
      if (hi < 1) edges.push([at(hi), q, on]);
    }
  }
  return {
    faces,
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
function dims(el) {
  let w = el.clientWidth,
    h = el.clientHeight;
  return [w, h, min(w, h) / n];
}
function paint(el, ref) {
  let [w, h, d] = dims(el),
    ratio = min(devicePixelRatio, 3),
    c = el.getContext("2d");
  if (el.width !== round(w * ratio) || el.height !== round(h * ratio)) {
    el.width = round(w * ratio);
    el.height = round(h * ratio);
  }
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  c.lineJoin = c.lineCap = "round";
  for (let i = 1; i < n; i++) {
    path(
      c,
      [
        [(w * i) / n, 0],
        [(w * i) / n, h],
      ],
      "#d9ddeb",
      1,
    );
    path(
      c,
      [
        [0, (h * i) / n],
        [w, (h * i) / n],
      ],
      "#d9ddeb",
      1,
    );
  }
  scenes.forEach(({ faces, edges }, i) => {
    c.save();
    c.translate((((i % n) + 0.5) * w) / n, ((Math.floor(i / n) + 0.5) * h) / n);
    c.scale(mirror ? -d : d, d);
    c.beginPath();
    c.rect(-w / n / d / 2, -h / n / d / 2, w / n / d, h / n / d);
    c.clip();
    if (ref || (!result && mode === 1))
      faces.forEach((f) =>
        path(
          c,
          f.ps,
          ref ? "hsl(237 84% " + (60 + f.light * 36) + "%)" : "#e3e5f1",
        ),
      );
    if (
      ref ||
      (!result && (mode === 0 || (mode === 1 && !faces.length))) ||
      (result && !hidden)
    ) {
      for (let [p, q, seen] of edges)
        path(
          c,
          [p, q],
          ref
            ? seen
              ? "#353388"
              : "#6765af"
            : result
              ? "#10ab99"
              : mode === 1
                ? "#ced1df"
                : "#babed9",
          (ref ? 1.85 : 1.4) / d,
          seen && (!result || ref) ? [] : [5 / d, 4 / d],
        );
    }
    if (!ref)
      for (let l of lines) if (l.i === i) path(c, l.ps, "#25283f", l.width);
    if (result && !ref && !hidden)
      for (let [x, y] of result[i].miss) {
        c.beginPath();
        c.arc(x, y, 0.005, 0, PI * 2);
        c.fillStyle = "#ed8047";
        c.fill();
      }
    c.restore();
  });
}
function select(id, i) {
  [...$(id).children].forEach((b, j) => b.classList.toggle("active", i === j));
}
function render() {
  scenes = angles.map(scene);
  paint(model, true);
  paint(paper, false);
  select("lessons", lesson);
  select("modes", mode);
  select("sizes", size);
  for (let [id, on] of Object.entries({
    pen: !eraser,
    erase: eraser,
    wire,
    mirror,
    stylus: only,
  }))
    $(id).classList.toggle("active", on);
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  $("layout").querySelector("span").textContent = n + " × " + n;
  $("angles").textContent =
    n === 1
      ? "Y " +
        round((angles[0][0] * 180) / PI) +
        "°   X " +
        round((angles[0][1] * 180) / PI) +
        "°"
      : "";
  $("hint").innerHTML = lines.length
    ? icons.lock + "已锁定视角"
    : icons["move-3d"] + "拖动旋转模型";
  $("advice").textContent = [
    "观察三组棱线各自的汇聚方向。",
    "先定中轴，再比较两端椭圆的扁率。",
    "先找切面两端，再连接转折棱。",
    "上下圆柱共用一条中轴线。",
    "比较头部和胸腔的转向。",
    "从底边向同一个灭点运笔。",
  ][lesson];
  $("warm").innerHTML =
    icons.timer + (warm ? "热身 " + (warm.step + 1) + "/3 · 退出" : "今日热身");
  $("feedback").hidden = !result;
  if (!result) $("feedback").replaceChildren();
}
function fresh(standard = false) {
  lines = [];
  past = [];
  future = [];
  result = null;
  drag = null;
  angles = Array.from({ length: n * n }, (_, i) =>
    standard && !i ? initial() : random(),
  );
  render();
}
function popup(title, html) {
  $("heading").textContent = title;
  $("content").innerHTML = html;
  modal.showModal();
}
$("closeBtn").onclick = () => modal.close();
function replace(fn) {
  if (!lines.length || result) return fn();
  popup(
    "开始新练习？",
    '当前笔迹尚未核对，继续会清空画布。<div class="row"><button id="keep">继续画</button><button class="primary" id="discard">清空并继续</button></div>',
  );
  $("keep").onclick = () => modal.close();
  $("discard").onclick = () => {
    modal.close();
    fn();
  };
}
function bind(id, fn) {
  [...$(id).children].forEach((b, i) => (b.onclick = () => fn(i)));
}
bind("lessons", (i) => {
  if (i !== lesson)
    replace(() => {
      warm = null;
      lesson = i;
      fresh(true);
    });
});
bind("modes", (i) => {
  mode = i;
  render();
});
bind("sizes", (i) => {
  size = i;
  eraser = false;
  render();
});
$("layout").onclick = () =>
  replace(() => {
    n = (n % 4) + 1;
    fresh(true);
  });
$("change").onclick = () => replace(() => fresh());
$("reset").onclick = () => replace(() => fresh(true));
$("wire").onclick = () => {
  wire = !wire;
  result = null;
  render();
};
$("mirror").onclick = () => {
  mirror = !mirror;
  render();
};
$("stylus").onclick = () => {
  only = !only;
  render();
};
$("pen").onclick = () => {
  eraser = false;
  render();
};
$("erase").onclick = () => {
  eraser = true;
  render();
};
function save() {
  past.push(lines.slice());
  if (past.length > 80) past.shift();
  future = [];
  result = null;
}
$("clearBtn").onclick = () => {
  if (lines.length) {
    save();
    lines = [];
    render();
  }
};
function move(from, to) {
  if (!from.length || drag) return;
  to.push(lines);
  lines = from.pop();
  result = null;
  render();
}
$("undo").onclick = () => move(past, future);
$("redo").onclick = () => move(future, past);
function dist(p, a, b) {
  let x = b[0] - a[0],
    y = b[1] - a[1],
    t = max(
      0,
      min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)),
    );
  return hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y);
}
for (let el of [paper, model]) {
  const ref = el === model;
  el.onpointerdown = (e) => {
    if (
      drag ||
      e.button !== 0 ||
      (ref && lines.length) ||
      (!ref && only && e.pointerType !== "pen")
    )
      return;
    let [w, h, d] = dims(el),
      x = Math.floor((e.offsetX * n) / w),
      y = Math.floor((e.offsetY * n) / h),
      i = y * n + x;
    el.setPointerCapture(e.pointerId);
    drag = {
      el,
      id: e.pointerId,
      i,
      ox: ((x + 0.5) * w) / n,
      oy: ((y + 0.5) * h) / n,
      d,
      x: e.clientX,
      y: e.clientY,
      start: angles[i],
    };
    if (!ref) {
      save();
      if (!eraser)
        lines.push({ i, width: [0.003, 0.005, 0.009][size], ps: [] });
      el.onpointermove(e);
      render();
    }
  };
  el.onpointermove = (e) => {
    if (!drag || drag.el !== el || drag.id !== e.pointerId) return;
    let { i, ox, oy, d, x, y, start } = drag;
    if (ref) {
      angles[i] = [
        start[0] + (e.clientX - x) * 0.012 * (mirror ? -1 : 1),
        min(1.5, max(-1.5, start[1] + (e.clientY - y) * 0.012)),
      ];
      render();
      return;
    }
    let p = [((e.offsetX - ox) / d) * (mirror ? -1 : 1), (e.offsetY - oy) / d];
    if (eraser)
      lines = lines.filter(
        (l) =>
          l.i !== i ||
          !l.ps.some((q, j) => j && dist(p, l.ps[j - 1], q) < 12 / d),
      );
    else {
      let ps = lines.at(-1).ps;
      if (!ps.length) ps.push(p);
      ps.push(p);
    }
    paint(paper, false);
  };
  el.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) {
      drag = null;
      render();
    }
  };
}

function samples(segments) {
  let out = [];
  for (let [p, q] of segments) {
    let dx = q[0] - p[0],
      dy = q[1] - p[1],
      count = Math.ceil(hypot(dx, dy) * 140);
    for (let i = 0; i < count; i++)
      out.push([p[0] + (dx * i) / count, p[1] + (dy * i) / count]);
  }
  return out;
}
function score({ edges }, i) {
  let strokes = lines
    .filter((l) => l.i === i)
    .flatMap((l) => l.ps.slice(1).map((p, j) => [l.ps[j], p]));
  let ink = samples(strokes),
    target = samples(edges);
  let correct =
    ink.filter((p) => edges.some(([a, b]) => dist(p, a, b) < 0.023)).length /
    (ink.length || 1);
  let miss = target.filter(
    (p) => !strokes.some(([a, b]) => dist(p, a, b) < 0.023),
  );
  let coverage = 1 - miss.length / target.length;
  return {
    miss,
    score: round((200 * correct * coverage) / (correct + coverage || 1)),
    coverage: round(coverage * 100),
    correct: round(correct * 100),
  };
}
function picture(width = 1600) {
  let c = document.createElement("canvas"),
    ctx = c.getContext("2d"),
    w = width / 2,
    h = round((w * paper.clientHeight) / paper.clientWidth);
  c.width = width;
  c.height = h + width * 0.064;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#f1f2fc";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(model, 0, 0, w, h);
  ctx.drawImage(paper, w, 0, w, h);
  ctx.fillStyle = "#353668";
  ctx.font = width * 0.022 + "px sans-serif";
  ctx.fillText(
    "形准   /   " +
      lessons[lesson] +
      (result ? "     " + avg("score") + " 分" : ""),
    width * 0.03,
    h + width * 0.042,
  );
  return c;
}
function download(url) {
  let a = document.createElement("a");
  a.href = url;
  a.download = "形准-" + Date.now() + ".png";
  a.click();
}
$("exportBtn").onclick = () => download(picture().toDataURL());
const avg = (k) => round(result.reduce((s, r) => s + r[k], 0) / result.length);
let records = [];
try {
  records = JSON.parse(localStorage.getItem("formpractice-v1") || "[]");
} catch {}
function persist() {
  try {
    localStorage.setItem("formpractice-v1", JSON.stringify(records));
    return true;
  } catch {
    return false;
  }
}
$("grade").onclick = () => {
  if (drag) return;
  if (!lines.length) {
    popup(
      "还没有笔迹",
      only
        ? "请用手写笔绘制，或关闭「仅用笔」。"
        : "请先在练习画布上画出模型的结构线。",
    );
    return;
  }
  if (result) {
    $("overlay").click();
    return;
  }
  result = scenes.map(score);
  hidden = false;
  render();
  let scoreValue = avg("score");
  records.unshift({
    time: Date.now(),
    lesson,
    score: scoreValue,
    img: picture(480).toDataURL("image/webp", 0.78),
  });
  records.length = min(60, records.length);
  let saved = persist();
  let worst = result.indexOf(
    result.reduce((a, b) => (a.score < b.score ? a : b)),
  );
  $("feedback").innerHTML =
    "<b>" +
    scoreValue +
    " 分</b><span>贴线率 " +
    avg("correct") +
    "%　覆盖率 " +
    avg("coverage") +
    "%<br>青色为参考线，橙色为未覆盖部分。" +
    (n > 1 ? "优先检查第 " + (worst + 1) + " 格。" : "") +
    (saved ? "" : "本次仅保存在内存中。") +
    '</span><button id="overlay">隐藏批改</button><button class="primary" id="next">' +
    (warm && warm.step === 2 ? "完成热身" : "下一张") +
    "</button>";
  $("overlay").onclick = () => {
    hidden = !hidden;
    paint(paper, false);
    $("overlay").textContent = hidden ? "显示批改" : "隐藏批改";
  };
  $("next").onclick = () => {
    if (warm) {
      warm.scores.push(scoreValue);
      warm.step++;
      if (warm.step === 3) {
        popup(
          "已完成今日热身",
          "控笔、圆柱、方块三轮得分为 " + warm.scores.join("、") + " 分。",
        );
        warm = null;
      } else lesson = [5, 1, 0][warm.step];
    }
    fresh();
  };
  if (innerWidth < 700) $("feedback").scrollIntoView({ block: "nearest" });
};
$("warm").onclick = () =>
  replace(() => {
    if (warm) warm = null;
    else {
      warm = { step: 0, scores: [] };
      n = 1;
      lesson = 5;
    }
    fresh(true);
  });
$("historyBtn").onclick = () => {
  let days = Array.from({ length: 30 }, (_, i) => {
    let d = new Date();
    d.setDate(d.getDate() + i - 29);
    return d.toLocaleDateString();
  });
  popup(
    "练习档案",
    "本机最近 " +
      records.length +
      ' 次核对 · 最多保留 60 次<br>近 30 天练习记录<div class="heat">' +
      days
        .map(
          (d) =>
            '<div title="' +
            d +
            '" class="' +
            (records.some((r) => new Date(r.time).toLocaleDateString() === d)
              ? "done"
              : "") +
            '"></div>',
        )
        .join("") +
      "</div>" +
      (records.length
        ? "点击记录展开作业图"
        : "核对练习后，作业图会自动保存在此浏览器。"),
  );
  for (let r of records) {
    let item = document.createElement("details"),
      summary = document.createElement("summary"),
      img = new Image();
    summary.textContent =
      new Date(r.time).toLocaleString() +
      "　" +
      lessons[r.lesson] +
      "　" +
      r.score +
      " 分";
    img.src = r.img;
    item.append(summary, img);
    $("content").append(item);
  }
};
window.onkeydown = (e) => {
  if (
    modal.open ||
    drag ||
    e.repeat ||
    (e.target.tagName === "BUTTON" &&
      e.key === "Enter" &&
      e.target.matches(":focus-visible"))
  )
    return;
  let id =
    e.ctrlKey || e.metaKey
      ? { z: "undo", y: "redo" }[e.key]
      : { r: "change", m: "mirror", Enter: "grade" }[e.key];
  if (id) {
    e.preventDefault();
    $(id).click();
  }
};
window.onresize = render;
fresh(true);
