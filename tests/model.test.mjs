import test from "node:test";
import assert from "node:assert/strict";
import { rooms, group, check, cover, plan } from "../src/model.ts";
function frame(i, ev, time = i * 500, camera = "alpha") {
  return { file: new File(["demo"], "A" + i + ".jpg"), time, ev, camera };
}
test("quota presets preserve package total", () => {
  for (let i = 1; i < 201; i++)
    assert.equal(
      rooms(i).reduce((n, r) => n + r.target, 0),
      i,
    );
});
test("automatic brackets separate repeated exposure and use median cover", () => {
  const list = group([frame(3, 0), frame(1, -2), frame(2, 2), frame(4, -2)], 0);
  assert.deepEqual(
    list.map((s) => s.frames.length),
    [3, 1],
  );
  assert.equal(cover(list[0]).ev, 0);
});
test("time gaps, different cameras and absent metadata break groups", () => {
  const list = group(
    [
      frame(1, 1),
      frame(2, 2, 7000),
      frame(3, 3, 7100, "beta"),
      frame(4, undefined, 7200, "beta"),
    ],
    0,
  );
  assert.equal(list.length, 4);
});
test("fixed group size retains partial and requests review", () => {
  const a = group(
    [1, 2, 3, 4].map((i) => frame(i, i)),
    3,
  );
  assert.deepEqual(
    a.map((s) => s.review),
    [false, true],
  );
});
test("detect wrong room coverage even at exact count", () => {
  const shots = group([frame(1, 1), frame(2, 1)], 1).map((s) => ({
    ...s,
    pick: true,
    room: 0,
  }));
  assert.deepEqual(
    check({
      shots,
      rooms: [
        { name: "Pool", target: 1 },
        { name: "Kitchen", target: 1 },
      ],
    }).issues,
    ["Pool · 1 extra", "Kitchen · 1 missing"],
  );
});
test("export protects duplicate names and CSV fields", () => {
  const f = { file: new File(["test"], "=foo.jpg") };
  const p = plan({
    name: "Home",
    rooms: [{ name: "../a", target: 1 }],
    shots: [
      { id: 1, pick: true, room: 0, frames: [f, f] },
      { id: 2, pick: false, room: 0, frames: [f] },
    ],
  });
  assert.equal(new Set(p.entries.map((e) => e.path)).size, 2);
  assert.equal(p.entries.length, 2);
  assert.match(p.sheet, /'=foo/);
  assert.doesNotMatch(p.entries[0].path, /\.\.\//);
});
