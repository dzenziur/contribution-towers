import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

// src/core and src/render run in the browser as well as in Node, so they may not import Node modules or use
// DOM globals. core may import only core; render may import core and render.
const RULES = [
  { name: "core", allowed: /^\.\/[\w-]+\.ts$/ },
  { name: "render", allowed: /^\.{1,2}\/(?:core\/|render\/)?[\w-]+\.ts$/ },
];

for (const { name, allowed } of RULES) {
  describe(`src/${name}`, () => {
    const dir = new URL(`../src/${name}/`, import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith(".ts"));

    it("has source files to check", () => {
      assert.ok(files.length > 0);
    });

    for (const file of files) {
      it(`${file} imports only allowed files`, () => {
        const source = readFileSync(new URL(file, dir), "utf-8");
        const specifiers = [...source.matchAll(/^\s*(?:import|export)[^"']*from\s+["']([^"']+)["']/gm)].map((m) => m[1]);
        for (const specifier of specifiers) {
          assert.match(specifier ?? "", allowed, `${file} imports "${specifier}"`);
        }
      });

      it(`${file} does not use process, window or document`, () => {
        const source = readFileSync(new URL(file, dir), "utf-8").replace(/\/\/.*$/gm, "");
        assert.doesNotMatch(source, /\b(process|window|document)\./);
      });
    }
  });
}
