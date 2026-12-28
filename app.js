const $ = (id) => document.getElementById(id),
  { min, max, abs, hypot, round, cos, sin, PI } = Math;
const names = [
  "多角度旋转方块",
  "透视圆柱",
  "方块切斜面",
  "同轴阶梯圆柱",
  "头盒与胸腔",
  "灭点射线",
  "平行排线",
  "透视平面二分",
  "椭圆压缩",
  "球体透视弧",
  "头部构造",
  "切角头盒",
  "胸腔与骨盆反扭",
  "方块斜顶切割",
  "三棱柱",
  "六棱柱",
  "四棱锥",
  "圆锥",
  "圆台",
  "八面体",
];
const groups = [
  [5, 6, 7],
  [1, 8],
  [0],
  [2, 13],
  [3],
  [9],
  [11, 12, 4, 10],
  [14, 15, 16, 17, 18, 19],
];
const captions = [
  "控笔平面",
  "椭圆圆柱",
  "旋转方块",
  "切面方块",
  "阶梯圆柱",
  "球体透视",
  "人体结构",
  "锥柱组合",
];
const guides = [
  [
    "定主棱",
    "接转面",
    "补背棱",
    "先找离你最近的角，向三个方向出线。同组棱线向远处收拢。",
  ],
  ["定中轴", "画两端", "接轮廓", "比较两端椭圆的开合程度，侧边与椭圆相切。"],
  [
    "找外框",
    "定切点",
    "连切面",
    "先确定切面在上下底面的位置，再连接对应的转折点。",
  ],
  [
    "定轴线",
    "分层次",
    "接阶梯",
    "比较各层直径，检查每个端面的中心是否落在同一条轴线上。",
  ],
  [
    "定胸腔",
    "找头向",
    "比扭转",
    "分别观察头与胸腔的转向，注意两个体块之间的距离。",
  ],
  ["定灭点", "铺射线", "查汇聚", "剪影模式下，从每个蓝点一笔拉向红色灭点。"],
  [
    "定倾角",
    "等间距",
    "查平行",
    "剪影模式下，从蓝点连到对应的红点，保持线条平行。",
  ],
  [
    "画外框",
    "找中心",
    "作二分",
    "过对角线交点画出透视中线。核对只要求中线，可不描边框。",
  ],
  [
    "定四点",
    "补八点",
    "闭合",
    "沿辅助框四边的中点画出相切的椭圆，连续运笔，避免尖角。",
  ],
  [
    "定外圆",
    "绕赤道",
    "画经线",
    "沿球面包裹两条弧线，注意弧线在轮廓附近的转折。",
  ],
  [
    "起圆球",
    "切侧面",
    "接下颌",
    "用侧面小圆定位耳区，沿面部中线确定下巴的落点。",
  ],
  [
    "定头盒",
    "画十字",
    "收下颌",
    "先确定头盒的正面，再沿面中线向下收窄两侧下颌。",
  ],
  [
    "找动势",
    "立胸腔",
    "扭骨盆",
    "先画出上下两个体块的倾斜方向，再比较两条正面中线的错位。",
  ],
  [
    "建外盒",
    "找切点",
    "接斜顶",
    "沿前后面的上棱和侧棱找到四个切点，再接出斜面。",
  ],
  [
    "定底面",
    "移顶点",
    "连侧棱",
    "两端都是三角形。找三对对应顶点，再沿纵深连接。",
  ],
  [
    "定六角",
    "找对边",
    "立棱柱",
    "先找六边形的三对对边，再检查对应侧棱是否向远端收拢。",
  ],
  [
    "画底面",
    "找锥顶",
    "接四角",
    "用底面对角线定中心。沿中轴找锥顶，连接底面四角。",
  ],
  ["画底圆", "立中轴", "连切线", "从锥顶向底圆作两条切线，避免侧边穿入圆内。"],
  [
    "定底圆",
    "缩上圆",
    "接轮廓",
    "上小下大，两端共轴。先比椭圆的开合，再接两侧轮廓。",
  ],
  [
    "定腰面",
    "找两极",
    "接八面",
    "从中间的正方形出发，确定上下两个锥顶，再分组连接。",
  ],
];
$("lessons").innerHTML = captions
  .map(
    (v, i) =>
      "<button>@" +
      [
        "axis-3d",
        "cylinder",
        "box",
        "hexagon",
        "layers",
        "orbit",
        "boxes",
        "pyramid",
      ][i] +
      " " +
      v +
      "</button>",
  )
  .join("");
document.body.innerHTML = document.body.innerHTML.replace(
  /@([\w-]+)/g,
  (_, key) => icons[key],
);
const model = $("model"),
  paper = $("paper"),
  modal = document.querySelector("dialog"),
  main = document.querySelector("main");
let lesson = 0,
  n = innerWidth <= 740 ? 1 : 3,
  mode = 0,
  wire = true,
  mirror = false,
  only = false,
  eraser = false,
  size = 1,
  zoom = false,
  cell = 0,
  step = 2,
  angles = [],
  scenes = [],
  lines = [],
  past = [],
  future = [],
  result = null,
  hidden = false,
  drag = null,
  warm = null,
  previousScores = null,
  showAxes = false,
  original = [];
const num = (i) => String(i + 1).padStart(2, "0"),
  group = () => groups.findIndex((g) => g.includes(lesson)),
  activeLines = (i) => lines.filter((l) => l.i === i);
function bind(id, fn) {
  [...$(id).children].forEach((b, i) => (b.onclick = () => fn(i)));
}
function select(id, i) {
  [...$(id).children].forEach((b, j) => b.classList.toggle("active", i === j));
}
function popup(title, html) {
  $("heading").textContent = title;
  $("content").innerHTML = html;
  modal.showModal();
}
$("close").onclick = () => modal.close();
function replace(fn) {
  if (drag) return;
  if (!lines.length || result) return fn();
  popup(
    "保留当前练习吗？",
    '继续会清空当前练习纸。<p class="row"><button id="keep">继续画</button><button class="primary" id="discard">另开一张</button></p>',
  );
  $("keep").onclick = () => {
    modal.close();
    render();
  };
  $("discard").onclick = () => {
    modal.close();
    fn();
  };
}
function fresh(random = false) {
  previousScores = null;
  cell = Math.floor((n * n) / 2);
  angles = Views.sheet(lesson, camera, n, wire, random ? angles : [], random);
  original = angles.slice();
  lines = [];
  past = [];
  future = [];
  result = null;
  zoom = false;
  step = 2;
  drag = null;
  $("drill").innerHTML = groups[group()]
    .map((i) => '<option value="' + i + '">' + names[i] + "</option>")
    .join("");
  $("drill").value = lesson;
  const options = groups[group()];
  $("topics").classList.toggle("many", options.length > 4);
  $("subbar").hidden = options.length === 1 || !!warm;
  $("topics").innerHTML = options
    .map(
      (i) =>
        "<button>" +
        ({ 11: "切角头盒", 12: "胸腔骨盆", 4: "头胸双盒", 10: "头部构造" }[i] ||
          names[i]) +
        "</button>",
    )
    .join("");
  bind("topics", (i) => switchTo(options[i]));
  select("topics", options.indexOf(lesson));
  $("twistControl").hidden = lesson !== 12;
  $("steps").innerHTML = guides[lesson]
    .slice(0, 3)
    .map(
      (s, j) => "<button><canvas></canvas>" + (j + 1) + " " + s + "</button>",
    )
    .join("");
  bind("steps", (j) => {
    step = j;
    render();
  });
  $("advice").textContent = guides[lesson][3];
  render();
}
function init(el, ratio = min(devicePixelRatio, 3)) {
  const w = el.clientWidth,
    h = el.clientHeight,
    c = el.getContext("2d");
  if (el.width !== round(w * ratio) || el.height !== round(h * ratio)) {
    el.width = round(w * ratio);
    el.height = round(h * ratio);
  }
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  c.lineJoin = c.lineCap = "round";
  return [c, w, h];
}
function drawObject(c, s, d, type, stage = 2) {
  const ref = type === "ref",
    sil = type === "sil",
    review = type === "review";
  if (lesson === 7 && ref && stage === 2) path(c, s.faces[0].ps, "#eaf1fb");
  if (ref && stage < 2 && lesson >= 14) {
    solidStep(c, s, d, stage);
    return;
  }
  if (ref && stage < 2 && overlays[lesson] && lesson !== 0) {
    showStructure(c, s, d, lesson, stage);
    return;
  }
  if (guide(c, s, d, type, stage)) return;
  if (lesson !== 7 && lesson !== 8 && ((ref && stage === 2) || sil))
    for (let f of s.faces)
      path(
        c,
        f.ps,
        sil
          ? "#dae4f2"
          : "hsl(" + (f.tint || 213) + " 68% " + (68 + f.light * 27) + "%)",
      );
  if (sil && s.faces.length) {
    if (lesson === 10) path(c, s.curves.contour, "#dae4f2");
    return;
  }
  let edges = s.edges;
  if (stage !== 2) {
    const ordered = edges.filter((e) => e[2]);
    if (lesson === 0 && stage === 0) {
      const near = ordered
        .flatMap((e) => e.slice(0, 2))
        .sort((a, b) => b[2] - a[2])[0];
      edges = ordered.filter((e) => e[0] === near || e[1] === near);
    } else if (lesson === 0) edges = ordered;
    else if (lesson === 9 || lesson === 10)
      edges = edges.slice(0, stage ? 192 : 96);
    else
      edges = ordered.slice(0, Math.ceil((ordered.length * (stage + 1)) / 3));
  }
  if (lesson === 7 && ref) edges = edges.slice(0, 4);
  for (let [p, q, seen] of edges) {
    const short = hypot(q[0] - p[0], q[1] - p[1]) < 0.055;
    const color = ref
      ? seen
        ? "#183957"
        : "#7696b4"
      : review
        ? "#0baf99"
        : sil
          ? "#c3d2e6"
          : seen
            ? "#b5c8de"
            : "#d3dfea";
    path(
      c,
      [p, q],
      color,
      (ref ? min(2.2, max(1.1, d * 0.007)) : review ? 1.6 : 1.2) / d,
      seen || short ? [] : [4 / d, 3 / d],
    );
  }
}
function reference() {
  if (course) {
    if ([6, 7, 10, 12].includes(mode)) {
      const [c, w, h] = init(model),
        d = min(w, h);
      c.translate(w / 2, h / 2);
      c.scale(d, d);
      drawGrid(c, d);
      if (mode === 12) paintArrangement(c, d, course.task.objects);
      else if (mode === 6 || mode === 10) drawObject(c, scenes[0], d, "ref");
      else
        path(
          c,
          course.task.target.map((e) => e[0]),
          "#375277",
        );
    }
    return;
  }
  const [c, w, h] = init(model),
    d = min(w, h) * 0.96;
  c.save();
  c.translate(w / 2, h * 0.48);
  c.scale(mirror ? -d : d, d);
  drawObject(c, scenes[cell], d, "ref", step);
  if (showAxes && overlays[lesson] && step === 2)
    showStructure(c, scenes[cell], d, lesson, step);
  c.restore();
  for (let [j, el] of [...$("steps").querySelectorAll("canvas")].entries()) {
    let [ctx, W, H] = init(el),
      D = min(W, H) * 1.15;
    ctx.translate(W / 2, H / 2);
    ctx.scale(mirror ? -D : D, D);
    drawObject(ctx, scenes[cell], D, "ref", j);
  }
  const locked = activeLines(cell).length;
  $("hint").innerHTML = locked
    ? icons.lock + "本格已锁定"
    : icons["move-3d"] + "拖动旋转 · 落笔锁定";
  $("number").textContent = "格 " + num(cell) + " / " + n * n;
}
function box(i, w = paper.clientWidth, h = paper.clientHeight, focus = zoom) {
  let k = focus ? 1 : n,
    x = focus ? 0 : i % n,
    y = focus ? 0 : Math.floor(i / n);
  return {
    x: ((x + 0.5) * w) / k,
    y: ((y + 0.5) * h) / k,
    w: w / k,
    h: h / k,
    d: min(w, h) / k,
  };
}
function ink(c, l, d, color = "#192d45") {
  const width = max(l.width, 1.15 / d);
  if (!l.pressure) {
    path(c, l.ps, color, width);
    return;
  }
  for (let j = 1; j < l.ps.length; j++)
    path(c, [l.ps[j - 1], l.ps[j]], color, width * (0.32 + 1.3 * l.ps[j][2]));
}
function paint(c, w, h, output = false, onlyCell = null) {
  const focus = !output && zoom;
  for (let i = 0; i < scenes.length; i++) {
    if ((focus && i !== cell) || (onlyCell !== null && i !== onlyCell))
      continue;
    let b = box(i, w, h, focus),
      d = b.d,
      selected = i === cell && !output,
      space = min(5, d * 0.035);
    c.save();
    c.translate(b.x, b.y);
    c.beginPath();
    c.roundRect(
      -b.w / 2 + space,
      -b.h / 2 + space,
      b.w - 2 * space,
      b.h - 2 * space,
      8,
    );
    c.fillStyle = selected ? "#f6faff" : "#fff";
    c.fill();
    c.strokeStyle = selected ? "#5587eb" : "#d5dfed";
    c.lineWidth = selected ? 1.6 : 1;
    c.setLineDash(selected ? [] : [5, 4]);
    c.stroke();
    c.clip();
    let label = num(course?.index ?? i),
      r = result?.[i];
    c.fillStyle = selected ? "#3262cc" : "#8fa3bb";
    c.font = "600 " + min(15, max(10, d * 0.06)) + "px monospace";
    c.fillText(label, -b.w / 2 + space + 7, -b.h / 2 + space + 17);
    if (r) {
      c.textAlign = "right";
      c.fillStyle = !r.drawn
        ? "#95a8be"
        : r.score >= 80
          ? "#06866e"
          : "#cc6329";
      c.fillText(
        r.drawn ? r.score + " 分" : "未画",
        b.w / 2 - space - 7,
        -b.h / 2 + space + 17,
      );
    }
    c.scale(mirror ? -d : d, d);
    if (course) drawPrompt(c, d, output);
    else if ((!r || (!r.drawn && !hidden)) && mode !== 2)
      drawObject(c, scenes[i], d, mode === 0 ? "trace" : "sil");
    if (lesson === 7 && r?.drawn && !hidden)
      drawObject(c, scenes[i], d, "review");
    if (course?.free) drawStudioInk(c, d, lines);
    else for (let l of activeLines(i)) ink(c, l, d);
    if ((r?.drawn || (course && r)) && !hidden) {
      if (course) {
        for (const [a, b] of course.task.target)
          path(c, [a, b], "#0baf99", 1.8 / d);
      } else if (lesson !== 7) drawObject(c, scenes[i], d, "review");

      for (let [pts, color] of [
        [r.miss, "#ef9134"],
        [r.off, "#e54355"],
      ]) {
        c.fillStyle = color;
        for (let [x, y] of pts) {
          c.beginPath();
          c.arc(x, y, max(0.005, 1.35 / d), 0, 2 * PI);
          c.fill();
        }
      }
      reviewMark(c, r, d);
    }
    c.restore();
  }
}
function redraw() {
  paint(...init(paper));
}
function render() {
  scenes = angles.map((a) => scene(a, lesson, wire));
  if (course) course.task = makeTask(scenes[0], mode, angles[0], lesson);
  select("lessons", group());
  select("steps", step);
  select("grids", n - 1);
  select("modes", mode);
  select("sizes", size);
  for (let [id, on] of Object.entries({
    wire,
    mirror,
    stylus: only,
    pen: !eraser,
    eraser,
    zoom,
    toggle: !main.classList.contains("fold"),
  }))
    $(id).classList.toggle("active", on);
  const overlay = overlays[lesson];
  $("axes").hidden = !overlay;
  if (overlay) {
    $("axes").textContent = overlay[0];
    $("axes").title = "显示或隐藏" + overlay[0];
  }
  $("axes").classList.toggle("active", showAxes && step === 2);
  $("axes").setAttribute("aria-pressed", String(showAxes && step === 2));
  $("advice").textContent =
    stageHints[lesson]?.[step] ??
    (showAxes && overlay ? overlay[1] : guides[lesson][3]);
  $("serial").textContent = "NO. " + num(group());
  $("progress").textContent =
    new Set(lines.map((l) => l.i)).size + " / " + n * n + " 格";
  $("sizes").hidden = eraser;
  $("rubModes").hidden = !eraser;
  select("rubModes", Brush.options.whole ? 1 : 0);
  $("rubCursor").hidden = true;
  paper.classList.toggle("erasing", eraser && !result);
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  $("zoom").disabled = n === 1;
  $("zoom").innerHTML = zoom
    ? icons["minimize-2"] + " 整张"
    : icons["maximize-2"] + " 单格";
  $("grade").innerHTML = result
    ? icons.pencil + " 继续修改"
    : icons["scan-line"] + " 核对练习";
  $("next").innerHTML =
    (warm?.step === 2 ? "完成热身" : warm ? "下一步" : "下一张") +
    icons["arrow-right"];
  $("session").hidden = !warm || !!course;
  $("train").hidden = !!warm;
  if (warm)
    $("roundName").textContent = warm.step + 1 + "/3 · " + names[lesson];
  $("warm").innerHTML =
    icons.timer + (warm ? "退出 " + (warm.step + 1) + "/3" : "今日热身");
  $("layers").hidden = !course?.free;
  $("clear").innerHTML =
    icons["trash-2"] +
    (course?.free ? (course.rough ? " 清草稿" : " 清线稿") : " 清当前格");
  $("clear").disabled = !activeLines(cell).some(
    (l) => !course?.free || !!l.rough === course.rough,
  );
  $("reroll").disabled = !!result || !!activeLines(cell).length;
  $("reroll").title = $("reroll").disabled
    ? "修改并清空本格后可随机换角度"
    : "只随机更换本格，其他格保持不变";
  if (lesson === 12) {
    $("twist").value = round(((angles[cell][3] ?? 0.42) * 180) / PI);
    $("twistValue").textContent = $("twist").value + "°";
    $("twist").disabled = !!result || !!activeLines(cell).length;
  }
  $("breakdown").hidden = !result?.[cell]?.parts?.length;
  $("drawing").classList.toggle("reviewing", !$("breakdown").hidden);
  $("report").hidden = !result;
  if (result) report();
  reference();
  redraw();
  statusText();
  queueDraft();
}
function statusText() {
  if (course) return practiceUI();
  let sec = warm
    ? Math.floor(((warm.paused || Date.now()) - warm.start) / 1000)
    : 0;
  $("status").textContent = warm
    ? "热身 " +
      (warm.step + 1) +
      "/3 · " +
      Math.floor(sec / 60) +
      ":" +
      String(sec % 60).padStart(2, "0")
    : "第 " +
      num(cell) +
      " 格  ·  " +
      (result ? "点选格子查看错因" : "轻点选格，直接落笔练习") +
      "　 M 镜像　 C 清格　 Enter 核对";
  if (warm) $("clock").textContent = duration(sec);
}
setInterval(() => {
  if (warm) statusText();
}, 1000);

function distance(p, a, b) {
  let x = b[0] - a[0],
    y = b[1] - a[1],
    t = max(
      0,
      min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)),
    );
  return hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y);
}
function save(before = lines) {
  past.push({
    lines: before.slice(),
    angles: angles.slice(),
    original: original.slice(),
  });
  if (past.length > 80) past.shift();
  future = [];
  result = null;
}
function move(from, to) {
  if (!from.length || drag) return;
  to.push({ lines, angles: angles.slice(), original: original.slice() });
  const prior = from.pop();
  lines = prior.lines;
  for (const { i } of lines) {
    angles[i] = prior.angles[i];
    original[i] = prior.original[i];
  }
  result = null;
  render();
}
$("undo").onclick = () => move(past, future);
$("redo").onclick = () => move(future, past);
$("clear").onclick = () => {
  if (activeLines(cell).length) {
    save();
    lines = lines.filter(
      (l) => l.i !== cell || (course?.free && !!l.rough !== course.rough),
    );
    render();
  }
};
$("restart").onclick = () => {
  if (lines.length) {
    save();
    lines = [];
    render();
  }
};
function choose(i) {
  cell = (i + n * n) % (n * n);
  step = 2;
  render();
}
$("prev").onclick = () => choose(cell - 1);
$("forward").onclick = () => choose(cell + 1);
$("toggle").onclick = () => {
  main.classList.toggle("fold");
  render();
};
$("breakdown").onclick = inspectParts;
$("twist").oninput = () => {
  if (drag || result || activeLines(cell).length || lesson !== 12) return;
  angles[cell] = [
    ...angles[cell].slice(0, 3),
    (Number($("twist").value) * PI) / 180,
  ];
  if (previousScores) previousScores[cell] = null;
  step = 2;
  render();
};
$("axes").onclick = () => {
  showAxes = step !== 2 || !showAxes;
  step = 2;
  render();
};
$("wire").onclick = () => {
  wire = !wire;
  previousScores = null;
  result = null;
  render();
};
$("mirror").onclick = () => {
  mirror = !mirror;
  if (result) result = scenes.map(score);
  render();
};
$("stylus").onclick = () => {
  only = !only;
  render();
};
$("tuning").onclick = brushPanel;
bind("rubModes", (i) => {
  Brush.set({ whole: i === 1 });
  render();
});
$("pen").onclick = () => {
  eraser = false;
  render();
};
$("eraser").onclick = () => {
  eraser = true;
  render();
};
$("zoom").onclick = () => {
  zoom = !zoom;
  render();
};
$("reset").onclick = () => {
  if (result || activeLines(cell).length)
    return popup("视角已锁定", "清除当前格的笔迹后即可调整视角。");
  if (previousScores && angles[cell] !== original[cell])
    previousScores[cell] = null;
  angles[cell] = original[cell];
  render();
};
$("shuffle").onclick = () => replace(() => fresh(true));
$("reroll").onclick = () => {
  if (drag || result || activeLines(cell).length) return;
  if (previousScores) previousScores[cell] = null;
  angles[cell] = Views.reroll(lesson, camera, wire, angles);
  original[cell] = angles[cell];
  step = 2;
  render();
};
let camera = $("camera").selectedIndex;
$("camera").onchange = (e) => {
  let v = e.target.selectedIndex;
  e.target.selectedIndex = camera;
  e.target.blur();
  replace(() => {
    camera = v;
    e.target.selectedIndex = v;
    fresh();
  });
};
function switchTo(i) {
  if (i === lesson || drag) return;
  if (warm) {
    $("drill").value = lesson;
    return popup("热身进行中", "请先退出热身，再切换项目。");
  }
  replace(() => {
    warm = null;
    lesson = i;
    wire = [0, 1, 2, 3, 4, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19].includes(i);
    fresh();
  });
}
bind("lessons", (j) => {
  if (j !== group()) switchTo(groups[j][0]);
  else if (groups[j].length > 1) {
    popup(
      "选择专项练习",
      '<div class="row" id="choice">' +
        groups[j].map((i) => "<button>" + names[i] + "</button>").join("") +
        "</div>",
    );
    bind("choice", (k) => {
      modal.close();
      switchTo(groups[j][k]);
    });
  }
});
$("drill").onchange = (e) => {
  let i = +e.target.value;
  e.target.value = lesson;
  switchTo(i);
};
bind("sizes", (i) => {
  eraser = false;
  size = i;
  render();
});
bind("modes", (i) => {
  if (mode !== i) previousScores = null;
  mode = i;
  render();
});
bind("grids", (i) => {
  if (i + 1 !== n)
    replace(() => {
      n = i + 1;
      fresh();
    });
});
let frame = 0;
function schedule() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (!drag) return;
    const c = paper.getContext("2d"),
      w = paper.clientWidth,
      h = paper.clientHeight,
      b = box(drag.i);
    c.save();
    c.beginPath();
    c.rect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
    c.clip();
    c.clearRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
    paint(c, w, h, false, drag.i);
    c.restore();
  });
}
function cancelDrag() {
  if (!drag) return;
  if (drag.before) lines = drag.before;
  if (drag.el === model) angles[drag.i] = drag.start;
  drag = null;
  render();
}
let gesture = null;
function tapStart(e) {
  if (e.pointerType !== "touch" || only || result || !Brush.options.gestures)
    return;
  if (!gesture) {
    if (!drag || drag.el !== paper || drag.origin.pointerType !== "touch")
      return;
    if (e.timeStamp - drag.origin.timeStamp > 160 || drag.travel > 12) return;
    gesture = {
      points: new Map([[drag.id, drag.origin]]),
      time: drag.origin.timeStamp,
      count: 1,
      valid: true,
    };
    cancelDrag();
  }
  gesture.points.set(e.pointerId, e);
  gesture.count++;
  paper.setPointerCapture(e.pointerId);
}
function tapEnd(e) {
  if (!gesture?.points.has(e.pointerId)) return;
  const origin = gesture.points.get(e.pointerId);
  if (
    hypot(e.clientX - origin.clientX, e.clientY - origin.clientY) > 14 ||
    e.type === "pointercancel"
  )
    gesture.valid = false;
  if (e.type === "pointermove") return;
  gesture.points.delete(e.pointerId);
  if (gesture.points.size) return;
  const { count, time, valid } = gesture;
  gesture = null;
  if (valid && e.timeStamp - time <= 350) {
    if (count === 2) $("undo").click();
    if (count === 3) $("redo").click();
  }
}
paper.addEventListener("pointerdown", tapStart, true);
for (const type of ["pointermove", "pointerup", "pointercancel"])
  paper.addEventListener(type, tapEnd, true);
function cursor(e) {
  const cursor = $("rubCursor");
  cursor.hidden = !eraser || !!result || !!gesture;
  if (!cursor.hidden) {
    const r = Brush.options.radius;
    cursor.style.width = cursor.style.height = 2 * r + "px";
    cursor.style.transform =
      "translate(" + (e.offsetX - r) + "px," + (e.offsetY - r) + "px)";
  }
}
paper.onpointerleave = () => {
  $("rubCursor").hidden = true;
};
window.addEventListener("blur", () => {
  gesture = null;
  cancelDrag();
});
// Keep toolbar taps from altering the active cell during a pen stroke.
document.addEventListener(
  "click",
  (e) => {
    if (drag && e.target.closest("button")) {
      e.preventDefault();
      e.stopPropagation();
    }
  },
  true,
);
for (let el of [paper, model]) {
  let ref = el === model;
  el.onpointerdown = (e) => {
    if (gesture || (course && (ref || course.phase === "look"))) return;
    if (e.pointerType === "pen" && drag?.origin.pointerType === "touch")
      cancelDrag();
    if (
      drag ||
      e.button !== 0 ||
      (!ref && only && !result && e.pointerType !== "pen")
    )
      return;
    let i =
      ref || zoom
        ? cell
        : min(n - 1, Math.floor((e.offsetX * n) / el.clientWidth)) +
          n * min(n - 1, Math.floor((e.offsetY * n) / el.clientHeight));
    if (i < 0) return;
    if (cell !== i) choose(i);
    if (result || (ref && activeLines(i).length)) return;
    el.setPointerCapture(e.pointerId);
    const rect = el.getBoundingClientRect(),
      b = box(i);
    drag = {
      el,
      id: e.pointerId,
      i,
      b,
      rect,
      start: angles[i],
      x: e.clientX,
      y: e.clientY,
      active: false,
      origin: e,
      travel: 0,
      erasing: eraser,
    };
    if (ref) step = 2;
  };
  function sample(e) {
    let { i, b, rect } = drag;
    let p = [
      ((e.clientX - rect.left - b.x) / b.d) * (mirror ? -1 : 1),
      (e.clientY - rect.top - b.y) / b.d,
      e.pressure || drag.stroke?.ps.at(-1)?.[2] || 0.5,
    ];
    if (abs(p[0]) > b.w / 2 / b.d || abs(p[1]) > b.h / 2 / b.d) {
      drag.out = true;
      drag.lastRub = null;
      return;
    }
    if (drag.erasing) {
      lines = Brush.erase(
        lines,
        i,
        drag.lastRub || p,
        p,
        b.d,
        course?.free ? course.rough : null,
      );
      drag.lastRub = p;
    } else {
      if (drag.out || !drag.stroke) {
        drag.stroke = {
          ...(course?.free && course.rough ? { rough: true } : {}),
          i,
          width: [0.0035, 0.0065, 0.011][size],
          ps: [],
          pressure: e.pointerType === "pen" && Brush.options.pressure,
        };
        lines.push(drag.stroke);
        drag.out = false;
      }
      Brush.append(drag.stroke, p, b.d);
    }
  }
  el.onpointermove = (e) => {
    if (!ref) cursor(e);
    if (drag?.el !== el || drag.id !== e.pointerId) return;
    const { i, x, y, start } = drag;
    if (ref) {
      const cylindrical = [1, 3, 17, 18].includes(lesson),
        delta = (e.clientX - x) * 0.012 * (mirror ? -1 : 1);
      if (previousScores) previousScores[i] = null;
      angles[i] = [
        start[0] + (cylindrical ? 0 : delta),
        max(-1.5, min(1.5, start[1] + (e.clientY - y) * 0.012)),
        start[2] + (cylindrical ? delta : 0),
        ...start.slice(3),
      ];
      scenes[i] = scene(angles[i], lesson, wire);
      reference();
      schedule();
      return;
    }
    drag.travel = max(drag.travel, hypot(e.clientX - x, e.clientY - y));
    if (!drag.active) {
      if (drag.travel < 1.2) return;
      drag.before = lines;
      if (!drag.erasing) lines = lines.slice();
      drag.active = true;
      sample(drag.origin);
    }
    let events = e.getCoalescedEvents?.();
    for (let event of events?.length ? events : [e]) sample(event);
    schedule();
  };
  el.onpointerup = (e) => {
    if (drag?.id === e.pointerId && drag.active && !ref) sample(e);
  };
  el.onpointercancel = (e) => {
    if (drag?.id === e.pointerId) cancelDrag();
  };
  el.onlostpointercapture = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!ref && drag.erasing && !drag.active) {
      drag.before = lines;
      sample(drag.origin);
    }
    if (drag.before && lines !== drag.before) {
      lines = lines.filter((l) => l.ps.length > 1);
      if (
        lines.length !== drag.before.length ||
        lines.some((l, i) => l !== drag.before[i])
      )
        save(drag.before);
    }
    drag = null;
    render();
  };
}
function score({ edges }, i) {
  if (course) edges = course.task.target;
  const strokes = activeLines(i),
    segments = strokes.flatMap((l) =>
      l.ps.slice(1).map((p, j) => [l.ps[j], p]),
    );
  const target = samplePath(lesson === 7 ? edges.slice(-1) : edges),
    ink = samplePath(segments),
    tol = course && mode === 5 ? 0.016 : 0.022;
  const off = ink.filter(
    (p) => !edges.some(([a, b]) => distance(p, a, b) < tol),
  );
  const miss = target.filter(
    (p) => !segments.some(([a, b]) => distance(p, a, b) < tol),
  );
  const correct = ink.length ? 1 - off.length / ink.length : 0,
    coverage = 1 - miss.length / (target.length || 1);
  const grade = round((200 * correct * coverage) / (correct + coverage || 1));
  if (course)
    return {
      parts: [],
      drawn: ink.length > 0,
      correct: round(correct * 100),
      coverage: round(coverage * 100),
      off,
      miss,
      ...scorePractice(strokes, ink, grade, coverage, correct),
    };
  let issue,
    worst = 0,
    worstIndex = 0;
  let tip = "本格未完成，先画外轮廓。";
  const deviations = [];
  if (ink.length) {
    const long = edges.filter((e) => lengthOf(e) >= 0.09);
    const vanish = [];
    for (let [index, { ps }] of strokes.entries()) {
      let a = ps[0],
        b = ps.at(-1),
        len = lengthOf([a, b]);
      if (len < 0.09 || !long.length) continue;
      const cost = ([p, q]) => distance(a, p, q) + distance(b, p, q);
      const best = long.reduce((u, v) => (cost(u) < cost(v) ? u : v));
      // Do not measure a curved or multi-edge stroke against a single straight edge.
      if (
        cost(best) < min(0.18, len * 0.65) &&
        ps.every((p) => distance(p, a, b) < 0.037)
      )
        deviations.push(error(direction([a, b]), direction(best)));
      if (lesson === 6) {
        const angle = error(direction([a, b]), direction(best));
        if (angle > worst && angle > 3) {
          worst = angle;
          worstIndex = index + 1;
          issue = { spot: b, from: a, to: b };
        }
      }
      if (lesson === 5) {
        let v = edges[0][0];
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / (len * len);
        const foot = [a[0] + t * dx, a[1] + t * dy],
          offset = lengthOf([v, foot]);
        if (offset > worst && offset > 0.023) {
          worst = offset;
          worstIndex = index + 1;
          issue = { spot: foot, from: t < 0.5 ? a : b, to: foot };
        }
        vanish.push(
          abs((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0])) /
            len,
        );
      }
    }
    const mean = (arr) =>
      arr.reduce((sum, v) => sum + v, 0) / (arr.length || 1);
    let area = (pts) =>
      [0, 1].map((k) => {
        let lo = Infinity,
          hi = -Infinity;
        for (let p of pts) {
          lo = min(lo, p[k]);
          hi = max(hi, p[k]);
        }
        return hi - lo;
      });
    const region = miss.reduce(
      (acc, [x, y]) => {
        let j = abs(x) > abs(y) ? (x < 0 ? 0 : 1) : y < 0 ? 2 : 3;
        acc[j]++;
        return acc;
      },
      [0, 0, 0, 0],
    );
    let side = [mirror ? "右" : "左", mirror ? "左" : "右", "上", "下"][
      region.indexOf(max(...region))
    ];
    tip =
      grade >= 93
        ? "结构吻合，试试切换到白纸再画一次。"
        : coverage < 0.85
          ? "优先检查" + side + "侧的橙色缺口，补齐后再核对。"
          : "检查红色笔迹，减少重复描线。";
    if (lesson === 1 || lesson === 9 || lesson === 3) {
      const [w, h] = area(ink),
        [W, H] = area(target);
      if (coverage > 0.5 && h > 0 && abs(w / h - W / H) > 0.06)
        tip =
          "整体宽高比 " +
          (w / h).toFixed(2) +
          "，参考 " +
          (W / H).toFixed(2) +
          "。" +
          (w / h > W / H ? "收窄轮廓。" : "适当加宽。");
    }
    if (long.length && ![5, 6, 7].includes(lesson) && coverage < 0.97) {
      const missing = long.filter((edge) => {
        const pts = samplePath([edge]);
        return (
          pts.filter((p) => segments.some(([a, b]) => distance(p, a, b) < tol))
            .length <
          pts.length * 0.45
        );
      });
      if (missing.length)
        tip = missing.length + " 条长边覆盖不足，先看" + side + "侧。";
    }
    if (deviations.length && lesson !== 7)
      tip = "方向平均偏差 " + mean(deviations).toFixed(1) + "°。" + tip;
    if (lesson === 7) {
      const mid = edges.at(-1);
      const pts = samplePath([mid]);
      const covered = pts.filter((p) =>
        segments.some(([a, b]) => distance(p, a, b) < tol),
      ).length;
      tip =
        "中线覆盖 " +
        round((100 * covered) / (pts.length || 1)) +
        "%。" +
        (covered < pts.length * 0.7 ? "过对角线交点画满中线。" : tip);
    }
    if (lesson === 8) tip = ellipseAdvice(ink, edges);
    if (lesson === 6 && deviations.length > 1) {
      const dirs = strokes
        .filter((l) => lengthOf([l.ps[0], l.ps.at(-1)]) > 0.09)
        .map((l) => direction([l.ps[0], l.ps.at(-1)]));
      const spread = mean(dirs.map((a) => error(a, dirs[0])));
      tip = "与第一笔平均夹角 " + spread.toFixed(1) + "°。" + tip;
    }
    if (vanish.length)
      tip =
        "射线延长后，平均偏离灭点 " +
        (mean(vanish) * 100).toFixed(1) +
        "% 格短边。" +
        (mean(vanish) > 0.04 ? "瞄准同一点再运笔。" : tip);
  }
  const parts = ink.length ? componentFeedback(edges, segments, tol) : [];
  if (issue)
    tip =
      "第 " +
      worstIndex +
      " 笔" +
      (lesson === 6
        ? "偏 " + worst.toFixed(1) + "°，对照红圈调方向。"
        : "延长后偏离灭点 " + (100 * worst).toFixed(1) + "% 格短边。") +
      tip;
  if (parts.length && parts[0].rate < 82) {
    const { name, rate, spot } = parts[0];
    tip =
      name +
      "覆盖 " +
      rate +
      "%，先补红圈附近的缺口。" +
      (deviations.length
        ? "方向平均偏差 " +
          (deviations.reduce((a, b) => a + b, 0) / deviations.length).toFixed(
            1,
          ) +
          "°。"
        : "");
    issue = { spot };
  }
  return {
    issue,
    parts,
    drawn: ink.length > 0,
    score: grade,
    correct: round(correct * 100),
    coverage: round(coverage * 100),
    off,
    miss,
    tip,
  };
}
const avg = (k) => {
  const filled = result.filter((r) => r.drawn);
  return round(filled.reduce((sum, r) => sum + r[k], 0) / (filled.length || 1));
};
function report() {
  const r = result[cell];
  const delta =
    previousScores?.[cell] != null ? r.score - previousScores[cell] : null;
  const change =
    delta === null || !r.drawn
      ? ""
      : " (" + (delta > 0 ? "+" : "") + delta + ")";

  $("report").innerHTML =
    "<b>均分 " +
    avg("score") +
    "</b><div>格 " +
    num(cell) +
    " · " +
    r.score +
    " 分" +
    change +
    "<br>贴线 " +
    r.correct +
    "%　覆盖 " +
    r.coverage +
    "%</div><span>" +
    r.tip +
    '</span><button id="retryCell">' +
    (r.drawn ? "重练本格" : "补画本格") +
    '</button><button id="overlay">' +
    (hidden ? "显示" : "隐藏") +
    "批改</button>";
  if (course) {
    $("report").querySelector("b").textContent = r.score + " 分" + change;
    $("report").querySelector("div").textContent =
      "贴线 " + r.correct + "%　覆盖 " + r.coverage + "%";
  }
  $("retryCell").onclick = () => {
    if (course) return retryPractice();
    previousScores = result.map((x) => (x.drawn ? x.score : null));
    save();
    lines = lines.filter((l) => l.i !== cell);
    zoom = n > 1;
    step = 2;
    render();
  };
  $("overlay").onclick = () => {
    hidden = !hidden;
    render();
  };
}

function picture(width = 2200) {
  const c = document.createElement("canvas"),
    ctx = c.getContext("2d"),
    h = round(width * 0.73);
  c.width = width;
  c.height = h + round(width * 0.08);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, c.height);
  ctx.fillStyle = "#1b344d";
  ctx.font = "600 " + width * 0.029 + "px system-ui";
  ctx.fillText(
    "形准   /   " +
      (course ? modes[mode] + " · " : "") +
      names[lesson] +
      "      " +
      n +
      "×" +
      n +
      (result
        ? "      均分 " +
          avg("score") +
          "      已画 " +
          result.filter((r) => r.drawn).length +
          "/" +
          n ** 2
        : ""),
    width * 0.03,
    width * 0.05,
  );
  ctx.translate(0, width * 0.08);
  ctx.lineCap = ctx.lineJoin = "round";
  paint(ctx, width, h, true);
  return c;
}
function download(c) {
  let a = document.createElement("a");
  a.href = c.toDataURL();
  a.download = "形准-" + Date.now() + ".png";
  a.click();
}
$("export").onclick = () => download(picture());
$("files").onclick = fileMenu;
$("transparent").onclick = () => {
  const c = document.createElement("canvas"),
    ctx = c.getContext("2d");
  c.width = c.height = 1800;
  ctx.translate(900, 900);
  ctx.scale(mirror ? -2000 : 2000, 2000);
  for (let [p, q, seen] of scenes[cell].edges)
    path(
      ctx,
      [p, q],
      seen ? "#18304a" : "#7892ab",
      0.003,
      seen ? [] : [0.008, 0.006],
    );
  download(c);
};
$("grade").onclick = () => {
  if (drag) return;
  if (course && course.phase === "look") return finishLooking();
  if (course?.free) {
    course.ghost = !course.ghost;
    render();
    return;
  }
  if (course && result) return retryPractice();
  if (result) {
    previousScores = result.map((x) => (x.drawn ? x.score : null));
    result = null;
    render();
    return;
  }
  if (!lines.length)
    return popup(
      "还没有笔迹",
      only ? "请用手写笔绘制，或关闭仅用笔。" : "先在练习格里画几笔，再核对。",
    );
  hidden = false;
  result = scenes.map(score);
  const drawn = result
    .map((r, i) => [i, r.score])
    .filter(([i]) => result[i].drawn);
  if (!drawn.length) {
    if (course && mode === 6 && !course.clock) return render();
    result = null;
    return popup("笔迹过短", "请至少画一条线后再核对。");
  }
  if (previousScores?.[cell] == null || !result[cell].drawn)
    cell = drawn.sort((a, b) => a[1] - b[1])[0][0];
  render();
  const record = {
    time: Date.now(),
    seconds: course?.seconds,
    lesson,
    n,
    camera,
    wire,
    mode,
    mirror,
    angles: angles.map((a) => a.slice()),
    drawn: drawn.length,
    scores: result.map((x) => (x.drawn ? x.score : null)),
    score: avg("score"),
    img: picture(1500).toDataURL("image/webp", 0.91),
  };
  try {
    record.sheet = editableSheet();
  } catch {
    popup("笔迹超出限制", "这次核对只保留作业图与参考角度，建议另存透明笔迹。");
  }
  storeDraft();
  library.save(record).then((saved) => {
    if (!saved && !modal.open)
      popup("存储不可用", "本次记录仅保存在当前页面，请导出图片。");
  });
};
$("archive").onclick = archive;
function duration(sec) {
  return (
    String(Math.floor(sec / 60)).padStart(2, "0") +
    ":" +
    String(sec % 60).padStart(2, "0")
  );
}
function loadRound() {
  lesson = [6, 8, 0][warm.step];
  n = innerWidth <= 740 ? 1 : 2;
  mode = warm.step === 0 ? 0 : 1;
  wire = lesson === 0;
  eraser = false;
  fresh();
}
function exitWarm() {
  const restore = warm.before,
    {
      past: oldPast,
      future: oldFuture,
      result: oldResult,
      hidden: wasHidden,
    } = warm;
  warm = null;
  ({ lesson, n, wire, mode, camera, mirror } = restore);
  $("camera").selectedIndex = camera;
  fresh();
  ({ angles, original, cell, lines, previousScores, eraser, zoom, step } =
    restore);
  past = oldPast;
  future = oldFuture;
  result = oldResult;
  hidden = wasHidden;
  render();
}
$("warm").onclick = () => {
  if (drag) return;
  if (warm) return replace(exitWarm);
  saveWorkspace();
  loadRound();
};
function saveWorkspace() {
  const before = {
    lesson,
    n,
    wire,
    mode,
    camera,
    mirror,
    angles,
    original,
    cell,
    lines,
    previousScores,
    eraser,
    zoom,
    step,
  };
  warm = {
    step: 0,
    start: Date.now(),
    scores: [],
    before,
    past,
    future,
    result,
    hidden,
  };
}
$("leave").onclick = () => $("warm").click();
$("pause").onclick = () => {
  if (!warm || warm.paused || drag) return;
  warm.paused = Date.now();
  popup(
    "已暂停计时",
    '<button id="resumeClock" class="primary">继续练习</button>',
  );
  $("resumeClock").onclick = () => modal.close();
  modal.addEventListener(
    "close",
    () => {
      if (warm?.paused) {
        warm.start += Date.now() - warm.paused;
        warm.paused = 0;
      }
    },
    { once: true },
  );
};
$("next").onclick = () => {
  if (course) return nextPractice();
  if (!warm) return replace(() => fresh(true));
  if (!result) return popup("先核对本轮练习", "完成核对后再进入下一步。");
  warm.scores.push(avg("score"));
  warm.step++;
  if (warm.step !== 3) return loadRound();
  const summary =
    "用时 " +
    duration(round((Date.now() - warm.start) / 1000)) +
    "<p>排线、椭圆、方块分别得到 " +
    warm.scores.join("、") +
    " 分。</p>已返回热身前的练习纸。";
  exitWarm();
  popup("今日热身完成", summary);
};
$("help").onclick = () =>
  popup(
    "练习指南",
    "<b>自由连画</b><p>进入专项训练，选练法，画纸设为自由连画。按 L 在草稿和线稿之间切换，G 显示网格，Enter 叠图对照，左右键翻页。保存笔迹会保留当前画纸的两层。退出前请逐张保存。</p><b>选格与示范</b><p>默认随机机位。换角度会刷新整张纸，点「换本格」只更换选中的空格。点格子选中，拖动参考模型旋转。落笔后锁定这一格。点击分步小图看结构，也可用单格模式放大。多项目课程可点标题切换。</p><b>核对与修正</b><p>青绿为参考、橙色为漏画、红色为偏离。点格子查看错因，继续修改后可再核对。画穿开启时，虚线也要画。均分只统计已画的格子，完成格数单独显示。结构练习可点「分项批改」检查各部件的覆盖率。使用「重练本格」可在原角度再试一次，核对后查看分数变化。</p><b>画笔和作品</b><p>点画笔栏的调节图标设置防抖、压感和橡皮半径。橡皮可局部擦除或按整笔删除。双指轻点撤销，三指轻点重做。导出旁的箭头可保存透明笔迹或可编辑的练习文件。新版档案可点「继续画」恢复笔迹。</p><b>快捷键</b><p>B 画笔　E 橡皮　R 换角度　M 镜像　C 清当前格　N 下一张　Enter 核对或修改　方向键切格　Ctrl+Z 撤销</p>档案只存在本浏览器，重要作品请导出。",
  );
window.onkeydown = (e) => {
  if (e.key === "Escape" && drag) {
    cancelDrag();
    return;
  }
  if (
    modal.open ||
    drag ||
    e.repeat ||
    ["SELECT", "INPUT"].includes(e.target.tagName)
  )
    return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  let id =
    e.ctrlKey || e.metaKey
      ? { z: e.shiftKey ? "redo" : "undo", y: "redo" }[key]
      : {
          b: "pen",
          e: "eraser",
          r: "shuffle",
          m: "mirror",
          c: "clear",
          n: "next",
          ArrowLeft: "prev",
          ArrowRight: "forward",
          Enter: "grade",
        }[key];
  if (course?.free) {
    if (id === "prev") id = "prevPage";
    if (id === "forward") id = "next";
    if (key === "g") id = "gridPractice";
    if (key === "l") {
      e.preventDefault();
      $("inkLayer").children[course.rough ? 1 : 0].click();
      return;
    }
  }
  if (
    course &&
    (id === "shuffle" || id === "mirror" || id === "prev" || id === "forward")
  )
    return;
  if (id) {
    e.preventDefault();
    $(id).click();
  }
};
const draftKey = "xingzhun-draft-v2";
let saveTimer;
function storeDraft() {
  try {
    if (warm) {
      if (!warm.result && warm.before.lines.length)
        localStorage.setItem(draftKey, JSON.stringify(warm.before));
      else localStorage.removeItem(draftKey);
      return;
    }
    if (!lines.length || result) localStorage.removeItem(draftKey);
    else
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          lesson,
          n,
          cell,
          mode,
          wire,
          mirror,
          angles,
          lines,
          camera,
          original,
          previousScores,
        }),
      );
  } catch {
    $("status").textContent = "草稿未保存，请通过导出菜单保存练习文件";
    $("progress").textContent = "草稿未保存";
  }
}
function queueDraft() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(storeDraft, 400);
}
window.addEventListener("pagehide", storeDraft);
function resume() {
  let data;
  try {
    data = JSON.parse(localStorage.getItem(draftKey));
  } catch {}
  if (
    !data?.lines?.length ||
    !names[data.lesson] ||
    data.angles?.length !== data.n * data.n
  )
    return fresh();
  ({ lesson, n, mode, wire, mirror, camera } = data);
  $("camera").selectedIndex = camera;
  fresh();
  ({ angles, lines, cell } = data);
  original = data.original || angles.slice();
  previousScores = data.previousScores || null;
  render();
}
setupPractice();
resume();
if (location.hash === "#practice") openPractice();
new ResizeObserver(() => {
  reference();
  redraw();
}).observe(paper);
