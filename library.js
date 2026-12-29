// New records use IndexedDB. Keep the original localStorage data untouched.
let records = [];
const library = (() => {
  let db,
    limited = false;
  function legacy() {
    try {
      return JSON.parse(localStorage.getItem("formpractice-v1") || "[]");
    } catch {
      return [];
    }
  }
  function open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("xingzhun-practice", 1);
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore("works", {
          keyPath: "time",
        });
        for (const record of legacy()) store.put(record);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function transaction(fn) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("works", "readwrite"),
        request = fn(tx.objectStore("works"));
      tx.oncomplete = () => resolve(request?.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  const ready = (async () => {
    try {
      db = await open();
      records = (await transaction((store) => store.getAll())).reverse();
    } catch {
      limited = true;
      records = legacy();
    }
  })();
  async function save(work) {
    await ready;
    records.unshift(work);
    if (limited) return false;
    try {
      await transaction((store) => {
        store.put(work);
        for (const item of records.slice(150)) store.delete(item.time);
      });
      records.length = Math.min(150, records.length);
      return true;
    } catch {
      limited = true;
      return false;
    }
  }
  async function remove(record) {
    if (!db || limited) return false;
    try {
      await transaction((store) => store.delete(record.time));
      records = records.filter((x) => x !== record);
      return true;
    } catch {
      return false;
    }
  }
  return {
    ready,
    save,
    remove,
    get limited() {
      return limited;
    },
  };
})();
const localDay = (time) => new Date(time).toLocaleDateString();
const dateLabel = (time) =>
  new Date(time).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
const modes = ["跟画", "剪影", "白纸"];
function recordTitle(r) {
  return (
    names[r.lesson] +
    (r.n ? " · " + r.n + "×" + r.n + " · " + (modes[r.mode] || "历史练习") : "")
  );
}
function openLesson(r) {
  if (warm) {
    popup("热身进行中", "请先退出热身后再打开历史练习。");
    return;
  }
  if (r.mode >= 3) r = { ...r, mode: 2 };
  modal.close();
  replace(() => {
    warm = null;
    ({ lesson, n, camera, wire, mode, mirror } = r);
    $("camera").selectedIndex = camera;
    fresh();
    angles = r.angles.map((a) => a.slice());
    original = angles.slice();
    previousScores = r.scores.slice();
    cell = previousScores.indexOf(
      min(...previousScores.filter((x) => x !== null)),
    );
    render();
  });
}
function compareCard(pair) {
  const c = document.createElement("canvas"),
    ctx = c.getContext("2d");
  const sorted = pair.slice().sort((a, b) => a.time - b.time);
  return Promise.all(
    sorted.map(async (r) => {
      const image = new Image();
      image.src = r.img;
      await image.decode();
      return image;
    }),
  ).then((images) => {
    c.width = 2720;
    c.height = 1380;
    ctx.fillStyle = "#eff3fa";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#17273c";
    ctx.fillRect(0, 0, c.width, 154);
    ctx.font = "bold 58px system-ui";
    ctx.fillStyle = "white";
    ctx.fillText("形准   /   练习对比", 66, 98);
    const [a, b] = sorted;
    if (
      a.lesson === b.lesson &&
      a.mode === b.mode &&
      a.n === b.n &&
      a.drawn === b.drawn &&
      a.wire === b.wire &&
      a.mirror === b.mirror &&
      a.scores?.every((x, i) => (x === null) === (b.scores[i] === null)) &&
      !!a.angles &&
      JSON.stringify(a.angles) === JSON.stringify(b.angles)
    ) {
      const delta = b.score - a.score;
      ctx.fillStyle = "#86ddce";
      ctx.textAlign = "right";
      ctx.fillText("分数变化   " + (delta > 0 ? "+" : "") + delta, 2650, 98);
      ctx.textAlign = "left";
    }
    sorted.forEach((r, i) => {
      const x = 54 + i * 1340,
        im = images[i];
      ctx.fillStyle = "white";
      ctx.fillRect(x, 204, 1272, 1122);
      ctx.font = "bold 37px system-ui";
      ctx.fillStyle = "#193450";
      ctx.fillText(recordTitle(r), x + 36, 270);
      ctx.fillStyle = "#5b7492";
      ctx.font = "31px system-ui";
      ctx.fillText(new Date(r.time).toLocaleString(), x + 36, 319);
      ctx.fillStyle = "#295ac7";
      ctx.font = "bold 54px system-ui";
      ctx.fillText(r.score + " 分", x + 1030, 290);
      const top = r.angles ? Math.round(im.width * 0.08) : 0,
        h = im.height - top;
      const scale = Math.min(1180 / im.width, 915 / h);
      ctx.drawImage(
        im,
        0,
        top,
        im.width,
        h,
        x + (1272 - im.width * scale) / 2,
        360,
        im.width * scale,
        h * scale,
      );
    });
    return c;
  });
}
async function archive() {
  await library.ready;
  let picked = [],
    filter = -1,
    tab = 0,
    dayFilter = "",
    card = null;
  popup("练习档案", '<div id="library"></div>');
  const root = $("library");
  function show() {
    const days = Array.from({ length: 30 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i - 29);
      return localDay(d);
    });
    const counts = days.map(
      (day) => records.filter((r) => localDay(r.time) === day).length,
    );
    let streak = 0;
    for (const value of counts.slice().reverse()) {
      if (value === 0) break;
      streak++;
    }
    const list = records.filter(
      (r) =>
        (filter < 0 || filter === r.lesson) &&
        (!dayFilter || localDay(r.time) === dayFilter),
    );
    root.innerHTML =
      '<div class="stats"><div><b>' +
      counts.filter(Boolean).length +
      "</b>近 30 天练习天数</div><div><b>" +
      streak +
      "</b>连续练习天数</div><div><b>" +
      records.length +
      "</b>本机记录 / 150</div></div>" +
      '<div id="days">' +
      days
        .map(
          (d, i) =>
            '<button title="' +
            d +
            " · " +
            counts[i] +
            ' 次" class="level' +
            min(3, counts[i]) +
            (dayFilter === d ? " chosen" : "") +
            '"></button>',
        )
        .join("") +
      "</div>" +
      '<div class="range"><span>' +
      days[0] +
      "</span><span>" +
      (dayFilter ? dayFilter + " · 再点取消筛选" : "点击日期筛选") +
      "</span><span>今天</span></div>" +
      (library.limited
        ? "<p>浏览器存储不可用，新增记录仅在此页面有效。</p>"
        : "") +
      '<div class="row tabs"><div class="group" id="tabs"><button>评分记录</button><button>历史画作</button><button>对比卡 ' +
      picked.length +
      '/2</button></div><div class="grow"></div><select id="filter" aria-label="按练习筛选"><option value="-1">全部项目</option>' +
      names
        .map((s, i) => '<option value="' + i + '">' + s + "</option>")
        .join("") +
      '</select></div><div id="entries"></div>';
    select("tabs", tab);
    bind("tabs", (i) => {
      tab = i;
      show();
    });
    bind("days", (i) => {
      dayFilter = dayFilter === days[i] ? "" : days[i];
      if (tab === 2) tab = 0;
      show();
    });
    $("filter").value = filter;
    $("filter").hidden = tab === 2;
    $("filter").onchange = (e) => {
      filter = +e.target.value;
      show();
    };
    const entries = $("entries");
    if (tab === 2) {
      entries.innerHTML =
        '<div class="row"><button id="unpick">重新选择</button><div class="grow"></div><button id="compare" class="primary" disabled>导出对比图</button></div>';
      $("unpick").onclick = () => {
        picked = [];
        tab = 1;
        show();
      };
      if (picked.length !== 2) {
        entries.insertAdjacentHTML(
          "beforeend",
          "<p>请在评分记录或历史画作里勾选两次练习。</p>",
        );
        return;
      }
      compareCard(picked)
        .then((c) => {
          if (entries.isConnected) {
            card = c;
            entries.append(c);
            $("compare").disabled = false;
            $("compare").onclick = () => download(card);
          }
        })
        .catch(() =>
          entries.insertAdjacentHTML(
            "beforeend",
            "<p>图片加载失败，请重新选择。</p>",
          ),
        );
      return;
    }
    if (!list.length) {
      entries.textContent = records.length
        ? "没有符合筛选条件的记录。"
        : "核对练习后，作业和分数会出现在这里。";
      return;
    }
    entries.innerHTML =
      '<div class="row pickBar"><span>勾选两条可生成对比卡</span><div class="grow"></div><button id="compare" disabled>查看对比</button></div>';
    $("compare").disabled = picked.length !== 2;
    $("compare").onclick = () => {
      tab = 2;
      show();
    };
    const grid = document.createElement("div");
    grid.className = tab ? "works" : "scores";
    entries.append(grid);
    for (const r of list) {
      const row = document.createElement("div");
      row.className = "record";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = picked.includes(r);
      checkbox.setAttribute(
        "aria-label",
        "选择 " + dateLabel(r.time) + " 的练习",
      );
      checkbox.onchange = () => {
        if (checkbox.checked && picked.length === 2) {
          checkbox.checked = false;
          return;
        }
        picked = checkbox.checked
          ? [...picked, r]
          : picked.filter((x) => x !== r);
        $("tabs").lastElementChild.textContent =
          "对比卡 " + picked.length + "/2";
        $("compare").disabled = picked.length !== 2;
      };
      const item = document.createElement("details"),
        summary = document.createElement("summary");
      const img = new Image();
      img.loading = "lazy";
      img.alt = names[r.lesson] + " 作业";
      img.src = r.img;
      if (tab) summary.append(img);
      const label = document.createElement("div");
      label.innerHTML =
        "<b>" +
        recordTitle(r) +
        "</b><br>" +
        dateLabel(r.time) +
        (r.n ? "　完成 " + r.drawn + "/" + r.n ** 2 + " 格" : "");
      const mark = document.createElement("strong");
      mark.textContent = r.score + " 分";
      summary.append(label, mark);
      item.append(summary);
      if (!tab) item.append(img);
      const actions = document.createElement("div");
      actions.className = "row actions";
      if (r.sheet) {
        const edit = document.createElement("button");
        edit.textContent = "继续画";
        edit.className = "primary";
        edit.onclick = () => resumeWork(r);
        actions.append(edit);
      }
      if (r.angles) {
        const retry = document.createElement("button");
        retry.textContent = r.mode >= 3 ? "在白纸上重画" : "原角度再练";
        if (!r.sheet) retry.className = "primary";
        retry.onclick = () => openLesson(r);
        actions.append(retry);
      }
      const save = document.createElement("button");
      save.textContent = "保存作业";
      save.onclick = async () => {
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        c.getContext("2d").drawImage(img, 0, 0);
        download(c);
      };
      const del = document.createElement("button");
      del.textContent = "删除";
      del.disabled = library.limited;
      del.onclick = async () => {
        if (!confirm("删除这条本机练习？")) return;
        if (!(await library.remove(r))) {
          del.textContent = "删除失败";
          return;
        }
        picked = picked.filter((x) => x !== r);
        show();
      };
      actions.append(save, del);
      item.append(actions);
      row.append(checkbox, item);
      grid.append(row);
    }
  }
  show();
}
