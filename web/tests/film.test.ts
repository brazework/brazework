// The scroll films (lib/film.ts, components/film): what the machine looks like at each share of the way
// through, and when each line is on screen. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { brainPoints, lookAt, pageShots, ramp, REST, seen, type Shot } from "@/lib/film";

test("a shot runs smoothly between its marks and holds at both ends", () => {
  const shots: Shot[] = [{ at: 0.2, heat: 0 }, { at: 0.6, heat: 1, turn: 2 }];
  assert.equal(lookAt(shots, 0).heat, 0);
  assert.equal(lookAt(shots, 0.6).heat, 1);
  assert.equal(lookAt(shots, 1).heat, 1);
  const mid = lookAt(shots, 0.4).heat;
  assert.ok(mid > 0.4 && mid < 0.6);
  assert.equal(lookAt(shots, 0).turn, 2, "a value given once holds throughout");
  assert.equal(lookAt([], 0.5).zoom, REST.zoom, "what no shot says stays at rest");
  assert.equal(ramp(0.5, 0.5, 0.5), 1, "a ramp of no length has already happened");
});

test("a line is fully there in the middle of its time, and gone outside it", () => {
  assert.equal(seen(0.5, 0.3, 0.7).opacity, 1);
  assert.equal(seen(0.1, 0.3, 0.7).opacity, 0);
  assert.equal(seen(0.9, 0.3, 0.7).opacity, 0);
});

test("a page's film never shows two lines at once, and its last line stays to the end", () => {
  for (const mode of ["make", "open"] as const) for (const beats of [1, 2, 3]) {
    const f = pageShots(mode, beats);
    assert.equal(f.ranges.length, beats);
    let end = f.open;
    for (const [a, z] of f.ranges) { assert.ok(a >= end && z > a, `${mode} ${beats}: ${a} to ${z} after ${end}`); end = z; }
    assert.equal(end, 1);
    for (const s of [...f.shots, ...f.phone]) assert.ok(s.at >= 0 && s.at <= 1, `${mode} ${beats}: a mark at ${s.at}`);
    for (const list of [f.shots, f.phone]) for (let i = 1; i < list.length; i++) assert.ok(list[i].at >= list[i - 1].at, `${mode} ${beats}: marks out of order`);
    assert.ok(lookAt(f.shots, 1).explode < 0.01, "the machine ends whole");
    assert.ok(lookAt(f.shots, 1).heat < 0.1, "and cool");
  }
  assert.deepEqual(pageShots("make", 0).ranges, [], "a page with no lines is its opening and nothing else");
});

test("the brain is the same brain every time, and its points are real numbers", () => {
  const a = brainPoints(400);
  assert.deepEqual([...a], [...brainPoints(400)]);
  assert.ok([...a].every(Number.isFinite));
});
