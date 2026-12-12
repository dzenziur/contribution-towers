import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { forceDark, PREVIEW_SIZES, renderPreview } from "../src/build/preview.ts";
import { renderSitePage } from "../src/build/site-page.ts";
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
