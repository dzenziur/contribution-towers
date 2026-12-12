import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { introDelays } from "../src/render/intro.ts";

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
