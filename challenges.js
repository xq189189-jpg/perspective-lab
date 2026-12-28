// Each task keeps the prompt separate from the geometry used for grading.
const practicePool = [0, 1, 2, 13, 14, 15, 16, 17, 18, 19];
const practices = [
  [
    "看后默画",
    "记住形体，消失后凭记忆画出所有可见线。",
    "M2 16Q16 -3 30 16Q16 35 2 16ZM21 16A5 5 0 1 1 11 16A5 5 0 1 1 21 16",
  ],
  [
    "缺线补全",
    "观察蓝线，补上橙点之间缺少的棱线或弧线。",
    "M4 10L16 4 28 10 16 16 4 10V23L16 29V16M28 10V14M24 25L28 23V20",
  ],
  [
    "对称补画",
    "沿虚线翻转，在右侧画出左图的镜像。",
    "M16 2V30M12 6L3 16 12 26ZM20 6L29 16 20 26",
  ],
  [
    "限时速写",
    "对照参考画出所有可见线，跟随倒计时练节奏。",
    "M27 18A11 11 0 1 1 5 18A11 11 0 1 1 27 18M12 3H20M16 3V7M16 11V18L21 21",
  ],
  [
    "轮廓速写",
    "观察剪影，只画一圈外轮廓，省略内部结构。",
    "M4 12L10 4 24 6 29 20 18 29 5 25Z",
  ],
  [
    "一笔连线",
    "从 1 开始，按编号用直线一笔连到最后。",
    "M5 23L12 6 20 26 28 9M4 23H6M11 6H13M19 26H21M27 9H29",
  ],
  [
    "画穿补线",
    "依据可见轮廓，补出被遮住的背面棱线和弧线。",
    "M3 10L16 3 29 10V23L16 30 3 23ZM3 10L16 17 29 10M16 17V30M16 3V7M16 11V14M3 23L7 21M11 19L13 18M29 23L25 21M21 19L19 18",
  ],
  [
    "旋转临摹",
    "观察参考，在画板上转过指定角度重画。",
    "M26 13A11 11 0 1 0 25 23M20 10L26 14 29 7M11 22L11 11 21 22Z",
  ],
  [
    "定点椭圆",
    "以橙点为长短轴的端点，流畅地画出三组椭圆。",
    "M30 16A14 8 0 1 1 2 16A14 8 0 1 1 30 16M16 4V12M16 20V28M1 16H6M26 16H31",
  ],
  [
    "组合静物",
    "从大轮廓入手，临摹三个物体的比例和遮挡关系。",
    "M4 15L12 3 20 15M2 17L9 14 16 17 9 20ZM2 17V25L9 28 16 25V17M9 20V28M18 12Q23 7 29 12V25Q23 29 18 25ZM18 12Q23 16 29 12",
  ],
];
let course = null;
let lastPlan = null;

function outline(edges) {
  const pts = edges
    .flatMap((e) => e.slice(0, 2))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  function chain(points) {
    const out = [];
    for (const p of points) {
      while (out.length > 1) {
        const a = out.at(-2),
          b = out.at(-1);
        if (
          (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >
          1e-10
        )
          break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  }
  return chain(pts).concat(chain(pts.reverse()));
}
function makeTask({ edges }, kind, angle, subject) {
  const target = [],
    given = [],
    dots = [];
  const task = { target, given, dots };
  if (kind >= 9) return studioTask(task, edges, kind, angle, subject);
  if (kind === 4) {
    // Group adjacent pieces by polar angle so curves count by length, not vertex count.
    const order = ([a, b]) =>
      (Math.atan2(a[1] + b[1], a[0] + b[0]) + angle[0] + 10 * PI) % (2 * PI);
    const sorted = edges.slice().sort((a, b) => order(a) - order(b));
    let remaining = sorted.reduce((sum, e) => sum + lengthOf(e), 0) * 0.32;
    const ends = new Map();
    for (const e of sorted) {
      if (remaining <= 0 || target.length === edges.length - 1) {
        given.push(e);
        continue;
      }
      target.push(e);
      remaining -= lengthOf(e);
      for (const p of e.slice(0, 2)) {
        const key = p[0].toFixed(5) + "," + p[1].toFixed(5);
        if (!ends.has(key)) ends.set(key, { p, count: 0, neighbors: [] });
        ends.get(key).count++;
        ends.get(key).neighbors.push(e[0] === p ? e[1] : e[0]);
      }
    }
    for (const { p, count, neighbors } of ends.values())
      if (
        count !== 2 ||
        error(direction([p, neighbors[0]]), direction([p, neighbors[1]])) >
          14 ||
        given.some(([a, b]) => min(lengthOf([a, p]), lengthOf([b, p])) < 0.0001)
      )
        dots.push(p);
  } else if (kind === 5) {
    for (const [a, b] of edges) {
      const pair = [a, b].map(([x, y]) => [0.239 + x * 0.55, y * 0.55]);
      target.push(pair);
      given.push(pair.map(([x, y]) => [-x, y]));
    }
  } else if (kind === 7 || kind === 8) {
    const hull = outline(edges);
    if (kind === 7) {
      hull.forEach((p, i) => target.push([p, hull[(i + 1) % hull.length]]));
    } else {
      // Pick widely spaced corners, alternating sides for long controlled strokes.
      const count = min(7, hull.length);
      const choices = hull.filter(
        (p, i) => i % Math.ceil(hull.length / 48) === 0,
      );
      const start = choices[Math.floor(abs(angle[0] * 100)) % choices.length];
      const picked = [start];
      while (picked.length < count) {
        const gap = (p) => min(...picked.map((q) => lengthOf([p, q])));
        const point = choices.reduce((a, b) => (gap(a) > gap(b) ? a : b));
        if (gap(point) < 0.105) break;
        picked.push(point);
      }
      if (picked.length < 4 && picked.every((p) => lengthOf([p, [0, 0]]) > 0.1))
        picked.push([0, 0]);
      dots.push(picked.shift());
      while (picked.length) {
        const dist = (p) => lengthOf([p, dots.at(-1)]);
        picked.sort((a, b) => dist(b) - dist(a));
        dots.push(picked.shift());
        target.push(dots.slice(-2));
      }
    }
  } else target.push(...edges);
  return task;
}
function drawGrid(c, d) {
  if (!course.grid) return;
  for (let j = -3; j <= 3; j++) {
    const v = j * 0.125;
    const color = j === 0 ? "#9db9d8" : "#cad9ec";
    path(
      c,
      [
        [v, -0.375],
        [v, 0.375],
      ],
      color,
      1 / d,
    );
    path(
      c,
      [
        [-0.375, v],
        [0.375, v],
      ],
      color,
      1 / d,
    );
  }
}
function drawPrompt(c, d, output) {
  if (!output) drawGrid(c, d);
  if (!output && course.ghost && course.phase !== "look") {
    c.save();
    c.globalAlpha = Number($("ghostAlpha").value) / 100;
    for (const [a, b] of course.task.target) path(c, [a, b], "#079e89", 2 / d);
    c.restore();
  }
  const { given, dots } = course.task;
  if (course.phase === "look") {
    drawObject(c, scenes[0], d, "ref");
    return;
  }
  if (mode === 5)
    path(
      c,
      [
        [0, -0.44],
        [0, 0.44],
      ],
      "#7096cc",
      1.5 / d,
      [6 / d, 6 / d],
    );
  for (const [a, b] of given) path(c, [a, b], "#3267af", 2 / d);
  dots.forEach((p, j) => {
    if (mode === 4 || mode === 11) return marker(c, p, d, "#ea8136", 4);
    const radius = min(13, d * 0.035);
    c.beginPath();
    c.arc(p[0], p[1], radius / d, 0, 2 * PI);
    c.fillStyle = j === 0 ? "#008476" : "#345dc9";
    c.fill();
    c.fillStyle = "white";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "bold " + (radius * 1.12) / d + "px system-ui";
    c.fillText(j + 1, ...p.slice(0, 2));
  });
}
function scorePractice(strokes, samples, grade, coverage, correct) {
  let tip =
    grade >= 90
      ? "线条很稳，可以挑战更短时间或新的角度。"
      : coverage < correct
        ? "先对照橙色提示，把漏掉的线补齐。"
        : "检查红色偏离处，先找准转折点再下笔。";
  if (mode === 8) {
    const { dots } = course.task;
    let next = 0;
    const points = strokes[0]?.ps || [];
    for (const p of [points[0], ...samples, points.at(-1)]) {
      if (p && next < dots.length && lengthOf([p, dots[next]]) < 0.04) next++;
    }
    if (strokes.length !== 1) {
      grade = round(grade * 0.5);
      tip = "用了 " + strokes.length + " 笔。试着不抬笔走完全程。";
    } else if (
      next !== dots.length ||
      lengthOf([points[0], dots[0]]) > 0.04 ||
      lengthOf([points.at(-1), dots.at(-1)]) > 0.04
    ) {
      grade = min(60, round((grade * next) / dots.length));
      tip = "从 1 开始，按顺序经过每个点，在末点收笔。";
    } else if (samples.length > samplePath(course.task.target).length * 1.18) {
      grade = min(grade, 75);
      tip = "顺序正确，但多走了一段。每一段只连一次。";
    } else
      tip =
        "一笔顺序正确。" +
        (grade >= 90 ? "保持这个节奏！" : "试着让每段更直。");
  }
  return { tip, score: grade };
}

function openPractice() {
  if (warm || drag) return;
  const buttons = practices
    .map(
      ([title, note, icon]) =>
        '<button type="button" class="activity"><svg viewBox="0 0 32 32"><path d="' +
        icon +
        '"/></svg><span><b>' +
        title +
        "</b>" +
        note +
        "</span></button>",
    )
    .join("");
  popup(
    "专项训练",
    '<div id="activities">' +
      buttons +
      '</div><div id="plan"><label>练法<select id="kind"><option value="0">混合练习</option>' +
      practices
        .map(
          ([name], i) =>
            '<option value="' + (i + 3) + '">' + name + "</option>",
        )
        .join("") +
      '</select></label><label>形体<select id="subject"><option value="-1">随机混合</option>' +
      practicePool
        .map((i) => '<option value="' + i + '">' + names[i] + "</option>")
        .join("") +
      '</select></label><label>画纸<select id="rounds"><option value="0">自由连画</option><option value="3">分组 · 3 张</option><option value="5">分组 · 5 张</option><option value="6">分组 · 6 张</option><option value="10">分组 · 10 张</option></select></label><label id="memoryTime">观察时间<select id="observe"><option value="3">3 秒</option><option value="5" selected>5 秒</option><option value="10">10 秒</option></select></label><label id="quickTime">速写时间<select id="sprint"><option value="15">15 秒</option><option value="30" selected>30 秒</option><option value="60">60 秒</option><option value="120">120 秒</option></select></label></div><p id="planNote"></p><button id="begin" class="primary">开始训练 ' +
      icons["arrow-right"] +
      "</button>",
  );
  $("content").scrollTop = 0;
  const update = () => {
    const kind = +$("kind").value;
    select("activities", kind - 3);
    $("memoryTime").hidden = !!kind && kind !== 3;
    $("quickTime").hidden = !!kind && kind !== 6;
    $("subject").disabled = kind === 11;
    $("planNote").textContent = +$("rounds").value
      ? "每张可核对并存档，完成后可以集中重练。"
      : "自由翻页，按 Enter 叠图对照。退出前请保存需要的笔迹。";
  };
  bind("activities", (i) => {
    $("kind").value = i + 3;
    update();
  });
  const controls = ["kind", "subject", "rounds", "observe", "sprint"];
  if (lastPlan) controls.forEach((id, j) => ($(id).value = lastPlan[j]));
  $("rounds").onchange = $("kind").onchange = update;
  update();
  $("begin").onclick = () => {
    lastPlan = controls.map((id) => $(id).value);
    const deck = [],
      kind = +$("kind").value,
      shape = +$("subject").value;
    const bag = [],
      shapes = [];
    function pick(list, from) {
      if (!list.length) list.push(...from);
      return list.splice(Math.floor(Math.random() * list.length), 1)[0];
    }
    const pages = +$("rounds").value,
      observe = +$("observe").value,
      sprint = +$("sprint").value;
    const createPage = () => {
      const mode =
        kind ||
        pick(
          bag,
          practices.map((_, i) => i + 3),
        );
      const id =
        mode === 11 ? 8 : shape < 0 ? pick(shapes, practicePool) : shape;
      const previous = deck
        .slice(-12)
        .filter((q) => q.lesson === id)
        .map((q) => q.angles[0]);
      const pose = Views.reroll(id, 4, false, previous);
      return {
        lesson: id,
        mode,
        angles: [pose],
        seconds: mode === 3 ? observe : sprint,
      };
    };
    while (deck.length < (pages || 1)) deck.push(createPage());
    startPractice(deck, pages ? null : createPage);
  };
}
function startPractice(deck, createPage = null) {
  modal.close();
  if (!createPage && deck[0].free) {
    const { lesson, mode, seconds } = deck[0];
    createPage = () => ({
      lesson,
      mode,
      seconds,
      angles: [
        Views.reroll(
          lesson,
          4,
          false,
          deck.slice(-8).map((q) => q.angles[0]),
        ),
      ],
    });
  }
  if (!course) saveWorkspace();
  course = {
    deck,
    index: 0,
    scores: [],
    free: !!createPage,
    createPage,
    phase: "draw",
    grid: course?.grid ?? false,
  };
  document.body.classList.add("training");
  loadPractice();
}
function loadPractice(previous) {
  const q = course.deck[course.index];
  lesson = q.lesson;
  mode = q.mode;
  camera = 4;
  n = 1;
  wire = mirror = hidden = eraser = false;
  course.phase = mode === 3 && !q.lines?.length ? "look" : "draw";
  course.seconds = q.seconds ?? (mode === 3 ? 5 : 30);
  course.clock =
    course.phase === "look" || mode === 6 ? course.seconds * 1000 : 0;
  course.last = performance.now();
  document.body.classList.toggle("example", [6, 7, 10, 12].includes(mode));
  course.ghost = false;
  course.rough = false;
  course.draftAlpha = q.draftAlpha ?? 35;
  fresh();
  angles = q.angles.slice();
  original = angles.slice();
  lines = q.lines?.slice() || [];
  previousScores = previous ?? q.scores ?? null;
  if (q.paper) {
    ({ lines, past, future } = q.paper);
    Object.assign(course, q.paper.state);
  }
  render();
}
function practiceUI() {
  const looking = course.phase === "look";
  const { deck, index } = course;
  $("gridPractice").hidden = false;
  $("trainBar").hidden = false;
  $("kindName").textContent = practices[mode - 3][0];
  $("track").textContent =
    index + 1 + " / " + deck.length + " · " + names[lesson];
  $("prompt").textContent = looking
    ? "记住大小、位置和转折点。倒计时结束后，参考会消失。"
    : mode === 3
      ? "在原位置默画刚才的形体。"
      : (course.task.prompt ?? practices[mode - 3][1]);
  $("timer").textContent = result
    ? "已核对"
    : course.clock
      ? duration(Math.ceil(course.clock / 1000))
      : "";
  $("paper").classList.toggle("observing", looking);
  $("grade").innerHTML = looking
    ? "开始默画"
    : result
      ? "重练这张"
      : icons["scan-line"] + " 核对";
  $("next").textContent = !result
    ? "跳过"
    : index + 1 === deck.length
      ? "查看小结"
      : "下一张 →";
  $("status").textContent = looking
    ? "观察中"
    : result
      ? "青绿为参考线，橙色为漏画，红色为偏离"
      : "第 " + (index + 1) + " 张 · " + practices[mode - 3][0];
  $("studioTools").hidden = !course.free;
  if (course.free) updateStudio(looking);
  $("gridPractice").classList.toggle("active", course.grid);
  $("gridPractice").setAttribute("aria-pressed", course.grid);
  $("penOnly").classList.toggle("active", only);
  if (result)
    $("undo").disabled = $("redo").disabled = $("clear").disabled = true;
}
function finishLooking() {
  course.phase = "draw";
  course.clock = 0;
  render();
}
function practiceTick() {
  if (!course) return;
  const now = performance.now(),
    dt = now - course.last;
  course.last = now;
  if (result || !course.clock || modal.open || document.hidden) return;
  course.clock = max(0, course.clock - dt);
  $("timer").textContent = duration(Math.ceil(course.clock / 1000));
  if (course.clock) return;
  if (course.phase === "look") return finishLooking();
  if (drag) paper.onlostpointercapture({ pointerId: drag.id });
  if (course.free) {
    course.ghost = true;
    return render();
  }
  if (lines.length) $("grade").click();
  else {
    result = scenes.map(score);
    render();
  }
}
function retryPractice() {
  const q = course.deck[course.index];
  course.deck[course.index] = { ...q, lines: null };
  loadPractice(result?.map((r) => r.score));
}
function nextPractice() {
  if (drag) return;
  if (course.free) return turnPage(1);
  if (!result) {
    popup(
      "跳过这张？",
      '<p>这张将记为未完成，结束时可以再练。</p><div class="row"><button id="stay">继续作画</button><button id="skip" class="primary">跳过这张</button></div>',
    );
    $("stay").onclick = () => modal.close();
    $("skip").onclick = () => {
      modal.close();
      advancePractice();
    };
  } else advancePractice();
}
function advancePractice() {
  const { deck, index, scores } = course;
  scores[index] = result?.[0].score ?? null;
  if (index + 1 < deck.length) {
    course.index++;
    return loadPractice();
  }
  const avg = round(scores.reduce((a, x) => a + (x || 0), 0) / deck.length);
  const weak = deck.filter((_, j) => scores[j] === null || scores[j] < 80);
  popup(
    "训练小结",
    '<div class="summary"><b>' +
      avg +
      " 分</b>　完成 " +
      scores.filter((x) => x !== null).length +
      " / " +
      deck.length +
      ' 张 · 跳过按 0 分计</div><div id="recap">' +
      deck
        .map(
          (q, i) =>
            "<button><small>" +
            num(i) +
            "</small><b>" +
            practices[q.mode - 3][0] +
            "</b> " +
            names[q.lesson] +
            '<div class="grow"></div>' +
            (scores[i] === null ? "跳过" : scores[i] + " 分") +
            " ↻</button>",
        )
        .join("") +
      '</div><div class="row summaryActions"><button id="done">回到画板</button><button id="again">再来一组</button><button id="weak" class="primary">重练弱项 (' +
      weak.length +
      ")</button></div>",
  );
  const restart = (items) =>
    startPractice(
      items.map((q) => ({
        ...q,
        lines: null,
        scores: [scores[deck.indexOf(q)]],
      })),
    );
  bind("recap", (i) => restart([deck[i]]));
  $("done").onclick = endPractice;
  $("again").onclick = () => {
    endPractice();
    openPractice();
  };
  $("weak").disabled = !weak.length;
  $("weak").onclick = () => restart(weak);
}
function endPractice() {
  modal.close();
  course = null;
  $("gridPractice").hidden = true;
  $("trainBar").hidden = true;
  $("paper").classList.remove("observing");
  document.body.classList.remove("training", "example");
  exitWarm();
}
function pausePractice() {
  if (!course || modal.open || drag) return;
  popup(
    "训练暂停",
    '<p>计时已暂停，继续后从当前进度开始。</p><button id="goOn" class="primary">继续训练</button>',
  );
  $("goOn").onclick = () => modal.close();
}
function setupPractice() {
  setupStudio();
  $("train").onclick = openPractice;
  $("stopPractice").onclick = () => {
    if (drag) return;
    if (course.free) return closeStudio();
    if (result || !lines.length) return endPractice();
    popup(
      "退出专项训练？",
      '<p>这张还未核对，退出会丢弃这张笔迹。已核对的练习保留在档案中。</p><div class="row"><button id="stay" class="primary">继续训练</button><button id="quit">退出</button></div>',
    );
    $("stay").onclick = () => modal.close();
    $("quit").onclick = endPractice;
  };
  $("pausePractice").onclick = pausePractice;
  $("gridPractice").onclick = () => {
    course.grid = !course.grid;
    render();
  };
  $("penOnly").onclick = () => $("stylus").click();
  document.addEventListener("visibilitychange", () => {
    if (course && document.hidden) {
      if (drag) cancelDrag();
      pausePractice();
    }
  });
  setInterval(practiceTick, 80);
}
