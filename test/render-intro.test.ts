import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { introDelays, loopDelays, loopGapMs, loopKeyframes, loopMs, playMs, README_LOOP, type LoopTiming } from "../src/render/intro.ts";

describe("introDelays", () => {
  it("spreads the towers evenly from the start to the end of the sweep", () => {
    assert.deepEqual(introDelays([3, 1, 2, 5], 100, 300), [100, 200, 300, 400]);
  });

  it("goes in the order of the days, whatever their counts", () => {
    const delays = introDelays([9, 1, 5], 0, 10);
    assert.ok(delays[0]! < delays[1]! && delays[1]! < delays[2]!);
  });

  it("gives a day without contributions the start time, and does not spend a turn on it", () => {
    assert.deepEqual(introDelays([2, 0, 0, 4], 50, 100), [50, 50, 50, 150]);
  });

  it("starts a single tower at the start time", () => {
    assert.deepEqual(introDelays([0, 7, 0], 20, 1000), [20, 20, 20]);
  });

  it("handles no days and days without any contributions", () => {
    assert.deepEqual(introDelays([], 10, 100), []);
    assert.deepEqual(introDelays([0, 0], 10, 100), [10, 10]);
  });
});

describe("the loop of the README image", () => {
  const t: LoopTiming = { waveMs: 1000, riseMs: 500, holdMs: 2000, fadeMs: 500, plays: 3 };

  it("adds up: a play is the gap, the rise, the hold and the fade; the loop is all the plays", () => {
    assert.equal(loopGapMs(t), 1800);
    assert.equal(playMs(t), 1800 + 500 + 2000 + 500);
    assert.equal(loopMs(t), 3 * playMs(t));
  });

  it("leaves the calendar empty between two plays: the gap is longer than the wave", () => {
    for (const timing of [t, README_LOOP]) assert.ok(loopGapMs(timing) > timing.waveMs);
  });

  it("starts the first tower at once: delays are zero or negative, and the earliest tower starts the furthest in", () => {
    const delays = loopDelays([2, 0, 5, 1], t);
    assert.ok(delays.every((d) => d <= 0));
    assert.equal(delays[0], -loopGapMs(t), "the first tower rises at time 0");
    assert.equal(delays[3], -(loopGapMs(t) - t.waveMs), "the last one rises after the whole wave");
    assert.ok(delays[0]! < delays[2]! && delays[2]! < delays[3]!, "in the order of the days");
  });

  it("makes keyframes that go up in time, start hidden and end on the finished picture", () => {
    const css = loopKeyframes(t);
    const offsets = [...css.matchAll(/(\d+(?:\.\d+)?)%\{/g)].map((m) => Number(m[1]));
    assert.equal(offsets[0], 0);
    assert.equal(offsets.at(-1), 100);
    assert.deepEqual(offsets, [...offsets].sort((a, b) => a - b));
    assert.match(css, /^0%\{opacity:0/);
    assert.match(css, /100%\{opacity:1;transform:none\}$/);
  });

  it("fades out after every play but the last, so the animation ends visible", () => {
    const fadeOuts = loopKeyframes(t).match(/\{opacity:0;transform:none\}/g)?.length;
    assert.equal(fadeOuts, t.plays - 1);
    assert.equal(loopKeyframes({ ...t, plays: 1 }).match(/\{opacity:0;transform:none\}/g), null, "a single play never fades");
  });
});
