const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const { credits, localModels } = vm.runInNewContext(
  fs.readFileSync(path.join(root, "credits.js"), "utf8") +
    ";({credits,localModels})",
);
test("Public models have attribution and personal assets are separate", () => {
  assert.deepEqual(
    fs.readdirSync(path.join(root, "models")).sort(),
    Object.keys(credits)
      .map((k) => k + ".glb")
      .sort(),
  );
  assert.equal(Object.keys(credits).length, 12);
  for (const k of ["S3", "P1", "P2", "P3"]) {
    assert.ok(!credits[k]);
    const file = path.join(root, "personal", k + ".bin");
    assert.ok(fs.statSync(file).size > 28);
    assert.notEqual(fs.readFileSync(file).toString("ascii", 0, 4), "glTF");
    assert.match(localModels[k][3], /^[a-f0-9]{64}$/);
  }
});
test("GLBs are self-contained and the four published rigs retain joints and weights", () => {
  const rigs = { A1: 52, E1: 128, T4: 22, G4: 34 };
  for (const [k, [url, by, title]] of Object.entries(credits)) {
    assert.ok(
      url.startsWith("https://sketchfab.com/3d-models/") && by && title,
    );
    const buf = fs.readFileSync(path.join(root, "models", k + ".glb"));
    assert.equal(buf.toString("ascii", 0, 4), "glTF");
    assert.equal(buf.readUInt32LE(8), buf.length);
    const gltf = JSON.parse(
      buf.toString("utf8", 20, 20 + buf.readUInt32LE(12)),
    );
    assert.ok(gltf.meshes.length);
    for (const obj of [...gltf.buffers, ...(gltf.images || [])])
      assert.ok(!obj.uri);
    if (rigs[k]) {
      assert.equal(gltf.skins[0].joints.length, rigs[k]);
      assert.ok(
        gltf.meshes.some((m) =>
          m.primitives.some(
            (p) =>
              p.attributes.WEIGHTS_0 != null && p.attributes.JOINTS_0 != null,
          ),
        ),
      );
    }
  }
});
