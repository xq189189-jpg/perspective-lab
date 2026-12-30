(() => {
  const $ = (id) => document.getElementById(id),
    T = THREE,
    V = T.Vector3,
    Q = T.Quaternion,
    rad = Math.PI / 180,
    rand = (a, b) => a + Math.random() * (b - a),
    sign = () => (Math.random() < 0.5 ? -1 : 1),
    clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
    rot = (x = 0, y = 0, z = 0) =>
      new Q().setFromEuler(new T.Euler(x * rad, y * rad, z * rad, "YXZ")),
    ref = $("ref"),
    paper = $("draw"),
    ghost = $("ghost"),
    pick = $("pick"),
    crop = $("crop"),
    view = $("view"),
    action = $("action");
  const anatomy = new URLSearchParams(location.search).has("anatomy");
  action.replaceChildren(
    new Option("随机动作"),
    ...Study.moves.map(([label]) => new Option(label)),
  );
  const photos =
    new URLSearchParams(location.search).has("photos") && !window.packed;
  let gallery;
  const labels = {
    A1: "机甲少女",
    E1: "运动少女",
    T4: "舞台偶像",
    P1: "长发巫师",
    P2: "学院制服",
    P3: "银发女仆",
    F1: "基础人体",
    F2: "胸腔与骨盆",
    A3: "二次元素体",
    G1: "足部体块",
    G4: "踝与趾关节",
    D3: "腿部轮廓",
    S2: "系带长靴",
    S3: "系带球鞋",
    U2: "日系女鞋",
    U3: "玛丽珍鞋",
  };
  const rigs = {
    A1: [
      "spine001 spine003 spine004 spine005",
      "upper_arm.$ forearm.$ hand.$ thigh.$ shin.$ foot.$",
      47,
    ],
    E1: [
      "J_Bip_C_Spine J_Bip_C_Chest J_Bip_C_Neck J_Bip_C_Head",
      "J_Bip_$_UpperArm J_Bip_$_LowerArm J_Bip_$_Hand J_Bip_$_UpperLeg J_Bip_$_LowerLeg J_Bip_$_Foot",
      90,
    ],
    T4: [
      "mixamorigSpine mixamorigSpine2 mixamorigNeck mixamorigHead",
      "mixamorig%Arm mixamorig%ForeArm mixamorig%Hand mixamorig%UpLeg mixamorig%Leg mixamorig%Foot",
      90,
    ],
    P1: [
      "上半身 上半身2 首 頭",
      "腕.$ ひじ.$ 手首.$ 足D.$ ひざD.$ 足首D.$",
      39,
    ],
    P2: [
      "Spine Chest Neck Head",
      "%_arm %_elbow %_wrist %_leg %_knee %_ankle",
      90,
    ],
  };
  const rigged = (id) => !!rigs[id] || id === "G4";
  const categories = [
    ["全部模型", Object.keys(labels).filter((k) => k !== "F2"), 0],
    ["动态人物", ["T4", "A1", "E1", "P1", "P2"], 0],
    ["头肩与头发", ["E1", "T4", "A1", "P1", "P2", "P3", "A3", "F1"], 1],
    ["手部", ["A1", "E1", "P1", "P2"], 3],
    ["躯干结构", ["A3", "F1", "E1", "A1", "T4", "P1", "P2"], 2],
    ["腿脚", ["D3", "G4", "G1"], 0],
    ["鞋履", ["U3", "U2", "S2", "S3"], 0],
  ];
  const groups = $("categories");
  function pool(index) {
    return categories[index][1].filter((k) => Object.hasOwn(credits, k));
  }
  function category(index, want) {
    const ids = pool(index);
    const chosen = ids.includes(want) ? want : ids[0];
    pick.replaceChildren(
      ...ids.map(
        (k) =>
          new Option(k + "　" + labels[k] + (rigged(k) ? "　· 动态" : ""), k),
      ),
    );
    pick.value = chosen;
    groups.dataset.current = index;
    Array.from(groups.children).forEach((b, i) => {
      b.textContent = categories[i][0] + "  " + pool(i).length;
      b.setAttribute("aria-pressed", String(index === i));
    });
    $("total").textContent = pool(0).length + " 款参考";
    $("importLocal").hidden =
      !!window.packed || Object.keys(credits).length === 16;
  }
  function currentGroup() {
    return Number(groups.dataset.current || 0);
  }
  function defaultCrop(k) {
    if (k === "F2") return 0;
    if (currentGroup() === 3) return Math.random() < 0.5 ? 3 : 4;
    return categories[currentGroup()][2];
  }
  function chooseOne(items) {
    return items[Math.floor(Math.random() * items.length)];
  }
  categories.forEach((_, i) => {
    const button = document.createElement("button");
    button.onclick = () => {
      remember();
      category(i);
      load(pick.value);
    };
    groups.append(button);
  });
  $("drawModel").onclick = () => {
    const next = chooseOne(pool(currentGroup()).filter((k) => k !== id));
    if (!next || anatomy) return;
    remember();
    category(currentGroup(), next);
    action.selectedIndex = 0;
    load(next);
  };

  // Encrypted personal files are hosted without their key. Keep the imported
  // non-extractable key on this device and remove the fragment before fetching.
  const personal = (() => {
    let key, photoIndex;
    const launch = location.hash.match(/^#personal=([\w-]{43})$/);
    if (launch)
      window.history.replaceState(
        null,
        "",
        location.pathname + (photos ? "?photos" : ""),
      );
    async function deviceKey(next) {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open("xingzhun-personal", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("keys");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => resolve(req.result);
      });
      try {
        return await new Promise((resolve, reject) => {
          const tx = db.transaction("keys", next ? "readwrite" : "readonly");
          const store = tx.objectStore("keys");
          const op = next ? store.put(next, "v1") : store.get("v1");
          tx.oncomplete = () => resolve(op.result);
          tx.onabort = () => reject(tx.error);
        });
      } finally {
        db.close();
      }
    }
    async function read(k) {
      const response = await fetch("personal/" + k + ".bin");
      if (!response.ok) throw Error("模型载入失败");
      const bytes = new Uint8Array(await response.arrayBuffer());
      return crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: bytes.subarray(0, 12),
          additionalData: new TextEncoder().encode(k),
        },
        key,
        bytes.subarray(12),
      );
    }
    async function open() {
      if (window.packed) return;
      if (launch) {
        const raw = Uint8Array.from(
          atob(launch[1].replaceAll("-", "+").replaceAll("_", "/") + "="),
          (c) => c.charCodeAt(0),
        );
        key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
          "decrypt",
        ]);
        if (photos) photoIndex = await read("photos/index");
        else imports.set("P2", await read("P2"));
        try {
          await deviceKey(key);
        } catch {
          $("tips").textContent = "浏览器未保存个人入口，请下次用入口文件打开";
        }
      } else key = await deviceKey().catch(() => null);
      if (key) Object.assign(credits, localModels);
    }
    return {
      open,
      read,
      launch: !!launch,
      available: () => !!key,
      photoIndex: () => photoIndex,
    };
  })();

  const imports = new Map();
  $("importLocal").hidden = !!window.packed;
  $("importLocal").onclick = () => $("localFiles").click();
  $("localFiles").onchange = async (e) => {
    const files = Array.from(e.target.files);
    e.target.value = "";
    let first;
    for (const file of files) {
      const k = file.name.toUpperCase().split(".")[0];
      if (!Object.hasOwn(localModels, k) || file.size > 30 * 1024 * 1024)
        continue;
      const data = await file.arrayBuffer();
      const hash = await crypto.subtle.digest("SHA-256", data);
      if (
        Array.from(new Uint8Array(hash), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("") !== localModels[k][3]
      )
        continue;
      credits[k] = localModels[k];
      imports.set(k, data);
      first ??= k;
    }
    if (first) {
      remember();
      category(0, first);
      load(first);
    } else if (files.length)
      $("status3").textContent = "请选用配套的 P1、P2、P3 或 S3.glb";
  };
  let renderer;
  try {
    if (!photos)
      renderer = new T.WebGLRenderer({
        canvas: ref,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
  } catch {
    $("loading").textContent = "请启用浏览器的 WebGL 2 硬件加速";
    return;
  }
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(),
    sun = new T.DirectionalLight(0xfff6eb, 2.25),
    loader = new T.GLTFLoader();
  sun.position.set(3, 5, 4);
  scene.add(new T.HemisphereLight(0xf3f7ff, 0xffeadc, 1.65), sun);
  const clay = new T.MeshStandardMaterial({
      color: 0xc3cfe1,
      roughness: 0.85,
      side: T.DoubleSide,
    }),
    sil = new T.MeshBasicMaterial({ color: 0x24344c, side: T.DoubleSide });
  let id,
    model,
    figure,
    meshes,
    style = 0,
    request = 0,
    history = [],
    frame = 0;
  let state = {
    yaw: 24,
    pitch: 5,
    roll: 0,
    fov: 36,
    zoom: 1,
    dx: 0,
    dy: 0,
    flip: false,
    pose: null,
  };
  const clean = () => Object.assign(state, { dx: 0, dy: 0, zoom: 1 });
  function remember() {
    if (!model || !$("loading").hidden) return;
    history.push(
      structuredClone({
        id,
        group: currentGroup(),
        state,
        crop: crop.selectedIndex,
        style,
        action: action.selectedIndex,
        view: view.selectedIndex,
      }),
    );
    if (history.length > 32) history.shift();
    $("again").disabled = false;
  }
  async function asset(k) {
    let g;
    if (window.packed) {
      const bytes = Uint8Array.from(atob(window.packed[k]), (x) =>
        x.charCodeAt(0),
      );
      g = await loader.parseAsync(bytes.buffer, "");
    } else if (imports.has(k))
      g = await loader.parseAsync(imports.get(k).slice(0), "");
    else if (Object.hasOwn(localModels, k))
      g = await loader.parseAsync(await personal.read(k), "");
    else g = await loader.loadAsync("models/" + k + ".glb");
    return g;
  }
  function prepare(k, model) {
    const id = k;
    let points, center, height;
    const bone = (n) => bones[n.replaceAll(".", "")],
      world = (o) => o.getWorldPosition(new V());
    if (k === "E1" || k === "P3") model.rotation.y = Math.PI;
    model.updateMatrixWorld(true);
    const meshes = [];
    const bones = {};
    model.traverse((o) => {
      if (o.isBone) {
        bones[o.name] = o;
        o.rest = o.quaternion.clone();
        o.axis = o.getWorldQuaternion(new Q()).invert();
        o.basis = o.parent.getWorldQuaternion(new Q());
      }
      if (o.isMesh) {
        o.frustumCulled = false;
        o.original = o.material;
        o.material.side = T.DoubleSide;
        o.material.metalness = 0;
        o.material.roughness = 0.88;
        if (k === "P3" && o.material.name === "Tears") o.visible = false;
        if (["P1", "P2", "P3", "G4"].includes(k)) {
          o.material.depthWrite = true;
          o.material.vertexColors = false;
          o.material.alphaTest = k === "G4" ? 0 : 0.28;
          o.material.transparent = false;
        }
        if (o.material.map) {
          o.material.color.set(0xffffff);
          o.material.emissive?.set(0x000000);
        } else if (!o.material.transparent) o.material.color.set(0xc6d3e6);
        meshes.push(o);
      }
    });
    if (
      rigs[k] &&
      [...rigs[k][0].split(" ").map(bone), ...limbs("L"), ...limbs("R")].some(
        (x) => !x,
      )
    )
      console.warn("Missing joints", k, Object.keys(bones));
    const baseRotation = model.quaternion.clone();
    if (id === "F2") {
      const rib = model.getObjectByName("Ribcage");
      rib.base = rib.position.clone();
    }
    function limbs(side) {
      return rigs[id][1]
        .replaceAll("$", side)
        .replaceAll("%", side === "L" ? "Left" : "Right")
        .split(" ")
        .map(bone);
    }

    function pose(p) {
      if (id === "F2") {
        const rib = model.getObjectByName("Ribcage");
        rib.quaternion.copy(rot(p.bend, p.turn, p.lean));
        rib.position
          .copy(rib.base)
          .add(new V(0, 105, 0).applyQuaternion(rib.quaternion))
          .sub(new V(0, 105, 0));
      }
      if (id === "G1") meshes.forEach((m, i) => (m.visible = i === p.variant));
      for (const b of Object.values(bones)) b.quaternion.copy(b.rest);
      const adjust = (b, q) => {
        if (b)
          b.quaternion
            .copy(b.basis)
            .invert()
            .multiply(q)
            .multiply(b.basis)
            .multiply(b.rest);
      };
      if (p && p.t !== 6 && rigged(id)) {
        const rig = rigs[id];
        if (rig) {
          const [waist, chest, neck, head] = rig[0].split(" ").map(bone);
          for (const [b, f] of [
            [waist, 0.48],
            [chest, 0.52],
          ])
            adjust(b, rot(p.bend * f, p.turn * f, p.lean * f));
          adjust(neck, rot(p.nod * 0.35, p.look * 0.35, p.tilt * 0.35));
          adjust(head, rot(p.nod * 0.65, p.look * 0.65, p.tilt * 0.65));
        }
        for (const [i, side] of ["L", "R"].entries()) {
          const s = i ? -1 : 1,
            [open, swing, flex, hip, knee, spread, wrist, ankle, inward] =
              p.sides[i];
          if (id === "G4") {
            adjust(
              bone("Leg_Foot." + side),
              rot(ankle * 0.68, wrist * 0.4, wrist * 0.24),
            );
            for (let j = 1; j <= 5; j++)
              adjust(
                bone("Leg_Toe_" + j + "." + side),
                rot(wrist * 0.55 * (1 - j * 0.07)),
              );
            continue;
          }
          const [upper, lower, hand, thigh, shin, foot] = limbs(side);
          const a = s * rig[2],
            limit = id.startsWith("P") ? 0.62 : 1;
          adjust(
            upper,
            rot(0, -s * inward)
              .multiply(rot(-swing))
              .multiply(rot(0, 0, s * open - a)),
          );
          adjust(
            lower,
            rot(0, 0, a)
              .multiply(rot(-flex))
              .multiply(rot(0, 0, -a)),
          );
          adjust(hand, rot(wrist, 0, wrist * 0.4));
          const shoulder = {
            A1: "shoulder." + side,
            E1: "J_Bip_" + side + "_Shoulder",
            T4: "mixamorig" + (i ? "Right" : "Left") + "Shoulder",
            P1: "肩." + side,
            P2: (i ? "Right" : "Left") + "_shoulder",
          }[id];
          adjust(
            bone(shoulder),
            rot(0, -s * swing * 0.08, s * clamp((open - 52) * 0.125, -3, 13)),
          );

          adjust(thigh, rot(-hip * limit, 0, s * spread));
          adjust(shin, rot(knee * limit));
          adjust(foot, rot(clamp((hip - knee) * limit + ankle * 0.4, -40, 33)));
        }
      }
      model.quaternion.copy(baseRotation);
      model.updateMatrixWorld(true);
      if (rigs[id] && [1, 3, 5, 7, 11, 14, 15, 19, 20, 24].includes(p.t)) {
        // Tilt the pelvis just enough to bring both support ankles to a common level.
        const delta = world(limbs("L")[5]).sub(world(limbs("R")[5]));
        model.quaternion.premultiply(
          rot(0, 0, clamp(-Math.atan2(delta.y, delta.x) / rad, -10, 10)),
        );
        model.updateMatrixWorld(true);
      }
      // Sample deformed vertices once per pose. Camera movements reuse this cloud.
      points = [];
      for (const m of meshes) {
        if (!m.visible) continue;
        const n = m.geometry.attributes.position.count,
          step = Math.max(1, Math.floor(n / 7000));
        for (let i = 0; i < n; i += step)
          points.push(
            m.getVertexPosition(i, new V()).applyMatrix4(m.matrixWorld),
          );
      }
      const box = new T.Box3().setFromPoints(points);
      center = box.getCenter(new V());
      height = box.getSize(new V()).y;
    }
    function camera(cam, state, framing, w, h) {
      cam.aspect = w / h;
      cam.fov = state.fov;
      cam.quaternion.copy(rot(-state.pitch, state.yaw, state.roll));
      const target = center.clone(),
        inv = cam.quaternion.clone().invert(),
        tmp = new V();
      const tan = Math.tan((cam.fov * rad) / 2),
        focus = framing;
      let framed = points;
      if (state.near && rigs[id] && !focus) {
        const [pelvis, , neck] = rigs[id][0].split(" ").map(bone);
        const tip = world(
          limbs(state.pose.side === 1 ? "L" : "R")[
            state.near === "hand" ? 2 : 5
          ],
        );
        const aim = tip
          .clone()
          .sub(
            world(pelvis).lerp(
              world(neck),
              state.near === "hand" ? 0.68 : 0.18,
            ),
          )
          .normalize();
        const pitch = Math.asin(clamp(aim.y, -1, 1)) / rad + state.pitch;
        const yaw = Math.atan2(aim.x, aim.z) / rad + state.yaw;
        cam.quaternion.copy(rot(-pitch, yaw, state.roll));
        inv.copy(cam.quaternion).invert();
        if (state.near === "hand") {
          const waist = world(pelvis),
            top = world(neck);
          const axis = top.clone().sub(waist).normalize();
          const cutoff = waist.dot(axis);
          const upperBody = points.filter((pt) => pt.dot(axis) >= cutoff);
          if (upperBody.length) framed = upperBody;
          target.copy(top).lerp(tip, 0.55);
        } else target.lerp(tip, 0.53);
      }
      let dist = 0,
        handDepth = 0;
      if (focus && rigs[id]) {
        const [waist, , neck, head] = rigs[id][0].split(" ").map(bone);
        const unit = world(head).distanceTo(world(waist)) * 3.4;
        if (focus === 1) target.copy(world(neck)).lerp(world(head), 0.68);
        if (focus === 2) target.copy(world(waist)).lerp(world(neck), 0.38);
        if (focus >= 3) {
          const [, elbow, wrist] = limbs(focus === 3 ? "L" : "R");
          target.copy(world(wrist)).lerp(world(elbow), -0.22);
          handDepth = unit * 0.115;
        }
        dist =
          (unit * [0, 0.23, 0.32, 0.105, 0.105][focus]) /
            (tan * Math.min(cam.aspect, 1)) +
          unit * 0.08;
      } else if (focus) {
        target.y += height * (focus === 1 ? 0.36 : 0.16);
        dist =
          (height * (focus === 1 ? 0.25 : 0.32)) /
            (tan * Math.min(cam.aspect, 1)) +
          height * 0.09;
      } else {
        for (const p of framed) {
          tmp.copy(p).sub(target).applyQuaternion(inv);
          dist = Math.max(
            dist,
            tmp.z +
              ((state.near ? 1.09 : 1.14) *
                Math.max(Math.abs(tmp.x) / cam.aspect, Math.abs(tmp.y))) /
                tan,
          );
        }
      }
      // Recenter the perspective silhouette after projection. A near hand can
      // otherwise force almost the entire body into one corner.
      cam.clearViewOffset();
      if (!focus && state.fov >= 60) {
        const extents = (d) => {
          let x0 = Infinity,
            x1 = -Infinity,
            y0 = Infinity,
            y1 = -Infinity;
          for (const point of framed) {
            tmp.copy(point).sub(target).applyQuaternion(inv);
            const depth = (d - tmp.z) * tan;
            if (depth <= 0) return null;
            const x = tmp.x / (cam.aspect * depth),
              y = tmp.y / depth;
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
          }
          return {
            x: (x1 + x0) / 2,
            y: (y1 + y0) / 2,
            span: Math.max(x1 - x0, y1 - y0),
          };
        };
        let lo = 0,
          hi = dist;
        for (let n = 0; n < 8; n++) {
          const mid = (lo + hi) / 2,
            bb = extents(mid);
          if (!bb || bb.span > 1.77) lo = mid;
          else hi = mid;
        }
        dist = hi;
        const bounds = extents(hi);
        if (bounds)
          cam.setViewOffset(
            w,
            h,
            (bounds.x * w) / 2,
            (-bounds.y * h) / 2,
            w,
            h,
          );
      }
      if (id === "F2") dist *= 1.16;
      dist /= state.zoom;
      // Clip foreground body parts when studying a wrist from the far side.
      cam.near = handDepth
        ? Math.max(dist / 1000, dist - handDepth)
        : dist / 1000;
      cam.far = handDepth ? dist + handDepth : dist * 100 + height;
      cam.updateProjectionMatrix();
      cam.position
        .set(
          state.dx * dist * tan * 2 * cam.aspect,
          state.dy * dist * tan * 2,
          dist,
        )
        .applyQuaternion(cam.quaternion)
        .add(target);
    }
    return { id, model, meshes, bones, bone, world, limbs, pose, camera };
  }

  function generate() {
    const p = Study.pose(rigs[id] ? action.selectedIndex : 0, state.pose?.t);
    if (id === "F2") {
      p.turn = rand(-48, 48);
      p.bend = rand(-22, 28);
      p.lean = rand(-22, 22);
    }
    return p;
  }
  function applyPose() {
    const p = state.pose;
    figure.pose(p);
    if (anatomy) {
      $("twist3").value = p.turn;
      $("ribBend").value = p.bend;
      $("ribLean").value = p.lean;
    }
    $("status3").textContent =
      id === "F2"
        ? "扭转 " +
          Math.round(p.turn) +
          "°　俯仰 " +
          Math.round(p.bend) +
          "°　侧倾 " +
          Math.round(p.lean) +
          "°"
        : id === "G1"
          ? "体块 " + (p.variant + 1) + " / 7"
          : rigged(id)
            ? id === "G4" && p.t !== 6
              ? "踝趾屈伸"
              : action.options[p.t].text
            : "静态参考 · 可旋转观察";
    schedule();
  }
  function angle() {
    let v = view.selectedIndex;
    if ((v === 6 || v === 7) && !rigs[id]) view.selectedIndex = v = 0;
    state.near = null;
    if (v === 6 || v === 7) {
      const t = v === 6 ? 17 : 18;
      crop.selectedIndex = 0;
      if (state.pose?.t !== t) {
        action.selectedIndex = t;
        state.pose = generate();
        applyPose();
      }
      state.near = v === 6 ? "hand" : "foot";
      Object.assign(state, {
        yaw: sign() * rand(8, 24),
        pitch: rand(-9, 14),
        roll: rand(-26, 26),
        fov: Math.round(rand(81, 106)),
      });
      clean();
      schedule();
      return;
    }
    const s = sign(),
      extreme = v === 4 || v >= 8;
    state.yaw =
      v === 5
        ? ((Math.round(state.yaw / 90) + 1) * 90) % 360
        : (state.yaw + rand(58, 302)) % 360;
    state.pitch = [
      rand(-74, 78),
      rand(-10, 10),
      rand(27, 83),
      rand(-78, -24),
      s * rand(36, 85),
      0,
      0,
      0,
      rand(76, 89),
      rand(-88, -69),
    ][v];
    state.roll = v === 5 ? 0 : rand(-1, 1) * (extreme ? 48 : v === 1 ? 6 : 25);
    state.fov = Math.round(
      extreme ? rand(84, 116) : v === 5 ? 12 : rand(19, 66),
    );
    clean();
    schedule();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function render() {
    frame = 0;
    if (
      !model ||
      !figure ||
      !ref.clientWidth ||
      !ref.clientHeight ||
      !ref.width ||
      !ref.height
    )
      return;
    const w = ref.clientWidth,
      h = ref.clientHeight;
    figure.camera(cam, state, crop.selectedIndex, w, h);
    renderer.render(scene, cam);
    atelier.sync();
    ref.style.transform = state.flip ? "scaleX(-1)" : "";
    $("flip").classList.toggle("active", state.flip);
    $("fov").value = state.fov;
    $("lens").value = state.fov + "°";
    $("angles").textContent =
      (state.near ? "偏转 " : "水平 ") +
      Math.round(state.near ? state.yaw : ((state.yaw % 360) + 360) % 360) +
      "°　俯仰 " +
      Math.round(state.pitch) +
      "°　倾斜 " +
      Math.round(state.roll) +
      "°";
    const c = ghost.getContext("2d");
    c.clearRect(0, 0, ghost.width, ghost.height);
    c.save();
    if (state.flip) {
      c.translate(ghost.width, 0);
      c.scale(-1, 1);
    }
    c.drawImage(ref, 0, 0, ghost.width, ghost.height);
    c.restore();
    const layer = $("joints"),
      ctx = layer.getContext("2d");
    ctx.clearRect(0, 0, layer.width, layer.height);
    if ($("structure").classList.contains("active"))
      drawStructure(figure, cam, layer, state.flip);
    if (rigs[id] && $("guide").classList.contains("active")) {
      const { bone, limbs, world } = figure;

      const [waist, chest, neck, head] = rigs[id][0].split(" ").map(bone);
      const l = limbs("L"),
        r = limbs("R");
      const drawChain = (color, ...chain) => {
        ctx.lineWidth = layer.width * 0.005;
        ctx.strokeStyle = color;
        ctx.fillStyle = "#fff";
        ctx.lineCap = "round";
        let last;
        for (const joint of chain) {
          const p = world(joint).project(cam);
          if (Math.abs(p.z) > 1) {
            last = null;
            continue;
          }
          const x = ((1 + p.x * (state.flip ? -1 : 1)) * layer.width) / 2,
            y = ((1 - p.y) * layer.height) / 2;
          if (last) {
            ctx.beginPath();
            ctx.moveTo(...last);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(x, y, layer.width * 0.006, 0, 7);
          ctx.fill();
          ctx.stroke();
          last = [x, y];
        }
      };
      drawChain("#176ebf", head, neck, chest, waist);
      drawChain("#ec6646", l[2], l[1], l[0], r[0], r[1], r[2]);
      drawChain("#03887b", l[5], l[4], l[3], r[3], r[4], r[5]);
    }
  }
  function materials() {
    meshes.forEach((m) => (m.material = [m.original, clay, sil][style]));
    Array.from($("styles").children).forEach((b, i) =>
      b.classList.toggle("active", i === style),
    );
    schedule();
  }
  function dispose(root) {
    if (!root) return;
    const seen = new Set();
    root.traverse((m) => {
      if (m.isMesh) {
        m.geometry.dispose();
        m.skeleton?.dispose();
        const mat = m.original || m.material;
        for (const t of Object.values(mat))
          if (t?.isTexture && !seen.has(t)) {
            seen.add(t);
            t.dispose();
            t.image?.close?.();
          }
        mat.dispose();
      }
    });
    root.parent?.remove(root);
  }
  async function load(k, prev) {
    const token = ++request;
    $("pose").disabled = $("mix").disabled = true;
    $("loading").hidden = false;
    $("loading").onclick = null;
    $("loading").style.pointerEvents = "none";
    $("loading").textContent = "正在载入 " + labels[k] + "…";
    try {
      const g = await asset(k);
      if (token !== request) {
        dispose(g.scene);
        return;
      }
      dispose(model);
      model = g.scene;
      scene.add(model);
      id = k;
      pick.value = k;
      figure = prepare(k, model);
      meshes = figure.meshes;
      const [link, by, title] = credits[k];
      $("source").href = link;
      $("source").textContent = title + " · " + by;
      let lic = k === "P3" ? "by-nc" : "by";
      $("license").href =
        k === "S3"
          ? link
          : "https://creativecommons.org/licenses/" + lic + "/4.0/";
      $("license").textContent =
        k === "S3" ? "Free Standard" : "CC " + lic.toUpperCase() + " 4.0";
      $("bones").textContent = rigged(k)
        ? Object.keys(figure.bones).length + " 根骨骼"
        : "静态";
      $("pose").disabled = !rigged(k) && !["F2", "G1"].includes(k);
      $("pose").textContent =
        k === "F2" ? "换扭转　P" : k === "G1" ? "换体块　P" : "随机动作　P";
      $("pose").hidden = $("pose").disabled;
      $("mix").disabled = false;
      $("mix").hidden = $("pose").disabled;
      action.hidden = !rigs[k];
      $("twisting").hidden = k !== "F2";
      $("guide").disabled = !rigs[k];
      $("structure").disabled = !rigs[k] && !anatomy;
      $("guideMenu").hidden = true;
      view.options[6].disabled = view.options[7].disabled = !rigs[k];
      if (!rigs[k] && [6, 7].includes(view.selectedIndex))
        view.selectedIndex = 0;
      crop.disabled = !rigs[k] && !["A3", "F1", "P3"].includes(k);
      crop.options[3].disabled = crop.options[4].disabled =
        !rigs[k] || k === "T4";
      crop.selectedIndex = prev?.crop ?? defaultCrop(k);
      if (prev) {
        state = prev.state;
        style = prev.style;
        action.selectedIndex = prev.action;
        view.selectedIndex = prev.view;
      } else {
        state.pose = generate();
        angle();
        style = meshes.some((m) => m.material.map) ? 0 : 1;
      }
      $("styles").firstElementChild.disabled = !meshes.some(
        (m) => m.original.map,
      );
      materials();
      applyPose();
      $("loading").hidden = true;
    } catch (e) {
      console.error(e);
      if (token === request) {
        $("loading").textContent = "载入失败，点此重试";
        $("loading").style.pointerEvents = "auto";
        $("loading").onclick = () => load(k, prev);
      }
    }
  }
  pick.onchange = () => {
    remember();
    load(pick.value);
  };
  $("again").disabled = true;
  $("again").onclick = () => {
    const prev = history.pop();
    if (prev) {
      if (!anatomy) category(prev.group, prev.id);
      load(prev.id, prev);
    }
    $("again").disabled = !history.length;
  };
  $("angle").onclick = view.onchange = () => {
    remember();
    angle();
  };
  $("pose").onclick = action.onchange = (event) => {
    if (!model || !$("loading").hidden) return;
    remember();
    if (state.near) {
      state.near = null;
      view.selectedIndex = 0;
    }
    if (event.currentTarget !== action) action.selectedIndex = 0;
    const last = state.pose;
    state.pose = generate();
    if (id === "G1" && last.variant === state.pose.variant)
      state.pose.variant = (last.variant + 1) % 7;
    clean();
    applyPose();
  };
  $("mix").onclick = () => {
    if (!model || !$("loading").hidden) return;
    remember();
    action.selectedIndex = 0;
    view.selectedIndex = 0;
    angle();
    const last = state.pose;
    state.pose = generate();
    if (id === "G1" && last.variant === state.pose.variant)
      state.pose.variant = (last.variant + 1) % 7;
    applyPose();
  };
  $("reset").onclick = () => {
    remember();
    clean();
    Object.assign(state, {
      near: null,
      yaw: 0,
      pitch: 0,
      roll: 0,
      flip: false,
      fov: 32,
    });
    crop.selectedIndex = 0;
    schedule();
  };
  $("flip").onclick = () => {
    state.flip = !state.flip;
    schedule();
  };
  $("light").onclick = () => {
    const a = rand(0, 6.28);
    sun.position.set(Math.sin(a) * 5, rand(-2, 7), Math.cos(a) * 5);
    schedule();
  };
  $("fov").oninput = (e) => {
    state.fov = +e.target.value;
    schedule();
  };
  crop.onchange = () => {
    clean();
    schedule();
  };
  Array.from($("styles").children).forEach(
    (b, i) =>
      (b.onclick = () => {
        if (model) {
          style = i;
          materials();
        }
      }),
  );
  let drag;
  ref.oncontextmenu = (e) => e.preventDefault();
  ref.onpointerdown = (e) => {
    remember();
    ref.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, e.button];
  };
  ref.onlostpointercapture = () => (drag = null);
  ref.onpointermove = (e) => {
    if (!drag) return;
    const x = (e.clientX - drag[0]) * (state.flip ? -1 : 1),
      y = e.clientY - drag[1];
    if (drag[2] === 2) {
      state.dx -= x / ref.clientWidth;
      state.dy += y / ref.clientHeight;
    } else if (e.shiftKey) state.roll += x * 0.45;
    else {
      state.yaw -= x * 0.42;
      state.pitch = clamp(state.pitch + y * 0.42, -89, 89);
    }
    drag[0] = e.clientX;
    drag[1] = e.clientY;
    schedule();
  };
  ref.onwheel = (e) => {
    e.preventDefault();
    state.zoom = clamp(state.zoom * Math.exp(-e.deltaY * 0.001), 0.33, 10);
    schedule();
  };
  let lines = [],
    undo = [],
    redo = [],
    current,
    erasing = false;
  let serial = 0;
  function push() {
    undo.push(lines);
    if (undo.length > 60) undo.shift();
    redo = [];
  }
  function paint() {
    const c = paper.getContext("2d"),
      d = Math.min(paper.width, paper.height);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, paper.width, paper.height);
    c.translate(paper.width / 2, paper.height / 2);
    c.scale(d, d);
    c.lineJoin = c.lineCap = "round";
    for (const l of lines) {
      c.strokeStyle = c.fillStyle = l.color || "#172b42";
      const ps = l.ps;
      if (ps.length === 1) {
        c.beginPath();
        c.arc(...ps[0].slice(0, 2), l.width / 2, 0, 7);
        c.fill();
      }
      for (let i = 1; i < ps.length; i++) {
        c.lineWidth = l.width * (l.pressure ? 0.32 + ps[i][2] * 1.3 : 1);
        c.beginPath();
        c.moveTo(ps[i - 1][0], ps[i - 1][1]);
        c.lineTo(ps[i][0], ps[i][1]);
        c.stroke();
      }
    }
    atelier.update();
    $("back").disabled = !undo.length;
    $("redoInk").disabled = !redo.length;
  }
  function tool(r) {
    erasing = r;
    $("pencil").classList.toggle("active", !r);
    $("rub").classList.toggle("active", r);
    paper.style.cursor = r ? "cell" : "crosshair";
  }
  $("pencil").onclick = () => tool(false);
  $("rub").onclick = () => tool(true);
  $("back").onclick = () => {
    if (undo.length) {
      atelier.changed();
      redo.push(lines);
      lines = undo.pop();
      paint();
    }
  };
  $("redoInk").onclick = () => {
    if (redo.length) {
      atelier.changed();
      undo.push(lines);
      lines = redo.pop();
      paint();
    }
  };
  $("clearInk").onclick = () => {
    if (lines.length) {
      atelier.changed();
      push();
      lines = [];
      paint();
    }
  };
  function sample(e) {
    const b = paper.getBoundingClientRect(),
      d = Math.min(b.width, b.height),
      p = [
        (e.clientX - b.left - b.width / 2) / d,
        (e.clientY - b.top - b.height / 2) / d,
        e.pressure || 0.5,
      ];
    if (current.erase) {
      lines = Brush.erase(lines, 0, current.last || p, p, d);
      current.last = p;
    } else Brush.append(current, p, d);
  }
  paper.onpointerdown = (e) => {
    if (
      (photos && !$("loading").hidden) ||
      current ||
      e.pointerType === "touch" ||
      (e.button !== 0 && e.button !== 5)
    )
      return;
    if (!erasing && e.button !== 5 && !atelier.allow()) return;
    atelier.changed();
    paper.setPointerCapture(e.pointerId);
    push();
    current = {
      ...atelier.ink(),
      serial: ++serial,
      pointer: e.pointerId,
      i: 0,
      ps: [],
      pressure: Brush.options.pressure && e.pointerType === "pen",
      width:
        +$("width").value / Math.min(paper.clientWidth, paper.clientHeight),
      erase: erasing || e.button === 5,
    };
    if (!current.erase) lines = lines.concat(current);
    sample(e);
    paint();
  };
  paper.onpointermove = (e) => {
    if (current?.pointer === e.pointerId) {
      const samples = e.getCoalescedEvents?.();
      for (const p of samples?.length ? samples : [e]) sample(p);
      paint();
    }
  };
  paper.onlostpointercapture = () => {
    if (current && !current.erase && current.ps.length === 1)
      current.ps.push([...current.ps[0]]);
    if (current && !current.erase) atelier.done(current);
    current = null;
    paint();
  };
  $("alpha").oninput = () => {
    ghost.style.zIndex = "";
    ghost.style.opacity = $("alpha").value / 100;
    $("percent").value = $("alpha").value + "%";
  };
  $("compare").onpointerdown = (e) => {
    e.target.setPointerCapture(e.pointerId);
    ghost.style.zIndex = "1";
    ghost.style.opacity = 0.62;
  };
  $("compare").onlostpointercapture = $("alpha").oninput;
  $("saveInk").onclick = () => {
    const c = document.createElement("canvas"),
      g = c.getContext("2d");
    c.width = paper.width;
    c.height = paper.height;
    g.fillStyle = "white";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(paper, 0, 0);
    const a = document.createElement("a");
    a.download = "形准-" + id + "-速写.png";
    a.href = c.toDataURL();
    a.click();
  };
  document.addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]") || atelier.key(e)) return;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
      if (
        e.key.toLowerCase() === "f" ||
        (e.key === "Escape" && document.body.classList.contains("focusView"))
      ) {
        $("referenceOnly").click();
        return;
      }
      if (e.key.toLowerCase() === "w" && !anatomy) {
        $("wallOpen").click();
        return;
      }
    }
    if (e.repeat || (e.target.tagName === "INPUT" && e.key === " ")) return;
    const key = e.key.toLowerCase(),
      cmd = e.ctrlKey || e.metaKey;
    const button = cmd
      ? key === "z"
        ? e.shiftKey
          ? "redoInk"
          : "back"
        : key === "y"
          ? "redoInk"
          : null
      : {
          n: "drawModel",
          " ": "mix",
          r: "angle",
          p: "pose",
          b: "pencil",
          e: "rub",
        }[key];
    if (photos) {
      if ($("gallery").open || current) return;
      if (!cmd && !e.altKey && e.target.tagName !== "SELECT") {
        const control = {
          " ": "shufflePhoto",
          n: "shufflePhoto",
          g: "openGallery",
          arrowleft: "prevPhoto",
          arrowright: "nextPhoto",
          m: "photoFlip",
        }[key];
        if (control) {
          e.preventDefault();
          $(control).click();
          return;
        }
      }
      if (!["back", "redoInk", "pencil", "rub"].includes(button)) return;
    }
    if (button) {
      e.preventDefault();
      $(button).click();
    }
  });
  new ResizeObserver(() => {
    if (!$("stage3").clientWidth || !$("stage3").clientHeight) return;
    const r = Math.min(devicePixelRatio, 2);
    renderer?.setPixelRatio(r);
    renderer?.setSize(ref.clientWidth, ref.clientHeight, false);
    for (const c of [ghost, paper, $("joints")]) {
      const base = c === $("joints") ? ref : paper;
      if (!base.clientWidth || !base.clientHeight) continue;
      c.width = base.clientWidth * r;
      c.height = base.clientHeight * r;
    }
    paint();
    if (photos) gallery?.resize();
    else schedule();
  }).observe($("stage3"));
  $("guide").onclick = () => {
    $("guide").classList.toggle("active");
    schedule();
  };
  $("referenceOnly").onclick = () => {
    const on = document.body.classList.toggle("focusView");
    $("referenceOnly").textContent = on ? "返回画板　F" : "纯参考　F";
    $("referenceOnly").setAttribute("aria-pressed", String(on));
  };
  $("structure").onclick = () => {
    const menu = $("guideMenu");
    menu.hidden = !menu.hidden;
    $("structure").setAttribute("aria-expanded", String(!menu.hidden));
    if (!menu.hidden) {
      $("structure").classList.add("active");
      if (!menu.querySelector("input:checked"))
        menu.querySelector("input").checked = true;
    }
    schedule();
  };
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest("#structure,#guideMenu")) {
      $("guideMenu").hidden = true;
      $("structure").setAttribute("aria-expanded", "false");
    }
  });
  $("guideMenu").oninput = () => {
    $("structure").classList.toggle(
      "active",
      !!$("guideMenu").querySelector("input:checked"),
    );
    schedule();
  };
  $("hideGuides").onclick = () => {
    $("structure").classList.remove("active");
    $("guide").classList.remove("active");
    $("guideMenu").hidden = true;
    $("structure").setAttribute("aria-expanded", "false");
    schedule();
  };
  for (const [key, control] of [
    ["bend", "ribBend"],
    ["lean", "ribLean"],
  ]) {
    $(control).oninput = () => {
      if (anatomy && state.pose) {
        state.pose[key] = +$(control).value;
        applyPose();
      }
    };
  }
  $("twist3").oninput = (e) => {
    if (id === "F2" && state.pose) {
      state.pose.turn = +e.target.value;
      applyPose();
    }
  };
  const drawings = new Map();
  function changePaper(next) {
    if (id) drawings.set(id, { lines, undo, redo });
    id = next;
    ({ lines, undo, redo } = drawings.get(next) || {
      lines: [],
      undo: [],
      redo: [],
    });
    paint();
  }
  function drawStructure(figure, cam, layer, flip) {
    if (!rigs[id] && !anatomy) return;
    const enabled = Array.from(
      $("guideMenu").querySelectorAll("input:checked"),
      (x) => x.value,
    );
    structureLines(
      figure,
      rigs[id],
      cam,
      layer,
      flip,
      enabled,
      +$("lineStrength").value / 100,
    );
  }
  function projectedPoints() {
    if (!figure || photos || (!rigs[id] && !anatomy)) return [];
    const { world, limbs, model } = figure;
    const w = paper.clientWidth,
      h = paper.clientHeight,
      d = Math.min(w, h);
    const result = [];
    function add(name, v, kind = "torso") {
      const p = v.clone().project(cam);
      if (Math.abs(p.z) <= 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && d)
        result.push({
          name,
          kind,
          pos: [
            ((state.flip ? -1 : 1) * p.x * w) / (2 * d),
            (-p.y * h) / (2 * d),
          ],
        });
    }
    if (anatomy) {
      add("胸腔", world(model.getObjectByName("Ribcage")));
      add("骨盆", world(model.getObjectByName("Pelvis")));
    } else {
      const l = limbs("L").map(world),
        r = limbs("R").map(world);
      const hips = l[3].clone().lerp(r[3], 0.5);
      add("胸腔", l[0].clone().lerp(r[0], 0.5).lerp(hips, 0.29));
      add("骨盆", hips);
      for (const [label, side] of [
        ["左", l],
        ["右", r],
      ])
        ["肩", "肘", "腕"].forEach((part, i) =>
          add(label + part, side[i], "arm"),
        );
    }
    return result;
  }
  const atelier = createAtelier({
    $,
    photos,
    getLines: () => lines,
    project: projectedPoints,
    ready: () => $("loading").hidden,
    paintPlan(key) {
      if (!anatomy && !photos) {
        view.selectedIndex = 1;
        crop.selectedIndex = 0;
        Object.assign(state, {
          yaw: 22,
          pitch: 7,
          roll: 0,
          near: null,
          fov: 38,
        });
        clean();
        if (key === "shape") $("styles").children[2].click();
        if (key === "arm") {
          action.selectedIndex = 3;
          state.pose = generate();
          applyPose();
        }
        schedule();
      }
    },
  });
  async function start() {
    if (anatomy) {
      document.body.classList.add("anatomyRoom");
      if (window.parent !== window) document.body.classList.add("inside");
      document.title = "人体结构 · 胸腔与骨盆";
      $("roomName").textContent = "人体结构";
      $("total").textContent = "F2 胸腔与骨盆";
      $("importLocal").hidden = true;
      $("bendControl").hidden = $("leanControl").hidden = false;
      $("structure").classList.add("active");
      $("guide").hidden = true;
      $("pose").textContent = "换扭转　P";
      $("bones").hidden = true;
      $("tips").textContent = "红线为胸腔，绿线为骨盆　拖动转面，滚轮缩放";
      $("mix").textContent = "扭转＋角度　空格";
      $("sourceNote").textContent = "人体结构 · F2";
      if (window.parent !== window) {
        const heading = document.createElement("b");
        heading.textContent = "胸腔与骨盆";
        document.querySelector("header").prepend(heading);
      }
      await load("F2");
      return;
    }
    if (photos)
      gallery = createPhotoGallery({ $, ghost, changePaper, personal });

    try {
      await personal.open();
    } catch {
      $("tips").textContent = "个人模型未载入，请联网后重新打开个人入口文件";
    }
    function practice(item) {
      if (photos) {
        $("photoList").value = item.id;
        $("photoList").dispatchEvent(new Event("change"));
      } else {
        remember();
        category(item.group, item.id);
        load(item.id, structuredClone(item));
      }
    }
    let wall;
    $("wallOpen").onclick = () => {
      wall ??= createWall({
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
      });
      wall.open();
    };

    if (photos) return gallery.start();
    if (window.packed) {
      const a = document.createElement("a");
      a.href = "?anatomy";
      a.target = "_blank";
      a.textContent = "人体结构";
      a.style.color = "#86e6d5";
      $("total").after(a);
    }
    $("switchRoom").hidden = !personal.available();
    category(0, personal.launch ? "P2" : "T4");
    await load(pick.value);
    if (new URLSearchParams(location.search).has("wall")) $("wallOpen").click();
  }
  start().then(() => requestAnimationFrame(() => atelier.start()));
})();
