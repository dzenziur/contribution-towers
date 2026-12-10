import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseHex, toHex, type Rgb } from "../src/render/color.ts";
import { ACCENT, rampColor } from "../src/render/palette.ts";

/** Relative brightness, enough to tell which of two colors is lighter. */
const brightness = ([r, g, b]: Rgb): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

describe("rampColor", () => {
  it("starts and ends on the first and the last stop", () => {
    assert.equal(toHex(rampColor("light", 0, 10)), "#b5e48c");
    assert.equal(toHex(rampColor("light", 10, 10)), "#184e77");
    assert.equal(toHex(rampColor("dark", 10, 10)), "#d9ed92");
  });

  it("gets darker with more contributions on the light theme and brighter on the dark one", () => {
    const light = [1, 3, 6, 10, 18].map((c) => brightness(rampColor("light", c, 18)));
    const dark = [1, 3, 6, 10, 18].map((c) => brightness(rampColor("dark", c, 18)));
    for (let i = 1; i < light.length; i++) {
      assert.ok(light[i]! < light[i - 1]!, "light: darker");
      assert.ok(dark[i]! > dark[i - 1]!, "dark: brighter");
    }
  });

  it("does not overshoot a count above the peak or divide by a zero peak", () => {
    assert.equal(toHex(rampColor("light", 99, 10)), toHex(rampColor("light", 10, 10)));
    assert.doesNotThrow(() => rampColor("dark", 1, 0));
  });

  it("has accent colors in #rrggbb form", () => {
    assert.doesNotThrow(() => parseHex(ACCENT.light));
    assert.doesNotThrow(() => parseHex(ACCENT.dark));
  });
});
