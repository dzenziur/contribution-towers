import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

// src/core must run in the browser as well as in Node, so it may not import Node modules or use DOM globals.
describe("src/core", () => {
  const dir = new URL("../src/core/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".ts"));

  it("has source files to check", () => {
    assert.ok(files.length > 0);
  });

  for (const file of files) {
    it(`${file} imports only other files of src/core`, () => {
      const source = readFileSync(new URL(file, dir), "utf-8");
      const specifiers = [...source.matchAll(/^\s*(?:import|export)[^"']*from\s+["']([^"']+)["']/gm)].map((m) => m[1]);
      for (const specifier of specifiers) {
        assert.match(specifier ?? "", /^\.\/[\w-]+\.ts$/, `${file} imports "${specifier}"`);
      }
    });

    it(`${file} does not use process, window or document`, () => {
      const source = readFileSync(new URL(file, dir), "utf-8").replace(/\/\/.*$/gm, "");
      assert.doesNotMatch(source, /\b(process|window|document)\./);
    });
  }
});
