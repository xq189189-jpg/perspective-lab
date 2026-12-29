// A sheet owns its snapshots. The model used to draw a cell is independent of
// the active sketch, and no WebGL context is allocated per cell.
function createWall({
  $,
  personal,
  photos,
  asset,
  prepare,
  dispose,
  labels,
  rigs,
  pool,
  currentGroup,
  categories,
  practice,
}) {
  const dialog = document.createElement("dialog");
  dialog.id = "wall";
  dialog.innerHTML = `<div class="wallTop"><b>速写墙</b>
 <select id="wallSource" aria-label="参考来源"><option value="model">模型</option></select>
 <select id="wallGroup" aria-label="模型分类"></select>
 <select id="wallView" aria-label="速写墙视角"><option>多角度</option><option>极限广角</option><option>同模多角度</option></select>
 <div class="group" id="wallSizes"><button>1×1</button><button>2×2</button><button>3×3</button><button>4×4</button></div>
 <div class="grow"></div><button id="wallRoll" class="primary">换一批　空格</button>
 <button id="wallSave">导出高清图</button><button id="wallClose" aria-label="关闭速写墙">关闭 ×</button></div>
 <div id="wallCells"></div>
 <div class="wallBottom"><span id="wallState"></span><div class="grow"></div><span>点击放大　锁定后保留该格　Esc 返回</span></div>
 <section id="largeCell" hidden><div id="largeArt"></div><div class="wallBottom"><button id="wallPrev">← 上一格</button><span id="largeTitle"></span><button id="wallNext">下一格 →</button><button class="primary" id="wallUse">用这格练习</button><button id="wallReturn">返回整张</button></div></section>`;
  document.body.append(dialog);
  const source = $("wallSource"),
    group = $("wallGroup"),
    lens = $("wallView"),
    grid = $("wallCells"),
    large = $("largeCell"),
    status = $("wallState");
  categories.forEach(([name], i) => group.add(new Option(name, i)));
  group.value = String(currentGroup() || 1);
  if (personal.available()) {
    source.add(new Option("图片", "photo"));
    source.add(new Option("混合", "mix"));
    if (photos) source.value = "photo";
  }
  let n = 3,
    cells = [],
    zoom = -1,
    busy = false,
    job = 0,
    library,
    renderer,
    scene,
    cam;
  const cache = new Map(),
    T = THREE,
    random = (a, b) => a + Math.random() * (b - a);
  function choose(arr) {
    return arr[Math.floor(random(0, arr.length))];
  }
  function pickDifferent(ids, used) {
    const choices = ids.filter((k) => !used.has(k));
    if (!choices.length) used.clear();
    const k = choose(choices.length ? choices : ids);
    used.add(k);
    return k;
  }
  function settings() {
    group.hidden = lens.hidden = source.value === "photo";
    Array.from($("wallSizes").children).forEach((b, i) =>
      b.classList.toggle("active", i + 1 === n),
    );
    grid.style.setProperty("--dim", n);
  }
  function zoomTo(i) {
    if (!cells[i]?.image) return;
    zoom = i;
    large.hidden = false;
    const a = cells[i];
    $("largeArt").replaceChildren(a.image);
    $("largeTitle").textContent = a.label;
    $("wallUse").hidden = a.photo !== photos;
  }
  function unzoom() {
    if (zoom >= 0) {
      const a = cells[zoom];
      a?.art.replaceChildren(a.image);
      zoom = -1;
    }
    large.hidden = true;
  }
  function step(d) {
    let i = zoom;
    for (let k = 0; k < cells.length; k++) {
      i = (i + cells.length + d) % cells.length;
      if (cells[i].image) {
        unzoom();
        zoomTo(i);
        return;
      }
    }
  }
  function cell(i) {
    const node = document.createElement("div");
    node.className = "wallCell";
    node.innerHTML = `<button class="wallArt" aria-label="放大第 ${i + 1} 格"></button><div class="tileInfo"><span></span><button class="lock" aria-pressed="false">锁定</button><button class="one">换格</button></div>`;
    const [art, lock, one] = node.querySelectorAll("button");
    const a = { node, art, text: node.querySelector("span"), locked: false };
    lock.onclick = () => {
      if (!a.image) return;
      a.locked = !a.locked;
      node.classList.toggle("locked", a.locked);
      lock.textContent = a.locked ? "解锁" : "锁定";
      lock.setAttribute("aria-pressed", String(a.locked));
      one.disabled = a.locked;
    };
    one.onclick = () => roll(i);
    art.onclick = () => zoomTo(i);
    grid.append(node);
    return a;
  }
  function refreshLayout() {
    if (cells.length > n * n) {
      const keep = cells.filter((c) => c.locked);
      if (keep.length > n * n) return false;
      const chosen = keep
        .concat(cells.filter((c) => !c.locked))
        .slice(0, n * n);
      cells = chosen.map((c, i) => {
        const a = cell(i);
        if (c.locked) {
          Object.assign(a, {
            image: c.image,
            label: c.label,
            key: c.key,
            photo: c.photo,
            lesson: c.lesson,
          });
          a.art.replaceChildren(a.image);
          a.text.textContent = c.label;
          a.node.querySelector(".lock").click();
        }
        return a;
      });
      grid.replaceChildren(...cells.map((c) => c.node));
    }
    while (cells.length < n * n) cells.push(cell(cells.length));
    return true;
  }
  function initRenderer() {
    if (renderer) return;
    renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(1024, 1024, false);
    scene = new T.Scene();
    cam = new T.PerspectiveCamera();
    const sun = new T.DirectionalLight(0xfff6eb, 2.1);
    sun.position.set(3, 5, 4);
    scene.add(new T.HemisphereLight(0xf3f7ff, 0xffeadc, 1.65), sun);
  }
  async function snapshot(id, pose, turn, groupId, wide, ticket) {
    initRenderer();
    let figure = cache.get(id);
    if (!figure) {
      const { scene: root } = await asset(id);
      if (ticket !== job) {
        dispose(root);
        return;
      }
      figure = prepare(id, root);
      cache.set(id, figure);
      if (cache.size > 3) {
        const key = cache.keys().next().value;
        dispose(cache.get(key).model);
        cache.delete(key);
      }
    }
    scene.add(figure.model);
    try {
      figure.pose(pose);
      const framing = groupId === 3 ? choose([3, 4]) : categories[groupId][2];
      const camera = {
        yaw: turn,
        pitch: wide ? choose([-1, 1]) * random(35, 85) : random(-41, 50),
        roll: random(-1, 1) * (wide ? 35 : 14),
        fov: wide ? random(78, 110) : random(20, 60),
        dx: 0,
        dy: 0,
        zoom: 1,
      };
      figure.camera(cam, camera, framing, 1024, 1024);
      renderer.render(scene, cam);
      return {
        image: renderer.domElement,
        lesson: {
          id,
          group: groupId,
          crop: framing,
          state: { ...camera, pose, flip: false },
          action: pose.t,
          view: wide ? 4 : 0,
          style: figure.meshes.some((m) => m.original.map) ? 0 : 1,
        },
      };
    } finally {
      scene.remove(figure.model);
    }
  }
  function controls() {
    for (const el of [
      source,
      group,
      lens,
      $("wallRoll"),
      ...$("wallSizes").children,
    ])
      el.disabled = busy;
    for (const a of cells) {
      a.node.querySelector(".one").disabled = busy || a.locked;
      a.node.querySelector(".lock").disabled = !a.image || busy;
      a.art.disabled = busy || !a.image;
    }
    $("wallSave").disabled = busy || cells.some((a) => !a.image);
  }
  async function roll(j) {
    if (busy || zoom >= 0) return;
    const task = ++job;
    settings();
    const todo = cells.filter(
      (a, i) => !a.locked && (j === undefined || i === j),
    );
    if (!todo.length) {
      status.textContent = "已全部锁定，解锁后可换图";
      return;
    }
    busy = true;
    controls();
    let done = 0,
      fail = 0;
    const ids = pool(+group.value),
      used = new Set(
        cells.filter((c) => c.locked || j !== undefined).map((c) => c.key),
      );
    const usedPoses = new Set(),
      actions = Study.moves.map((_, i) => i + 1).filter((t) => t !== 6);
    const same = lens.selectedIndex === 2,
      one = choose(ids),
      fixed = Study.pose(),
      offset = random(0, 360);
    try {
      status.textContent = "准备参考…";
      if (source.value !== "model" && !library)
        library = JSON.parse(
          new TextDecoder().decode(
            personal.photoIndex() || (await personal.read("photos/index")),
          ),
        ).entries.map((e) => e.id);
      for (const a of todo) {
        if (task !== job) return;
        a.node.classList.add("pending");
        status.textContent = "正在生成 " + (done + 1) + " / " + todo.length;
        try {
          const photo =
            source.value === "photo" ||
            (source.value === "mix" &&
              (todo.length === 1 ? Math.random() < 0.5 : done % 2 === 1));
          const key = photo
            ? pickDifferent(library, used)
            : same
              ? one
              : pickDifferent(ids, used);
          const pose = same
            ? fixed
            : Study.pose(pickDifferent(actions, usedPoses));
          const snap = photo
            ? {
                image: await createImageBitmap(
                  new Blob([await personal.read("photos/" + key)]),
                ),
                lesson: { id: key },
              }
            : await snapshot(
                key,
                pose,
                offset + (same ? (360 * done) / todo.length : 137.5 * done),
                +group.value,
                lens.selectedIndex === 1,
                task,
              );
          const src = snap?.image;
          if (task !== job) {
            if (photo) src?.close();
            return;
          }
          const image = document.createElement("canvas");
          image.width = image.height = 1024;
          const g = image.getContext("2d"),
            scale = Math.min(1024 / src.width, 1024 / src.height);
          g.fillStyle = photo ? "#fff" : "#edf2f8";
          g.fillRect(0, 0, 1024, 1024);
          g.imageSmoothingQuality = "high";
          g.drawImage(
            src,
            (1024 - src.width * scale) / 2,
            (1024 - src.height * scale) / 2,
            src.width * scale,
            src.height * scale,
          );
          if (photo) src.close();
          const label = photo
            ? "练习 " + key
            : key +
              " · " +
              (rigs[key] ? Study.moves[pose.t - 1][0] : labels[key]);
          Object.assign(a, { key, image, label, photo, lesson: snap.lesson });
          a.text.textContent = label;
          a.art.replaceChildren(image);
        } catch (err) {
          fail++;
          a.text.textContent = "加载失败，请换格";
          a.image = null;
          a.art.replaceChildren();
        } finally {
          a.node.classList.remove("pending");
        }
        done++;
        await new Promise((r) => requestAnimationFrame(r));
      }
      status.textContent = fail
        ? fail + " 格未载入，可单独重试"
        : cells.length + " 格 · " + n * 1024 + " px 高清导出";
    } catch {
      status.textContent = "图库未载入，请重试或改用模型";
    } finally {
      if (task === job) {
        busy = false;
        controls();
      }
    }
  }
  function open() {
    if (dialog.open) return;
    dialog.showModal();
    settings();
    refreshLayout();
    if (cells.some((a) => !a.image)) roll();
    else controls();
  }
  function close() {
    job++;
    busy = false;
    unzoom();
    dialog.close();
    controls();
    for (const a of cache.values()) dispose(a.model);
    cache.clear();
  }
  $("wallClose").onclick = close;
  $("wallRoll").onclick = () => roll();
  $("wallUse").onclick = () => {
    if (zoom < 0) return;
    const item = cells[zoom];
    close();
    practice(item.lesson);
  };
  $("wallReturn").onclick = unzoom;
  $("largeArt").onclick = unzoom;
  $("wallPrev").onclick = () => step(-1);
  $("wallNext").onclick = () => step(1);
  dialog.oncancel = (e) => {
    e.preventDefault();
    if (zoom >= 0) unzoom();
    else close();
  };
  dialog.onkeydown = (e) => {
    if (e.key === " " && e.target.tagName !== "SELECT") {
      e.preventDefault();
      roll();
    }
    if (zoom >= 0 && ["ArrowLeft", "ArrowRight"].includes(e.key))
      step(e.key === "ArrowLeft" ? -1 : 1);
  };
  Array.from($("wallSizes").children).forEach(
    (b, i) =>
      (b.onclick = () => {
        const old = n;
        n = i + 1;
        if (!refreshLayout()) {
          n = old;
          status.textContent = "锁定格过多，请先解锁";
          return;
        }
        settings();
        roll();
      }),
  );
  source.onchange =
    group.onchange =
    lens.onchange =
      () => {
        settings();
        roll();
      };
  $("wallSave").onclick = () => {
    const out = document.createElement("canvas"),
      side = 1024;
    out.width = out.height = n * side;
    const g = out.getContext("2d");
    cells.forEach((a, i) => {
      const x = (i % n) * side,
        y = Math.floor(i / n) * side;
      g.drawImage(a.image, x, y);
      g.strokeStyle = "#bbcbde";
      g.lineWidth = 3;
      g.strokeRect(x, y, side, side);
      g.font = "18px sans-serif";
      g.fillStyle = "#ffffffdb";
      g.fillRect(x + 4, y + side - 34, side - 8, 30);
      g.fillStyle = "#344865";
      const credit = a.photo
        ? a.label
        : a.label +
          "   /   " +
          credits[a.key][1] +
          " · " +
          (a.key === "S3"
            ? "Free Standard"
            : a.key === "P3"
              ? "CC BY-NC 4.0"
              : "CC BY 4.0") +
          " · Sketchfab " +
          credits[a.key][0].slice(-32);
      g.fillText(credit, x + 14, y + side - 12, side - 26);
    });
    out.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "形准-速写墙-" + Date.now() + ".png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    });
  };
  return { open };
}
