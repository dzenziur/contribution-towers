import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bundleSite } from "../src/build/bundle.ts";
import { jsonForScript, renderSitePage } from "../src/build/site-page.ts";
import { sampleData } from "./fixtures.ts";

describe("jsonForScript", () => {
  it("can never close the script element or open a comment", () => {
    const data = sampleData();
    data.warnings = ["</script><!-- x"];
    const json = jsonForScript(data);
    assert.ok(!json.includes("<"));
    assert.deepEqual(JSON.parse(json).warnings, ["</script><!-- x"], "the data survives the escaping");
  });
});

describe("bundleSite", () => {
  it("bundles the browser code into one script without a closing script tag", async () => {
    const script = await bundleSite();
    assert.ok(script.length > 1000);
    assert.ok(!/<\/script/i.test(script));
    assert.match(script, /^(?:"use strict";)?\(\(\)=>\{/, "an IIFE, so it adds no globals");
  });
});

describe("renderSitePage", () => {
  it("is one document with the data and the script inline and no external requests", async () => {
    const html = renderSitePage(sampleData(), await bundleSite());
    assert.ok(html.startsWith("<!doctype html>"));
    assert.match(html, /<script type="application\/json" id="data">\{/);
    for (const id of ["scene", "cards", "contributions", "runs", "langs", "legend", "info"]) {
      assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
    }
    assert.doesNotMatch(html, /(src|href)="https?:/);
    assert.equal(html.match(/<script/g)?.length, 2);
    assert.ok(!html.includes("id=\"reset\""), "the view is fixed, so there is no reset button");
  });
});
