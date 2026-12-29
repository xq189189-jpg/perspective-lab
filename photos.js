// The personal index and originals stay encrypted until opened on this device.
function createPhotoGallery({ $, ghost, changePaper, personal }) {
  const canvas = $("photoRef"),
    list = $("photoList"),
    dialog = $("gallery"),
    loading = $("loading"),
    grid = $("previews");
  const show = (ids, visible) =>
    ids.split(" ").forEach((id) => ($(id).hidden = !visible));
  show(
    "modelbar mix pose angle importLocal ref joints styles guide light source license again",
    false,
  );
  document.querySelector("section.tools").hidden = true;
  show("photoRef photoTools switchRoom shufflePhoto openGallery", true);
  document.title = "我的练习 · 图片速写";
  $("roomName").textContent = "图片速写";
  $("total").textContent = "我的练习";
  $("switchRoom").href = "pose.html";
  $("switchRoom").textContent = "模型速写 ↗";
  $("bones").textContent = "原图";
  $("angles").hidden = true;
  $("sourceNote").textContent = "每张图独立画稿 · 关闭或刷新前请导出";
  $("tips").textContent = "滚轮缩放　拖动平移　双击复位";
  const controls = [
    "shufflePhoto",
    "openGallery",
    "prevPhoto",
    "nextPhoto",
    "photoList",
    "photoFlip",
    "photoGray",
    "photoFit",
  ];
  const enable = (on) => controls.forEach((id) => ($(id).disabled = !on));
  enable(false);
  function message(text, retry) {
    loading.hidden = false;
    loading.textContent = text;
    loading.onclick = retry || null;
    loading.style.pointerEvents = retry ? "auto" : "none";
    loading.style.cursor = retry ? "pointer" : "default";
  }
  message("正在打开我的练习…");
  let entries = [],
    size,
    page = 0,
    version = 0,
    gridVersion = 0,
    index = -1,
    desired = 0,
    bitmap,
    drag,
    drawFrame;
  let zoom = 1,
    x = 0,
    y = 0,
    flip = false,
    gray = false;
  const remaining = new Set(),
    framing = new Map();
  function render() {
    drawFrame = 0;
    if (!bitmap) return;
    const w = canvas.width,
      h = canvas.height;
    const scale = zoom * Math.min(w / bitmap.width, h / bitmap.height);
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate((0.5 + x) * w, (0.5 + y) * h);
    c.scale(flip ? -scale : scale, scale);
    c.imageSmoothingQuality = drag ? "low" : "high";
    c.filter = gray ? "grayscale(1)" : "none";
    c.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    c.restore();
    const g = ghost.getContext("2d");
    g.clearRect(0, 0, ghost.width, ghost.height);
    g.drawImage(canvas, 0, 0, ghost.width, ghost.height);
    $("angles").textContent = Math.round(zoom * 100) + "%";
    $("angles").hidden = zoom === 1;
  }
  function schedule() {
    if (!drawFrame) drawFrame = requestAnimationFrame(render);
  }
  function resize() {
    canvas.width = canvas.clientWidth * Math.min(devicePixelRatio, 2);
    canvas.height = canvas.clientHeight * Math.min(devicePixelRatio, 2);
    schedule();
  }
  function fit() {
    x = y = 0;
    zoom = 1;
    schedule();
  }
  function clamp(v) {
    return Math.max(-zoom * 0.5, Math.min(zoom * 0.5, v));
  }
  canvas.onwheel = (e) => {
    e.preventDefault();
    const old = zoom;
    zoom = Math.min(10, Math.max(1, zoom * Math.exp(-e.deltaY * 0.0014)));
    if (zoom === 1) return fit();
    x = clamp(
      x + (1 - zoom / old) * (e.offsetX / canvas.clientWidth - 0.5 - x),
    );
    y = clamp(
      y + (1 - zoom / old) * (e.offsetY / canvas.clientHeight - 0.5 - y),
    );
    schedule();
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, x, y];
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    x = clamp(drag[2] + (e.clientX - drag[0]) / canvas.clientWidth);
    y = clamp(drag[3] + (e.clientY - drag[1]) / canvas.clientHeight);
    schedule();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
    schedule();
  };
  canvas.ondblclick = $("photoFit").onclick = fit;
  $("photoFlip").onclick = () => {
    $("photoFlip").classList.toggle("active", (flip = !flip));
    schedule();
  };
  $("photoGray").onclick = () => {
    $("photoGray").classList.toggle("active", (gray = !gray));
    schedule();
  };
  async function select(i) {
    if (!entries.length) return;
    desired = (i + entries.length) % entries.length;
    const pos = desired,
      entry = entries[pos],
      ticket = ++version;
    list.selectedIndex = pos;
    message("正在加载第 " + (pos + 1) + " 张…");
    try {
      const data = await personal.read("photos/" + entry.id);
      if (ticket !== version) return;
      const next = await createImageBitmap(new Blob([data]));
      if (ticket !== version) {
        next.close();
        return;
      }
      if (index >= 0) framing.set(index, { zoom, x, y, flip, gray });
      ({ zoom, x, y, flip, gray } = framing.get(pos) ?? {
        zoom: 1,
        x: 0,
        y: 0,
        flip: false,
        gray: false,
      });
      $("photoFlip").classList.toggle("active", flip);
      $("photoGray").classList.toggle("active", gray);
      bitmap?.close();
      bitmap = next;
      index = pos;
      remaining.delete(pos);
      changePaper("图片-" + entry.id);
      $("status3").textContent =
        pos +
        1 +
        " / " +
        entries.length +
        "　" +
        entry.width +
        " × " +
        entry.height +
        " px";
      $("bones").textContent = "练习 " + entry.id;
      loading.hidden = true;
      schedule();
      try {
        localStorage.setItem("xz-photo-current", entry.id);
      } catch {}
    } catch {
      if (ticket === version)
        message("图片加载失败，点击重试", () => select(pos));
    }
  }
  list.onchange = () => {
    select(list.selectedIndex);
    list.blur();
  };
  $("prevPhoto").onclick = () => select(desired - 1);
  $("nextPhoto").onclick = () => select(desired + 1);
  $("shufflePhoto").onclick = () => {
    if (!remaining.size)
      entries.forEach((_, i) => {
        if (i !== index) remaining.add(i);
      });
    const ids = Array.from(remaining);
    select(ids[Math.floor(Math.random() * ids.length)]);
  };
  async function browse(n) {
    page = n;
    const ticket = ++gridVersion;
    $("pageLabel").textContent =
      page + 1 + " / " + Math.ceil(entries.length / size);
    $("backPage").disabled = page === 0;
    $("morePage").disabled = (page + 1) * size >= entries.length;
    grid.replaceChildren();
    grid.setAttribute("aria-busy", "true");
    const start = page * size;
    const thumbnails = entries.slice(start, start + size).map((entry, i) => {
      const b = document.createElement("button"),
        c = document.createElement("canvas");
      c.width = 240;
      c.height = 180;
      b.title = entry.name;
      b.setAttribute("aria-current", String(index === start + i));
      b.append(c, entry.id);
      b.onclick = () => {
        dialog.close();
        select(start + i);
      };
      grid.append(b);
      return c;
    });
    try {
      const bytes = await personal.read("photos/grid" + n);
      const sheet = await createImageBitmap(new Blob([bytes]));
      if (ticket === gridVersion)
        thumbnails.forEach((c, i) =>
          c
            .getContext("2d")
            .drawImage(
              sheet,
              (i % 6) * 240,
              Math.floor(i / 6) * 180,
              240,
              180,
              0,
              0,
              240,
              180,
            ),
        );
      sheet.close();
    } catch {
      if (ticket === gridVersion)
        $("pageLabel").textContent += " · 预览暂不可用，可按编号选图";
    } finally {
      if (ticket === gridVersion) grid.removeAttribute("aria-busy");
    }
  }
  $("openGallery").onclick = () => {
    dialog.showModal();
    browse(Math.floor(desired / size));
  };
  $("closeGallery").onclick = () => dialog.close();
  $("backPage").onclick = () => browse(page - 1);
  $("morePage").onclick = () => browse(page + 1);
  dialog.onclose = () => {
    gridVersion++;
    grid.replaceChildren();
  };
  dialog.onkeydown = (e) => {
    if (e.key === "ArrowLeft") $("backPage").click();
    if (e.key === "ArrowRight") $("morePage").click();
  };
  async function start() {
    if (!personal.available()) {
      message("请在本机打开「形准-图片速写.html」，用当前浏览器解锁图库。");
      $("tips").textContent = "当前浏览器尚未解锁个人图库";
      return;
    }
    try {
      const data =
        personal.photoIndex() || (await personal.read("photos/index"));
      ({ entries, size } = JSON.parse(new TextDecoder().decode(data)));
      $("total").textContent = "我的练习 · " + entries.length + " 张";
      $("tips").textContent = "滚轮缩放　拖动平移　双击复位";
      list.replaceChildren(
        ...entries.map((e, i) => {
          remaining.add(i);
          return new Option(e.id + "　" + e.name, e.id);
        }),
      );
      let last = 0;
      try {
        last = Math.max(
          0,
          entries.findIndex(
            (e) => e.id === localStorage.getItem("xz-photo-current"),
          ),
        );
      } catch {}
      enable(true);
      resize();
      await select(last);
    } catch {
      message("图库加载失败，点击重试", start);
    }
  }
  return { start, resize };
}
