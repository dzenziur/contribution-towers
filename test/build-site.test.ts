import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bundleSite } from "../src/build/bundle.ts";
import { jsonForScript, renderSitePage } from "../src/build/site-page.ts";
import { PORTRAIT_MAX_WIDTH } from "../src/render/scene.ts";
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
    assert.doesNotMatch(html, /src="https?:|<link[^>]*href="https?:/, "nothing is loaded from the network");
    assert.equal(html.match(/<script/g)?.length, 2);
    assert.ok(!html.includes("id=\"reset\""), "the view is fixed, so there is no reset button");
  });

  it("names the owner in the title, shows the update date and links to the profile", async () => {
    const data = sampleData();
    const html = renderSitePage(data, "");
    assert.match(html, new RegExp(`<h1>${data.login}'s Contribution Towers</h1>`));
    assert.match(html, /Updated [A-Z][a-z]{2} \d{1,2}, \d{4}/);
    assert.ok(html.includes(`<a href="https://github.com/${data.login}">${data.login} on GitHub</a>`));
    assert.ok(!html.includes("Demo: fictional data"), "real data is not labelled as a demo");
  });

  it("labels the demo as fictional and does not link to an account that does not exist", async () => {
    const { demoData } = await import("../src/core/demo.ts");
    const html = renderSitePage(demoData(new Date("2026-12-13T09:00:00Z")), "");
    assert.match(html, /Updated [A-Z][a-z]{2} \d{1,2}, \d{4} · Demo: fictional data, no real account/);
    assert.ok(!html.includes("https://github.com/octo-example"), "no link to the demo login");
    assert.ok(!html.includes(" on GitHub</a>"), "no profile link at all");
  });

  it("links to the project and names the license when package.json has them, and says nothing when it has not", () => {
    const withProject = renderSitePage(sampleData(), "", { url: "https://github.com/octo-example/towers", license: "MIT" });
    assert.ok(withProject.includes('Made with <a href="https://github.com/octo-example/towers">Contribution Towers</a> · MIT license'));
    const withoutLicense = renderSitePage(sampleData(), "", { url: "https://github.com/octo-example/towers", license: null });
    assert.ok(withoutLicense.includes("Contribution Towers</a></span>") && !withoutLicense.includes("license</span>"));
    assert.ok(!renderSitePage(sampleData(), "").includes("Made with"), "no project info, no note");
  });

  it("keeps the help text behind a question mark button and no data note in the page footer", () => {
    const html = renderSitePage(sampleData(), "");
    assert.match(html, /<button id="help"[^>]*aria-expanded="false"/);
    assert.match(html, /<div id="helptext"[^>]* hidden>/);
    const help = html.slice(html.indexOf('<div id="helptext"'), html.indexOf('<div id="layout">'));
    assert.ok(help.includes("GitHub shows only a number"), "private contributions are explained");
    assert.match(help, /“Other activity” is the rest: commits to less common languages or to no language at all, and the other contributions GitHub counts, such as pull requests, issues, reviews and private work/, "Other activity is described in general terms, with each kind named");
    assert.doesNotMatch(help, /\d+ (smaller|more) languages/, "the help names no number from any data");
    assert.ok(help.includes("the same twelve months as the calendar"), "the runs and totals share the calendar's period");
    assert.ok(help.includes("arrow keys") && help.includes("three tabs"), "keyboard and phone tabs are explained");
    assert.match(html, /\.langnote\{/, "the note for an account without language data is styled");
    assert.match(html, /<div id="helptext"[\s\S]*Each tower is one day[\s\S]*<div id="layout">/, "what the page is lives in the help");
    assert.ok(!/<p class="sub"/.test(html), "no explanation line under the title");
    assert.ok(!html.includes('class="note"'), "the note lives in the help, not under the calendar");
  });

  it("can be used with the keyboard: a focusable calendar and a day card that screen readers announce", () => {
    const html = renderSitePage(sampleData(), "");
    assert.match(html, /<svg id="scene"[^>]*tabindex="0"[^>]*role="group"[^>]*aria-label="[^"]*arrow keys/);
    assert.match(html, /<div id="info" aria-live="polite">/);
    assert.match(html, /#scene:focus-visible\{outline:/, "the focused calendar has a visible ring");
  });

  it("has a place for the phone tabs and switches layout at the same width as the upright view", () => {
    const html = renderSitePage(sampleData(), "");
    assert.match(html, /<div id="folds"><\/div>/);
    assert.ok(html.includes(`@media (max-width:${PORTRAIT_MAX_WIDTH}px)`), "the layout and the drawing switch together");
    assert.match(html, /#contributions\.open,#runs\.open,#langpanel\.open\{display:block\}/, "a folded group is shown only while it is open");
  });

  it("escapes the login in the title and the link", async () => {
    const html = renderSitePage(sampleData({ login: `a"<b>` }), "");
    assert.ok(!html.includes("<b>"), "no raw tag from the login");
    assert.ok(html.includes("https://github.com/a%22%3Cb%3E"), "the link is percent-encoded");
  });
});
