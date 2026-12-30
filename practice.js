// All distances use the short side of the drawing area as one unit.
const Practice = (() => {
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const mean = (a) =>
    a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
  function sample(ps, step = 0.009) {
    const a = [ps[0]];
    let rest = step;
    for (let j = 1; j < ps.length; j++) {
      const p = ps[j - 1],
        q = ps[j],
        d = dist(p, q);
      if (!d) continue;
      for (; rest <= d; rest += step)
        a.push([
          p[0] + ((q[0] - p[0]) * rest) / d,
          p[1] + ((q[1] - p[1]) * rest) / d,
        ]);
      rest -= d;
    }
    return a;
  }
  // Match the intended segment by transverse distance and direction. Never infer
  // the endpoint of a freehand stroke from the end of its own trajectory.
  function beyond(ps, edges) {
    const a = ps[0],
      b = ps.at(-1),
      length = dist(a, b);
    if (length < 0.07) return null;
    let best = 0.045,
      value = null;
    for (const [p, q] of edges) {
      const d = dist(p, q);
      if (d < 0.09) continue;
      const x = (q[0] - p[0]) / d,
        y = (q[1] - p[1]) / d,
        along = (v) => (v[0] - p[0]) * x + (v[1] - p[1]) * y,
        off = (v) => Math.abs((v[0] - p[0]) * y - (v[1] - p[1]) * x);
      const u = along(a),
        v = along(b),
        forward = v > u;
      if (
        Math.abs(v - u) < 0.94 * length ||
        Math.abs(u - (forward ? 0 : d)) > 0.06
      )
        continue;
      const error = off(a) + off(b) + 0.2 * Math.abs(u - (forward ? 0 : d));
      if (error >= best) continue;
      best = error;
      value = Math.max(0, forward ? v - d : -v);
    }
    return value;
  }
  function analyze(lines, targets) {
    const grid = new Map(),
      jitter = [],
      smooth = [],
      over = [];
    let repeats = 0,
      count = 0;
    for (const l of lines) {
      if (l.block || l.rough || l.ps.length < 2) continue;
      const points = sample(l.ps);
      if (points.length < 9) continue;
      const angles = [],
        turn = [];
      for (let i = 1; i < points.length; i++) {
        const [x, y] = points[i],
          a = points[i - 1];
        const angle = Math.atan2(y - a[1], x - a[0]);
        if (i > 1) {
          const t = angle - angles.at(-1);
          turn.push(Math.atan2(Math.sin(t), Math.cos(t)));
        }
        angles.push(angle);
      }
      const changes = turn
        .slice(1)
        .map((t, i) => Math.min(Math.PI, Math.abs(t - turn[i])));
      jitter.push((mean(changes) * 180) / Math.PI);
      if (turn.reduce((s, t) => s + Math.abs(t), 0) > 0.38)
        smooth.push(100 * Math.max(0, 1 - mean(changes) / 0.65));
      const extra = targets ? beyond(l.ps, targets[l.i]?.edges || []) : null;
      if (extra !== null) over.push(100 * extra);
      // Ignore crossings. A retrace must run parallel to earlier ink for most of the path.
      let covered = 0;
      const ids = points.map(([x, y], i) => {
        const X = Math.floor(x / 0.009),
          Y = Math.floor(y / 0.009);
        const angle = angles[Math.min(i, angles.length - 1)];
        for (let a = X - 1; a <= X + 1; a++)
          for (let b = Y - 1; b <= Y + 1; b++) {
            const bucket = grid.get(l.i + ":" + a + ":" + b);
            if (
              bucket?.some(
                ([p, t]) =>
                  dist(p, [x, y]) < 0.007 &&
                  Math.abs(Math.cos(t - angle)) > 0.94,
              )
            ) {
              covered++;
              return [X, Y, angle];
            }
          }
        return [X, Y, angle];
      });
      if (covered / points.length >= 0.6) repeats++;
      ids.forEach(([x, y, t], i) => {
        const key = l.i + ":" + x + ":" + y;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push([points[i], t]);
      });
      count++;
    }
    return {
      count,
      jitter: mean(jitter),
      flow: mean(smooth),
      over: mean(over),
      repeat: count ? (100 * repeats) / count : null,
    };
  }
  const day = (now = new Date()) =>
    [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
  const key = "xingzhun-day-v1:",
    fallback = new Map();
  const read = (d) => {
    if (fallback.has(d)) return fallback.get(d);
    try {
      return JSON.parse(localStorage.getItem(key + d)) || {};
    } catch {
      return {};
    }
  };
  function days() {
    const list = new Set([day(), ...fallback.keys()]);
    try {
      for (const k of Object.keys(localStorage))
        if (k.startsWith(key) && /^\d{4}-\d\d-\d\d$/.test(k.slice(key.length)))
          list.add(k.slice(key.length));
    } catch {}
    return [...list].sort().reverse();
  }
  function record(data = {}, counter) {
    const date = day(),
      r = read(date);
    if (counter) r[counter] = (r[counter] || 0) + 1;
    for (const [k, v] of Object.entries(data))
      if (Number.isFinite(v)) r[k] = Math.round(v * 100) / 100;
    try {
      localStorage.setItem(key + date, JSON.stringify(r));
      fallback.delete(date);
    } catch {
      fallback.set(date, r);
    }
  }
  function stroke(block = false) {
    record({}, block ? "block" : "pen");
  }
  const tasks = {
    straight: [
      "定点清线",
      "平行排线画一格，每条只走一遍，检查抖动与收笔。",
      "./?train=straight",
    ],
    ellipse: [
      "长弧与椭圆",
      "连画四个椭圆，转弯处保持匀速，画完看线条分析。",
      "./?train=ellipse",
    ],
    shape: [
      "剪影铺形",
      "用 12 笔铺出大轮廓和负形，再按住核对。",
      "pose.html?train=shape",
    ],
    torso: [
      "胸胯体块",
      "用两种颜色分出胸腔与骨盆，画后标出两个中心。",
      "pose.html?anatomy&train=torso",
    ],
    arm: [
      "肩肘腕",
      "用色块概括上臂和前臂，再点人体纠错核对关节。",
      "pose.html?train=arm",
    ],
    recall: [
      "结构默写",
      "观察 15 秒，凭记忆画出肩线和胸胯，再恢复核对。",
      "pose.html?train=recall",
    ],
  };
  function plan(records, goal = "auto") {
    const latest = (k) => records.find((r) => r[k] != null)?.[k];
    const ranking = [
      ["shape", 1],
      ["arm", (latest("arm") || 0) / 4],
      ["torso", (latest("torso") || 0) / 4],
      [
        "straight",
        Math.max(
          (latest("jitter") || 0) / 12,
          (latest("over") || 0) / 1.5,
          (latest("repeat") || 0) / 20,
        ),
      ],
      ["ellipse", (100 - (latest("flow") ?? 100)) / 24],
    ];
    const first =
      goal === "auto" ? ranking.sort((a, b) => b[1] - a[1])[0][0] : goal;
    return [
      ...new Set([
        first,
        ...(["straight", "ellipse"].includes(first)
          ? ["straight", "ellipse", "arm"]
          : ["shape", "arm", "torso"].includes(first)
            ? [first === "torso" ? "arm" : "torso", "recall"]
            : ["shape", "arm"]),
      ]),
    ].slice(0, 3);
  }
  const metrics = {
    jitter: ["抖动", "°"],
    over: ["过冲", "%"],
    repeat: ["重复描线", "%"],
    flow: ["曲线流畅度", "/100"],
    arm: ["肩肘腕偏差", "%"],
    torso: ["胸胯偏差", "%"],
  };
  const fmt = (v, unit = "") => (v == null ? "—" : Number(v.toFixed(1)) + unit);
  function rationale(records, first) {
    const keys = {
      straight: ["jitter", "over", "repeat"],
      ellipse: ["flow"],
      arm: ["arm"],
      torso: ["torso"],
    }[first];
    if (!keys) return "先铺大形，再用胸胯与默写练习检查结构。";
    const recent = keys.flatMap((k) => {
      const v = records.find((r) => r[k] != null)?.[k];
      return v == null ? [] : [metrics[k][0] + " " + fmt(v, metrics[k][1])];
    });
    return "近期" + recent.join("、") + "，今天先练" + tasks[first][0] + "。";
  }
  function mount({ getLines, targets, launch }) {
    const $ = (id) => document.getElementById(id);
    const dialog = document.createElement("dialog");
    dialog.id = "practiceDialog";
    dialog.innerHTML =
      '<div class="bar"><b>个人训练</b><div class="grow"></div><button id="closeTraining" aria-label="关闭">✕</button></div><div id="practiceTabs"><button>今日计划</button><button>线条分析</button><button>每日记录</button></div><div id="practiceContent"></div>';
    document.body.append(dialog);
    $("closeTraining").onclick = () => dialog.close();
    const body = $("practiceContent");
    let goal = "auto";
    try {
      goal = localStorage.getItem("xingzhun-focus") || "auto";
      if (!Object.hasOwn(tasks, goal)) goal = "auto";
    } catch {}
    function open(i = 0) {
      [...$("practiceTabs").children].forEach((b, j) =>
        b.classList.toggle("active", i === j),
      );
      const dates = days();
      const note =
        '<p class="pr-muted">' +
        (fallback.size
          ? "存储不可用，记录仅在本页保留。"
          : "按本机日期自动记录，只存在此浏览器。记录不包含画作。") +
        "</p>";
      if (i === 0) {
        const records = dates
            .map(read)
            .filter((r) => Object.keys(r).length)
            .slice(0, 7),
          items = plan(records, goal);
        const today = read(day());
        body.innerHTML =
          '<div class="pr-between"><b>今日练习 · ' +
          day() +
          '</b><select id="focusChoice" aria-label="练习重点"><option value="auto">根据近期弱项</option>' +
          Object.entries(tasks)
            .map(([k, [n]]) => '<option value="' + k + '">' + n + "</option>")
            .join("") +
          "</select></div>" +
          "<p>今天已画 " +
          (today.block || 0) +
          " 笔色块、" +
          (today.pen || 0) +
          " 笔线条，完成 " +
          (today.recall || 0) +
          " 次默写。</p>" +
          items
            .map(
              (k, j) =>
                '<div class="pr-task"><b>0' +
                (j + 1) +
                "</b><div><strong>" +
                tasks[k][0] +
                "</strong>" +
                tasks[k][1] +
                '</div><button class="primary" data-task="' +
                k +
                '">开始练习</button></div>',
            )
            .join("") +
          '<p class="pr-muted">' +
          (goal === "auto"
            ? rationale(records, items[0]) +
              " 根据最近 7 个记录日的各项最新估算调整。"
            : "已按你的选择安排首项，可切回自动调整。") +
          "</p>" +
          note;
        $("focusChoice").value = goal;
        $("focusChoice").onchange = (e) => {
          goal = e.target.value;
          try {
            localStorage.setItem("xingzhun-focus", goal);
          } catch {}
          open(0);
        };
        body.querySelectorAll("[data-task]").forEach(
          (b) =>
            (b.onclick = () => {
              const k = b.dataset.task;
              dialog.close();
              if (launch?.(k)) return;
              let link = tasks[k][2];
              if (window.packed) {
                link = link.startsWith("pose.html")
                  ? link.slice(9)
                  : new URL(link, $("home").href).href;
              }
              window.open(link, "_blank", "noopener");
            }),
        );
      } else if (i === 1) {
        const lines = getLines(),
          r = analyze(lines, targets?.());
        if (r.count) record(r);
        const tips = [];
        if (r.jitter > 12) tips.push("尝试用前臂带动长线，放慢起笔。");
        if (r.over > 1.5) tips.push("先看收笔点，空挥一次再落笔。");
        if (r.repeat > 20) tips.push("先试一笔到位，减少来回找线。");
        if (r.flow != null && r.flow < 76)
          tips.push("转弯处保持均匀速度，分开练长弧。");
        body.innerHTML =
          "<b>当前画板 · " +
          r.count +
          ' 段有效清线</b><div class="pr-stats">' +
          Object.entries(metrics)
            .slice(0, 4)
            .map(
              ([k, [label, unit]]) =>
                "<div>" +
                label +
                "<strong>" +
                fmt(r[k], unit) +
                "</strong></div>",
            )
            .join("") +
          "</div>" +
          "<p>" +
          (r.count
            ? tips.join("") || "试着保持同样的节奏，再画一组不同方向的线。"
            : "画几条超过画面短边 8% 的清线，再打开分析。厚涂色块和草稿不参与。") +
          "</p>" +
          '<p class="pr-muted">仅估算保存的笔迹，防抖和采样都会影响结果。抖动取等距采样后相邻转角的变化，曲线流畅度看转向是否连贯，刻意折角不适用。与已有线平行重合六成以上记为疑似重复。</p><p class="pr-muted">过冲仅估算排线、射线和二分线中可匹配的收笔超出量，占格子短边的百分比。缺少目标或有效样本时显示 —。不评价造型或厚涂叠色。</p>' +
          note;
      } else {
        const options = dates.map((d) => "<option>" + d + "</option>").join("");
        body.innerHTML =
          '<div class="pr-between"><b>按日对比</b><div><select id="dayA" aria-label="练习日">' +
          options +
          '</select> 对比 <select id="dayB" aria-label="对照日">' +
          options +
          '</select></div></div><div id="dayTable"></div><p class="pr-muted">落笔次数含撤销前的练习，不含橡皮。分析与关节偏差保留当日每项最近一次有效结果。关节偏差按画板短边计，采样和构图不同会影响比较。</p>' +
          note;
        $("dayB").selectedIndex = dates.length > 1 ? 1 : -1;
        $("dayB").disabled = dates.length === 1;
        function show() {
          const a = read($("dayA").value),
            b = read($("dayB").value);
          $("dayTable").innerHTML =
            "<table><thead><tr><th>项目</th><th>" +
            $("dayA").value +
            "</th><th>" +
            ($("dayB").value || "暂无其他日期") +
            "</th><th>差值</th></tr></thead><tbody>" +
            Object.entries({
              block: ["厚涂", " 笔"],
              pen: ["清线", " 笔"],
              recall: ["完成默写", " 次"],
              ...metrics,
            })
              .map(([k, [name, u]]) => {
                const total = ["block", "pen", "recall"].includes(k),
                  x = a[k] ?? (total ? 0 : null),
                  y = b[k] ?? (total && $("dayB").value ? 0 : null);
                return (
                  "<tr><td>" +
                  name +
                  "</td><td>" +
                  fmt(x, u) +
                  "</td><td>" +
                  fmt(y, u) +
                  "</td><td>" +
                  (x == null || y == null
                    ? "—"
                    : (x > y ? "+" : "") + fmt(x - y)) +
                  "</td></tr>"
                );
              })
              .join("") +
            "</tbody></table>";
        }
        $("dayA").onchange = $("dayB").onchange = show;
        show();
      }
      if (!dialog.open) dialog.showModal();
    }
    [...$("practiceTabs").children].forEach(
      (b, i) => (b.onclick = () => open(i)),
    );
    return open;
  }
  return { analyze, day, record, stroke, plan, mount };
})();
