import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { NO_PROJECT, projectInfo } from "../src/build/project.ts";

describe("projectInfo", () => {
  it("turns a git repository address into the web address and keeps the license id", () => {
    const info = projectInfo({ license: "MIT", repository: { type: "git", url: "git+https://github.com/octo-example/towers.git" } });
    assert.deepEqual(info, { url: "https://github.com/octo-example/towers", license: "MIT" });
  });

  it("accepts the repository as a plain string and an address without the git prefix or suffix", () => {
    assert.equal(projectInfo({ repository: "https://github.com/octo-example/towers" }).url, "https://github.com/octo-example/towers");
  });

  it("links only an https github.com address, so no other text can end up in the href", () => {
    for (const url of ["http://github.com/a/b", "https://example.com/a/b", "https://github.com/a", "javascript:alert(1)", 'https://github.com/a/b"onclick="x', "", 42]) {
      assert.equal(projectInfo({ repository: { url } }).url, null, String(url));
    }
  });

  it("ignores a license that is not a plain id", () => {
    assert.equal(projectInfo({ license: "<b>MIT</b>" }).license, null);
    assert.equal(projectInfo({ license: 7 }).license, null);
  });

  it("gives nothing for anything that is not an object", () => {
    for (const value of [null, undefined, "text", 3, []]) assert.deepEqual(projectInfo(value), NO_PROJECT);
  });
});

describe("the license of this repository", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf-8"));
  const licenseText = readFileSync(new URL("../LICENSE", import.meta.url), "utf-8");

  it("is MIT in LICENSE and in package.json, with a named holder and a year", () => {
    assert.equal(pkg.license, "MIT");
    assert.match(licenseText, /^MIT License\n\nCopyright \(c\) 20\d\d \S+/);
    assert.ok(!licenseText.includes("[year]") && !licenseText.includes("[fullname]"), "the template fields are filled in");
  });

  it("gives package.json a repository the page can link to", () => {
    assert.ok(projectInfo(pkg).url !== null, "package.json has a github.com repository address");
    assert.equal(projectInfo(pkg).license, "MIT");
  });
});
