// All poses are [yaw, pitch, roll] in radians. Compare their projections:
// different rotations of symmetric solids can give exactly the same exercise.
const Views = (() => {
  const rad = Math.PI / 180;
  const range = (lo, hi) => lo + Math.random() * (hi - lo);
  function shuffled(count) {
    const bins = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bins[i], bins[j]] = [bins[j], bins[i]];
    }
    return bins;
  }
  function gradient(n, lesson, renew) {
    const xShift = renew ? range(-19, 19) : 0;
    const yShift = renew ? range(-18, 18) : 0;
    const tilt = renew ? range(-32, 32) : 0;
    return Array.from({ length: n * n }, (_, i) => {
      const u = n === 1 ? 0.5 : (i % n) / (n - 1),
        v = n === 1 ? 0.5 : Math.floor(i / n) / (n - 1);
      let yaw = 9 + 59 * u + xShift,
        pitch = (n === 1 ? 22 : 47 - 63 * v) + yShift,
        roll = tilt;
      if ([1, 3, 17, 18].includes(lesson)) roll += 80 * (u - 0.5);
      if (lesson === 5 || lesson === 6) roll += 40 * (v - 0.5);
      if ([7, 10, 11, 12].includes(lesson)) yaw = -49 + 98 * u + xShift * 0.6;
      if (lesson === 8) pitch = 7 + 53 * v + yShift * 0.35;
      if (lesson === 16 || lesson === 17 || lesson === 19) pitch *= 0.77;
      const pose = [yaw * rad, pitch * rad, roll * rad];
      if (lesson === 12) pose.push((u < 0.5 ? -1 : 1) * (0.27 + 0.52 * v));
      return pose;
    });
  }
  function candidate(lesson, camera, vertical, lean) {
    let yaw = range(-180, 180);
    // Keep the front of the head and the cut on the block in view.
    if (lesson === 2) yaw = range(-30, 118);
    if ([7, 10, 11, 12].includes(lesson)) yaw = range(-67, 67);
    if (lesson === 13) yaw = range(-72, 56);
    if (lesson === 5) yaw = range(-88, 88);
    const limit = [10, 11, 12].includes(lesson)
      ? 43
      : lesson === 7
        ? 53
        : lesson === 4
          ? 57
          : 74;
    let pitch = (2 * vertical - 1) * limit;
    if (camera === 1 || camera === 2)
      pitch = (camera === 1 ? 1 : -1) * (18 + vertical * (limit - 18));
    // Avoid a nearly edge-on plane or a collapsed cylinder end.
    if ([1, 3, 17, 18].includes(lesson) && camera !== 1 && camera !== 2)
      pitch =
        (pitch < 0 ? -1 : 1) * (16 + (Math.abs(pitch) * (limit - 16)) / limit);
    if (lesson === 8) pitch = (camera === 2 ? -1 : 1) * (4 + vertical * 65);
    let roll = (2 * lean - 1) * ([10, 4, 11, 12].includes(lesson) ? 47 : 82);
    if (camera === 3)
      roll = (lean < 0.5 ? -1 : 1) * (28 + Math.abs(2 * lean - 1) * 58);
    if (lesson === 6 || lesson === 8) {
      // For these drills the geometry adds yaw - 0.6 to the stroke direction.
      yaw = 0.6 / rad;
      if (camera !== 3) roll = 180 * lean - 90;
    }
    if ([1, 3, 17, 18].includes(lesson)) yaw = 0;
    if (lesson === 16 || lesson === 17 || lesson === 19) pitch *= 0.77;
    const pose = [yaw * rad, pitch * rad, roll * rad];
    if (lesson === 12)
      pose.push((Math.random() < 0.5 ? -1 : 1) * range(0.28, 0.83));
    return pose;
  }
  function signature(pose, lesson, wire) {
    if (lesson === 6) return { axis: pose[0] - 0.6 + pose[2] };
    const { edges } = scene(pose, lesson, wire, 32);
    const pixels = new Uint8Array(20 * 20),
      occupied = [];
    for (const [[x, y], [u, v], visible] of edges) {
      const steps = Math.ceil(Math.hypot(u - x, v - y) * 44) || 1;
      for (let j = 0; j <= steps; j++) {
        const col = Math.round(9.5 + 25 * (x + ((u - x) * j) / steps));
        const row = Math.round(9.5 + 25 * (y + ((v - y) * j) / steps));
        const index = 20 * row + col;
        if (!pixels[index]) occupied.push(index);
        pixels[index] |= visible ? 2 : 1;
      }
    }
    return { pixels, occupied };
  }
  function difference(a, b) {
    if (a.axis !== undefined) return Math.abs(Math.sin(a.axis - b.axis));
    let common = 0;
    for (const k of a.occupied) {
      if (b.pixels[k]) common += a.pixels[k] & b.pixels[k] ? 1 : 0.6;
    }
    return 1 - (2 * common) / (a.occupied.length + b.occupied.length);
  }
  function choose(
    lesson,
    camera,
    wire,
    others,
    history,
    band = 0,
    slant = 0,
    count = 1,
  ) {
    let best,
      top = -Infinity;
    for (let j = 0; j < 10; j++) {
      const pose = candidate(
        lesson,
        camera,
        (band + Math.random()) / count,
        (slant + Math.random()) / count,
      );
      const mark = signature(pose, lesson, wire);
      let separation = 1;
      for (const old of others)
        separation = Math.min(separation, difference(mark, old));
      for (const old of history)
        separation = Math.min(separation, difference(mark, old));
      // Vary the selection among strong candidates rather than converging on extremes.
      const merit = Math.min(separation, 0.63) + Math.random() * 0.04;
      if (merit > top) {
        top = merit;
        best = { pose, mark };
      }
    }
    return best;
  }
  function sheet(lesson, camera, n, wire, previous = [], renew = false) {
    if (camera === 0) return gradient(n, lesson, renew);
    const count = n * n,
      rows = shuffled(count),
      tilts = shuffled(count),
      marks = [];
    const prior = previous.map((p) => signature(p, lesson, wire));
    const poses = rows.map((row, i) => {
      const last = prior[i] ? [prior[i]] : [];
      const { pose, mark } = choose(
        lesson,
        camera,
        wire,
        marks,
        last,
        row,
        tilts[i],
        count,
      );
      marks.push(mark);
      return pose;
    });
    // Keep all angle bands, but relocate a near repeat if both cells benefit.
    if (prior.length === count && count > 1) {
      const gap = (i, j) => difference(prior[i], marks[j]);
      for (let i = 0; i < count; i++) {
        let best = gap(i, i),
          swap = i;
        if (best >= 0.48) continue;
        for (let j = 0; j < count; j++) {
          const improvement = Math.min(gap(i, j), gap(j, i));
          if (improvement > best && improvement > Math.min(0.48, gap(j, j))) {
            best = improvement;
            swap = j;
          }
        }
        [poses[i], poses[swap]] = [poses[swap], poses[i]];
        [marks[i], marks[swap]] = [marks[swap], marks[i]];
      }
    }
    return poses;
  }
  function reroll(lesson, camera, wire, poses) {
    const marks = poses.map((p) => signature(p, lesson, wire));
    return choose(lesson, camera || 4, wire, marks, []).pose;
  }
  return { sheet, reroll };
})();
