import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { forceDark, forceDarkImage, forceLight, PREVIEW_SIZES, renderImagePreview, renderPreview } from "../src/build/preview.ts";
import { renderSitePage } from "../src/build/site-page.ts";
import { renderReadmeSvg } from "../src/render/readme-svg.ts";
import { sampleData } from "./fixtures.ts";

// The page script is not needed to test the frames; a short script that asks the same media query is enough.
const SCRIPT = `const dark = window.matchMedia("(prefers-color-scheme: dark)"); console.log("a & b", dark.matches);`;
const page = renderSitePage(sampleData(), SCRIPT);

describe("forceDark", () => {
  it("turns both the CSS rule and the script's media query into 'always'", () => {
    assert.match(page, /@media \(prefers-color-scheme:dark\)\{/, "the page has the dark rules to change");
    const dark = forceDark(page);
    assert.doesNotMatch(dark, /prefers-color-scheme/);
    assert.match(dark, /@media all\{:root\{/);
    assert.match(dark, /matchMedia\("all"\)/);
  });

  it("changes nothing else: undoing the two replacements gives the page back", () => {
    const back = forceDark(page).replace("@media all{", "@media (prefers-color-scheme:dark){").replace('matchMedia("all")', 'matchMedia("(prefers-color-scheme: dark)")');
    assert.equal(back, page);
  });
});

describe("renderPreview", () => {
  const html = renderPreview(page);
  const iframes = [...html.matchAll(/<iframe title="([^"]+)" style="width:(\d+)px;height:(\d+)px" srcdoc="([^"]*)"/g)];

  it("has a frame for every size, in a light and a dark row", () => {
    assert.equal(iframes.length, PREVIEW_SIZES.length * 2);
    for (const size of PREVIEW_SIZES) {
      assert.ok(iframes.some((m) => m[1] === size.name && Number(m[2]) === size.width && Number(m[3]) === size.height), size.name);
    }
    assert.match(html, /<h2>Light<\/h2>[\s\S]*<h2>Dark<\/h2>/);
  });

  it("keeps the page inside the attribute: no raw quote or tag from it leaks into the preview", () => {
    assert.equal((html.match(/<\/html>/g) ?? []).length, 1, "only the preview's own closing tag");
    for (const m of iframes) assert.ok(!(m[4] ?? "").includes("<"));
  });

  it("hands the page over unchanged in the light frames and forced dark in the dark ones", () => {
    const decode = (s: string): string => s.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&#39;", "'").replaceAll("&amp;", "&");
    const half = PREVIEW_SIZES.length;
    for (const m of iframes.slice(0, half)) assert.equal(decode(m[4] ?? ""), page);
    for (const m of iframes.slice(half)) assert.equal(decode(m[4] ?? ""), forceDark(page));
  });
});

describe("the README image preview", () => {
  const svg = renderReadmeSvg(sampleData());

  it("switches the dark rules of the image off for the light panel and on for the dark one", () => {
    assert.match(svg, /@media \(prefers-color-scheme:dark\)\{/);
    assert.doesNotMatch(forceLight(svg), /prefers-color-scheme/);
    assert.match(forceLight(svg), /@media not all\{/);
    assert.match(forceDarkImage(svg), /@media all\{\.g0/);
  });

  it("embeds both versions as images, not inline, and has two Replay buttons and the length of the animation", () => {
    const html = renderImagePreview(svg, 27);
    assert.equal(html.match(/<button data-target="/g)?.length, 2);
    assert.equal(html.match(/data:image\/svg\+xml;base64,/g)?.length, 2);
    assert.doesNotMatch(html, /<svg/, "the picture is an img, as in a README, so its own styles cannot leak into the page");
    assert.match(html, /const SECONDS = 27;/);
  });

  it("carries the right image in each panel", () => {
    const html = renderImagePreview(svg, 27);
    const decoded = [...html.matchAll(/"(?:light|dark)":"data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)"/g)].map((m) => Buffer.from(m[1]!, "base64").toString("utf8"));
    assert.equal(decoded.length, 2);
    assert.equal(decoded[0], forceLight(svg));
    assert.equal(decoded[1], forceDarkImage(svg));
  });
});
