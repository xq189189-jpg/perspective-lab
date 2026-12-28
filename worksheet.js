// Portable format containing geometry and strokes only. Never render imported
// markup, URLs, preview images or precomputed scores.
const Worksheet = (() => {
  const format = "xingzhun/1";
  const maxBytes = 16 * 1024 * 1024;
  function parse(text) {
    const data = JSON.parse(text);
    const check = (b) => {
      if (!b) throw Error("invalid worksheet");
    };
    const bounded = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
    const int = (v, lo, hi) => Number.isInteger(v) && bounded(v, lo, hi);
    const { lesson, n, camera, wire, mode, mirror, angles, lines, cell } = data;
    check(
      data.format === format &&
        int(lesson, 0, 19) &&
        int(n, 1, 4) &&
        int(camera, 0, 4) &&
        int(mode, 0, 12),
    );
    check(
      typeof wire === "boolean" &&
        typeof mirror === "boolean" &&
        int(cell, 0, n * n - 1),
    );
    if (mode >= 3)
      check(
        n === 1 &&
          (mode === 11
            ? lesson === 8
            : [0, 1, 2, 13, 14, 15, 16, 17, 18, 19].includes(lesson)) &&
          !wire &&
          !mirror,
      );
    check(Array.isArray(angles) && angles.length === n * n);
    for (const a of angles) {
      check(
        Array.isArray(a) &&
          a.length === (lesson === 12 ? 4 : 3) &&
          a.every((v) => bounded(v, -10000, 10000)),
      );
      if (lesson === 12) check(Math.abs(a[3]) <= 0.85);
    }
    check(Array.isArray(lines) && lines.length <= 30000);
    let count = 0;
    const clean = lines.map(({ i, width, pressure, ps, rough }) => {
      check(
        int(i, 0, n * n - 1) &&
          bounded(width, 0.0001, 0.1) &&
          Array.isArray(ps) &&
          ps.length >= 2,
      );
      count += ps.length;
      check(count <= 400000);
      for (const p of ps) {
        check(
          Array.isArray(p) &&
            p.length >= 2 &&
            p.length <= 3 &&
            bounded(p[0], -10, 10) &&
            bounded(p[1], -10, 10),
        );
        if (pressure) check(bounded(p[2], 0, 1));
        else if (p.length === 3) check(Number.isFinite(p[2]));
      }
      return {
        i,
        width,
        pressure: pressure === true,
        ps,
        ...(mode >= 3 && data.free === true && rough === true
          ? { rough: true }
          : {}),
      };
    });
    return {
      lesson,
      n,
      camera,
      wire,
      mode,
      mirror,
      angles,
      ...(mode >= 3 && [3, 5, 10, 15, 30, 60, 120].includes(data.seconds)
        ? { seconds: data.seconds }
        : {}),
      ...(mode >= 3 && data.free === true
        ? {
            free: true,
            draftAlpha: int(data.draftAlpha, 0, 100) ? data.draftAlpha : 35,
          }
        : {}),
      lines: clean,
      cell,
    };
  }
  function encode(sheet) {
    const text = JSON.stringify({ ...sheet, format });
    const blob = new Blob([text], { type: "application/json" });
    if (blob.size > maxBytes) throw Error("oversize");
    parse(text);
    return blob;
  }
  return { encode, parse, maxBytes };
})();
function editableSheet() {
  return Worksheet.encode({
    free: course?.free,
    draftAlpha: course?.draftAlpha,
    seconds: course?.seconds,
    lesson,
    n,
    camera,
    mode,
    wire,
    mirror,
    angles,
    lines,
    cell,
  });
}
function saveSheet() {
  try {
    const url = URL.createObjectURL(editableSheet());
    const a = document.createElement("a");
    a.href = url;
    a.download = "形准-" + names[lesson] + "-" + Date.now() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    popup(
      "无法保存练习文件",
      "当前画布的笔迹超出文件限制，请先导出 PNG 保留画面。",
    );
  }
}
function loadSheet(data, scores) {
  if (warm) {
    popup("热身进行中", "请先退出热身，再打开练习。");
    return;
  }
  if (data.mode >= 3) return startPractice([{ ...data, scores }]);
  modal.close();
  replace(() => {
    ({ lesson, n, mode, camera, wire, mirror } = data);
    $("camera").selectedIndex = camera;
    fresh();
    angles = data.angles;
    original = angles.slice();
    lines = data.lines;
    cell = data.cell;
    previousScores = scores?.slice() || null;
    eraser = false;
    render();
    storeDraft();
  });
}
async function resumeWork(record) {
  try {
    const text = await record.sheet.text();
    if (modal.open) loadSheet(Worksheet.parse(text), record.scores);
  } catch {
    popup("无法读取笔迹", "请在档案里保存作业图片，或选择原角度再练。");
  }
}
function transparentInk(single) {
  const c = document.createElement("canvas"),
    ctx = c.getContext("2d");
  const k = single ? 1 : n,
    selected = single ? activeLines(cell) : lines;
  // Match the grid aspect so strokes outside the short side are retained.
  const ratio = paper.clientWidth / paper.clientHeight;
  const longest = single ? 2048 : 3200;
  c.width = round(longest * min(1, ratio));
  c.height = round(longest * min(1, 1 / ratio));
  const w = c.width / k,
    h = c.height / k,
    d = min(w, h);
  ctx.lineCap = ctx.lineJoin = "round";
  for (const stroke of selected) {
    const i = single ? 0 : stroke.i;
    ctx.save();
    ctx.translate(w * ((i % k) + 0.5), h * (Math.floor(i / k) + 0.5));
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h);
    ctx.clip();
    ctx.scale(mirror ? -d : d, d);
    ink(ctx, stroke, d);
    ctx.restore();
  }
  return c;
}
function fileMenu() {
  popup(
    "保存与导入",
    `<div id="fileMenu">
  <b>图片</b>
  <button id="reportImage"><strong>整张作业</strong><span>PNG · 包含当前显示的参考或批改</span></button>
  <button id="allInk"><strong>整张透明笔迹</strong><span>PNG · 去掉底色、参考、格线和评分</span></button>
  <button id="oneInk"><strong>第 ${num(cell)} 格透明笔迹</strong><span>PNG · 单独保存当前格</span></button>
  <b>可编辑练习</b>
  <button id="fileSave"><strong>保存练习文件</strong><span>JSON · 保留笔迹、角度和分格，换设备可继续画</span></button>
  <button id="fileLoad"><strong>导入练习文件</strong><span>选择形准导出的 JSON，文件仅在设备上读取</span></button>
  <input id="worksheet" type="file" accept=".json,application/json" hidden>
  <div id="fileError" role="alert"></div>
 </div>`,
  );
  $("reportImage").onclick = () => download(picture());
  $("oneInk").disabled = !activeLines(cell).length;
  $("allInk").disabled = !lines.length;
  $("oneInk").onclick = () => download(transparentInk(true));
  $("allInk").onclick = () => download(transparentInk(false));
  $("fileSave").onclick = saveSheet;
  $("fileLoad").onclick = () => $("worksheet").click();
  $("worksheet").onchange = async (e) => {
    const input = e.target,
      file = input.files[0];
    if (!file) return;
    input.value = "";
    if (file.size > Worksheet.maxBytes) {
      $("fileError").textContent = "练习文件不能超过 16 MB。";
      return;
    }
    try {
      const sheet = Worksheet.parse(await file.text());
      if (input.isConnected && modal.open) loadSheet(sheet);
    } catch {
      if (input.isConnected)
        $("fileError").textContent =
          "文件格式不正确或版本不支持，当前练习未改变。";
    }
  };
}
