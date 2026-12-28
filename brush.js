// Geometry used by the pen and by the pressure-aware partial eraser.
const Brush = (() => {
  const defaults = {
    smooth: 30,
    radius: 10,
    whole: false,
    pressure: true,
    gestures: true,
  };
  const key = "xingzhun-brush-v1";
  let options = { ...defaults };
  try {
    Object.assign(options, JSON.parse(localStorage.getItem(key) || "{}"));
  } catch {}
  function set(next) {
    Object.assign(options, next);
    try {
      localStorage.setItem(key, JSON.stringify(options));
    } catch {}
  }
  // Smooth only a completed interior sample. Keep the tip at the pointer and
  // preserve corners by reducing smoothing as the direction changes.
  function append(stroke, p, scale, smooth = options.smooth) {
    const ps = stroke.ps,
      b = ps.at(-1),
      a = ps.at(-2);
    if (b && Math.hypot(b[0] - p[0], b[1] - p[1]) * scale < 0.23) return;
    if (a && smooth) {
      const x = b[0] - a[0],
        y = b[1] - a[1],
        u = p[0] - b[0],
        v = p[1] - b[1];
      const r = Math.hypot(x, y),
        s = Math.hypot(u, v);
      if (r * s > 0) {
        const alignment = (x * u + y * v) / (r * s);
        const weight =
          (smooth / 100) *
          Math.max(0, 0.5 + 0.5 * alignment) *
          Math.min(1, 10 / (scale * (r + s)));
        ps[ps.length - 1] = [
          b[0] + (weight * (r * u - s * x)) / (r + s),
          b[1] + (weight * (r * v - s * y)) / (r + s),
          b[2],
        ];
      }
    }
    if (stroke.pressure && b) p[2] = b[2] * 0.28 + p[2] * 0.72;
    ps.push(p);
  }
  function mix(p, q, t) {
    return [
      p[0] + (q[0] - p[0]) * t,
      p[1] + (q[1] - p[1]) * t,
      (p[2] ?? 0.5) * (1 - t) + (q[2] ?? 0.5) * t,
    ];
  }
  // Intersect the ink segment with the eraser's swept disk (a capsule).
  function overlap(p, q, a, b, r) {
    if (
      Math.max(p[0], q[0]) < Math.min(a[0], b[0]) - r ||
      Math.min(p[0], q[0]) > Math.max(a[0], b[0]) + r ||
      Math.max(p[1], q[1]) < Math.min(a[1], b[1]) - r ||
      Math.min(p[1], q[1]) > Math.max(a[1], b[1]) + r
    )
      return;
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      len2 = dx * dx + dy * dy;
    const sx = b[0] - a[0],
      sy = b[1] - a[1],
      span = Math.hypot(sx, sy);
    let start = 1,
      end = 0;
    function add(lo, hi) {
      if (hi <= lo || hi <= 0 || lo >= 1) return;
      start = Math.max(0, Math.min(start, lo));
      end = Math.min(1, Math.max(end, hi));
    }
    if (len2 < 1e-16) return;
    function disk(c) {
      const x = p[0] - c[0],
        y = p[1] - c[1],
        dot = dx * x + dy * y;
      const delta = dot * dot - len2 * (x * x + y * y - r * r);
      if (delta > 0)
        add((-dot - Math.sqrt(delta)) / len2, (-dot + Math.sqrt(delta)) / len2);
    }
    disk(a);
    if (span > 1e-9) {
      disk(b);
      const ux = sx / span,
        uy = sy / span,
        x = p[0] - a[0],
        y = p[1] - a[1];
      let lo = 0,
        hi = 1;
      function clip(origin, slope, l, h) {
        if (Math.abs(slope) < 1e-12) {
          if (origin < l || origin > h) hi = -1;
          return;
        }
        const t = (l - origin) / slope,
          u = (h - origin) / slope;
        lo = Math.max(lo, Math.min(t, u));
        hi = Math.min(hi, Math.max(t, u));
      }
      clip(x * ux + y * uy, dx * ux + dy * uy, 0, span);
      clip(x * uy - y * ux, dx * uy - dy * ux, -r, r);
      add(lo, hi);
    }
    if (end - start > 1e-8) return [start, end];
  }
  function erase(lines, i, a, b, scale, rough = null) {
    const next = [];
    let edited = false;
    for (const stroke of lines) {
      if (stroke.i !== i || (rough !== null && !!stroke.rough !== rough)) {
        next.push(stroke);
        continue;
      }
      const { ps } = stroke,
        r = options.radius / scale + Math.max(stroke.width, 1.15 / scale) / 2;
      let piece = null,
        first = 0;
      for (let j = 1; j < ps.length; j++) {
        const p = ps[j - 1],
          q = ps[j],
          hit = overlap(p, q, a, b, r);
        if (!hit) continue;
        edited = true;
        if (options.whole) {
          first = ps.length;
          break;
        }
        const [lo, hi] = hit;
        const fragment = ps.slice(first, j);
        if (piece) fragment.unshift(piece);
        if (lo > 1e-7) fragment.push(mix(p, q, lo));
        if (fragment.length > 1) next.push({ ...stroke, ps: fragment });
        first = j;
        piece = hi < 1 - 1e-7 ? mix(p, q, hi) : null;
      }
      if (!first) {
        next.push(stroke);
        continue;
      }
      const tail = ps.slice(first);
      if (piece) tail.unshift(piece);
      if (tail.length > 1) next.push({ ...stroke, ps: tail });
    }
    return edited ? next : lines;
  }
  return { options, defaults, set, append, erase };
})();

function brushPanel() {
  const values = { ...Brush.options };
  popup(
    "画笔与橡皮",
    `<div id="brushPanel">
 <div class="preview"><canvas id="brushPreview"></canvas><span>笔迹预览</span></div>
 <label>防抖强度 <output id="amount"></output><input type="range" id="smoothing" min="0" max="100" step="5"></label>
 <label>橡皮半径 <output id="radiusText"></output><input type="range" id="radius" min="3" max="32"></label>
 <label><input type="checkbox" id="pressure">手写笔压感</label>
 <label><input type="checkbox" id="gestures">双指轻点撤销，三指轻点重做</label>
 <p>防抖只影响新笔迹，设为 0 保留原始轨迹。仅用笔模式关闭触摸手势。</p>
 <div class="row"><button id="defaults">恢复默认</button><div class="grow"></div><button id="applyBrush" class="primary">应用设置</button></div>
 </div>`,
  );
  function preview() {
    $("amount").value = values.smooth + "%";
    $("radiusText").value = values.radius + " px";
    const c = $("brushPreview"),
      [ctx, width, height] = init(c);
    const stroke = {
      pressure: values.pressure,
      width: [0.0035, 0.0065, 0.011][size],
      ps: [],
    };
    const span = width - 114;
    for (let j = 0; j <= 120; j++) {
      const t = j / 120;
      Brush.append(
        stroke,
        [
          (18 + span * t) / 340,
          (height * 0.54 +
            Math.sin(t * PI * 3.5) * height * 0.24 +
            Math.sin(j * 1.9) * 1.9) /
            340,
          0.13 + 0.82 * Math.sin(t * PI),
        ],
        340,
        values.smooth,
      );
    }
    ctx.save();
    ctx.scale(340, 340);
    ink(ctx, stroke, 340);
    ctx.restore();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#4265cb";
    ctx.fillStyle = "#e8efff";
    ctx.beginPath();
    ctx.arc(width - 48, height / 2, values.radius, 0, PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  function sync() {
    $("smoothing").value = values.smooth;
    $("radius").value = values.radius;
    $("pressure").checked = values.pressure;
    $("gestures").checked = values.gestures;
    preview();
  }
  $("brushPanel").oninput = () => {
    Object.assign(values, {
      smooth: +$("smoothing").value,
      radius: +$("radius").value,
      pressure: $("pressure").checked,
      gestures: $("gestures").checked,
    });
    preview();
  };
  $("defaults").onclick = () => {
    Object.assign(values, Brush.defaults);
    sync();
  };
  $("applyBrush").onclick = () => {
    Brush.set(values);
    modal.close();
    render();
  };
  sync();
  const observer = new ResizeObserver(() => {
    if ($("brushPreview") && modal.open) preview();
  });
  observer.observe($("brushPreview"));
  modal.addEventListener("close", () => observer.disconnect(), { once: true });
}
