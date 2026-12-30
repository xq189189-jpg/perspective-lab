// Drawing controls shared by model, anatomy and personal photo boards.
function createAtelier({ $, photos, getLines, project, ready, paintPlan }) {
  const open = Practice.mount({ getLines });
  const panel = document.createElement("div");
  panel.id = "atelier";
  panel.innerHTML = `
 <div class="group" id="medium"><button id="wash">厚涂</button><button id="fine">清线</button></div>
 <input type="color" id="pigment" aria-label="画笔颜色" value="#314864">
 <div id="palette"></div>
 <label title="0 表示不限笔数">限笔<input type="number" id="budget" min="0" max="999" value="0" aria-label="限笔数"></label><output id="remaining"></output>
 <div class="pr-divider"></div>
 <label>观察<input type="number" id="seconds" min="1" max="300" value="15">秒</label>
 <button id="memorize">结构默写</button>
 <button id="landmark">人体纠错</button>
 <div class="grow"></div>
 <button id="inspectInk">线条分析</button><button id="myPlan">训练计划</button><button id="myDays">每日记录</button>`;
  $("desk").before(panel);
  $("landmark").hidden = photos;
  $("inspectInk").onclick = () => open(1);
  $("myPlan").onclick = () => open();
  $("myDays").onclick = () => open(2);
  const hint = document.createElement("div");
  hint.id = "practiceHint";
  hint.hidden = true;
  panel.append(hint);
  const overlay = document.createElement("canvas");
  overlay.id = "marks";
  overlay.hidden = true;
  $("draw").after(overlay);
  const stage = $("stage3"),
    cover = document.createElement("div");
  cover.id = "cover";
  cover.hidden = true;
  stage.append(cover);
  const timer = document.createElement("div");
  timer.id = "watch";
  timer.hidden = true;
  stage.append(timer);
  const size = $("width");
  let mode = false,
    color = "#314864",
    lineColor = "#172b42",
    fine = 3,
    wide = 52;
  const query = new URLSearchParams(location.search).get("train");
  for (const c of [
    "#223750",
    "#657895",
    "#bf7969",
    "#e1ac87",
    "#f5d6b9",
    "#ffffff",
  ]) {
    const b = document.createElement("button");
    b.style.background = c;
    b.setAttribute("aria-label", "选择颜色 " + c);
    b.onclick = () => {
      $("pigment").value = c;
      $("pencil").click();
    };
    $("palette").append(b);
  }
  function medium(block) {
    if (mode) {
      wide = size.value;
      color = $("pigment").value;
    } else {
      fine = size.value;
      lineColor = $("pigment").value;
    }
    mode = block;
    $("wash").classList.toggle("active", mode);
    $("fine").classList.toggle("active", !mode);
    $("pigment").value = mode ? color : lineColor;
    size.max = mode ? 160 : 14;
    size.value = mode ? wide : fine;
    $("pencil").click();
    try {
      localStorage.setItem("xingzhun-brush-mode", mode ? "wash" : "fine");
    } catch {}
  }
  $("pigment").value = lineColor;
  let preferred = true;
  try {
    preferred = localStorage.getItem("xingzhun-brush-mode") !== "fine";
  } catch {}
  medium(query ? true : preferred);
  $("wash").onclick = () => medium(true);
  $("fine").onclick = () => medium(false);
  function integer(el, min, max) {
    return Math.max(min, Math.min(max, Math.floor(Number(el.value) || 0)));
  }
  function used() {
    return new Set(getLines().map((l) => l.serial ?? l)).size;
  }
  function update() {
    const max = integer($("budget"), 0, 999),
      count = used();
    $("remaining").textContent = max
      ? "余 " + Math.max(0, max - count) + " 笔"
      : count + " 笔";
    $("remaining").classList.toggle("full", !!max && count >= max);
    $("remaining").title =
      "按画板上保留的笔数计算，撤销可退回笔数，限笔设为 0 解除限制";
  }
  function allow() {
    const max = integer($("budget"), 0, 999);
    if (max && used() >= max) {
      $("remaining").textContent = "已用完";
      $("budget").focus();
      $("budget").select();
      return false;
    }
    return true;
  }
  $("budget").oninput = update;
  $("budget").onchange = () => {
    $("budget").value = integer($("budget"), 0, 999);
    update();
  };
  update();
  let phase = "",
    tick,
    startCount = 0,
    completed = 0;
  let points = [],
    selected = 0,
    marks = [],
    review = false;
  const locked = () => !!phase || !overlay.hidden;
  function lock() {
    const active = locked();
    for (const el of document.querySelectorAll(
      "header, #modelbar, section.tools, .sheet:first-child .bar, #again, #alpha, #compare, #ref, #photoRef",
    ))
      el.inert = active;
    $("landmark").disabled = !!phase || !points.length;
    $("landmark").title = points.length
      ? "标出自己画中的关节和体块中心"
      : "请选择动态人物或 F2，并让关节进入画面";
    document.querySelector(".sheet:nth-child(2) .bar").inert = !overlay.hidden;
    for (const el of panel.children)
      if (el !== hint) el.inert = !overlay.hidden;
    $("memorize").disabled = !overlay.hidden;
    $("draw").inert = phase === "watch" || !overlay.hidden;
    $("ghost").style.visibility =
      phase || (!overlay.hidden && !review) ? "hidden" : "";
    if (!overlay.hidden && review) {
      $("ghost").style.zIndex = "1";
      $("ghost").style.opacity = 0.42;
    } else $("alpha").oninput();
  }
  function finishMemory() {
    if (phase === "hide" && completed > startCount)
      Practice.record({}, "recall");
    clearInterval(tick);
    phase = "";
    cover.hidden = timer.hidden = true;
    $("memorize").textContent = "结构默写";
    $("seconds").disabled = false;
    lock();
  }
  $("memorize").onclick = () => {
    if (phase) {
      finishMemory();
      return;
    }
    if (!ready()) return;
    $("guideMenu").hidden = true;
    const seconds = integer($("seconds"), 1, 300);
    $("seconds").value = seconds;
    $("seconds").disabled = true;
    phase = "watch";
    startCount = completed;
    lock();
    $("memorize").textContent = "取消观察";
    const end = Date.now() + seconds * 1000;
    const refresh = () => {
      const left = Math.ceil((end - Date.now()) / 1000);
      timer.hidden = false;
      timer.textContent = "观察 · " + left + " 秒";
      if (left <= 0) {
        clearInterval(tick);
        timer.hidden = true;
        phase = "hide";
        cover.hidden = false;
        cover.innerHTML =
          "<b>凭记忆画出大形</b><span>先画肩胯朝向和体块，再补四肢。画完点「恢复核对」。</span>";
        $("memorize").textContent = "恢复核对";
        lock();
      }
    };
    tick = setInterval(refresh, 120);
    refresh();
  };
  // Positions in the same centered, scale-independent space as the ink.
  function resize() {
    const w = overlay.clientWidth,
      h = overlay.clientHeight,
      r = Math.min(devicePixelRatio, 2);
    if (!w || !h) return;
    overlay.width = w * r;
    overlay.height = h * r;
    const c = overlay.getContext("2d");
    c.scale(r, r);
    const d = Math.min(w, h);
    c.lineWidth = 2;
    c.font = "bold 12px system-ui";
    c.textAlign = "center";
    c.textBaseline = "middle";
    function pixel(p) {
      return [w / 2 + d * p[0], h / 2 + d * p[1]];
    }
    function dot(p, col, label) {
      c.beginPath();
      c.arc(...p, 9, 0, Math.PI * 2);
      c.fillStyle = col;
      c.fill();
      c.strokeStyle = "white";
      c.stroke();
      c.fillStyle = "white";
      c.fillText(label, ...p);
    }
    const groups = [
      ["左腕", "左肘", "左肩", "右肩", "右肘", "右腕"],
      ["胸腔", "骨盆"],
    ];
    for (const group of groups)
      for (const target of [true, false]) {
        if (target && !review) continue;
        c.beginPath();
        let start = true;
        for (const name of group) {
          const i = points.findIndex((p) => p.name === name);
          const p = target ? points[i]?.pos : marks[i];
          if (!p) {
            start = true;
            continue;
          }
          if (start) c.moveTo(...pixel(p));
          else c.lineTo(...pixel(p));
          start = false;
        }
        c.strokeStyle = target ? "#008777" : "#d45d2d";
        c.stroke();
      }
    points.forEach(({ pos }, i) => {
      const m = marks[i],
        p = pixel(pos);
      if (m) {
        if (review) {
          c.beginPath();
          c.moveTo(...pixel(m));
          c.lineTo(...p);
          c.strokeStyle = "#d45d2d";
          c.setLineDash([4, 3]);
          c.stroke();
          c.setLineDash([]);
        }
        dot(pixel(m), "#b54a22", i + 1);
      }
      if (review) dot(p, "#007568", i + 1);
    });
  }
  function show() {
    hint.hidden = overlay.hidden = false;
    hint.innerHTML =
      "<b>" +
      (review ? "绿为模型 · 橙为落点" : "在画上标点") +
      '</b><div id="pointList"></div><div class="grow"></div><button id="measure" class="primary">' +
      (review ? "修改落点" : "叠图核对") +
      '</button><button id="leaveMarks">返回绘画</button>';
    points.forEach(({ name, pos }, i) => {
      const b = document.createElement("button"),
        m = marks[i];
      b.textContent =
        i +
        1 +
        " " +
        name +
        (m
          ? review
            ? " " +
              (100 * Math.hypot(pos[0] - m[0], pos[1] - m[1])).toFixed(1) +
              "%"
            : " ✓"
          : "");
      b.classList.toggle("active", i === selected);
      b.onclick = () => {
        selected = i;
        show();
      };
      $("pointList").append(b);
    });
    const help = document.createElement("div");
    help.id = "pointHelp";
    help.textContent = review
      ? "偏差按画板短边估算，包含构图和缩放差异。仅核对已标点，骨点可能被遮挡。"
      : "按人物自身左右，选部位再点画面，自动跳到下一项。可跳过遮挡点，右键删除当前点。";
    hint.append(help);
    $("measure").disabled = !marks.some(Boolean);
    $("measure").onclick = () => {
      review = !review;
      if (review) {
        const data = {};
        for (const group of ["arm", "torso"]) {
          const values = points.flatMap(({ pos, kind }, i) =>
            kind === group && marks[i]
              ? [100 * Math.hypot(pos[0] - marks[i][0], pos[1] - marks[i][1])]
              : [],
          );
          if (values.length)
            data[group] = values.reduce((s, x) => s + x, 0) / values.length;
        }
        Practice.record(data);
      }
      show();
    };
    $("leaveMarks").onclick = leave;
    lock();
    resize();
  }
  function leave() {
    hint.hidden = overlay.hidden = true;
    review = false;
    lock();
  }
  $("landmark").onclick = () => {
    if (!overlay.hidden) {
      leave();
      return;
    }
    if (!ready() || !points.length) return;
    show();
  };
  overlay.onpointerdown = (e) => {
    if (e.button !== 0 || review) return;
    const b = overlay.getBoundingClientRect(),
      d = Math.min(b.width, b.height);
    marks[selected] = [
      (e.clientX - b.left - b.width / 2) / d,
      (e.clientY - b.top - b.height / 2) / d,
    ];
    const i = points.findIndex((_, i) => i > selected && !marks[i]);
    selected =
      i < 0
        ? Math.max(
            0,
            points.findIndex((_, i) => !marks[i]),
          )
        : i;
    show();
  };
  overlay.oncontextmenu = (e) => {
    e.preventDefault();
    if (!review) {
      marks[selected] = null;
      show();
    }
  };
  new ResizeObserver(resize).observe(overlay);
  let last = "";
  function sync() {
    const next = project(),
      key = JSON.stringify(next, (k, v) =>
        typeof v === "number" ? Math.round(v * 10000) : v,
      );
    if (key !== last) {
      last = key;
      points = next;
      marks = [];
      selected = 0;
      if (!overlay.hidden) leave();
    }
    $("landmark").disabled = !!phase || !points.length;
    $("landmark").title = points.length
      ? "标点后与模型投影叠图对照"
      : "请选动态人物或 F2，并让关节进入画面";
  }
  function start() {
    if (!query || !ready()) return;
    if (["shape", "recall", "torso", "arm"].includes(query)) paintPlan(query);
    if (query === "shape") {
      $("budget").value = 12;
      update();
    }
    if (query === "recall") $("memorize").click();
  }
  function key(e) {
    if (
      e.target.matches("input[type=number],input[type=color]") &&
      e.key !== "Escape"
    )
      return true;
    if (!locked()) return false;
    if (e.key === "Escape") {
      if (phase) finishMemory();
      else leave();
      return true;
    }
    return (
      !overlay.hidden ||
      phase === "watch" ||
      !["b", "e", "z", "y"].includes(e.key.toLowerCase())
    );
  }
  lock();
  return {
    update,
    allow,
    sync,
    start,
    key,
    ink: () => ({ block: mode, color: $("pigment").value }),
    done(l) {
      completed++;
      Practice.stroke(l.block);
    },
    changed() {
      marks = [];
      selected = 0;
    },
  };
}
