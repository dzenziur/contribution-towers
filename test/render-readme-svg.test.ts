import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MAX_SVG_BYTES, renderReadmeSvg } from "../src/render/readme-svg.ts";
import { sampleData } from "./fixtures.ts";

describe("renderReadmeSvg", () => {
  const svg = renderReadmeSvg(sampleData());

  it("is one self-contained SVG document", () => {
    assert.ok(svg.startsWith("<svg "));
    assert.ok(svg.endsWith("</svg>"));
    assert.match(svg, /viewBox="0 0 880 600"/);
    assert.doesNotMatch(svg, /<script|<image|href=|@import|url\(http/, "nothing that a README renderer would block or fetch");
  });

  it("hints at the interactive page without a link inside the image", () => {
    assert.match(svg, />Interactive version/);
  });

  it("stays within the size budget", () => {
    assert.ok(Buffer.byteLength(svg) < MAX_SVG_BYTES, `${Buffer.byteLength(svg)} bytes`);
  });

  it("has a dark theme, reduced-motion handling and the animation", () => {
    assert.match(svg, /@media \(prefers-color-scheme:dark\)/);
    assert.match(svg, /@media \(prefers-reduced-motion:reduce\)/);
    assert.match(svg, /@keyframes rise/);
  });

  it("draws every day as a box", () => {
    assert.equal(svg.match(/class="b w\d+/g)?.length, 366);
  });

  it("shows the totals and the streaks in text and in the description", () => {
    const total = sampleData().recent.total;
    assert.match(svg, new RegExp(`>${total}</text>`));
    for (const name of ["Contributions", "Total", "Busiest day", "Active days", "Runs", "Longest run", "Current run"]) {
      assert.ok(svg.includes(`>${name}`), `missing ${name}`);
    }
    assert.match(svg, new RegExp(`aria-label="${total} contributions`));
  });

  it("colors the towers with the ramp of each theme through CSS, not on every polygon", () => {
    assert.doesNotMatch(svg, /<polygon fill=/);
    assert.match(svg, /\.l\d+ \.k0\{fill:#[0-9a-f]{6}\}/);
    const dark = svg.slice(svg.indexOf("@media (prefers-color-scheme:dark){.e"));
    assert.match(dark, /\.l\d+ \.k0\{fill:#[0-9a-f]{6}\}/, "a second set of colors for the dark theme");
  });

  it("escapes a language name that contains markup", () => {
    assert.doesNotMatch(svg, /<script>alert/);
    assert.match(svg, /&lt;script&gt;alert/, 'the name is shown escaped (it may be cut short for the layout)');
  });

  it("never prints NaN or undefined", () => {
    assert.doesNotMatch(svg, /NaN|undefined/);
  });

  it("does not contain the name of a private repository or the login", () => {
    const data = sampleData();
    data.repositories[1]!.name = null;
    const output = renderReadmeSvg(data);
    assert.ok(!output.includes("octo-example"));
  });

  it("renders an account without any days", () => {
    const empty = renderReadmeSvg(sampleData({ days: [], repositories: [], recent: { total: 0, commits: 0, issues: 0, pullRequests: 0, reviews: 0, repositories: 0, restricted: 0 } }));
    assert.ok(empty.startsWith("<svg "));
    assert.doesNotMatch(empty, /NaN|undefined|Infinity/);
    assert.match(empty, /No language data/);
  });
});
